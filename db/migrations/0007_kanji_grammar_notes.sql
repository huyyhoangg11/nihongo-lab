BEGIN;

-- Phiên D: Kanji (nét viết, tra cứu), ngữ pháp, ghi chú riêng, tiến độ.
-- Không sửa migration cũ: các RPC đọc bài được CREATE OR REPLACE với cùng chữ ký (quyền EXECUTE giữ nguyên).
-- Mục học kind = vocab | kanji | grammar dùng chung thẻ SRS (study_cards) và checklist bài.

-- ===== D1: nét viết KanjiVG =====
CREATE TABLE public.kanji_strokes (
    character TEXT PRIMARY KEY CHECK (char_length(character) = 1),
    -- Mảng chuỗi thuộc tính d của từng nét, theo thứ tự viết.
    paths JSONB NOT NULL CHECK (jsonb_typeof(paths) = 'array' AND jsonb_array_length(paths) BETWEEN 1 AND 40),
    source TEXT NOT NULL CHECK (btrim(source) <> ''),
    license TEXT NOT NULL CHECK (btrim(license) <> '')
);
ALTER TABLE public.kanji_strokes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kanji_strokes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.kanji_strokes TO anon, authenticated;
CREATE POLICY kanji_strokes_read_all ON public.kanji_strokes FOR SELECT TO anon, authenticated USING (true);

-- ===== D4: ghi chú riêng của người học =====
CREATE TABLE public.item_notes (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item_id)
);
CREATE INDEX idx_item_notes_item ON public.item_notes(item_id);
ALTER TABLE public.item_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.item_notes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.item_notes TO authenticated;
CREATE POLICY item_notes_read_own ON public.item_notes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- ===== Hàm trợ giúp hiển thị =====
CREATE FUNCTION public.item_term(p_content jsonb) RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$ SELECT coalesce(p_content->>'term', p_content->>'character', p_content->>'pattern') $$;

-- Cách đọc: từ vựng = kana; Kanji = âm On ・ âm Kun; ngữ pháp không có.
CREATE FUNCTION public.item_reading(p_kind text, p_content jsonb) RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE p_kind
    WHEN 'vocab' THEN p_content->>'reading'
    WHEN 'kanji' THEN nullif(concat_ws(' ・ ',
      (SELECT string_agg(x, '、') FROM jsonb_array_elements_text(coalesce(p_content->'on', '[]'::jsonb)) x),
      (SELECT string_agg(x, '、') FROM jsonb_array_elements_text(coalesce(p_content->'kun', '[]'::jsonb)) x)), '')
    ELSE NULL END
$$;

-- ===== Đọc nội dung học (anon + authenticated), mở rộng cho Kanji/ngữ pháp =====
CREATE OR REPLACE FUNCTION public.list_level_overview() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('level', t.code, 'title', t.title, 'lesson_count', t.lessons,
           'vocab_count', t.vocab, 'kanji_count', t.kanji, 'grammar_count', t.grammar, 'learned_count', t.learned) ORDER BY t.position), '[]'::jsonb)
  FROM (
    SELECT v.code, v.title, v.position,
           (SELECT count(*) FROM public.lessons l WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL)::int AS lessons,
           (SELECT count(*) FROM public.items i JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.kind = 'vocab' AND i.status = 'published')::int AS vocab,
           (SELECT count(*) FROM public.items i JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.kind = 'kanji' AND i.status = 'published')::int AS kanji,
           (SELECT count(*) FROM public.items i JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.kind = 'grammar' AND i.status = 'published')::int AS grammar,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id JOIN public.lessons l ON l.id = i.lesson_id
             WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.status = 'published' AND c.reps > 0 AND c.user_id = (SELECT auth.uid()))::int AS learned
    FROM public.levels v
  ) t
$$;

CREATE OR REPLACE FUNCTION public.list_lessons(p_level text) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.position), '[]'::jsonb)
  FROM (
    SELECT l.id, l.position, l.title, l.description, l.practice_set_id,
           (SELECT i.kind FROM public.items i WHERE i.lesson_id = l.id AND i.kind <> 'question' AND i.status = 'published' ORDER BY i.position LIMIT 1) AS kind,
           (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind <> 'question' AND i.status = 'published')::int AS item_count,
           (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind = 'question' AND i.status = 'published')::int AS question_count,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id
             WHERE i.lesson_id = l.id AND c.user_id = (SELECT auth.uid()))::int AS enrolled_count,
           (SELECT count(*) FROM public.study_cards c JOIN public.items i ON i.id = c.item_id
             WHERE i.lesson_id = l.id AND c.reps > 0 AND c.user_id = (SELECT auth.uid()))::int AS learned_count
    FROM public.lessons l
    WHERE l.level = p_level AND l.status = 'published' AND l.owner_id IS NULL
  ) t
$$;

-- Mục trả về giữ khóa term/reading/meaning cho mọi loại; Kanji/ngữ pháp kèm content đầy đủ (âm, nét, ví dụ).
CREATE OR REPLACE FUNCTION public.get_lesson(p_lesson uuid) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', l.id, 'level', l.level, 'title', l.title, 'description', l.description,
    'source', l.source, 'license', l.license, 'practice_set_id', l.practice_set_id,
    'question_count', (SELECT count(*) FROM public.items i WHERE i.lesson_id = l.id AND i.kind = 'question' AND i.status = 'published'),
    'kind', (SELECT i.kind FROM public.items i WHERE i.lesson_id = l.id AND i.kind <> 'question' AND i.status = 'published' ORDER BY i.position LIMIT 1),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'term', public.item_term(i.content),
               'reading', public.item_reading(i.kind, i.content), 'meaning', i.content->>'meaning',
               'content', CASE WHEN i.kind = 'vocab' THEN NULL ELSE i.content END,
               'enrolled', c.item_id IS NOT NULL, 'learned', coalesce(c.reps, 0) > 0,
               'box', c.box, 'due_on', c.due_on, 'note', n.body) ORDER BY i.position)
      FROM public.items i
      LEFT JOIN public.study_cards c ON c.item_id = i.id AND c.user_id = (SELECT auth.uid())
      LEFT JOIN public.item_notes n ON n.item_id = i.id AND n.user_id = (SELECT auth.uid())
      WHERE i.lesson_id = l.id AND i.kind <> 'question' AND i.status = 'published'), '[]'::jsonb))
  FROM public.lessons l
  WHERE l.id = p_lesson AND l.status = 'published' AND l.owner_id IS NULL
$$;

-- D2: chi tiết một chữ Kanji (nghĩa, âm, số nét, nét viết, tiến độ và ghi chú của người học).
CREATE FUNCTION public.get_kanji(p_character text) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'item_id', i.id, 'character', i.content->>'character', 'meaning', i.content->>'meaning',
    'on', coalesce(i.content->'on', '[]'::jsonb), 'kun', coalesce(i.content->'kun', '[]'::jsonb),
    'strokes', (i.content->>'strokes')::int, 'grade', (i.content->>'grade')::int,
    'level', l.level, 'lesson_id', l.id, 'lesson_title', l.title, 'source', i.source, 'license', i.license,
    'paths', coalesce(s.paths, '[]'::jsonb), 'stroke_source', s.source, 'stroke_license', s.license,
    'enrolled', c.item_id IS NOT NULL, 'learned', coalesce(c.reps, 0) > 0, 'note', n.body)
  FROM public.items i
  JOIN public.lessons l ON l.id = i.lesson_id
  LEFT JOIN public.kanji_strokes s ON s.character = i.content->>'character'
  LEFT JOIN public.study_cards c ON c.item_id = i.id AND c.user_id = (SELECT auth.uid())
  LEFT JOIN public.item_notes n ON n.item_id = i.id AND n.user_id = (SELECT auth.uid())
  WHERE i.kind = 'kanji' AND i.status = 'published' AND l.status = 'published' AND l.owner_id IS NULL
    AND i.content->>'character' = p_character
  ORDER BY l.position
  LIMIT 1
$$;

-- D2: tra Kanji theo chữ, nghĩa (tiếng Anh) hoặc cách đọc (kana; hiragana khớp cả âm On katakana).
CREATE FUNCTION public.search_kanji(p_query text, p_limit integer DEFAULT 20) RETURNS jsonb
LANGUAGE plpgsql STABLE
SET search_path = ''
AS $$
DECLARE
  q text := btrim(coalesce(p_query, ''));
  n integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  pat text; kpat text;
BEGIN
  IF char_length(q) < 1 OR char_length(q) > 60 THEN RETURN '[]'::jsonb; END IF;
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  kpat := translate(pat, 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ',
                          'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ');
  RETURN coalesce((
    SELECT jsonb_agg(row_to_json(r)::jsonb ORDER BY r.rank, r.lv, r.lpos, r.position)
    FROM (
      SELECT i.id AS item_id, l.id AS lesson_id, l.level, i.position, lv.position AS lv, l.position AS lpos,
             i.content->>'character' AS character, i.content->>'meaning' AS meaning,
             public.item_reading('kanji', i.content) AS reading, (i.content->>'strokes')::int AS strokes,
             CASE WHEN strpos(q, i.content->>'character') > 0 THEN 0
                  WHEN lower(i.content->>'meaning') = lower(q) THEN 1 ELSE 2 END AS rank
      FROM public.items i
      JOIN public.lessons l ON l.id = i.lesson_id
      JOIN public.levels lv ON lv.code = l.level
      WHERE i.kind = 'kanji' AND i.status = 'published' AND l.status = 'published' AND l.owner_id IS NULL
        AND (strpos(q, i.content->>'character') > 0
             OR i.content->>'meaning' ILIKE pat ESCAPE '\'
             OR coalesce(i.content->>'on', '') LIKE kpat ESCAPE '\'
             OR replace(replace(coalesce(i.content->>'kun', ''), '.', ''), '-', '') LIKE pat ESCAPE '\')
      ORDER BY rank, lv.position, l.position, i.position
      LIMIT n
    ) r), '[]'::jsonb);
END;
$$;

-- ===== Ghi/đọc riêng của người học =====

-- Thêm cả bài (từ vựng, Kanji, ngữ pháp) vào hàng ôn.
CREATE OR REPLACE FUNCTION public.enroll_lesson(p_lesson uuid) RETURNS integer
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
  FROM public.items i WHERE i.lesson_id = p_lesson AND i.kind IN ('vocab', 'kanji', 'grammar') AND i.status = 'published'
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END;
$$;

CREATE OR REPLACE FUNCTION public.due_cards(p_limit integer DEFAULT 20) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE n integer := least(greatest(coalesce(p_limit, 20), 1), 50); total integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT count(*) INTO total FROM public.study_cards WHERE user_id = auth.uid() AND due_on <= public.app_today();
  RETURN jsonb_build_object('due_total', total, 'cards', coalesce((
    SELECT jsonb_agg(jsonb_build_object('item_id', t.item_id, 'kind', t.kind, 'term', t.term, 'reading', t.reading,
                                        'meaning', t.meaning, 'box', t.box, 'note', t.note)
                     ORDER BY t.due_on, t.box, t.item_id)
    FROM (
      SELECT c.item_id, c.due_on, c.box, i.kind, public.item_term(i.content) AS term,
             public.item_reading(i.kind, i.content) AS reading, i.content->>'meaning' AS meaning, nt.body AS note
      FROM public.study_cards c
      JOIN public.items i ON i.id = c.item_id
      LEFT JOIN public.item_notes nt ON nt.item_id = c.item_id AND nt.user_id = c.user_id
      WHERE c.user_id = auth.uid() AND c.due_on <= public.app_today()
      ORDER BY c.due_on, c.box, c.item_id LIMIT n
    ) t), '[]'::jsonb));
END;
$$;

-- Lưu ghi chú; nội dung rỗng nghĩa là xóa. Chỉ ghi chú được cho mục đã xuất bản trong bài chung.
CREATE FUNCTION public.save_item_note(p_item uuid, p_body text) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE b text := btrim(coalesce(p_body, ''));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF char_length(b) > 2000 THEN RAISE EXCEPTION 'NOTE_TOO_LONG'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.items i JOIN public.lessons l ON l.id = i.lesson_id
                  WHERE i.id = p_item AND i.kind <> 'question' AND i.status = 'published' AND l.status = 'published' AND l.owner_id IS NULL) THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;
  IF b = '' THEN
    DELETE FROM public.item_notes WHERE user_id = auth.uid() AND item_id = p_item;
  ELSE
    INSERT INTO public.item_notes(user_id, item_id, body) VALUES (auth.uid(), p_item, b)
    ON CONFLICT (user_id, item_id) DO UPDATE SET body = EXCLUDED.body, updated_at = now();
  END IF;
END;
$$;

-- D5: tiến độ theo cấp độ × loại mục (đã thêm / đã học / thuộc sâu) và độ chính xác luyện đề theo chủ đề.
CREATE FUNCTION public.progress_overview() RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  RETURN jsonb_build_object(
    'levels', coalesce((
      SELECT jsonb_agg(jsonb_build_object('level', v.code, 'title', v.title, 'kind', k.kind,
               'total', s.total, 'enrolled', s.enrolled, 'learned', s.learned, 'mastered', s.mastered)
               ORDER BY v.position, k.ord)
      FROM public.levels v
      CROSS JOIN (VALUES ('vocab', 1), ('kanji', 2), ('grammar', 3)) AS k(kind, ord)
      CROSS JOIN LATERAL (
        SELECT count(*)::int AS total,
               count(c.item_id)::int AS enrolled,
               count(*) FILTER (WHERE c.reps > 0)::int AS learned,
               count(*) FILTER (WHERE c.box >= 4)::int AS mastered
        FROM public.items i
        JOIN public.lessons l ON l.id = i.lesson_id
        LEFT JOIN public.study_cards c ON c.item_id = i.id AND c.user_id = u
        WHERE l.level = v.code AND l.status = 'published' AND l.owner_id IS NULL AND i.status = 'published' AND i.kind = k.kind
      ) s), '[]'::jsonb),
    'skills', coalesce((
      SELECT jsonb_agg(jsonb_build_object('skill', t.skill, 'answered', t.answered, 'correct', t.correct) ORDER BY t.skill)
      FROM (
        SELECT q.skill, count(*)::int AS answered,
               count(*) FILTER (WHERE a.answers_snapshot->>(x->>'id') = x->>'correct_option_id')::int AS correct
        FROM public.attempts a
        CROSS JOIN LATERAL jsonb_array_elements(a.content_snapshot->'questions') x
        JOIN public.questions q ON q.id = (x->>'id')::uuid
        WHERE a.user_id = u AND a.status = 'submitted' AND a.answers_snapshot->>(x->>'id') IS NOT NULL
        GROUP BY q.skill
      ) t), '[]'::jsonb));
END;
$$;

REVOKE ALL ON FUNCTION public.item_term(jsonb), public.item_reading(text, jsonb), public.get_kanji(text), public.search_kanji(text, integer),
  public.save_item_note(uuid, text), public.progress_overview() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.item_term(jsonb), public.item_reading(text, jsonb), public.get_kanji(text), public.search_kanji(text, integer)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_item_note(uuid, text), public.progress_overview() TO authenticated;

COMMIT;
