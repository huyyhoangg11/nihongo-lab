// Kiểm tra dữ liệu content/ trước khi sinh seed. Không phụ thuộc thư viện ngoài.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const STATUSES = ['draft', 'published', 'archived'];
const SKILLS = ['grammar', 'vocabulary', 'kanji', 'reading'];
const KINDS = { vocab: ['term', 'meaning'], kanji: ['character', 'meaning'], grammar: ['pattern', 'meaning'] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const text = (v, max = 2000) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

export function validatePractice(sets, file = 'practice') {
  const errors = [], seen = new Set();
  const err = (where, msg) => errors.push(`${file}: ${where}: ${msg}`);
  if (!Array.isArray(sets) || !sets.length) return [`${file}: phải là mảng không rỗng`];
  const unique = (where, id) => { if (!UUID.test(id ?? '')) err(where, 'id phải là UUID'); else if (seen.has(id)) err(where, `id trùng ${id}`); else seen.add(id); };
  sets.forEach((set, i) => {
    const at = `bộ #${i + 1}`;
    unique(at, set.id);
    if (!text(set.title, 200)) err(at, 'thiếu title');
    if (!Array.isArray(set.questions) || !set.questions.length || set.questions.length > 100) return err(at, 'cần 1–100 câu');
    set.questions.forEach((q, j) => {
      const w = `${at} câu ${j + 1}`;
      unique(w, q.id);
      if (!text(q.prompt)) err(w, 'thiếu prompt');
      if (!SKILLS.includes(q.skill)) err(w, `skill phải thuộc ${SKILLS.join('/')}`);
      if (!Array.isArray(q.options) || q.options.length !== 4) return err(w, 'cần đúng 4 lựa chọn');
      q.options.forEach(o => { unique(`${w} lựa chọn`, o.id); if (!text(o.content, 500)) err(w, 'lựa chọn rỗng'); });
      if (new Set(q.options.map(o => o.content)).size !== 4) err(w, 'lựa chọn bị trùng nội dung');
      if (!q.options.some(o => o.id === q.correct_option_id)) err(w, 'correct_option_id không thuộc lựa chọn');
      if (!text(q.explanation) || q.explanation.trim().length < 20) err(w, 'explanation cần ≥20 ký tự');
    });
  });
  return errors;
}

const isStrings = (v, max = 20) => Array.isArray(v) && v.length <= max && v.every(x => text(x, 60));

// Kiểm tra phần giàu thông tin của Kanji (âm, số nét) và ngữ pháp (ví dụ).
function validateRichContent(item, where, file) {
  const errors = [], c = item.content ?? {};
  const err = msg => errors.push(`${file}: ${where}: ${msg}`);
  if (item.kind === 'kanji') {
    if ([...c.character ?? ''].length !== 1) err('content.character phải đúng một chữ');
    for (const k of ['on', 'kun']) if (c[k] !== undefined && !isStrings(c[k])) err(`content.${k} phải là mảng chuỗi ngắn`);
    if (c.strokes !== undefined && !(Number.isInteger(c.strokes) && c.strokes >= 1 && c.strokes <= 40)) err('content.strokes phải là số nguyên 1–40');
  }
  if (item.kind === 'grammar') {
    for (const k of ['connection', 'notes']) if (c[k] !== undefined && !text(c[k], 500)) err(`content.${k} nếu có phải là chuỗi không rỗng`);
    if (c.examples !== undefined) {
      if (!Array.isArray(c.examples) || c.examples.length > 8) err('content.examples phải là mảng ≤8 ví dụ');
      else c.examples.forEach((e, i) => {
        if (!text(e?.ja, 300) || !text(e?.vi, 300)) err(`ví dụ ${i + 1} cần ja và vi`);
        if (e?.reading !== undefined && !text(e.reading, 300)) err(`ví dụ ${i + 1}: reading nếu có phải là chuỗi không rỗng`);
      });
    }
  }
  return errors;
}

export function validateLesson(lesson, file = 'lesson') {
  const errors = [];
  const err = (where, msg) => errors.push(`${file}: ${where}: ${msg}`);
  if (!SLUG.test(lesson.slug ?? '')) err('slug', 'dạng chữ thường-gạch-ngang');
  if (!LEVELS.includes(lesson.level)) err('level', `phải thuộc ${LEVELS.join('/')}`);
  if (!text(lesson.title, 200)) err('title', 'thiếu');
  if (!Number.isInteger(lesson.position) || lesson.position < 1) err('position', 'số nguyên ≥1');
  if (!STATUSES.includes(lesson.status)) err('status', `phải thuộc ${STATUSES.join('/')}`);
  const provenance = text(lesson.source, 500) && text(lesson.license, 100);
  if (lesson.status === 'published' && !provenance) err('source/license', 'bài published bắt buộc có source và license');
  if (!Array.isArray(lesson.items) || !lesson.items.length) return [...errors, `${file}: items: cần ít nhất một mục`];
  lesson.items.forEach((item, i) => {
    const w = `mục #${i + 1}`;
    if (!KINDS[item.kind]) return err(w, `kind phải thuộc ${Object.keys(KINDS).join('/')} (câu hỏi nằm ở content/practice)`);
    if (!STATUSES.includes(item.status ?? lesson.status)) err(w, 'status không hợp lệ');
    for (const key of KINDS[item.kind]) if (!text(item.content?.[key], 500)) err(w, `content.${key} bắt buộc`);
    errors.push(...validateRichContent(item, w, file));
    if ((item.status ?? lesson.status) === 'published' && !provenance) err(w, 'mục published bắt buộc có source/license ở bài');
  });
  return errors;
}

export function validateLessons(lessons, file = 'lessons') {
  const errors = lessons.flatMap((l, i) => validateLesson(l, `${file}[${i}]`));
  const slugs = new Set(), positions = new Set();
  for (const l of lessons) {
    if (slugs.has(l.slug)) errors.push(`${file}: slug trùng ${l.slug}`); slugs.add(l.slug);
    const key = `${l.level}#${l.position}`;
    if (positions.has(key)) errors.push(`${file}: vị trí trùng ${key}`); positions.add(key);
  }
  return errors;
}

// Nét viết: mỗi chữ Kanji trong bài phải có ≥1 nét, và nguồn/giấy phép bắt buộc.
export function validateStrokes(data, lessons, file = 'content/kanji/strokes.json') {
  const errors = [];
  if (!text(data?.source, 500) || !text(data?.license, 100)) errors.push(`${file}: thiếu source/license`);
  const map = data?.strokes ?? {};
  for (const [ch, paths] of Object.entries(map)) {
    if ([...ch].length !== 1) errors.push(`${file}: khóa ${ch} phải là một chữ`);
    if (!Array.isArray(paths) || !paths.length || paths.length > 40 || !paths.every(d => typeof d === 'string' && /^[MmCcSsLlHhVvQqTtAaZz0-9.,\s-]+$/.test(d))) errors.push(`${file}: nét viết của ${ch} không hợp lệ`);
  }
  for (const l of lessons) for (const it of l.items) if (it.kind === 'kanji' && !map[it.content.character]) errors.push(`${file}: thiếu nét viết cho ${it.content.character}`);
  return errors;
}

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const jsonIn = dir => readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => join(dir, f));

export function loadContent(root = 'content') {
  const practice = jsonIn(join(root, 'practice')).map(path => ({ path, data: readJson(path) }));
  const lessons = jsonIn(join(root, 'lessons')).map(path => ({ path, data: [].concat(readJson(path)) }));
  const errors = [
    ...practice.flatMap(f => validatePractice(f.data, f.path)),
    ...validateLessons(lessons.flatMap(f => f.data), join(root, 'lessons')),
  ];
  const kanji = existsSync(join(root, 'kanji', 'strokes.json')) ? readJson(join(root, 'kanji', 'strokes.json')) : null;
  if (kanji) errors.push(...validateStrokes(kanji, lessons.flatMap(f => f.data)));
  return { practice, lessons, kanji, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { practice, lessons, errors } = loadContent();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`content OK: ${practice.length} tệp đề, ${lessons.reduce((n, f) => n + f.data.length, 0)} bài, ${lessons.reduce((n, f) => n + f.data.reduce((m, l) => m + l.items.length, 0), 0)} mục`);
}
