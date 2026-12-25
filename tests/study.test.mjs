import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDb } from '../scripts/lib/pglite.mjs';

const sets = JSON.parse(readFileSync('content/practice/n3-starter.json', 'utf8'));
const qs = sets[0].questions;
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let db, lesson;
const as = async (role, user, fn) => {
  await db.exec(`SET ROLE ${role}; SELECT set_config('request.jwt.claim.sub','${user ?? ''}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
};
const rpc = async (name, args = []) => (await db.query(`SELECT public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) AS value`, args)).rows[0].value;
const one = async (sql, args) => (await db.query(sql, args)).rows[0];

before(async () => {
  db = await createDb();
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)', [A, '{"display_name":"A"}', B, '{"display_name":"B"}']);
  lesson = (await db.query("SELECT id FROM public.lessons WHERE level='N5' AND position=1")).rows[0].id;
});
after(async () => db.close());

test('anon browses levels, lessons, lesson items and search; learner RPCs are closed', () => as('anon', null, async () => {
  const levels = await rpc('list_level_overview');
  assert.deepEqual(levels.map(l => l.level), ['N5', 'N4', 'N3', 'N2', 'N1']);
  assert.equal(levels[0].vocab_count, 716);
  assert.equal(levels[2].lesson_count, 3 + 82 + 37); // 3 bài luyện + 82 bài từ vựng + 37 bài Kanji
  assert.deepEqual([levels[0].kanji_count, levels[0].grammar_count, levels[1].grammar_count, levels[2].grammar_count], [79, 12, 8, 0]);
  const lessons = await rpc('list_lessons', ['N3']);
  assert.equal(lessons.length, 122);
  assert.equal(lessons.filter(l => l.practice_set_id).length, 3);
  assert(lessons.every(l => l.enrolled_count === 0 && l.learned_count === 0));
  const detail = await rpc('get_lesson', [lesson]);
  assert.equal(detail.items.length, 25);
  assert(detail.source && detail.license);
  assert(detail.items.every(i => i.enrolled === false));
  assert.equal(await rpc('get_lesson', ['00000000-0000-4000-8000-000000000000']), null);
  for (const [fn, args] of [['enroll_lesson', [lesson]], ['due_cards', []], ['today_summary', []], ['mistake_reviews', []], ['set_daily_goal', [5]]])
    await assert.rejects(rpc(fn, args), /permission denied/);
  await assert.rejects(db.query('SELECT * FROM public.study_cards'), /permission denied/);
}));

test('search matches kanji, kana and meaning, ranks exact first, and treats wildcards literally', () => as('anon', null, async () => {
  const byKanji = await rpc('search_vocab', ['学校']);
  assert.equal(byKanji[0].term, '学校');
  assert(byKanji[0].lesson_id && byKanji[0].level);
  assert((await rpc('search_vocab', ['がっこう'])).some(r => r.term === '学校'));
  assert((await rpc('search_vocab', ['school'])).length > 0);
  assert.equal((await rpc('search_vocab', ['%'])).length, 0);
  assert.equal((await rpc('search_vocab', ['_'])).length, 0);
  assert.equal((await rpc('search_vocab', ['   '])).length, 0);
  assert.equal((await rpc('search_vocab', ['x'.repeat(61)])).length, 0);
  assert.equal((await rpc('search_vocab', ['e', 500])).length, 50);
  assert.equal((await rpc('search_vocab', ['e', 3])).length, 3);
}));

test('enroll is idempotent, scoped to the user, and rejects unknown lessons', async () => {
  await as('authenticated', A, async () => {
    assert.equal(await rpc('enroll_lesson', [lesson]), 25);
    assert.equal(await rpc('enroll_lesson', [lesson]), 0);
    await assert.rejects(rpc('enroll_lesson', ['00000000-0000-4000-8000-000000000000']), /LESSON_NOT_FOUND/);
    const detail = await rpc('get_lesson', [lesson]);
    assert(detail.items.every(i => i.enrolled && !i.learned));
    assert.equal((await rpc('list_lessons', ['N5']))[0].enrolled_count, 25);
  });
  await as('authenticated', B, async () => {
    assert.equal((await db.query('SELECT * FROM public.study_cards')).rows.length, 0);
    assert((await rpc('get_lesson', [lesson])).items.every(i => !i.enrolled));
    assert.equal((await rpc('due_cards')).due_total, 0);
  });
});

test('SRS: again/good/easy move boxes, schedule by interval, and future cards are closed', async () => {
  const tomorrow = (await one("SELECT (public.app_today() + 1)::text AS d")).d;
  const [c1, c2, c3] = await as('authenticated', A, async () => (await rpc('due_cards', [3])).cards);
  assert.equal((await as('authenticated', A, () => rpc('due_cards', [3]))).due_total, 25);
  await as('authenticated', A, async () => {
    const good = await rpc('review_card', [c1.item_id, 'good']);
    assert.equal(good.box, 1);
    assert.equal(good.due_on, tomorrow);
    const easy = await rpc('review_card', [c2.item_id, 'easy']);
    assert.equal(easy.box, 2);
    assert.equal((await rpc('review_card', [c3.item_id, 'again'])).box, 0);
    await assert.rejects(rpc('review_card', [c1.item_id, 'good']), /CARD_NOT_DUE/);
    await assert.rejects(rpc('review_card', [c3.item_id, 'perfect']), /INVALID_RATING/);
    assert.equal((await rpc('due_cards')).due_total, 23); // c3 vẫn đến hạn hôm nay
  });
  // Lại sau khi lên hộp tính một lần quên.
  await db.exec(`UPDATE public.study_cards SET due_on = public.app_today() WHERE item_id = '${c1.item_id}'`);
  await as('authenticated', A, async () => assert.equal((await rpc('review_card', [c1.item_id, 'again'])).box, 0));
  assert.equal((await one(`SELECT lapses, reps FROM public.study_cards WHERE item_id=$1`, [c1.item_id])).lapses, 1);
  await as('authenticated', B, () => assert.rejects(rpc('review_card', [c1.item_id, 'good']), /CARD_NOT_FOUND/));
  // Mười lần đạt liên tiếp không vượt hộp 6 (60 ngày).
  await db.exec(`UPDATE public.study_cards SET box=5, due_on=public.app_today() WHERE item_id='${c2.item_id}'`);
  await as('authenticated', A, async () => assert.equal((await rpc('review_card', [c2.item_id, 'easy'])).box, 6));
  assert.equal(Number((await one('SELECT public.srs_interval(6) n')).n), 60);
});

test('wrong answers on submit enter the mistake book; blanks do not; keys stay hidden until answered', async () => {
  const id = await as('authenticated', A, async () => {
    const attempt = await rpc('start_attempt', [sets[0].id]);
    const wrong = qs[0].options.find(o => o.id !== qs[0].correct_option_id).id;
    await rpc('submit_attempt', [attempt, JSON.stringify({ [qs[0].id]: wrong, [qs[1].id]: qs[1].correct_option_id, [qs[2].id]: null })]);
    return attempt;
  });
  const rows = (await db.query("SELECT question_id, wrong_count, resolved FROM public.mistake_book WHERE user_id=$1", [A])).rows;
  assert.deepEqual(rows.map(r => r.question_id), [qs[0].id]);
  await as('authenticated', A, async () => {
    const review = await rpc('mistake_reviews');
    assert.equal(review.due_total, 1);
    assert.equal(review.open_total, 1);
    assert.equal(review.questions[0].options.length, 4);
    assert(!JSON.stringify(review).includes('correct_option_id') && !JSON.stringify(review).includes('explanation'));
    await rpc('submit_attempt', [id, '{}']); // gọi lại khi đã nộp: không ghi thêm lỗi
  });
  assert.equal((await one('SELECT wrong_count FROM public.mistake_book WHERE user_id=$1', [A])).wrong_count, 1);
  await as('authenticated', B, async () => {
    assert.equal((await rpc('mistake_reviews')).open_total, 0);
    await assert.rejects(rpc('answer_mistake', [qs[0].id, qs[0].correct_option_id]), /MISTAKE_NOT_FOUND/);
  });
});

test('answering a mistake: wrong resets, three correct in a row resolve it, bad options rejected', async () => {
  const wrong = qs[0].options.find(o => o.id !== qs[0].correct_option_id).id;
  await as('authenticated', A, async () => {
    await assert.rejects(rpc('answer_mistake', [qs[0].id, qs[1].options[0].id]), /INVALID_OPTION/);
    const bad = await rpc('answer_mistake', [qs[0].id, wrong]);
    assert.equal(bad.correct, false);
    assert.equal(bad.correct_option_id, qs[0].correct_option_id);
    assert(bad.explanation.length > 10);
  });
  assert.equal((await one('SELECT wrong_count FROM public.mistake_book')).wrong_count, 2);
  for (let i = 1; i <= 3; i++) {
    await db.exec('UPDATE public.mistake_book SET due_on = public.app_today()');
    const res = await as('authenticated', A, () => rpc('answer_mistake', [qs[0].id, qs[0].correct_option_id]));
    assert.equal(res.correct, true);
    assert.equal(res.resolved, i === 3);
  }
  await as('authenticated', A, async () => {
    assert.equal((await rpc('mistake_reviews')).open_total, 0);
    await assert.rejects(rpc('answer_mistake', [qs[0].id, qs[0].correct_option_id]), /MISTAKE_NOT_FOUND/);
  });
});

test('today summary counts distinct passed reviews, streak across days, and goal bounds', async () => {
  await as('authenticated', A, async () => {
    const before = await rpc('today_summary');
    assert.equal(before.goal, 10);
    assert.equal(before.studied_today, true);
    assert(before.done_today >= 2 && before.streak >= 1);
    await rpc('set_daily_goal', [25]);
    assert.equal((await rpc('today_summary')).goal, 25);
    for (const bad of [0, 201, -1]) await assert.rejects(rpc('set_daily_goal', [bad]), /INVALID_GOAL/);
  });
  // Streak: hôm qua và hôm kia có hoạt động, hôm nay chưa.
  await db.exec(`DELETE FROM public.review_log WHERE user_id='${B}'`);
  await db.exec(`INSERT INTO public.review_log(user_id,kind,ref_id,rating,reviewed_on)
    SELECT '${B}','card','${lesson}','good',public.app_today()-n FROM generate_series(1,3) n`);
  await as('authenticated', B, async () => {
    const s = await rpc('today_summary');
    assert.deepEqual([s.streak, s.studied_today, s.done_today], [3, false, 0]);
  });
  await db.exec(`DELETE FROM public.review_log WHERE user_id='${B}' AND reviewed_on = public.app_today()-1`);
  await as('authenticated', B, async () => assert.equal((await rpc('today_summary')).streak, 0));
});

test('learner tables are read-only and owner-scoped for the web roles', async () => {
  await as('authenticated', B, async () => {
    for (const t of ['study_cards', 'mistake_book', 'review_log']) {
      assert.equal((await db.query(`SELECT * FROM public.${t} WHERE user_id <> $1`, [B])).rows.length, 0);
      await assert.rejects(db.query(`DELETE FROM public.${t}`), /permission denied/);
    }
    await assert.rejects(db.query("UPDATE public.profiles SET daily_goal=200"), /permission denied/);
    await assert.rejects(rpc('record_attempt_mistakes', [lesson]), /permission denied/);
  });
});
