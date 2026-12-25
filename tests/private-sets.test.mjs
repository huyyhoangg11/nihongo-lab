import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../scripts/lib/pglite.mjs';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  D = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', M = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', ANON = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
let db;
const asUser = async (user, fn) => {
  await db.exec(`SET ROLE ${user ? 'authenticated' : 'anon'}; SELECT set_config('request.jwt.claim.sub','${user ?? ''}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const rpc = async (name, args = []) => (await db.query(`SELECT public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) AS value`, args)).rows[0].value;
const question = (n, correct = 1) => ({ prompt: `問題${n}（　）`, options: [`a${n}`, `b${n}`, `c${n}`, `d${n}`], correct_index: correct, explanation: `Giải thích ${n}` });
const questions = JSON.stringify([question(1), question(2, 3)]);
const makeSet = async (user, title = 'Bộ riêng', source = 'ocr') => asUser(user, async () => {
  const draft = await rpc('save_ai_draft', ['N4', 'chủ đề', questions, source]);
  return rpc('create_private_set', [draft, title]);
});
const countSubmitted = (user, n) => db.query(`INSERT INTO public.attempts(user_id,practice_set_id,status,submitted_at,correct_count,total_count,content_snapshot,answers_snapshot)
  SELECT $1, id, 'submitted', now(), 0, 1, '{"questions":[]}', '{}' FROM public.practice_sets WHERE owner_id IS NULL LIMIT 1 `, [user]).then(async () => {
  // một bộ chung chỉ cho một lượt đang làm; nhiều lượt đã nộp thì hợp lệ.
  for (let i = 1; i < n; i++) await db.query(`INSERT INTO public.attempts(user_id,practice_set_id,status,submitted_at,correct_count,total_count,content_snapshot,answers_snapshot)
    SELECT $1, id, 'submitted', now(), 0, 1, '{"questions":[]}', '{}' FROM public.practice_sets WHERE owner_id IS NULL LIMIT 1`, [user]);
});

before(async () => {
  db = await createDb();
  for (const [id, name] of [[A, 'A'], [B, 'B'], [C, 'C'], [D, 'D'], [M, 'Mod']]) await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES ($1,$2)', [id, JSON.stringify({ display_name: name })]);
  await db.query('INSERT INTO auth.users(id,raw_user_meta_data,is_anonymous) VALUES ($1,$2,true)', [ANON, '{"display_name":"Khách"}']);
  await db.query('UPDATE public.profiles SET is_moderator = true WHERE id = $1', [M]);
});
after(async () => db.close());

test('OCR draft → private set: owner can practise it; draft is consumed; keys stay hidden until submit', async () => {
  const set = await makeSet(A, 'Đề từ ảnh');
  await asUser(A, async () => {
    assert.deepEqual(await rpc('list_ai_drafts'), []);
    const mine = await rpc('list_my_sets');
    assert.equal(mine.length, 1); assert.equal(mine[0].source, 'ocr'); assert.equal(mine[0].question_count, 2); assert.equal(mine[0].visibility, 'private');
    const attempt = await rpc('start_attempt', [set]);
    const view = await rpc('get_attempt', [attempt]);
    assert(!JSON.stringify(view).includes('correct_option_id') && !JSON.stringify(view).includes('Giải thích'));
    assert.equal(view.title, 'Đề từ ảnh');
    const q = view.questions[1];
    const submitted = await rpc('submit_attempt', [attempt, JSON.stringify({ [view.questions[0].id]: view.questions[0].options[1].id, [q.id]: q.options[0].id })]);
    assert.equal(submitted.correct_count, 1); // câu 1 đúng (index 1), câu 2 sai (đúng là index 3)
  });
});

test('private sets are invisible and unusable for others, anon and the public listing', async () => {
  const set = (await asUser(A, () => rpc('list_my_sets')))[0].id;
  await asUser(B, async () => {
    await assert.rejects(rpc('start_attempt', [set]), /SET_NOT_READY/);
    assert.equal((await db.query('SELECT * FROM public.practice_sets WHERE id=$1', [set])).rows.length, 0);
    assert.equal(await rpc('get_set_info', [set]), null);
    assert.deepEqual(await rpc('list_my_sets'), []);
    await assert.rejects(rpc('archive_my_set', [set]), /SET_NOT_FOUND/);
    await assert.rejects(rpc('set_link_sharing', [set, true]), /SET_NOT_FOUND/);
  });
  await asUser(null, async () => {
    assert.equal((await db.query('SELECT * FROM public.practice_sets WHERE owner_id IS NOT NULL')).rows.length, 0);
    assert.equal((await db.query('SELECT * FROM public.list_practice_sets()')).rows.every(r => r.title !== 'Đề từ ảnh'), true);
    await assert.rejects(rpc('list_my_sets'), /permission denied/);
    assert.deepEqual(await rpc('list_community_sets'), []);
  });
  await asUser(A, async () => assert.equal((await db.query('SELECT * FROM public.practice_sets WHERE owner_id IS NOT NULL')).rows.length, 1));
});

test('link sharing opens the set to others and can be revoked; direct writes are denied', async () => {
  const set = (await asUser(A, () => rpc('list_my_sets')))[0].id;
  await asUser(A, async () => {
    await assert.rejects(db.query('UPDATE public.practice_sets SET link_shared = true'), /permission denied/);
    await assert.rejects(db.query("UPDATE public.practice_sets SET visibility='public', moderation='approved'"), /permission denied/);
    await rpc('set_link_sharing', [set, true]);
  });
  await asUser(B, async () => {
    const info = await rpc('get_set_info', [set]);
    assert.equal(info.title, 'Đề từ ảnh'); assert.equal(info.is_owner, false); assert.equal(info.public, false);
    assert.equal(typeof (await rpc('start_attempt', [set])), 'string');
    assert.equal((await db.query('SELECT * FROM public.practice_sets WHERE id=$1', [set])).rows.length, 0); // vẫn không đọc được bảng
  });
  await asUser(A, () => rpc('set_link_sharing', [set, false]));
  await asUser(C, async () => { await assert.rejects(rpc('start_attempt', [set]), /SET_NOT_READY/); assert.equal(await rpc('get_set_info', [set]), null); });
});

test('draft validation rejects malformed questions on save, update and conversion', () => asUser(A, async () => {
  const bad = (mut) => JSON.stringify([mut(question(1))]);
  for (const mutate of [q => ({ ...q, options: ['x', 'x', 'y', 'z'] }), q => ({ ...q, options: ['a', 'b', 'c'] }), q => ({ ...q, correct_index: 4 }), q => ({ ...q, correct_index: '1' }),
    q => ({ ...q, prompt: '' }), q => ({ ...q, explanation: ' ' }), q => ({ ...q, options: ['a', 'b', 'c', 5] })]) {
    await assert.rejects(rpc('save_ai_draft', ['N5', 'chủ đề', bad(mutate), 'ai']), /INVALID_QUESTIONS/);
  }
  await assert.rejects(rpc('save_ai_draft', ['N5', 'chủ đề', questions, 'web']), /INVALID_SOURCE/);
  const draft = await rpc('save_ai_draft', ['N5', 'chủ đề', questions, 'ai']);
  await rpc('update_ai_draft', [draft, 'chủ đề mới', 'N3', JSON.stringify([question(9)])]);
  const got = await rpc('get_ai_draft', [draft]);
  assert.equal(got.topic, 'chủ đề mới'); assert.equal(got.level, 'N3'); assert.equal(got.questions[0].prompt, '問題9（　）');
  await assert.rejects(rpc('update_ai_draft', [draft, 'x y', 'N3', '[]']), /INVALID_QUESTIONS/);
  await assert.rejects(rpc('create_private_set', [draft, ' ']), /INVALID_TITLE/);
  await rpc('delete_ai_draft', [draft]);
}));

test('another user cannot read, edit or convert my draft', async () => {
  const draft = await asUser(A, () => rpc('save_ai_draft', ['N5', 'chủ đề', questions, 'ai']));
  await asUser(B, async () => {
    assert.equal(await rpc('get_ai_draft', [draft]), null);
    await assert.rejects(rpc('update_ai_draft', [draft, 'x y', 'N5', questions]), /DRAFT_NOT_FOUND/);
    await assert.rejects(rpc('create_private_set', [draft, 'Cướp']), /DRAFT_NOT_FOUND/);
  });
  await asUser(A, () => rpc('delete_ai_draft', [draft]));
});

test('H1 trust gate: publishing needs 3 submitted attempts and a non-anonymous account', async () => {
  const set = await makeSet(B, 'Đề cộng đồng');
  await asUser(B, async () => {
    assert.deepEqual(await rpc('my_trust'), { submitted_attempts: 0, required: 3, unlocked: false, is_moderator: false });
    await assert.rejects(rpc('submit_for_review', [set]), /TRUST_TOO_LOW/);
  });
  await countSubmitted(B, 3);
  await asUser(B, async () => assert.equal((await rpc('my_trust')).unlocked, true));
  await countSubmitted(ANON, 3);
  const anonSet = await makeSet(ANON, 'Đề khách');
  await asUser(ANON, async () => { assert.equal((await rpc('my_trust')).unlocked, false); await assert.rejects(rpc('submit_for_review', [anonSet]), /TRUST_TOO_LOW/); });
});

test('H1 moderation: pending is not public; only moderators review; approval publishes; rejection needs a note', async () => {
  const set = (await asUser(B, () => rpc('list_my_sets'))).find(s => s.title === 'Đề cộng đồng').id;
  await asUser(B, async () => {
    await rpc('submit_for_review', [set]);
    await assert.rejects(rpc('submit_for_review', [set]), /INVALID_STATE/);
    assert.equal((await rpc('list_my_sets')).find(s => s.id === set).moderation, 'pending');
    await assert.rejects(rpc('list_pending_sets'), /FORBIDDEN/);
    await assert.rejects(rpc('review_set', [set, true, '']), /FORBIDDEN/);
  });
  await asUser(C, async () => { assert.deepEqual(await rpc('list_community_sets'), []); await assert.rejects(rpc('start_attempt', [set]), /SET_NOT_READY/); });
  await asUser(M, async () => {
    const pending = await rpc('list_pending_sets');
    assert.equal(pending.length, 1); assert.equal(pending[0].questions.length, 2); assert.equal(pending[0].questions[0].correct, 'b1');
    await assert.rejects(rpc('review_set', [set, false, '  ']), /NOTE_REQUIRED/);
    await rpc('review_set', [set, false, 'Trích đề thi có bản quyền']);
  });
  await asUser(B, async () => {
    const mine = (await rpc('list_my_sets')).find(s => s.id === set);
    assert.equal(mine.moderation, 'rejected'); assert.match(mine.moderation_note, /bản quyền/);
    await rpc('submit_for_review', [set]); // sửa xong gửi lại
  });
  await asUser(M, async () => { await rpc('review_set', [set, true, '']); await assert.rejects(rpc('review_set', [set, true, '']), /SET_NOT_FOUND/); });
  await asUser(null, async () => { const list = await rpc('list_community_sets'); assert.equal(list.length, 1); assert.equal(list[0].title, 'Đề cộng đồng'); });
  await asUser(C, async () => {
    assert.equal((await rpc('get_set_info', [set])).public, true);
    assert.equal(typeof (await rpc('start_attempt', [set])), 'string');
  });
});

test('H1 reports: owner cannot report, one report per user, 3 distinct reports remove the set; moderators can remove', async () => {
  const set = (await asUser(B, () => rpc('list_my_sets'))).find(s => s.title === 'Đề cộng đồng').id;
  await asUser(B, async () => await assert.rejects(rpc('report_set', [set, 'tự báo']), /OWN_SET/));
  await asUser(C, async () => {
    await rpc('report_set', [set, 'Sai đáp án']);
    await rpc('report_set', [set, 'Sai đáp án 2']); // báo lại: bị bỏ qua, không tính thêm
    await assert.rejects(rpc('report_set', [set, 'x']), /violates check constraint/);
  });
  assert.equal((await db.query("SELECT count(*)::int n FROM public.set_reports WHERE set_id=$1", [set])).rows[0].n, 1);
  assert.equal((await db.query('SELECT moderation FROM public.practice_sets WHERE id=$1', [set])).rows[0].moderation, 'approved');
  await asUser(A, () => rpc('report_set', [set, 'Nội dung sai']));
  await asUser(D, async () => { await rpc('report_set', [set, 'Có lỗi chính tả']); });
  const row = (await db.query('SELECT moderation, visibility, link_shared FROM public.practice_sets WHERE id=$1', [set])).rows[0];
  assert.deepEqual(row, { moderation: 'removed', visibility: 'private', link_shared: false });
  await asUser(null, async () => assert.deepEqual(await rpc('list_community_sets'), []));
  // C đã có lượt đang làm (snapshot) nên vẫn tiếp tục được; người mới thì không mở được nữa.
  await asUser(ANON, async () => await assert.rejects(rpc('start_attempt', [set]), /SET_NOT_READY/));
  await asUser(B, async () => {
    await assert.rejects(rpc('set_link_sharing', [set, true]), /SET_NOT_FOUND/);
    await assert.rejects(rpc('submit_for_review', [set]), /INVALID_STATE/);
  });
  const other = await makeSet(A, 'Bộ khác');
  await asUser(M, async () => await rpc('moderate_remove', [other, 'Vi phạm']));
  assert.equal((await db.query('SELECT moderation FROM public.practice_sets WHERE id=$1', [other])).rows[0].moderation, 'removed');
  await asUser(C, async () => await assert.rejects(rpc('moderate_remove', [other, 'x']), /FORBIDDEN/));
});

test('archiving hides a set and clears sharing/pending, while old attempts keep their snapshot', async () => {
  const set = await makeSet(C, 'Bộ lưu trữ');
  await asUser(C, async () => {
    await rpc('set_link_sharing', [set, true]);
    const attempt = await rpc('start_attempt', [set]);
    await rpc('archive_my_set', [set]);
    assert.equal((await rpc('list_my_sets')).some(s => s.id === set), false);
    assert.equal((await rpc('get_attempt', [attempt])).title, 'Bộ lưu trữ');
  });
  await asUser(B, async () => {
    assert.equal(await rpc('get_set_info', [set]), null);
    await assert.rejects(rpc('start_attempt', [set]), /SET_NOT_READY/);
  });
});

test('no one can make themselves moderator or edit moderation columns directly', async () => {
  await asUser(A, async () => {
    await assert.rejects(db.query('UPDATE public.profiles SET is_moderator = true'), /permission denied/);
    await assert.rejects(db.query("UPDATE public.practice_sets SET moderation = 'approved'"), /permission denied/);
    await assert.rejects(db.query('INSERT INTO public.set_reports(set_id,user_id,reason) SELECT id,$1,$2 FROM public.practice_sets LIMIT 1', [A, 'xxx']), /permission denied/);
  });
});
