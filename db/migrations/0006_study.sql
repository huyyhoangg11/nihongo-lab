BEGIN;

-- Phiên C: học hằng ngày (thẻ từ vựng SRS, sổ lỗi sai, mục tiêu ngày, tra cứu).
-- Chỉ thêm bảng/hàm/cột; không sửa RPC làm bài. Mọi ghi từ web đi qua RPC; không cấp INSERT/UPDATE/DELETE.

ALTER TABLE public.profiles ADD COLUMN daily_goal SMALLINT NOT NULL DEFAULT 10 CHECK (daily_goal BETWEEN 1 AND 200);

-- "Hôm nay" theo giờ Việt Nam, không tin ngày do client gửi.
CREATE FUNCTION public.app_today() RETURNS date
LANGUAGE sql STABLE
SET search_path = ''
AS $$ SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date $$;

-- Hộp Leitner: số ngày tới lần ôn kế tiếp theo hộp hiện tại (hộp 0 = ôn lại ngay hôm nay).
CREATE FUNCTION public.srs_interval(p_box integer) RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$ SELECT CASE p_box WHEN 0 THEN 0 WHEN 1 THEN 1 WHEN 2 THEN 3 WHEN 3 THEN 7 WHEN 4 THEN 14 WHEN 5 THEN 30 ELSE 60 END $$;

CREATE TABLE public.study_cards (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    box SMALLINT NOT NULL DEFAULT 0 CHECK (box BETWEEN 0 AND 6),
    due_on DATE NOT NULL,
    reps INTEGER NOT NULL DEFAULT 0 CHECK (reps >= 0),
    lapses INTEGER NOT NULL DEFAULT 0 CHECK (lapses >= 0),
    last_reviewed_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item_id)
);
CREATE INDEX idx_study_cards_due ON public.study_cards(user_id, due_on);
CREATE INDEX idx_study_cards_item ON public.study_cards(item_id);

CREATE TABLE public.mistake_book (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    wrong_count INTEGER NOT NULL DEFAULT 1 CHECK (wrong_count >= 1),
    box SMALLINT NOT NULL DEFAULT 0 CHECK (box BETWEEN 0 AND 6),
    due_on DATE NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT false,
    last_wrong_on DATE NOT NULL,
    PRIMARY KEY (user_id, question_id)
);
CREATE INDEX idx_mistake_book_due ON public.mistake_book(user_id, resolved, due_on);
CREATE INDEX idx_mistake_book_question ON public.mistake_book(question_id);

CREATE TABLE public.review_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('card', 'mistake')),
    ref_id UUID NOT NULL,
    rating TEXT NOT NULL CHECK (rating IN ('again', 'good', 'easy', 'correct', 'wrong')),
    reviewed_on DATE NOT NULL,
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_review_log_user_day ON public.review_log(user_id, reviewed_on);

ALTER TABLE public.study_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_book ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.study_cards, public.mistake_book, public.review_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.study_cards, public.mistake_book, public.review_log TO authenticated;
CREATE POLICY study_cards_read_own ON public.study_cards FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY mistake_book_read_own ON public.mistake_book FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY review_log_read_own ON public.review_log FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- C4: câu chọn sai ở lượt đã nộp tự vào sổ lỗi sai (câu bỏ trống không tính).
CREATE FUNCTION public.record_attempt_mistakes(p_attempt uuid) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE a public.attempts; q jsonb; n integer := 0;
BEGIN
  SELECT * INTO a FROM public.attempts WHERE id = p_attempt AND status = 'submitted';
  IF NOT FOUND OR a.content_snapshot IS NULL OR a.answers_snapshot IS NULL THEN RETURN 0; END IF;
  FOR q IN SELECT * FROM jsonb_array_elements(a.content_snapshot->'questions') LOOP
    IF a.answers_snapshot->>(q->>'id') IS NOT NULL AND a.answers_snapshot->>(q->>'id') <> q->>'correct_option_id' THEN
      INSERT INTO public.mistake_book(user_id, question_id, due_on, last_wrong_on)
      VALUES (a.user_id, (q->>'id')::uuid, public.app_today(), public.app_today())
      ON CONFLICT (user_id, question_id) DO UPDATE
        SET wrong_count = public.mistake_book.wrong_count + 1, box = 0, resolved = false,
            due_on = public.app_today(), last_wrong_on = public.app_today();
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.record_attempt_mistakes(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.attempts_record_mistakes() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.record_attempt_mistakes(NEW.id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.attempts_record_mistakes() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER attempts_record_mistakes AFTER UPDATE OF status ON public.attempts
FOR EACH ROW WHEN (OLD.status <> 'submitted' AND NEW.status = 'submitted')
EXECUTE FUNCTION public.attempts_record_mistakes();

-- Lượt đã nộp trước migration cũng vào sổ (theo thứ tự nộp).
SELECT public.record_attempt_mistakes(id) FROM public.attempts WHERE status = 'submitted' ORDER BY submitted_at;

-- ===== Đọc nội dung học (anon + authenticated) =====
-- SECURITY DEFINER vì anon không có quyền đọc study_cards; mọi hàm tự lọc nội dung chung đã xuất bản
-- và chỉ ghép tiến độ của auth.uid().

CREATE FUNCTION public.list_level_overview() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('level', t.code, 'title', t.title, 'lesson_count', t.lessons,
           'vocab_count', t.vocab, 'learned_count', t.learned) ORDER BY t.position), '[]'::jsonb)
  FROM (
    SELECT v.code, v.title, v.position,
           (SELECT count(*) FROM public.lessons l WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL)::int AS lessons,
           (SELECT count(*) FROM public.items i JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.kind = 'vocab' AND i.status = 'published')::int AS vocab,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.status = 'published' AND c.reps > 0 AND c.user_id = (SELECT auth.uid()))::int AS learned
    FROM public.levels v
  ) t
$$;

CREATE FUNCTION public.list_lessons(p_level text) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.position), '[]'::jsonb)
  FROM (
    SELECT l.id, l.position, l.title, l.description, l.practice_set_id,
           (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind = 'vocab' AND i.status = 'published')::int AS vocab_count,
           (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind = 'question' AND i.status = 'published')::int AS question_count,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id
             WHERE i.lesson_id = l.id AND c.user_id = (SELECT auth.uid()))::int AS enrolled_count,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id
             WHERE i.lesson_id = l.id AND c.reps > 0 AND c.user_id = (SELECT auth.uid()))::int AS learned_count
    FROM public.lessons l
    WHERE l.level = p_level AND l.status = 'published' AND l.owner_id IS NULL
  ) t
$$;

CREATE FUNCTION public.get_lesson(p_lesson uuid) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', l.id, 'level', l.level, 'title', l.title, 'description', l.description,
    'source', l.source, 'license', l.license, 'practice_set_id', l.practice_set_id,
    'question_count', (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind = 'question' AND i.status = 'published'),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', i.id, 'term', i.content->>'term', 'reading', i.content->>'reading',
               'meaning', i.content->>'meaning', 'enrolled', c.item_id IS NOT NULL, 'learned', coalesce(c.reps, 0) > 0,
               'box', c.box, 'due_on', c.due_on) ORDER BY i.position)
      FROM public.items i
      LEFT JOIN public.study_cards c ON c.item_id = i.id AND c.user_id = (SELECT auth.uid())
      WHERE i.lesson_id = l.id AND i.kind = 'vocab' AND i.status = 'published'), '[]'::jsonb))
  FROM public.lessons l
  WHERE l.id = p_lesson AND l.status = 'published' AND l.owner_id IS NULL
$$;

-- C7: tra từ theo chữ Hán/kana/nghĩa (nghĩa hiện là tiếng Anh theo nguồn).
CREATE FUNCTION public.search_vocab(p_query text, p_limit integer DEFAULT 30) RETURNS jsonb
LANGUAGE plpgsql STABLE
SET search_path = ''
AS $$
DECLARE q text := btrim(coalesce(p_query, '')); pat text; pre text; n integer := least(greatest(coalesce(p_limit, 30), 1), 50);
BEGIN
  IF char_length(q) < 1 OR char_length(q) > 60 THEN RETURN '[]'::jsonb; END IF;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  pre := substr(pat, 2);
  RETURN coalesce((
    SELECT jsonb_agg(row_to_json(r)::jsonb ORDER BY r.rank, r.len, r.lv, r.position)
    FROM (
      SELECT i.id AS item_id, l.id AS lesson_id, l.level, l.title AS lesson_title, i.position,
             i.content->>'term' AS term, i.content->>'reading' AS reading, i.content->>'meaning' AS meaning,
             CASE WHEN i.content->>'term' = q OR i.content->>'reading' = q THEN 0
                  WHEN i.content->>'term' LIKE pre ESCAPE '\' OR i.content->>'reading' LIKE pre ESCAPE '\' THEN 1
                  WHEN lower(i.content->>'meaning') = lower(q) THEN 1 ELSE 2 END AS rank,
             char_length(i.content->>'term') AS len, lv.position AS lv
      FROM public.items i
      JOIN public.lessons l ON l.id = i.lesson_id
      JOIN public.levels lv ON lv.code = l.level
      WHERE i.kind = 'vocab' AND (i.content->>'term' LIKE pat ESCAPE '\' OR i.content->>'reading' LIKE pat ESCAPE '\'
                                 OR i.content->>'meaning' ILIKE pat ESCAPE '\')
      ORDER BY 9, 10, 11, i.position
      LIMIT n
    ) r), '[]'::jsonb);
END;
$$;

-- ===== Ghi/đọc riêng của người học (chỉ authenticated; chủ là auth.uid()) =====

CREATE FUNCTION public.enroll_lesson(p_lesson uuid) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE added integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.lessons WHERE id = p_lesson AND status = 'published' AND owner_id IS NULL) THEN
    RAISE EXCEPTION 'LESSON_NOT_FOUND';
  END IF;
  INSERT INTO public.study_cards(user_id, item_id, due_on)
  SELECT auth.uid(), i.id, public.app_today()
  FROM public.items i WHERE i.lesson_id = p_lesson AND i.kind = 'vocab' AND i.status = 'published'
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END;
$$;

CREATE FUNCTION public.due_cards(p_limit integer DEFAULT 20) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE n integer := least(greatest(coalesce(p_limit, 20), 1), 50); total integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT count(*) INTO total FROM public.study_cards WHERE user_id = auth.uid() AND due_on <= public.app_today();
  RETURN jsonb_build_object('due_total', total, 'cards', coalesce((
    SELECT jsonb_agg(jsonb_build_object('item_id', t.item_id, 'term', t.term, 'reading', t.reading, 'meaning', t.meaning, 'box', t.box)
                     ORDER BY t.due_on, t.box, t.item_id)
    FROM (
      SELECT c.item_id, c.due_on, c.box, i.content->>'term' AS term, i.content->>'reading' AS reading, i.content->>'meaning' AS meaning
      FROM public.study_cards c JOIN public.items i ON i.id = c.item_id
      WHERE c.user_id = auth.uid() AND c.due_on <= public.app_today()
      ORDER BY c.due_on, c.box, c.item_id LIMIT n
    ) t), '[]'::jsonb));
END;
$$;

CREATE FUNCTION public.review_card(p_item uuid, p_rating text) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE c public.study_cards; nb integer; today date := public.app_today();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_rating NOT IN ('again', 'good', 'easy') THEN RAISE EXCEPTION 'INVALID_RATING'; END IF;
  SELECT * INTO c FROM public.study_cards WHERE user_id = auth.uid() AND item_id = p_item FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CARD_NOT_FOUND'; END IF;
  IF c.due_on > today THEN RAISE EXCEPTION 'CARD_NOT_DUE'; END IF;
  nb := CASE p_rating WHEN 'again' THEN 0 WHEN 'good' THEN least(c.box + 1, 6) ELSE least(c.box + 2, 6) END;
  UPDATE public.study_cards
     SET box = nb, due_on = today + public.srs_interval(nb), reps = c.reps + 1,
         lapses = c.lapses + CASE WHEN p_rating = 'again' AND c.box > 0 THEN 1 ELSE 0 END, last_reviewed_on = today
   WHERE user_id = c.user_id AND item_id = c.item_id;
  INSERT INTO public.review_log(user_id, kind, ref_id, rating, reviewed_on) VALUES (c.user_id, 'card', p_item, p_rating, today);
  RETURN jsonb_build_object('box', nb, 'due_on', today + public.srs_interval(nb));
END;
$$;

CREATE FUNCTION public.mistake_reviews(p_limit integer DEFAULT 10) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE n integer := least(greatest(coalesce(p_limit, 10), 1), 30); due integer; open_total integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT count(*) FILTER (WHERE due_on <= public.app_today()), count(*) INTO due, open_total
    FROM public.mistake_book WHERE user_id = auth.uid() AND NOT resolved;
  RETURN jsonb_build_object('due_total', due, 'open_total', open_total, 'questions', coalesce((
    SELECT jsonb_agg(jsonb_build_object('question_id', t.question_id, 'prompt', t.prompt, 'wrong_count', t.wrong_count,
      'options', coalesce((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'content', o.content) ORDER BY o.position)
                           FROM public.question_options o WHERE o.question_id = t.question_id), '[]'::jsonb))
      ORDER BY t.due_on, t.last_wrong_on DESC, t.question_id)
    FROM (
      SELECT m.question_id, m.due_on, m.last_wrong_on, m.wrong_count, q.prompt
      FROM public.mistake_book m JOIN public.questions q ON q.id = m.question_id
      WHERE m.user_id = auth.uid() AND NOT m.resolved AND m.due_on <= public.app_today()
      ORDER BY m.due_on, m.last_wrong_on DESC, m.question_id LIMIT n
    ) t), '[]'::jsonb));
END;
$$;

-- Đáp án và lời giải chỉ trả sau khi người học chọn, và chỉ cho câu nằm trong sổ của chính họ.
CREATE FUNCTION public.answer_mistake(p_question uuid, p_option uuid) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE m public.mistake_book; k public.answer_keys; ok boolean; nb integer; today date := public.app_today(); done boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO m FROM public.mistake_book WHERE user_id = auth.uid() AND question_id = p_question AND NOT resolved FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MISTAKE_NOT_FOUND'; END IF;
  IF m.due_on > today THEN RAISE EXCEPTION 'MISTAKE_NOT_DUE'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.question_options WHERE id = p_option AND question_id = p_question) THEN RAISE EXCEPTION 'INVALID_OPTION'; END IF;
  SELECT * INTO k FROM public.answer_keys WHERE question_id = p_question;
  IF NOT FOUND THEN RAISE EXCEPTION 'MISTAKE_NOT_FOUND'; END IF;
  ok := (p_option = k.correct_option_id);
  nb := CASE WHEN ok THEN least(m.box + 1, 6) ELSE 0 END;
  done := ok AND nb >= 3; -- đúng ba lần liên tiếp (hộp 1→2→3) thì rời hàng ôn
  UPDATE public.mistake_book
     SET box = nb, resolved = done, due_on = today + public.srs_interval(nb),
         wrong_count = m.wrong_count + CASE WHEN ok THEN 0 ELSE 1 END, last_wrong_on = CASE WHEN ok THEN m.last_wrong_on ELSE today END
   WHERE user_id = m.user_id AND question_id = m.question_id;
  INSERT INTO public.review_log(user_id, kind, ref_id, rating, reviewed_on)
  VALUES (m.user_id, 'mistake', p_question, CASE WHEN ok THEN 'correct' ELSE 'wrong' END, today);
  RETURN jsonb_build_object('correct', ok, 'correct_option_id', k.correct_option_id, 'explanation', k.explanation, 'resolved', done);
END;
$$;

CREATE FUNCTION public.set_daily_goal(p_goal integer) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_goal IS NULL OR p_goal < 1 OR p_goal > 200 THEN RAISE EXCEPTION 'INVALID_GOAL'; END IF;
  UPDATE public.profiles SET daily_goal = p_goal WHERE id = auth.uid();
END;
$$;

-- C5: mục tiêu ngày = số mục khác nhau đã ôn đạt (không tính "Lại") hôm nay.
-- Streak = số ngày liên tiếp có ôn tập hoặc nộp bài, tính tới hôm nay (hoặc hôm qua nếu hôm nay chưa học).
CREATE FUNCTION public.today_summary() RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE u uuid := auth.uid(); today date := public.app_today(); days date[]; d date; streak integer := 0; res jsonb;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT array_agg(x) INTO days FROM (
    SELECT reviewed_on AS x FROM public.review_log WHERE user_id = u
    UNION SELECT (submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM public.attempts WHERE user_id = u AND status = 'submitted'
  ) s;
  days := coalesce(days, ARRAY[]::date[]);
  d := CASE WHEN today = ANY (days) THEN today ELSE today - 1 END;
  WHILE d = ANY (days) LOOP streak := streak + 1; d := d - 1; END LOOP;
  SELECT jsonb_build_object(
    'display_name', p.display_name, 'goal', p.daily_goal,
    'done_today', (SELECT count(DISTINCT (kind, ref_id)) FROM public.review_log
                    WHERE user_id = u AND reviewed_on = today AND rating IN ('good', 'easy', 'correct')),
    'due_cards', (SELECT count(*) FROM public.study_cards WHERE user_id = u AND due_on <= today),
    'due_mistakes', (SELECT count(*) FROM public.mistake_book WHERE user_id = u AND NOT resolved AND due_on <= today),
    'open_mistakes', (SELECT count(*) FROM public.mistake_book WHERE user_id = u AND NOT resolved),
    'learned_total', (SELECT count(*) FROM public.study_cards WHERE user_id = u AND reps > 0),
    'streak', streak, 'studied_today', today = ANY (days))
  INTO res FROM public.profiles p WHERE p.id = u;
  RETURN res;
END;
$$;

REVOKE ALL ON FUNCTION public.list_level_overview(), public.list_lessons(text), public.get_lesson(uuid), public.search_vocab(text, integer),
  public.enroll_lesson(uuid), public.due_cards(integer), public.review_card(uuid, text), public.mistake_reviews(integer),
  public.answer_mistake(uuid, uuid), public.set_daily_goal(integer), public.today_summary(), public.app_today(), public.srs_interval(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_level_overview(), public.list_lessons(text), public.get_lesson(uuid), public.search_vocab(text, integer),
  public.app_today(), public.srs_interval(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enroll_lesson(uuid), public.due_cards(integer), public.review_card(uuid, text), public.mistake_reviews(integer),
  public.answer_mistake(uuid, uuid), public.set_daily_goal(integer), public.today_summary() TO authenticated;

COMMIT;
