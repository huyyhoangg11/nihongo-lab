import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../scripts/lib/pglite.mjs';
import { buildKanji, parseKanjidic, parseStrokes } from '../scripts/content/import-kanji.mjs';
import { validateLesson, validateStrokes } from '../scripts/content/validate.mjs';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let db, kanjiLesson, grammarLesson, nihon;
const as = async (role, user, fn) => {
  await db.exec(`SET ROLE ${role}; SELECT set_config('request.jwt.claim.sub','${user ?? ''}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const rpc = async (name, args = []) => (await db.query(`SELECT public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) AS value`, args)).rows[0].value;
const one = async (sql, args) => (await db.query(sql, args)).rows[0];

before(async () => {
  db = await createDb();
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)', [A, '{"display_name":"A"}', B, '{"display_name":"B"}']);
  kanjiLesson = (await one("SELECT id FROM public.lessons WHERE level='N5' AND title LIKE '%Kanji bài 1'")).id;
  grammarLesson = (await one("SELECT id FROM public.lessons WHERE level='N4' AND title LIKE '%Ngữ pháp bài 1%'")).id;
  nihon = (await one("SELECT id FROM public.items WHERE kind='kanji' AND content->>'character'='日'")).id;
});
after(async () => db.close());

test('importer: parses KANJIDIC2 (English meanings only) and KanjiVG stroke order', () => {
  const xml = `<character><literal>日</literal><misc><grade>1</grade><stroke_count>4</stroke_count><freq>1</freq></misc><reading_meaning><rmgroup>
    <reading r_type="ja_on">ニチ</reading><reading r_type="ja_kun">ひ</reading><meaning>day</meaning><meaning m_lang="fr">jour</meaning><meaning>sun &amp; sky</meaning></rmgroup></reading_meaning></character>`;
  const d = parseKanjidic(xml).get('日');
  assert.deepEqual([d.strokes, d.grade, d.on, d.kun, d.meanings], [4, 1, ['ニチ'], ['ひ'], ['day', 'sun & sky']]);
  assert.deepEqual(parseStrokes('<g><path id="a" kvg:type="㇑" d="M1,2c3,4 5,6 7,8"/><path d="M9,9L1,1"/></g>'), ['M1,2c3,4 5,6 7,8', 'M9,9L1,1']);
  assert.equal(parseStrokes('<path d="M1,2 <script>"/>'), null);
  const out = buildKanji({ dic: new Map([['日', d]]), levels: new Map([['日', 5]]), strokesOf: () => ['M1,1'], size: 10 });
  assert.equal(out.levels.at(-1).lessons[0].items[0].content.meaning, 'day, sun & sky');
  assert.equal(out.levels.at(-1).lessons[0].position, 1001);
});

test('validator: kanji, grammar examples and stroke coverage', () => {
  const lesson = (items) => ({ slug: 'x-1', level: 'N5', title: 't', position: 1, status: 'published', source: 's', license: 'l', items });
  assert.deepEqual(validateLesson(lesson([{ kind: 'kanji', content: { character: '日', meaning: 'day', on: ['ニチ'], strokes: 4 } }])), []);
  assert.match(validateLesson(lesson([{ kind: 'kanji', content: { character: '日本', meaning: 'x' } }])).join(), /đúng một chữ/);
  assert.match(validateLesson(lesson([{ kind: 'kanji', content: { character: '日', meaning: 'x', strokes: 0 } }])).join(), /strokes/);
  assert.match(validateLesson(lesson([{ kind: 'grammar', content: { pattern: 'p', meaning: 'm', examples: [{ ja: 'a' }] } }])).join(), /ja và vi/);
  const lessons = [lesson([{ kind: 'kanji', content: { character: '日', meaning: 'day' } }])];
  assert.match(validateStrokes({ source: 's', license: 'l', strokes: {} }, lessons).join(), /thiếu nét viết cho 日/);
  assert.match(validateStrokes({ source: 's', license: 'l', strokes: { 日: ['<x>'] } }, lessons).join(), /không hợp lệ/);
});

test('anon reads kanji detail with stroke order, grammar lesson with examples; strokes are read-only', () => as('anon', null, async () => {
  const k = await rpc('get_kanji', ['日']);
  assert.equal(k.level, 'N5');
  assert.deepEqual(k.on, ['ニチ', 'ジツ']);
  assert.equal(k.strokes, 4);
  assert.equal(k.paths.length, 4);
  assert(k.stroke_license.startsWith('CC BY-SA'));
  assert.equal(k.note, null);
  assert.equal(await rpc('get_kanji', ['x']), null);
  assert.equal(await rpc('get_kanji', ['犇']), null); // chữ ngoài JLPT
  const lesson = await rpc('get_lesson', [kanjiLesson]);
  assert.equal(lesson.kind, 'kanji');
  assert.equal(lesson.items.length, 10);
  assert.equal(lesson.items[0].term.length, 1);
  assert(lesson.items.every(i => i.kind === 'kanji' && i.reading && i.content.strokes));
  const g = await rpc('get_lesson', [grammarLesson]);
  assert.equal(g.kind, 'grammar');
  assert.equal(g.items.length, 8);
  assert(g.items.every(i => i.content.examples.length >= 2 && i.content.examples.every(e => e.ja && e.vi)));
  await assert.rejects(db.query("UPDATE public.kanji_strokes SET paths='[]'"), /permission denied/);
  await assert.rejects(rpc('save_item_note', [nihon, 'x']), /permission denied/);
  await assert.rejects(rpc('progress_overview'), /permission denied/);
  await assert.rejects(db.query('SELECT * FROM public.item_notes'), /permission denied/);
}));

test('search_kanji matches character, English meaning and hiragana/kana readings; wildcards are literal', () => as('anon', null, async () => {
  assert.equal((await rpc('search_kanji', ['日']))[0].character, '日');
  assert.equal((await rpc('search_kanji', ['学校'])).slice(0, 2).map(r => r.character).sort().join(''), '学校'.split('').sort().join(''));
  assert((await rpc('search_kanji', ['にち'])).some(r => r.character === '日')); // On katakana ニチ
  assert((await rpc('search_kanji', ['ひ'])).some(r => r.character === '日')); // Kun
  assert((await rpc('search_kanji', ['SUN'])).some(r => r.character === '日'));
  assert.equal((await rpc('search_kanji', ['_'])).length, 0);
  assert((await rpc('search_kanji', ['%'])).every(r => r.meaning.includes('%'))); // chỉ khớp ký tự % nghĩa đen
  assert.equal((await rpc('search_kanji', ['  '])).length, 0);
  assert.equal((await rpc('search_kanji', ['a', 500])).length, 50);
  const hits = await rpc('search_kanji', ['日']);
  assert(hits[0].reading.includes('ニチ') && hits[0].strokes === 4 && hits[0].lesson_id);
}));

test('kanji and grammar items enroll as SRS cards and show readings/notes on review cards', async () => {
  await as('authenticated', A, async () => {
    assert.equal(await rpc('enroll_lesson', [kanjiLesson]), 10);
    assert.equal(await rpc('enroll_lesson', [grammarLesson]), 8);
    const due = await rpc('due_cards', [50]);
    assert.equal(due.due_total, 18);
    const k = due.cards.find(c => c.kind === 'kanji'), g = due.cards.find(c => c.kind === 'grammar');
    assert(k.term.length === 1 && k.reading.includes('・') || k.reading);
    assert(g.term.length > 1 && g.reading === null && g.meaning);
    assert.equal((await rpc('review_card', [g.item_id, 'good'])).box, 1);
    const lesson = await rpc('get_lesson', [grammarLesson]);
    assert.equal(lesson.items.filter(i => i.learned).length, 1);
    const lv = await rpc('list_lessons', ['N4']);
    assert.equal(lv.find(l => l.id === grammarLesson).item_count, 8);
    assert.equal(lv.find(l => l.id === grammarLesson).learned_count, 1);
  });
});

test('notes: save, update, delete; private per user; only for published shared study items', async () => {
  await as('authenticated', A, async () => {
    await rpc('save_item_note', [nihon, '  Mặt trời — 4 nét  ']);
    assert.equal((await rpc('get_kanji', ['日'])).note, 'Mặt trời — 4 nét');
    await rpc('save_item_note', [nihon, 'Bản mới']);
    assert.equal((await rpc('get_lesson', [kanjiLesson])).items.find(i => i.id === nihon).note, 'Bản mới');
    assert.equal((await db.query('SELECT * FROM public.item_notes')).rows.length, 1);
    await assert.rejects(rpc('save_item_note', [nihon, 'x'.repeat(2001)]), /NOTE_TOO_LONG/);
    await assert.rejects(rpc('save_item_note', ['00000000-0000-4000-8000-000000000000', 'x']), /ITEM_NOT_FOUND/);
    const q = (await one("SELECT id FROM public.items WHERE kind='question' LIMIT 1")).id;
    await assert.rejects(rpc('save_item_note', [q, 'x']), /ITEM_NOT_FOUND/);
    await assert.rejects(db.query("INSERT INTO public.item_notes(user_id,item_id,body) VALUES ($1,$2,'x')", [A, nihon]), /permission denied/);
  });
  await as('authenticated', B, async () => {
    assert.equal((await db.query('SELECT * FROM public.item_notes')).rows.length, 0);
    assert.equal((await rpc('get_kanji', ['日'])).note, null);
    await rpc('save_item_note', [nihon, 'Của B']);
    await rpc('save_item_note', [nihon, '   ']); // rỗng = xóa, chỉ xóa của B
  });
  await as('authenticated', A, async () => assert.equal((await rpc('get_kanji', ['日'])).note, 'Bản mới'));
  // Thẻ ôn kèm ghi chú.
  await as('authenticated', A, async () => {
    const due = await rpc('due_cards', [50]);
    assert.equal(due.cards.find(c => c.item_id === nihon).note, 'Bản mới');
  });
});

test('progress_overview: per level × kind totals, learned/mastered, and accuracy by skill', async () => {
  await db.exec(`UPDATE public.study_cards SET box=5, reps=3 WHERE user_id='${A}' AND item_id='${nihon}'`);
  const p = await as('authenticated', A, () => rpc('progress_overview'));
  const cell = (level, kind) => p.levels.find(c => c.level === level && c.kind === kind);
  assert.equal(p.levels.length, 15);
  assert.deepEqual([cell('N5', 'kanji').total, cell('N5', 'kanji').enrolled, cell('N5', 'kanji').learned, cell('N5', 'kanji').mastered], [79, 10, 1, 1]);
  assert.deepEqual([cell('N4', 'grammar').total, cell('N4', 'grammar').enrolled, cell('N4', 'grammar').learned], [8, 8, 1]);
  assert.equal(cell('N3', 'grammar').total, 0);
  assert.deepEqual(p.skills, []);
  // Một lượt đã nộp: 1 đúng, 1 sai, 1 bỏ trống.
  const set = 'd5d9a7e3-57bc-5989-92ab-cdc1eb07f50a';
  const qs = (await db.query('SELECT q.id, k.correct_option_id, q.skill FROM public.practice_set_questions sq JOIN public.questions q ON q.id=sq.question_id JOIN public.answer_keys k ON k.question_id=q.id WHERE sq.practice_set_id=$1 ORDER BY sq.position LIMIT 3', [set])).rows;
  const wrong = (await one('SELECT id FROM public.question_options WHERE question_id=$1 AND id<>$2 LIMIT 1', [qs[1].id, qs[1].correct_option_id])).id;
  const snapshot = { title: 't', questions: qs.map(q => ({ id: q.id, correct_option_id: q.correct_option_id })) };
  await db.query("INSERT INTO public.attempts(user_id,practice_set_id,status,submitted_at,content_snapshot,answers_snapshot,correct_count,total_count) VALUES ($1,$2,'submitted',now(),$3,$4,1,3)",
    [A, set, JSON.stringify(snapshot), JSON.stringify({ [qs[0].id]: qs[0].correct_option_id, [qs[1].id]: wrong })]);
  const q = await as('authenticated', A, () => rpc('progress_overview'));
  assert.equal(q.skills.reduce((n, s) => n + s.answered, 0), 2);
  assert.equal(q.skills.reduce((n, s) => n + s.correct, 0), 1);
  const other = await as('authenticated', B, () => rpc('progress_overview'));
  assert.deepEqual(other.skills, []);
  assert.equal(other.levels.find(c => c.level === 'N5' && c.kind === 'kanji').enrolled, 0);
});
