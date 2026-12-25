BEGIN;

-- Phiên F/H: bộ đề riêng tư (OCR/AI), chia sẻ bằng link, đóng góp công khai có kiểm duyệt.
-- Nguyên tắc: web không ghi trực tiếp; mọi thay đổi qua RPC SECURITY DEFINER có kiểm tra chủ sở hữu.

ALTER TABLE public.profiles ADD COLUMN is_moderator BOOLEAN NOT NULL DEFAULT false;
REVOKE UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;

ALTER TABLE public.practice_sets
    ADD COLUMN owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    ADD COLUMN source TEXT NOT NULL DEFAULT 'original' CHECK (source IN ('original', 'ocr', 'ai')),
    ADD COLUMN link_shared BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    ADD COLUMN moderation TEXT NOT NULL DEFAULT 'none' CHECK (moderation IN ('none', 'pending', 'approved', 'rejected', 'removed')),
    ADD COLUMN moderation_note TEXT NOT NULL DEFAULT '' CHECK (char_length(moderation_note) <= 500),
    -- Bộ chung của dự án không có owner; bộ của người dùng luôn có owner, mặc định riêng tư.
    ADD CONSTRAINT ck_set_owner_visibility CHECK (owner_id IS NOT NULL OR (visibility = 'public' AND moderation = 'none' AND NOT link_shared)),
    ADD CONSTRAINT ck_set_public_approved CHECK (owner_id IS NULL OR visibility = 'private' OR moderation = 'approved');
CREATE INDEX idx_practice_sets_owner ON public.practice_sets(owner_id, created_at DESC) WHERE owner_id IS NOT NULL;
CREATE INDEX idx_practice_sets_moderation ON public.practice_sets(moderation) WHERE moderation = 'pending';

-- Bảng bộ bài chỉ đọc trực tiếp được các bộ chung; bộ của người dùng đi qua RPC.
DROP POLICY practice_sets_read_published ON public.practice_sets;
CREATE POLICY practice_sets_read_published ON public.practice_sets FOR SELECT TO anon, authenticated
    USING (status = 'published' AND owner_id IS NULL);
CREATE POLICY practice_sets_read_own ON public.practice_sets FOR SELECT TO authenticated
    USING (owner_id = (SELECT auth.uid()));

CREATE TABLE public.set_reports (
    set_id UUID NOT NULL REFERENCES public.practice_sets(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (set_id, user_id)
);
ALTER TABLE public.set_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.set_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.set_reports TO authenticated;
CREATE POLICY set_reports_read_own ON public.set_reports FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Quyền xem/làm bộ: bộ chung N3, chủ sở hữu, bộ chia sẻ bằng link, bộ đã được duyệt công khai (và không bị gỡ).
CREATE FUNCTION public.can_access_set(s public.practice_sets) RETURNS boolean
LANGUAGE sql STABLE
SET search_path = ''
AS $$
 SELECT s.status = 'published' AND (
   (s.owner_id IS NULL AND s.level = 'N3')
   OR s.owner_id = auth.uid()
   OR (s.owner_id IS NOT NULL AND s.link_shared AND s.moderation NOT IN ('removed'))
   OR (s.owner_id IS NOT NULL AND s.visibility = 'public' AND s.moderation = 'approved'));
$$;
REVOKE ALL ON FUNCTION public.can_access_set(public.practice_sets) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.practice_content(p_set uuid) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT jsonb_build_object('title',s.title,'questions',coalesce((
   SELECT jsonb_agg(jsonb_build_object('id',q.id,'prompt',q.prompt,'status',q.status,
     'correct_option_id',k.correct_option_id,'explanation',k.explanation,
     'options',coalesce((SELECT jsonb_agg(jsonb_build_object('id',o.id,'content',o.content) ORDER BY o.position)
                FROM public.question_options o WHERE o.question_id=q.id),'[]'::jsonb)) ORDER BY sq.position)
   FROM public.practice_set_questions sq JOIN public.questions q ON q.id=sq.question_id
   LEFT JOIN public.answer_keys k ON k.question_id=q.id WHERE sq.practice_set_id=s.id
 ),'[]'::jsonb)) FROM public.practice_sets s WHERE s.id=p_set AND public.can_access_set(s);
$$;

-- Danh sách trang chủ chỉ gồm bộ chung của dự án.
CREATE OR REPLACE FUNCTION public.list_practice_sets() RETURNS TABLE(id uuid, title text, description text, level text, status text, question_count integer, ready boolean)
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT s.id,s.title,s.description,s.level,s.status,
 jsonb_array_length(c.content->'questions'),public.content_ready(c.content)
 FROM public.practice_sets s CROSS JOIN LATERAL (SELECT public.practice_content(s.id) AS content) c
 WHERE s.status='published' AND s.level='N3' AND s.owner_id IS NULL ORDER BY s.title;
$$;

-- Đồng bộ bài học chỉ áp dụng cho bộ chung.
CREATE OR REPLACE FUNCTION public.sync_lessons_from_practice_sets() RETURNS integer
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE added integer;
BEGIN
  INSERT INTO public.lessons(level, title, description, position, status, source, license, practice_set_id)
  SELECT s.level, s.title, s.description,
         (SELECT coalesce(max(l.position), 0) FROM public.lessons l WHERE l.level = s.level AND l.owner_id IS NULL)
           + row_number() OVER (PARTITION BY s.level ORDER BY s.created_at, s.id),
         CASE WHEN s.status = 'published' AND NOT EXISTS (SELECT 1 FROM public.practice_set_questions x WHERE x.practice_set_id = s.id)
              THEN 'draft' ELSE s.status END,
         'Nihongo Lab tự biên soạn', 'original', s.id
  FROM public.practice_sets s
  WHERE s.owner_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.practice_set_id = s.id)
  ORDER BY s.level, s.created_at, s.id;
  GET DIAGNOSTICS added = ROW_COUNT;

  INSERT INTO public.items(lesson_id, kind, position, status, question_id, source, license)
  SELECT l.id, 'question', sq.position, q.status, q.id, 'Nihongo Lab tự biên soạn', 'original'
  FROM public.lessons l
  JOIN public.practice_set_questions sq ON sq.practice_set_id = l.practice_set_id
  JOIN public.questions q ON q.id = sq.question_id
  ON CONFLICT DO NOTHING;
  RETURN added;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_lessons_from_practice_sets() FROM PUBLIC, anon, authenticated;

-- ===== Bản nháp: thêm nguồn (ai | ocr) và cho sửa nội dung =====
ALTER TABLE public.ai_drafts ADD COLUMN source TEXT NOT NULL DEFAULT 'ai' CHECK (source IN ('ai', 'ocr'));

-- Kiểm tra cấu trúc câu hỏi nháp: dùng chung cho cập nhật và tạo bộ đề.
CREATE FUNCTION public.valid_draft_questions(p jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
 SELECT jsonb_typeof(p) = 'array' AND jsonb_array_length(p) BETWEEN 1 AND 10 AND pg_column_size(p) <= 20000
 AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p) q WHERE
   jsonb_typeof(q) <> 'object'
   OR jsonb_typeof(q->'prompt') IS DISTINCT FROM 'string' OR char_length(btrim(q->>'prompt')) NOT BETWEEN 1 AND 300
   OR jsonb_typeof(q->'explanation') IS DISTINCT FROM 'string' OR char_length(btrim(q->>'explanation')) NOT BETWEEN 1 AND 600
   OR jsonb_typeof(q->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(q->'options') <> 4
   OR EXISTS (SELECT 1 FROM jsonb_array_elements(q->'options') o WHERE jsonb_typeof(o) <> 'string' OR char_length(btrim(o #>> '{}')) NOT BETWEEN 1 AND 80)
   OR (SELECT count(DISTINCT btrim(o #>> '{}')) FROM jsonb_array_elements(q->'options') o) <> 4
   OR jsonb_typeof(q->'correct_index') IS DISTINCT FROM 'number' OR (q->>'correct_index') NOT IN ('0', '1', '2', '3'));
$$;

CREATE OR REPLACE FUNCTION public.save_ai_draft(p_level TEXT, p_topic TEXT, p_questions jsonb, p_source TEXT DEFAULT 'ai') RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE new_id UUID;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF p_source NOT IN ('ai', 'ocr') THEN RAISE EXCEPTION 'INVALID_SOURCE'; END IF;
 IF NOT public.valid_draft_questions(p_questions) THEN RAISE EXCEPTION 'INVALID_QUESTIONS'; END IF;
 IF (SELECT count(*) FROM public.ai_drafts WHERE user_id = auth.uid()) >= 20 THEN RAISE EXCEPTION 'TOO_MANY_DRAFTS'; END IF;
 INSERT INTO public.ai_drafts (user_id, level, topic, questions, source) VALUES (auth.uid(), p_level, p_topic, p_questions, p_source) RETURNING id INTO new_id;
 RETURN new_id;
END;
$$;
-- Bản 3 tham số của 0008 không còn dùng.
DROP FUNCTION public.save_ai_draft(TEXT, TEXT, jsonb);

CREATE OR REPLACE FUNCTION public.list_ai_drafts() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'level', level, 'topic', topic, 'source', source, 'questions', questions, 'created_at', created_at) ORDER BY created_at DESC), '[]'::jsonb)
 FROM public.ai_drafts WHERE user_id = auth.uid();
$$;

CREATE FUNCTION public.get_ai_draft(p_id UUID) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT jsonb_build_object('id', id, 'level', level, 'topic', topic, 'source', source, 'questions', questions, 'created_at', created_at)
 FROM public.ai_drafts WHERE id = p_id AND user_id = auth.uid();
$$;

CREATE FUNCTION public.update_ai_draft(p_id UUID, p_topic TEXT, p_level TEXT, p_questions jsonb) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF NOT public.valid_draft_questions(p_questions) THEN RAISE EXCEPTION 'INVALID_QUESTIONS'; END IF;
 UPDATE public.ai_drafts SET topic = p_topic, level = p_level, questions = p_questions WHERE id = p_id AND user_id = auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'DRAFT_NOT_FOUND'; END IF;
END;
$$;

-- ===== F5: biến bản nháp thành bộ đề riêng tư (draft bị xóa sau khi chuyển) =====
CREATE FUNCTION public.create_private_set(p_draft UUID, p_title TEXT) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE d public.ai_drafts; set_id UUID; q jsonb; qid UUID; oid UUID; i INTEGER := 0; o jsonb; correct UUID; pos INTEGER;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF p_title IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'INVALID_TITLE'; END IF;
 SELECT * INTO d FROM public.ai_drafts WHERE id = p_draft AND user_id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'DRAFT_NOT_FOUND'; END IF;
 IF NOT public.valid_draft_questions(d.questions) THEN RAISE EXCEPTION 'INVALID_QUESTIONS'; END IF;
 IF (SELECT count(*) FROM public.practice_sets WHERE owner_id = auth.uid() AND status <> 'archived') >= 50 THEN RAISE EXCEPTION 'TOO_MANY_SETS'; END IF;
 INSERT INTO public.practice_sets (title, description, level, status, owner_id, source, visibility)
 VALUES (btrim(p_title), CASE d.source WHEN 'ocr' THEN 'Tạo từ ảnh đề (OCR), riêng tư.' ELSE 'Do AI soạn, riêng tư.' END, d.level, 'published', auth.uid(), d.source, 'private')
 RETURNING id INTO set_id;
 FOR q IN SELECT * FROM jsonb_array_elements(d.questions) LOOP
   i := i + 1;
   INSERT INTO public.questions (prompt, level, status, source_note) VALUES (btrim(q->>'prompt'), d.level, 'published', d.source) RETURNING id INTO qid;
   pos := 0;
   FOR o IN SELECT * FROM jsonb_array_elements(q->'options') LOOP
     pos := pos + 1;
     INSERT INTO public.question_options (question_id, content, position) VALUES (qid, btrim(o #>> '{}'), pos) RETURNING id INTO oid;
     IF pos - 1 = (q->>'correct_index')::int THEN correct := oid; END IF;
   END LOOP;
   INSERT INTO public.answer_keys (question_id, correct_option_id, explanation) VALUES (qid, correct, btrim(q->>'explanation'));
   INSERT INTO public.practice_set_questions (practice_set_id, question_id, position) VALUES (set_id, qid, i);
 END LOOP;
 DELETE FROM public.ai_drafts WHERE id = d.id;
 RETURN set_id;
END;
$$;

-- ===== Bộ của tôi, chia sẻ link =====
CREATE FUNCTION public.list_my_sets() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'level', s.level, 'source', s.source, 'link_shared', s.link_shared,
   'visibility', s.visibility, 'moderation', s.moderation, 'moderation_note', s.moderation_note, 'created_at', s.created_at,
   'question_count', (SELECT count(*) FROM public.practice_set_questions x WHERE x.practice_set_id = s.id)) ORDER BY s.created_at DESC), '[]'::jsonb)
 FROM public.practice_sets s WHERE s.owner_id = auth.uid() AND s.status = 'published';
$$;

CREATE FUNCTION public.archive_my_set(p_set UUID) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 -- Lượt làm cũ giữ snapshot; chỉ ẩn bộ đề và rút khỏi công khai/chia sẻ.
 UPDATE public.practice_sets SET status = 'archived', link_shared = false, visibility = 'private',
   moderation = CASE WHEN moderation = 'pending' THEN 'none' ELSE moderation END
 WHERE id = p_set AND owner_id = auth.uid() AND status = 'published';
 IF NOT FOUND THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
END;
$$;

CREATE FUNCTION public.set_link_sharing(p_set UUID, p_on BOOLEAN) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 UPDATE public.practice_sets SET link_shared = p_on WHERE id = p_set AND owner_id = auth.uid() AND status = 'published' AND moderation <> 'removed';
 IF NOT FOUND THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
END;
$$;

-- Thông tin một bộ để hiện trang /sets/[id]: chủ sở hữu, bộ chia sẻ link hoặc bộ đã duyệt.
CREATE FUNCTION public.get_set_info(p_set UUID) RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT jsonb_build_object('id', s.id, 'title', s.title, 'level', s.level, 'source', s.source, 'is_owner', s.owner_id = auth.uid(),
   'public', s.visibility = 'public' AND s.moderation = 'approved', 'question_count', (SELECT count(*) FROM public.practice_set_questions x WHERE x.practice_set_id = s.id),
   'reported', EXISTS (SELECT 1 FROM public.set_reports r WHERE r.set_id = s.id AND r.user_id = auth.uid()))
 FROM public.practice_sets s WHERE s.id = p_set AND s.owner_id IS NOT NULL AND public.can_access_set(s) AND auth.uid() IS NOT NULL;
$$;

-- ===== H1: đóng góp công khai =====
-- Mở khóa: đã nộp đủ 3 lượt làm (tránh tài khoản mới/ẩn danh đăng ngay).
CREATE FUNCTION public.my_trust() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT jsonb_build_object('submitted_attempts', n, 'required', 3, 'unlocked', n >= 3 AND NOT coalesce(anon, false), 'is_moderator', p.is_moderator)
 FROM public.profiles p
 CROSS JOIN LATERAL (SELECT count(*)::int AS n FROM public.attempts a WHERE a.user_id = p.id AND a.status = 'submitted') c
 CROSS JOIN LATERAL (SELECT u.is_anonymous AS anon FROM auth.users u WHERE u.id = p.id) au
 WHERE p.id = auth.uid();
$$;

CREATE FUNCTION public.submit_for_review(p_set UUID) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE s public.practice_sets;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF NOT coalesce((public.my_trust()->>'unlocked')::boolean, false) THEN RAISE EXCEPTION 'TRUST_TOO_LOW'; END IF;
 SELECT * INTO s FROM public.practice_sets WHERE id = p_set AND owner_id = auth.uid() AND status = 'published' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
 IF s.moderation IN ('pending', 'approved', 'removed') THEN RAISE EXCEPTION 'INVALID_STATE'; END IF;
 UPDATE public.practice_sets SET moderation = 'pending', moderation_note = '' WHERE id = s.id;
END;
$$;

CREATE FUNCTION public.list_community_sets() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'level', s.level, 'source', s.source,
   'question_count', (SELECT count(*) FROM public.practice_set_questions x WHERE x.practice_set_id = s.id)) ORDER BY s.created_at DESC), '[]'::jsonb)
 FROM public.practice_sets s
 WHERE s.owner_id IS NOT NULL AND s.status = 'published' AND s.visibility = 'public' AND s.moderation = 'approved';
$$;

CREATE FUNCTION public.list_pending_sets() RETURNS jsonb
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_moderator) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'level', s.level, 'source', s.source,
   'reports', (SELECT count(*) FROM public.set_reports r WHERE r.set_id = s.id),
   'questions', (SELECT jsonb_agg(jsonb_build_object('prompt', q.prompt, 'options', (SELECT jsonb_agg(o.content ORDER BY o.position) FROM public.question_options o WHERE o.question_id = q.id),
        'correct', (SELECT o.content FROM public.question_options o WHERE o.id = k.correct_option_id), 'explanation', k.explanation) ORDER BY x.position)
      FROM public.practice_set_questions x JOIN public.questions q ON q.id = x.question_id JOIN public.answer_keys k ON k.question_id = q.id WHERE x.practice_set_id = s.id)
   ) ORDER BY s.created_at), '[]'::jsonb)
   FROM public.practice_sets s WHERE s.owner_id IS NOT NULL AND s.status = 'published' AND s.moderation = 'pending');
END;
$$;

CREATE FUNCTION public.review_set(p_set UUID, p_approve BOOLEAN, p_note TEXT) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_moderator) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 IF NOT p_approve AND coalesce(btrim(p_note), '') = '' THEN RAISE EXCEPTION 'NOTE_REQUIRED'; END IF;
 UPDATE public.practice_sets SET
   moderation = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
   visibility = CASE WHEN p_approve THEN 'public' ELSE 'private' END,
   moderation_note = left(coalesce(btrim(p_note), ''), 500)
 WHERE id = p_set AND owner_id IS NOT NULL AND moderation = 'pending';
 IF NOT FOUND THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
END;
$$;

-- Báo cáo: mỗi người một lần/bộ; đủ 3 người báo cáo khác nhau thì tự gỡ chờ người kiểm duyệt xem lại.
CREATE FUNCTION public.report_set(p_set UUID, p_reason TEXT) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE s public.practice_sets;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 SELECT * INTO s FROM public.practice_sets WHERE id = p_set AND owner_id IS NOT NULL FOR UPDATE;
 IF NOT FOUND OR NOT public.can_access_set(s) THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
 IF s.owner_id = auth.uid() THEN RAISE EXCEPTION 'OWN_SET'; END IF;
 INSERT INTO public.set_reports (set_id, user_id, reason) VALUES (p_set, auth.uid(), btrim(p_reason)) ON CONFLICT DO NOTHING;
 IF (SELECT count(*) FROM public.set_reports WHERE set_id = p_set) >= 3 THEN
   UPDATE public.practice_sets SET moderation = 'removed', visibility = 'private', link_shared = false,
     moderation_note = 'Tự gỡ vì nhiều báo cáo.' WHERE id = p_set;
 END IF;
END;
$$;

-- Người kiểm duyệt gỡ bài hoặc khôi phục sau khi xem báo cáo.
CREATE FUNCTION public.moderate_remove(p_set UUID, p_note TEXT) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_moderator) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
 UPDATE public.practice_sets SET moderation = 'removed', visibility = 'private', link_shared = false, moderation_note = left(coalesce(btrim(p_note), ''), 500)
 WHERE id = p_set AND owner_id IS NOT NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'SET_NOT_FOUND'; END IF;
END;
$$;

REVOKE ALL ON FUNCTION
  public.save_ai_draft(TEXT, TEXT, jsonb, TEXT), public.get_ai_draft(UUID), public.update_ai_draft(UUID, TEXT, TEXT, jsonb), public.create_private_set(UUID, TEXT),
  public.list_my_sets(), public.archive_my_set(UUID), public.set_link_sharing(UUID, BOOLEAN), public.get_set_info(UUID), public.my_trust(),
  public.submit_for_review(UUID), public.list_pending_sets(), public.review_set(UUID, BOOLEAN, TEXT), public.report_set(UUID, TEXT), public.moderate_remove(UUID, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.save_ai_draft(TEXT, TEXT, jsonb, TEXT), public.get_ai_draft(UUID), public.update_ai_draft(UUID, TEXT, TEXT, jsonb), public.create_private_set(UUID, TEXT),
  public.list_my_sets(), public.archive_my_set(UUID), public.set_link_sharing(UUID, BOOLEAN), public.get_set_info(UUID), public.my_trust(),
  public.submit_for_review(UUID), public.list_pending_sets(), public.review_set(UUID, BOOLEAN, TEXT), public.report_set(UUID, TEXT), public.moderate_remove(UUID, TEXT)
  TO authenticated;
REVOKE ALL ON FUNCTION public.valid_draft_questions(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_ai_drafts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_ai_drafts() TO authenticated;
REVOKE ALL ON FUNCTION public.list_community_sets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_community_sets() TO anon, authenticated;

COMMIT;
