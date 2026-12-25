// Nhập từ vựng JLPT N5–N1 từ CSV mở thành content/lessons/nX-vocab.json.
// Dùng: node scripts/content/import-vocab.mjs <thư-mục-chứa-n5.csv…n1.csv> [kích-thước-bài=25]
// Nguồn: https://github.com/jamsinclair/open-anki-jlpt-decks (MIT), dữ liệu gốc từ tanos.co.uk (J. Waller, CC BY).
// Nghĩa là tiếng Anh theo nguồn; bản dịch tiếng Việt do người dùng/biên tập bổ sung sau.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEVELS } from './validate.mjs';

export const SOURCE = 'Từ vựng JLPT: open-anki-jlpt-decks (jamsinclair, commit 1ad6673), dữ liệu gốc tanos.co.uk (Jonathan Waller)';
export const LICENSE = 'MIT (bộ CSV); danh sách gốc CC BY — ghi công J. Waller / tanos.co.uk';

// Phân tích CSV đủ cho tệp nguồn: dấu ngoặc kép, dấu phẩy và xuống dòng trong ô.
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(v => v !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export function buildLessons(csvByLevel, size = 25) {
  const seen = new Set(), out = [];
  for (const level of LEVELS.slice().reverse()) { // N5 → N1: từ trùng cấp giữ ở cấp thấp nhất
    const items = [];
    for (const r of csvByLevel[level] ?? []) {
      const key = `${r.expression}|${r.reading}`;
      if (!r.expression || !r.meaning || seen.has(key)) continue;
      seen.add(key);
      const content = { term: r.expression, meaning: r.meaning.slice(0, 500) };
      if (r.reading && r.reading !== r.expression) content.reading = r.reading;
      items.push({ kind: 'vocab', content });
    }
    const lessons = [];
    for (let i = 0; i < items.length; i += size) {
      const n = i / size + 1;
      lessons.push({
        slug: `${level.toLowerCase()}-vocab-${String(n).padStart(3, '0')}`, level, position: n,
        title: `${level} — Từ vựng bài ${n}`,
        description: `Từ ${i + 1}–${Math.min(i + size, items.length)} trong ${items.length} từ ${level} (nghĩa tiếng Anh).`,
        status: 'published', source: SOURCE, license: LICENSE, items: items.slice(i, i + size),
      });
    }
    out.push({ level, lessons });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dir, sizeArg] = process.argv.slice(2);
  if (!dir) { console.error('Thiếu thư mục chứa n5.csv … n1.csv'); process.exit(1); }
  const csv = Object.fromEntries(LEVELS.map(l => [l, parseCsv(readFileSync(join(dir, `${l.toLowerCase()}.csv`), 'utf8'))]));
  for (const { level, lessons } of buildLessons(csv, Number(sizeArg) || 25)) {
    writeFileSync(`content/lessons/${level.toLowerCase()}-vocab.json`, JSON.stringify(lessons, null, 1) + '\n');
    console.log(`${level}: ${lessons.length} bài, ${lessons.reduce((n, l) => n + l.items.length, 0)} từ`);
  }
}
