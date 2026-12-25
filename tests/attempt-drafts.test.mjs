import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDb } from '../scripts/lib/pglite.mjs';

const sets = JSON.parse(readFileSync('content/practice/n3-starter.json', 'utf8'));
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let db, attempt;
const asUser = async (user, fn) => {
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const rpc = async (name, args = []) => (await db.query(`SELECT public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) AS value`, args)).rows[0].value;
const qs = sets[0].questions;

before(async () => {
  db = await createDb();
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)', [A, '{"display_name":"A"}', B, '{"display_name":"B"}']);
});
after(async () => db.close());

test('draft survives reload via get_attempt, never reveals keys, and can be cleared', () => asUser(A, async () => {
  attempt = await rpc('start_attempt', [sets[0].id]);
  assert.equal((await rpc('get_attempt', [attempt])).answers, null);
  await rpc('save_attempt_draft', [attempt, JSON.stringify({ [qs[0].id]: qs[0].options[1].id, [qs[1].id]: null })]);
  const view = await rpc('get_attempt', [attempt]);
  assert.deepEqual(view.answers, { [qs[0].id]: qs[0].options[1].id, [qs[1].id]: null });
  assert.equal(view.status, 'in_progress');
  assert(!JSON.stringify(view).includes('correct_option_id') && !JSON.stringify(view).includes('explanation'));
  // Lưu lại thay thế toàn bộ nháp trước đó.
  await rpc('save_attempt_draft', [attempt, '{}']);
  assert.deepEqual((await rpc('get_attempt', [attempt])).answers, {});
  await assert.rejects(db.query('SELECT draft_answers FROM public.attempts'), /permission denied/);
  await assert.rejects(db.query("UPDATE public.attempts SET draft_answers='{}'"), /permission denied/);
}));

test('draft validation: foreign question/option, non-object, other user, anon', async () => {
  await asUser(A, async () => {
    await assert.rejects(rpc('save_attempt_draft', [attempt, JSON.stringify({ [sets[1].questions[0].id]: null })]), /UNKNOWN_QUESTION/);
    await assert.rejects(rpc('save_attempt_draft', [attempt, JSON.stringify({ [qs[0].id]: qs[1].options[0].id })]), /INVALID_OPTION/);
    await assert.rejects(rpc('save_attempt_draft', [attempt, '[]']), /INVALID_ANSWERS/);
    await assert.rejects(rpc('save_attempt_draft', [attempt, 'null']), /INVALID_ANSWERS/);
  });
  await asUser(B, async () => assert.rejects(rpc('save_attempt_draft', [attempt, '{}']), /ATTEMPT_NOT_FOUND/));
  await db.exec('SET ROLE anon');
  try { await assert.rejects(rpc('save_attempt_draft', [attempt, '{}']), /permission denied/); } finally { await db.exec('RESET ROLE'); }
});

test('submit clears draft, scores from submitted answers, then draft saves are closed', () => asUser(A, async () => {
  await rpc('save_attempt_draft', [attempt, JSON.stringify({ [qs[0].id]: qs[0].correct_option_id })]);
  const answers = { [qs[0].id]: qs[0].correct_option_id, [qs[1].id]: qs[1].correct_option_id };
  const result = await rpc('submit_attempt', [attempt, JSON.stringify(answers)]);
  assert.equal(result.correct_count, 2);
  assert.deepEqual(result.answers, answers);
  await assert.rejects(rpc('save_attempt_draft', [attempt, '{}']), /ATTEMPT_CLOSED/);
}));

test('get_attempt keeps snapshot question order', () => asUser(B, async () => {
  const id = await rpc('start_attempt', [sets[1].id]);
  assert.deepEqual((await rpc('get_attempt', [id])).questions.map(q => q.id), sets[1].questions.map(q => q.id));
}));

test('legacy open attempt without snapshot is adopted instead of dead-ending', async () => {
  await db.query("INSERT INTO public.attempts(id,user_id,practice_set_id) VALUES ('c0000000-0000-4000-8000-000000000001',$1,$2)", [A, sets[2].id]);
  await asUser(A, async () => {
    await assert.rejects(rpc('get_attempt', ['c0000000-0000-4000-8000-000000000001']), /LEGACY_ATTEMPT/);
    assert.equal(await rpc('start_attempt', [sets[2].id]), 'c0000000-0000-4000-8000-000000000001');
    assert.equal((await rpc('get_attempt', ['c0000000-0000-4000-8000-000000000001'])).questions.length, 10);
  });
});
