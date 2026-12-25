import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../scripts/lib/pglite.mjs';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let db;
const asUser = async (user, fn) => {
  await db.exec(`SET ROLE ${user ? 'authenticated' : 'anon'}; SELECT set_config('request.jwt.claim.sub','${user ?? ''}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const rpc = async (name, args = []) => (await db.query(`SELECT public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) AS value`, args)).rows[0].value;
const reserve = (kind = 'explain', key = null) => rpc('ai_reserve', [kind, key]);
const finish = (id, status = 'ok', key = null, response = null) => rpc('ai_finish', [id, status, 'mock', 10, 20, key, response && JSON.stringify(response)]);
const reset = () => db.exec('DELETE FROM public.ai_usage; DELETE FROM public.ai_cache');

before(async () => {
  db = await createDb({ seeds: false });
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)', [A, '{"display_name":"A"}', B, '{"display_name":"B"}']);
});
after(async () => db.close());

test('reserve → finish stores usage and a per-user cache; cache hit costs no quota', () => asUser(A, async () => {
  const r = await reserve('explain', 'key-explain-1');
  assert.equal(r.status, 'ok');
  await finish(r.usage_id, 'ok', 'key-explain-1', { why: 'x' });
  const hit = await reserve('explain', 'key-explain-1');
  assert.deepEqual(hit, { status: 'cached', response: { why: 'x' } });
  assert.equal((await db.query("SELECT count(*)::int n FROM public.ai_usage")).rows[0].n, 1);
  await assert.rejects(finish(r.usage_id, 'ok'), /USAGE_NOT_FOUND/); // đã đóng, không đóng lại
}));

test('cache is private to its owner and kind', async () => {
  await asUser(B, async () => assert.equal((await reserve('explain', 'key-explain-1')).status, 'ok'));
  await asUser(A, async () => assert.equal((await reserve('generate', 'key-explain-1')).status, 'ok'));
  await reset();
});

test('per-user minute limit, error/429 refunds, and other users unaffected', async () => {
  await asUser(A, async () => {
    const ids = [];
    for (let i = 0; i < 3; i++) { const r = await reserve(); assert.equal(r.status, 'ok'); ids.push(r.usage_id); }
    const blocked = await reserve();
    assert.deepEqual(blocked, { status: 'limited', scope: 'user_minute', retry_after: 60 });
    await finish(ids[0], 'rate_limited');
    assert.equal((await reserve()).status, 'ok'); // lượt bị Google 429 không tính
    await finish(ids[1], 'error');
  });
  await asUser(B, async () => assert.equal((await reserve()).status, 'ok'));
  await reset();
});

test('daily user limit and app-wide limit use limits table', async () => {
  const old = "now() - interval '5 minutes'";
  await db.exec(`UPDATE public.ai_limits SET user_day = 4, app_day = 6`);
  await db.query(`INSERT INTO public.ai_usage(user_id,kind,status,created_at) SELECT $1,'explain','ok',${old} FROM generate_series(1,4)`, [A]);
  await asUser(A, async () => assert.deepEqual(await reserve(), { status: 'limited', scope: 'user_day' }));
  await db.query(`INSERT INTO public.ai_usage(user_id,kind,status,created_at) SELECT $1,'explain','ok',${old} FROM generate_series(1,2)`, [B]);
  await asUser(B, async () => assert.deepEqual(await reserve(), { status: 'limited', scope: 'app_day' }));
  await db.exec('UPDATE public.ai_limits SET user_day = 15, app_day = 200'); await reset();
});

test('app minute limit counts every user', async () => {
  await db.exec('UPDATE public.ai_limits SET app_minute = 2');
  await asUser(A, async () => { assert.equal((await reserve()).status, 'ok'); });
  await asUser(B, async () => { assert.equal((await reserve()).status, 'ok'); assert.equal((await reserve()).scope, 'app_minute'); });
  await db.exec('UPDATE public.ai_limits SET app_minute = 8'); await reset();
});

test('web roles cannot write or read limits directly; anon and bad input are rejected', async () => {
  await asUser(A, async () => {
    await assert.rejects(db.query("INSERT INTO public.ai_usage(user_id,kind) VALUES ($1,'explain')", [A]), /permission denied/);
    await assert.rejects(db.query("INSERT INTO public.ai_cache(user_id,kind,cache_key,response) VALUES ($1,'explain','abcdefgh','{}')", [A]), /permission denied/);
    await assert.rejects(db.query('UPDATE public.ai_limits SET user_day = 999999'), /permission denied/);
    await assert.rejects(db.query('SELECT * FROM public.ai_limits'), /permission denied/);
    await assert.rejects(reserve('bogus'), /INVALID_KIND/);
    await assert.rejects(reserve('explain', 'short'), /INVALID_KEY/);
    const r = await reserve();
    await assert.rejects(finish(r.usage_id, 'pending'), /INVALID_STATUS/);
  });
  await asUser(null, async () => await assert.rejects(reserve(), /permission denied/));
  await reset();
});

test('a user cannot close or cache through another user usage row; reads are owner-scoped', async () => {
  const id = await asUser(A, async () => (await reserve('explain', 'key-explain-2')).usage_id);
  await asUser(B, async () => {
    await assert.rejects(finish(id, 'ok', 'key-explain-2', { x: 1 }), /USAGE_NOT_FOUND/);
    assert.equal((await db.query('SELECT * FROM public.ai_usage')).rows.length, 0);
  });
  await asUser(A, async () => {
    await finish(id, 'ok', 'key-explain-2', { x: 1 });
    assert.equal((await db.query('SELECT * FROM public.ai_usage')).rows.length, 1);
    assert.equal((await db.query('SELECT * FROM public.ai_cache')).rows.length, 1);
  });
  await asUser(B, async () => assert.equal((await db.query('SELECT * FROM public.ai_cache')).rows.length, 0));
});

test('E4 drafts: owner-scoped, capped at 20, delete only own, no direct writes, anon denied', async () => {
  const qs = JSON.stringify([{ prompt: 'p', options: ['a', 'b', 'c', 'd'], correct_index: 0, explanation: 'e' }]);
  const id = await asUser(A, async () => {
    await assert.rejects(db.query("INSERT INTO public.ai_drafts(user_id,level,topic,questions) VALUES ($1,'N5','xx','[]')", [A]), /permission denied/);
    await assert.rejects(rpc('save_ai_draft', ['N9', 'chủ đề', qs]), /violates check constraint/);
    await assert.rejects(rpc('save_ai_draft', ['N5', 'chủ đề', '{}']), /violates check constraint/);
    const draft = await rpc('save_ai_draft', ['N5', 'chủ đề', qs]);
    const list = await rpc('list_ai_drafts');
    assert.equal(list.length, 1); assert.equal(list[0].id, draft); assert.equal(list[0].topic, 'chủ đề');
    return draft;
  });
  await asUser(B, async () => {
    assert.deepEqual(await rpc('list_ai_drafts'), []);
    await rpc('delete_ai_draft', [id]); // không xóa được của người khác (không báo lỗi, không có tác dụng)
    assert.equal((await db.query('SELECT * FROM public.ai_drafts')).rows.length, 0);
  });
  await asUser(A, async () => {
    assert.equal((await rpc('list_ai_drafts')).length, 1);
    for (let i = 0; i < 19; i++) await rpc('save_ai_draft', ['N4', 'chủ đề', qs]);
    await assert.rejects(rpc('save_ai_draft', ['N4', 'chủ đề', qs]), /TOO_MANY_DRAFTS/);
    await rpc('delete_ai_draft', [id]);
    assert.equal((await rpc('list_ai_drafts')).length, 19);
  });
  await asUser(null, async () => await assert.rejects(rpc('list_ai_drafts'), /permission denied/));
});
