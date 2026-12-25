BEGIN;

-- Phiên E: hạn mức và cache cho tính năng AI (Gemini). Khóa API chỉ ở server; DB chỉ ghi lượt dùng.
-- Người dùng web không ghi trực tiếp: mọi thao tác qua RPC SECURITY DEFINER dưới đây.

-- Giới hạn một dòng, chỉnh bằng SQL (không có quyền cho web). Mặc định thấp hơn free tier Gemini để chừa dư địa.
CREATE TABLE public.ai_limits (
    id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
    user_minute INTEGER NOT NULL CHECK (user_minute > 0),
    user_day INTEGER NOT NULL CHECK (user_day > 0),
    app_minute INTEGER NOT NULL CHECK (app_minute > 0),
    app_day INTEGER NOT NULL CHECK (app_day > 0)
);
INSERT INTO public.ai_limits (user_minute, user_day, app_minute, app_day) VALUES (3, 15, 8, 200);
ALTER TABLE public.ai_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_limits FROM PUBLIC, anon, authenticated;

CREATE TABLE public.ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('explain', 'generate', 'writing', 'ocr')),
    -- pending và ok tính vào hạn mức; error và rate_limited (Google trả 429) thì không.
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ok', 'error', 'rate_limited')),
    model TEXT,
    input_tokens INTEGER CHECK (input_tokens >= 0),
    output_tokens INTEGER CHECK (output_tokens >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ai_usage_user_time ON public.ai_usage(user_id, created_at DESC);
CREATE INDEX idx_ai_usage_time ON public.ai_usage(created_at DESC);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_usage TO authenticated;
CREATE POLICY ai_usage_read_own ON public.ai_usage FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Cache theo người dùng (không chia sẻ chéo) để không ai đầu độc kết quả của người khác.
CREATE TABLE public.ai_cache (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('explain', 'generate', 'writing', 'ocr')),
    cache_key TEXT NOT NULL CHECK (char_length(cache_key) BETWEEN 8 AND 128),
    response JSONB NOT NULL CHECK (pg_column_size(response) <= 20000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, kind, cache_key)
);
ALTER TABLE public.ai_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_cache TO authenticated;
CREATE POLICY ai_cache_read_own ON public.ai_cache FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Giữ chỗ một lượt gọi AI: trả cache, hoặc cấp usage_id, hoặc báo hết hạn mức.
-- Ngày tính theo giờ Thái Bình Dương vì Google đặt lại RPD vào nửa đêm giờ đó.
CREATE FUNCTION public.ai_reserve(p_kind TEXT, p_key TEXT) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
 uid UUID := auth.uid();
 lim public.ai_limits;
 cached jsonb;
 day_start TIMESTAMPTZ := date_trunc('day', now() AT TIME ZONE 'America/Los_Angeles') AT TIME ZONE 'America/Los_Angeles';
 new_id UUID;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('explain', 'generate', 'writing', 'ocr') THEN RAISE EXCEPTION 'INVALID_KIND'; END IF;
 IF p_key IS NOT NULL AND char_length(p_key) NOT BETWEEN 8 AND 128 THEN RAISE EXCEPTION 'INVALID_KEY'; END IF;
 IF p_key IS NOT NULL THEN
   SELECT response INTO cached FROM public.ai_cache WHERE user_id = uid AND kind = p_kind AND cache_key = p_key;
   IF FOUND THEN RETURN jsonb_build_object('status', 'cached', 'response', cached); END IF;
 END IF;
 -- Tuần tự hóa toàn app để đếm không bị vượt khi nhiều request song song.
 PERFORM pg_advisory_xact_lock(hashtext('nihongo-ai-reserve'));
 SELECT * INTO lim FROM public.ai_limits;
 IF (SELECT count(*) FROM public.ai_usage WHERE user_id = uid AND status IN ('pending', 'ok') AND created_at > now() - interval '1 minute') >= lim.user_minute
   THEN RETURN jsonb_build_object('status', 'limited', 'scope', 'user_minute', 'retry_after', 60); END IF;
 IF (SELECT count(*) FROM public.ai_usage WHERE user_id = uid AND status IN ('pending', 'ok') AND created_at >= day_start) >= lim.user_day
   THEN RETURN jsonb_build_object('status', 'limited', 'scope', 'user_day'); END IF;
 IF (SELECT count(*) FROM public.ai_usage WHERE status IN ('pending', 'ok') AND created_at > now() - interval '1 minute') >= lim.app_minute
   THEN RETURN jsonb_build_object('status', 'limited', 'scope', 'app_minute', 'retry_after', 60); END IF;
 IF (SELECT count(*) FROM public.ai_usage WHERE status IN ('pending', 'ok') AND created_at >= day_start) >= lim.app_day
   THEN RETURN jsonb_build_object('status', 'limited', 'scope', 'app_day'); END IF;
 INSERT INTO public.ai_usage (user_id, kind) VALUES (uid, p_kind) RETURNING id INTO new_id;
 RETURN jsonb_build_object('status', 'ok', 'usage_id', new_id);
END;
$$;

-- Đóng lượt đã giữ chỗ; khi thành công có thể lưu cache cho chính người gọi.
CREATE FUNCTION public.ai_finish(p_usage UUID, p_status TEXT, p_model TEXT, p_input INTEGER, p_output INTEGER, p_key TEXT, p_response jsonb) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE u public.ai_usage;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('ok', 'error', 'rate_limited') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
 UPDATE public.ai_usage SET status = p_status, model = left(p_model, 80),
   input_tokens = greatest(p_input, 0), output_tokens = greatest(p_output, 0)
 WHERE id = p_usage AND user_id = auth.uid() AND status = 'pending' RETURNING * INTO u;
 IF NOT FOUND THEN RAISE EXCEPTION 'USAGE_NOT_FOUND'; END IF;
 IF p_status = 'ok' AND p_key IS NOT NULL AND p_response IS NOT NULL THEN
   IF char_length(p_key) NOT BETWEEN 8 AND 128 THEN RAISE EXCEPTION 'INVALID_KEY'; END IF;
   INSERT INTO public.ai_cache (user_id, kind, cache_key, response) VALUES (u.user_id, u.kind, p_key, p_response)
   ON CONFLICT (user_id, kind, cache_key) DO UPDATE SET response = EXCLUDED.response, created_at = now();
 END IF;
END;
$$;

-- ===== E4: bản nháp câu luyện do AI tạo (riêng từng người, chưa vào bộ đề thật) =====
CREATE TABLE public.ai_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    level TEXT NOT NULL CHECK (level IN ('N5', 'N4', 'N3', 'N2', 'N1')),
    topic TEXT NOT NULL CHECK (char_length(topic) BETWEEN 2 AND 60),
    questions JSONB NOT NULL CHECK (jsonb_typeof(questions) = 'array' AND jsonb_array_length(questions) BETWEEN 1 AND 10 AND pg_column_size(questions) <= 20000),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status = 'draft'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ai_drafts_user ON public.ai_drafts(user_id, created_at DESC);
ALTER TABLE public.ai_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ai_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_drafts TO authenticated;
CREATE POLICY ai_drafts_read_own ON public.ai_drafts FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.save_ai_draft(p_level TEXT, p_topic TEXT, p_questions jsonb) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE new_id UUID;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 IF (SELECT count(*) FROM public.ai_drafts WHERE user_id = auth.uid()) >= 20 THEN RAISE EXCEPTION 'TOO_MANY_DRAFTS'; END IF;
 INSERT INTO public.ai_drafts (user_id, level, topic, questions) VALUES (auth.uid(), p_level, p_topic, p_questions) RETURNING id INTO new_id;
 RETURN new_id;
END;
$$;

CREATE FUNCTION public.list_ai_drafts() RETURNS jsonb
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'level', level, 'topic', topic, 'questions', questions, 'created_at', created_at) ORDER BY created_at DESC), '[]'::jsonb)
 FROM public.ai_drafts WHERE user_id = auth.uid();
$$;

CREATE FUNCTION public.delete_ai_draft(p_id UUID) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
 DELETE FROM public.ai_drafts WHERE id = p_id AND user_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.save_ai_draft(TEXT, TEXT, jsonb), public.list_ai_drafts(), public.delete_ai_draft(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_ai_draft(TEXT, TEXT, jsonb), public.list_ai_drafts(), public.delete_ai_draft(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.ai_reserve(TEXT, TEXT), public.ai_finish(UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ai_reserve(TEXT, TEXT), public.ai_finish(UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT, jsonb) TO authenticated;

COMMIT;
