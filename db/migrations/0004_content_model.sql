BEGIN;

-- Mô hình nội dung: Cấp độ → Bài → Mục học. Xem docs/ROADMAP.md.
-- Chỉ thêm bảng/hàm mới; không sửa bảng cũ nên RPC làm bài hiện tại không đổi.

CREATE TABLE public.levels (
    code TEXT PRIMARY KEY CHECK (code IN ('N5', 'N4', 'N3', 'N2', 'N1')),
    title TEXT NOT NULL CHECK (char_length(btrim(title)) > 0),
    position SMALLINT NOT NULL UNIQUE CHECK (position BETWEEN 1 AND 5)
);
INSERT INTO public.levels(code, title, position) VALUES
    ('N5', 'JLPT N5', 1), ('N4', 'JLPT N4', 2), ('N3', 'JLPT N3', 3), ('N2', 'JLPT N2', 4), ('N1', 'JLPT N1', 5);

CREATE TABLE public.lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    level TEXT NOT NULL REFERENCES public.levels(code),
    title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    description TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL CHECK (position > 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    source TEXT NOT NULL DEFAULT '',
    license TEXT NOT NULL DEFAULT '',
    -- NULL: nội dung chung của Nihongo Lab; có giá trị: đề riêng tư của người dùng (phiên F).
    owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    -- Dấu vết chuyển đổi từ practice_sets; mỗi bộ chỉ sinh một bài.
    practice_set_id UUID UNIQUE REFERENCES public.practice_sets(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_lesson_published_provenance
        CHECK (status <> 'published' OR (btrim(source) <> '' AND btrim(license) <> ''))
);
-- Vị trí duy nhất trong từng cấp cho nội dung chung; đề riêng không xung đột với nhau.
CREATE UNIQUE INDEX uq_lessons_shared_position ON public.lessons(level, position) WHERE owner_id IS NULL;
CREATE INDEX idx_lessons_owner ON public.lessons(owner_id) WHERE owner_id IS NOT NULL;
CREATE INDEX idx_lessons_level_status ON public.lessons(level, status, position);

CREATE TABLE public.items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('vocab', 'kanji', 'grammar', 'question')),
    position INTEGER NOT NULL CHECK (position > 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    -- vocab/kanji/grammar: nội dung đã kiểm tra bởi content/; question: để '{}'.
    content JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(content) = 'object'),
    question_id UUID REFERENCES public.questions(id) ON DELETE RESTRICT,
    source TEXT NOT NULL DEFAULT '',
    license TEXT NOT NULL DEFAULT '',
    -- Luôn bằng owner của bài (trigger bên dưới).
    owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_item_position UNIQUE (lesson_id, position),
    CONSTRAINT ck_item_question_ref CHECK ((kind = 'question') = (question_id IS NOT NULL)),
    CONSTRAINT ck_item_content_by_kind CHECK (
        kind = 'question'
        OR (kind = 'vocab' AND content ?& ARRAY['term', 'meaning'])
        OR (kind = 'kanji' AND content ?& ARRAY['character', 'meaning'])
        OR (kind = 'grammar' AND content ?& ARRAY['pattern', 'meaning'])
    ),
    CONSTRAINT ck_item_published_provenance
        CHECK (status <> 'published' OR (btrim(source) <> '' AND btrim(license) <> ''))
);
CREATE UNIQUE INDEX uq_items_lesson_question ON public.items(lesson_id, question_id) WHERE question_id IS NOT NULL;
CREATE INDEX idx_items_question ON public.items(question_id) WHERE question_id IS NOT NULL;
CREATE INDEX idx_items_owner ON public.items(owner_id) WHERE owner_id IS NOT NULL;
CREATE INDEX idx_items_kind_status ON public.items(kind, status);

CREATE FUNCTION public.items_sync_owner() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  SELECT l.owner_id INTO NEW.owner_id FROM public.lessons l WHERE l.id = NEW.lesson_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER items_sync_owner BEFORE INSERT OR UPDATE OF lesson_id, owner_id ON public.items
FOR EACH ROW EXECUTE FUNCTION public.items_sync_owner();

-- Đồng bộ idempotent: mỗi practice_set → một bài; mỗi câu → một mục question.
-- Chỉ chạy với quyền quản trị (migration/seed); không cấp cho vai trò web.
CREATE FUNCTION public.sync_lessons_from_practice_sets() RETURNS integer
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
  WHERE NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.practice_set_id = s.id)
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

-- RLS: đọc công khai nội dung chung đã xuất bản; chủ sở hữu đọc đề riêng. Không quyền ghi từ web.
ALTER TABLE public.levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.levels, public.lessons, public.items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.levels TO anon, authenticated;
GRANT SELECT ON public.lessons, public.items TO anon, authenticated;

CREATE POLICY levels_read_all ON public.levels FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY lessons_read_published ON public.lessons FOR SELECT TO anon, authenticated
    USING (status = 'published' AND owner_id IS NULL);
CREATE POLICY lessons_read_own ON public.lessons FOR SELECT TO authenticated
    USING (owner_id = (SELECT auth.uid()));

CREATE POLICY items_read_published ON public.items FOR SELECT TO anon, authenticated
    USING (status = 'published' AND owner_id IS NULL AND EXISTS (
        SELECT 1 FROM public.lessons l WHERE l.id = lesson_id AND l.status = 'published' AND l.owner_id IS NULL));
CREATE POLICY items_read_own ON public.items FOR SELECT TO authenticated
    USING (owner_id = (SELECT auth.uid()));

SELECT public.sync_lessons_from_practice_sets();

COMMIT;
