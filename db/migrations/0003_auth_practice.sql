BEGIN;

-- Profile luôn tồn tại, kể cả user tạo trước migration.
CREATE FUNCTION public.create_user_profile() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles(id, display_name)
  VALUES (NEW.id, coalesce(nullif(left(btrim(NEW.raw_user_meta_data->>'display_name'),100),''),'Người học'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.create_user_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_user_profile();
INSERT INTO public.profiles(id, display_name)
SELECT id, coalesce(nullif(left(btrim(raw_user_meta_data->>'display_name'), 100), ''), 'Người học')
FROM auth.users ON CONFLICT(id) DO NOTHING;
GRANT SELECT ON public.profiles TO authenticated;
CREATE POLICY profiles_read_own
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING(id=(SELECT auth.uid()));

-- Không GRANT các cột snapshot: chứa đáp án riêng tư.
ALTER TABLE public.attempts ADD COLUMN content_snapshot jsonb;
ALTER TABLE public.attempts ADD COLUMN answers_snapshot jsonb;
CREATE UNIQUE INDEX uq_open_attempt ON public.attempts(user_id, practice_set_id) WHERE status='in_progress';
GRANT SELECT(id, user_id, practice_set_id, status, started_at, submitted_at, correct_count, total_count)
ON public.attempts TO authenticated;
CREATE POLICY attempts_read_own
    ON public.attempts
    FOR SELECT
    TO authenticated
    USING(user_id=(SELECT auth.uid()));

-- Một SELECT lấy snapshot nhất quán. Hàm nội bộ không có quyền gọi từ web.
CREATE FUNCTION public.practice_content(p_set uuid) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path=''
AS $$
 SELECT jsonb_build_object('title',s.title,'questions',coalesce((
   SELECT jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'status',q.status,
     'correct_option_id',k.correct_option_id,'explanation',k.explanation,
     'options',coalesce((SELECT jsonb_agg(jsonb_build_object('id',o.id,'content',o.content) ORDER BY o.position)
                FROM public.question_options o WHERE o.question_id=q.id),'[]'::jsonb)) ORDER BY sq.position)
   FROM public.practice_set_questions sq JOIN public.questions q ON q.id=sq.question_id
   LEFT JOIN public.answer_keys k ON k.question_id=q.id WHERE sq.practice_set_id=s.id
 ),'[]'::jsonb)) FROM public.practice_sets s WHERE s.id=p_set AND s.status='published' AND s.level='N3';
$$;
CREATE FUNCTION public.content_ready(c jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE
SET search_path=''
AS $$
 SELECT c IS NOT NULL AND jsonb_array_length(c->'questions') BETWEEN 1 AND 100
 AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(c->'questions') q
 WHERE q->>'status'<>'published' OR q->>'correct_option_id' IS NULL
 OR coalesce(btrim(q->>'explanation'),'')='' OR coalesce(jsonb_array_length(q->'options'),0)<>4);
$$;
REVOKE ALL ON FUNCTION public.practice_content(uuid), public.content_ready(jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.list_practice_sets() RETURNS TABLE(id uuid, title text, description text, level text, status text, question_count integer, ready boolean)
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path=''
AS $$
 SELECT s.id,s.title,s.description,s.level,s.status,
 jsonb_array_length(c.content->'questions'),public.content_ready(c.content)
 FROM public.practice_sets s CROSS JOIN LATERAL (SELECT public.practice_content(s.id) AS content) c
 WHERE s.status='published' AND s.level='N3' ORDER BY s.title;
$$;
REVOKE ALL ON FUNCTION public.list_practice_sets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_practice_sets() TO anon, authenticated;

CREATE FUNCTION public.start_attempt(p_set uuid) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE u uuid:=auth.uid(); c jsonb; a uuid;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 -- Cùng user/set chỉ có một lượt đang làm; khóa cả khi hai tab bắt đầu đồng thời.
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || p_set::text,0));
 SELECT id INTO a FROM public.attempts WHERE user_id=u AND practice_set_id=p_set AND status='in_progress';
 IF a IS NOT NULL THEN RETURN a; END IF;
 c:=public.practice_content(p_set);
 IF NOT public.content_ready(c) THEN RAISE EXCEPTION 'SET_NOT_READY'; END IF;
 INSERT INTO public.attempts(user_id,practice_set_id,content_snapshot) VALUES(u,p_set,c) RETURNING id INTO a;
 RETURN a;
END;
$$;

CREATE FUNCTION public.get_attempt(p_attempt uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE a public.attempts; qs jsonb;
BEGIN
 SELECT * INTO a FROM public.attempts WHERE id=p_attempt AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
 IF a.content_snapshot IS NULL THEN RAISE EXCEPTION 'LEGACY_ATTEMPT'; END IF;
 SELECT jsonb_agg(CASE WHEN a.status='submitted' THEN q-'status'
 ELSE q-'status'-'correct_option_id'-'explanation' END) INTO qs
 FROM jsonb_array_elements(a.content_snapshot->'questions') q;
 RETURN jsonb_build_object('id',a.id,'title',a.content_snapshot->>'title','status',a.status,
 'questions',qs,'answers',a.answers_snapshot,'correct_count',a.correct_count,'total_count',a.total_count);
END;
$$;

CREATE FUNCTION public.submit_attempt(p_attempt uuid, p_answers jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=''
AS $$
DECLARE a public.attempts; q jsonb; k text; v jsonb; score integer:=0;
BEGIN
 SELECT * INTO a FROM public.attempts WHERE id=p_attempt AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
 IF a.status='submitted' THEN RETURN public.get_attempt(a.id); END IF;
 IF a.content_snapshot IS NULL THEN RAISE EXCEPTION 'LEGACY_ATTEMPT'; END IF;
 IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(p_answers) LOOP
   SELECT x INTO q FROM jsonb_array_elements(a.content_snapshot->'questions') x WHERE x->>'id'=k;
   IF NOT FOUND THEN RAISE EXCEPTION 'UNKNOWN_QUESTION'; END IF;
   IF v<>'null'::jsonb AND (jsonb_typeof(v)<>'string' OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(q->'options') o WHERE o->'id'=v
   )) THEN RAISE EXCEPTION 'INVALID_OPTION'; END IF;
 END LOOP;
 FOR q IN SELECT * FROM jsonb_array_elements(a.content_snapshot->'questions') LOOP
   IF p_answers->>(q->>'id')=q->>'correct_option_id' THEN score:=score+1; END IF;
 END LOOP;
 UPDATE public.attempts SET status='submitted',submitted_at=now(),correct_count=score,
 total_count=jsonb_array_length(content_snapshot->'questions'),answers_snapshot=p_answers WHERE id=a.id;
 RETURN public.get_attempt(a.id);
END;
$$;
REVOKE ALL ON FUNCTION public.start_attempt(uuid), public.get_attempt(uuid), public.submit_attempt(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_attempt(uuid), public.get_attempt(uuid), public.submit_attempt(uuid, jsonb) TO authenticated;
-- Không cấp INSERT/UPDATE/DELETE attempts hoặc quyền đọc answer_keys.
-- attempt_answers giữ cho dữ liệu cũ; luồng snapshot mới không ghi bảng này.
COMMIT;
