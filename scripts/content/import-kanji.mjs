// Nhập Kanji JLPT N5–N1 thành content/lessons/nX-kanji.json và nét viết thành content/kanji/strokes.json.
// Dùng: node scripts/content/import-kanji.mjs <kanjidic2.xml> <kanji.json> <thư-mục-kanjivg/kanji> [kích-thước-bài=10]
// Nguồn: KANJIDIC2 (EDRDG, CC BY-SA 4.0) cho nghĩa/âm/số nét; danh sách cấp N5–N1 lấy từ trường `jlpt_new`
// của davidluzgouveia/kanji-data (MIT; cấp gốc từ tanos.co.uk, giấy phép chưa xác minh); KanjiVG (CC BY-SA 3.0) cho nét viết.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEVELS } from './validate.mjs';

export const SOURCE = 'Kanji JLPT: KANJIDIC2 (EDRDG) + danh sách cấp theo kanji-data (davidluzgouveia), cấp gốc tanos.co.uk';
export const LICENSE = 'CC BY-SA 4.0 (KANJIDIC2, © EDRDG); danh sách cấp: MIT / CC BY (J. Waller) chưa xác minh';
export const STROKE_SOURCE = 'KanjiVG (Ulrich Apel), bản r20260714';
export const STROKE_LICENSE = 'CC BY-SA 3.0';
export const KANJI_POSITION_BASE = 1000; // sau bài từ vựng của cùng cấp (tối đa vài trăm bài)

const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const all = (block, re) => [...block.matchAll(re)].map(m => decode(m[1]));

// Đọc mọi <character>; chỉ giữ nghĩa tiếng Anh (thẻ <meaning> không có m_lang).
export function parseKanjidic(xml) {
  const out = new Map();
  for (const m of xml.matchAll(/<character>([\s\S]*?)<\/character>/g)) {
    const b = m[1];
    const literal = b.match(/<literal>([^<]+)<\/literal>/)?.[1];
    if (!literal) continue;
    out.set(literal, {
      strokes: Number(b.match(/<stroke_count>(\d+)<\/stroke_count>/)?.[1]) || null,
      grade: Number(b.match(/<grade>(\d+)<\/grade>/)?.[1]) || null,
      freq: Number(b.match(/<freq>(\d+)<\/freq>/)?.[1]) || null,
      on: all(b, /<reading r_type="ja_on">([^<]+)<\/reading>/g),
      kun: all(b, /<reading r_type="ja_kun">([^<]+)<\/reading>/g),
      meanings: all(b, /<meaning>([^<]+)<\/meaning>/g),
    });
  }
  return out;
}

// Danh sách nét theo thứ tự tài liệu của KanjiVG (thứ tự viết); trả null nếu thiếu/ngoài khuôn dạng.
export function parseStrokes(svg) {
  const paths = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
  return paths.length && paths.every(d => /^[MmCcSsLlHhVvQqTtAaZz0-9.,\s-]+$/.test(d)) ? paths : null;
}

const hex = ch => ch.codePointAt(0).toString(16).padStart(5, '0');

export function buildKanji({ dic, levels, strokesOf, size = 10 }) {
  const strokes = {}, out = [];
  for (const level of LEVELS.slice().reverse()) { // N5 → N1
    const chars = [...levels.entries()].filter(([ch, n]) => n === Number(level[1]) && dic.has(ch)).map(([ch]) => ch)
      .sort((a, b) => (dic.get(a).freq ?? 1e9) - (dic.get(b).freq ?? 1e9) || a.codePointAt(0) - b.codePointAt(0));
    const items = [];
    for (const ch of chars) {
      const d = dic.get(ch), meaning = d.meanings.slice(0, 4).join(', ');
      const st = strokesOf(ch);
      if (!meaning || !st) continue; // thiếu nghĩa hoặc nét viết: bỏ, báo ở tóm tắt
      const content = { character: ch, meaning: meaning.slice(0, 500) };
      if (d.on.length) content.on = d.on;
      if (d.kun.length) content.kun = d.kun;
      if (d.strokes) content.strokes = d.strokes;
      if (d.grade) content.grade = d.grade;
      items.push({ kind: 'kanji', content });
      strokes[ch] = st;
    }
    const lessons = [];
    for (let i = 0; i < items.length; i += size) {
      const n = i / size + 1;
      lessons.push({
        slug: `${level.toLowerCase()}-kanji-${String(n).padStart(3, '0')}`, level, position: KANJI_POSITION_BASE + n,
        title: `${level} — Kanji bài ${n}`,
        description: `Kanji ${i + 1}–${Math.min(i + size, items.length)} trong ${items.length} chữ ${level} (nghĩa tiếng Anh, xếp theo độ thông dụng).`,
        status: 'published', source: SOURCE, license: LICENSE, items: items.slice(i, i + size),
      });
    }
    out.push({ level, lessons, skipped: chars.length - items.length });
  }
  return { levels: out, strokes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dicPath, dataPath, svgDir, sizeArg] = process.argv.slice(2);
  if (!svgDir) { console.error('Dùng: import-kanji.mjs <kanjidic2.xml> <kanji.json> <thư-mục-kanjivg/kanji> [cỡ-bài]'); process.exit(1); }
  const dic = parseKanjidic(readFileSync(dicPath, 'utf8'));
  const levels = new Map(Object.entries(JSON.parse(readFileSync(dataPath, 'utf8'))).filter(([, v]) => v.jlpt_new).map(([k, v]) => [k, v.jlpt_new]));
  const strokesOf = ch => { const p = join(svgDir, `${hex(ch)}.svg`); return existsSync(p) ? parseStrokes(readFileSync(p, 'utf8')) : null; };
  const { levels: built, strokes } = buildKanji({ dic, levels, strokesOf, size: Number(sizeArg) || 10 });
  for (const { level, lessons, skipped } of built) {
    writeFileSync(`content/lessons/${level.toLowerCase()}-kanji.json`, JSON.stringify(lessons, null, 1) + '\n');
    console.log(`${level}: ${lessons.length} bài, ${lessons.reduce((n, l) => n + l.items.length, 0)} chữ${skipped ? `, bỏ ${skipped} (thiếu nghĩa/nét)` : ''}`);
  }
  mkdirSync('content/kanji', { recursive: true });
  writeFileSync('content/kanji/strokes.json', JSON.stringify({ source: STROKE_SOURCE, license: STROKE_LICENSE, strokes }) + '\n');
  console.log(`Nét viết: ${Object.keys(strokes).length} chữ`);
}
