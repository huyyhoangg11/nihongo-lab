BEGIN;

-- Lưu nháp đáp án khi làm bài + sửa hai điểm còn mở của review 04/11:
-- get_attempt sắp xếp câu theo snapshot; start_attempt không trả lượt cũ không có snapshot.

-- Không GRANT cột này: đọc/ghi chỉ qua RPC chủ sở hữu.
ALTER TABLE public.attempts ADD COLUMN draft_answers jsonb;

CREATE FUNCTION public.validate_attempt_answers(p_content jsonb, p_answers jsonb) RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE k text; v jsonb; q jsonb;
BEGIN
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(p_answers) LOOP
    SELECT x INTO q FROM jsonb_array_elements(p_content->'questions') x WHERE x->>'id' = k;
    IF NOT FOUND THEN RAISE EXCEPTION 'UNKNOWN_QUESTION'; END IF;
    IF v <> 'null'::jsonb AND (jsonb_typeof(v) <> 'string' OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(q->'options') o WHERE o->'id' = v
    )) THEN RAISE EXCEPTION 'INVALID_OPTION'; END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_attempt_answers(jsonb, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_attempt(p_attempt uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE a public.attempts; qs jsonb;
BEGIN
 SELECT * INTO a FROM public.attempts WHERE id = p_attempt AND user_id = auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
 IF a.content_snapshot IS NULL THEN RAISE EXCEPTION 'LEGACY_ATTEMPT'; END IF;
 SELECT jsonb_agg(CASE WHEN a.status = 'submitted' THEN q - 'status'
        ELSE q - 'status' - 'correct_option_id' - 'explanation' END ORDER BY n) INTO qs
 FROM jsonb_array_elements(a.content_snapshot->'questions') WITH ORDINALITY AS t(q, n);
 RETURN jsonb_build_object('id', a.id, 'title', a.content_snapshot->>'title', 'status', a.status,
   'questions', qs, 'answers', CASE WHEN a.status = 'submitted' THEN a.answers_snapshot ELSE a.draft_answers END,
   'correct_count', a.correct_count, 'total_count', a.total_count);
END;
$$;

CREATE FUNCTION public.save_attempt_draft(p_attempt uuid, p_answers jsonb) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE a public.attempts;
BEGIN
 SELECT * INTO a FROM public.attempts WHERE id = p_attempt AND user_id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
 IF a.status <> 'in_progress' THEN RAISE EXCEPTION 'ATTEMPT_CLOSED'; END IF;
 IF a.content_snapshot IS NULL THEN RAISE EXCEPTION 'LEGACY_ATTEMPT'; END IF;
 PERFORM public.validate_attempt_answers(a.content_snapshot, p_answers);
 UPDATE public.attempts SET draft_answers = p_answers WHERE id = a.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_attempt(p_attempt uuid, p_answers jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE a public.attempts; q jsonb; score integer := 0;
BEGIN
 SELECT * INTO a FROM public.attempts WHERE id = p_attempt AND user_id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
 IF a.status = 'submitted' THEN RETURN public.get_attempt(a.id); END IF;
 IF a.content_snapshot IS NULL THEN RAISE EXCEPTION 'LEGACY_ATTEMPT'; END IF;
 PERFORM public.validate_attempt_answers(a.content_snapshot, p_answers);
 FOR q IN SELECT * FROM jsonb_array_elements(a.content_snapshot->'questions') LOOP
   IF p_answers->>(q->>'id') = q->>'correct_option_id' THEN score := score + 1; END IF;
 END LOOP;
 UPDATE public.attempts SET status = 'submitted', submitted_at = now(), correct_count = score,
   total_count = jsonb_array_length(content_snapshot->'questions'), answers_snapshot = p_answers, draft_answers = NULL
 WHERE id = a.id;
 RETURN public.get_attempt(a.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.start_attempt(p_set uuid) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE u uuid := auth.uid(); c jsonb; a uuid; legacy boolean;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || p_set::text, 0));
 c := public.practice_content(p_set);
 SELECT id, content_snapshot IS NULL INTO a, legacy FROM public.attempts
 WHERE user_id = u AND practice_set_id = p_set AND status = 'in_progress';
 IF a IS NOT NULL THEN
   IF NOT legacy THEN RETURN a; END IF;
   -- Lượt cũ chưa có snapshot: gắn nội dung hiện tại để mở được (bản cũ không lưu lựa chọn).
   IF NOT public.content_ready(c) THEN RAISE EXCEPTION 'SET_NOT_READY'; END IF;
   UPDATE public.attempts SET content_snapshot = c WHERE id = a;
   RETURN a;
 END IF;
 IF NOT public.content_ready(c) THEN RAISE EXCEPTION 'SET_NOT_READY'; END IF;
 INSERT INTO public.attempts(user_id, practice_set_id, content_snapshot) VALUES (u, p_set, c) RETURNING id INTO a;
 RETURN a;
END;
$$;

REVOKE ALL ON FUNCTION public.save_attempt_draft(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_attempt_draft(uuid, jsonb) TO authenticated;

COMMIT;
