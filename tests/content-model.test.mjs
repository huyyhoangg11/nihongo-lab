import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../scripts/lib/pglite.mjs';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let db;
const as = async (role, user, fn) => {
  await db.exec(`SET ROLE ${role}; SELECT set_config('request.jwt.claim.sub','${user ?? ''}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const count = async sql => Number((await db.query(sql)).rows[0].n);

before(async () => {
  db = await createDb();
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)', [A, '{"display_name":"A"}', B, '{"display_name":"B"}']);
  // Bài riêng tư của A (nháp) và bài chung nháp.
  await db.query(`INSERT INTO public.lessons(id,level,title,position,status,owner_id) VALUES
    ('a0000000-0000-4000-8000-000000000001','N5','Riêng của A',50,'draft',$1),
    ('a0000000-0000-4000-8000-000000000002','N5','Chung nháp',60,'draft',NULL)`, [A]);
  await db.query(`INSERT INTO public.items(lesson_id,kind,position,status,content) VALUES
    ('a0000000-0000-4000-8000-000000000001','vocab',1,'draft','{"term":"猫","meaning":"mèo"}')`);
});
after(async () => db.close());

test('migration backfills one lesson per practice set and one question item per question', async () => {
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE practice_set_id IS NOT NULL"), 5);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='question'"), 30);
  // Bộ demo published nhưng không có câu hỏi → bài nháp, không lộ bài rỗng.
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE practice_set_id='11111111-1111-4111-8111-111111111111' AND status='draft'"), 1);
  // Chạy lại không nhân đôi.
  await db.query('SELECT public.sync_lessons_from_practice_sets()');
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE practice_set_id IS NOT NULL"), 5);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='question'"), 30);
});

test('anon reads levels and published shared content only; no drafts, no private lessons', () => as('anon', null, async () => {
  assert.equal(await count('SELECT count(*) n FROM public.levels'), 5);
  // 3 bài luyện N3 (từ practice_sets) + 323 bài từ vựng + 223 bài Kanji + 3 bài ngữ pháp; chỉ thấy bản đã xuất bản.
  assert.equal(await count('SELECT count(*) n FROM public.lessons'), 552);
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE practice_set_id IS NOT NULL"), 3);
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE status<>'published' OR owner_id IS NOT NULL"), 0);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='question'"), 30);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='vocab'"), 8034);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='kanji'"), 2211);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='grammar'"), 20);
  await assert.rejects(db.query("INSERT INTO public.lessons(level,title,position) VALUES ('N5','x',1)"), /permission denied/);
  await assert.rejects(db.query('UPDATE public.items SET status=\'draft\''), /permission denied/);
  await assert.rejects(db.query('DELETE FROM public.levels'), /permission denied/);
  await assert.rejects(db.query('SELECT public.sync_lessons_from_practice_sets()'), /permission denied/);
}));

test('question items never expose answers; answer_keys and questions stay closed', () => as('authenticated', B, async () => {
  const row = (await db.query("SELECT * FROM public.items WHERE kind='question' LIMIT 1")).rows[0];
  assert.deepEqual(Object.keys(row).sort(), ['content','created_at','id','kind','lesson_id','license','owner_id','position','question_id','source','status'].sort());
  assert.deepEqual(row.content, {});
  await assert.rejects(db.query('SELECT * FROM public.answer_keys'), /permission denied/);
  await assert.rejects(db.query('SELECT * FROM public.questions'), /permission denied/);
}));

test('owner sees own private lesson/items; another user and anon do not', async () => {
  await as('authenticated', A, async () => {
    assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE owner_id IS NOT NULL"), 1);
    assert.equal(await count("SELECT count(*) n FROM public.items WHERE owner_id IS NOT NULL"), 1);
    assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE title='Chung nháp'"), 0);
  });
  await as('authenticated', B, async () => {
    assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE owner_id IS NOT NULL"), 0);
    assert.equal(await count("SELECT count(*) n FROM public.items WHERE owner_id IS NOT NULL"), 0);
  });
  await as('anon', null, async () => assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE owner_id IS NOT NULL"), 0));
  await as('authenticated', A, async () => {
    await assert.rejects(db.query("UPDATE public.lessons SET status='published'"), /permission denied/);
    await assert.rejects(db.query("INSERT INTO public.items(lesson_id,kind,position,content) VALUES ('a0000000-0000-4000-8000-000000000001','vocab',9,'{}')"), /permission denied/);
  });
});

test('constraints: item owner follows lesson; kind/content, question ref and provenance rules', async () => {
  const owner = (await db.query("SELECT owner_id FROM public.items WHERE lesson_id='a0000000-0000-4000-8000-000000000001'")).rows[0].owner_id;
  assert.equal(owner, A);
  const lesson = 'a0000000-0000-4000-8000-000000000002';
  const bad = (sql, re) => assert.rejects(db.query(sql), re);
  await bad(`INSERT INTO public.items(lesson_id,kind,position,content) VALUES ('${lesson}','vocab',1,'{"term":"x"}')`, /ck_item_content_by_kind/);
  await bad(`INSERT INTO public.items(lesson_id,kind,position) VALUES ('${lesson}','question',1)`, /ck_item_question_ref/);
  await bad(`INSERT INTO public.items(lesson_id,kind,position,content) VALUES ('${lesson}','vocab',1,'[]')`, /violates check constraint/);
  await bad(`INSERT INTO public.items(lesson_id,kind,position,status,content) VALUES ('${lesson}','vocab',1,'published','{"term":"x","meaning":"y"}')`, /ck_item_published_provenance/);
  await bad(`UPDATE public.lessons SET status='published' WHERE id='${lesson}'`, /ck_lesson_published_provenance/);
  await bad(`INSERT INTO public.lessons(level,title,position) VALUES ('N9','x',1)`, /violates/);
  await bad(`INSERT INTO public.lessons(level,title,position) VALUES ('N5','dup',60)`, /uq_lessons_shared_position/);
  await db.query(`INSERT INTO public.lessons(level,title,position,owner_id) VALUES ('N5','private dup',60,$1)`, [B]);
});

test('seed 0003 loads published N5–N1 vocabulary with provenance, after the practice lessons', async () => {
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='vocab' AND status='published' AND btrim(source)<>'' AND btrim(license)<>''"), 8034);
  assert.equal(await count("SELECT count(*) n FROM public.lessons WHERE level='N3' AND practice_set_id IS NULL AND position<=3"), 0);
  assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='vocab' AND content->>'term'='学校'"), 1);
  await as('anon', null, async () => assert.equal(await count("SELECT count(*) n FROM public.items WHERE kind='vocab'"), 8034));
});
