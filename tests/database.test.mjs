import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const db = new PGlite();
const sets = JSON.parse(readFileSync('content/n3-starter.json','utf8'));
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
async function asUser(user, fn) {
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${user}',false)`);
  try { return await fn(); } finally { await db.exec('RESET ROLE'); }
}
const rpc = async (name, args=[]) => (await db.query(`SELECT public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) AS value`,args)).rows[0].value;
let attempt;
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
  CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  GRANT USAGE ON SCHEMA auth TO anon,authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;`);
  for (const path of ['db/migrations/0001_initial.sql','db/migrations/0002_practice_sets_read_policy.sql','db/migrations/0003_auth_practice.sql','db/seeds/0001_practice_sets_demo.sql','db/seeds/0002_n3_starter.sql']) await db.exec(readFileSync(path,'utf8'));
  await db.query('INSERT INTO auth.users VALUES ($1,$2),($3,$4)',[A,JSON.stringify({display_name:'  '}),B,JSON.stringify({display_name:'B'})]);
});
after(async()=>db.close());
test('content: 3 × 10, four distinct choices, valid key and explanation',()=>{
 assert.equal(sets.length,3);const ids=new Set();
 for(const s of sets){assert.equal(s.questions.length,10);for(const q of s.questions){assert(!ids.has(q.id));ids.add(q.id);assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(o=>o.content)).size,4);assert(q.options.some(o=>o.id===q.correct_option_id));assert(q.explanation.length>20);}}
});
test('anon: only published N3 metadata, empty demo not ready; no answers or RPC grading',async()=>{
 await db.exec('SET ROLE anon');
 try {
  const rows=(await db.query('SELECT * FROM public.list_practice_sets()')).rows;
  assert.equal(rows.length,4);assert(rows.every(s=>s.status==='published'&&s.level==='N3'));
  assert.equal(rows.filter(s=>s.ready).length,3);
  await assert.rejects(db.query('SELECT * FROM public.answer_keys'),/permission denied/);
  await assert.rejects(rpc('start_attempt',[sets[0].id]),/permission denied/);
  await assert.rejects(rpc('practice_content',[sets[0].id]),/permission denied/);
 } finally {await db.exec('RESET ROLE');}
});
test('profile fallback and RLS owner isolation',async()=>asUser(A,async()=>{
 const rows=(await db.query('SELECT * FROM public.profiles')).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].display_name,'Người học');
 await assert.rejects(db.query("UPDATE public.profiles SET display_name='forged'"),/permission denied/);
}));
test('start rejects demo/draft, reuses open attempt, hides key before submit',async()=>asUser(A,async()=>{
 await assert.rejects(rpc('start_attempt',['11111111-1111-4111-8111-111111111111']),/SET_NOT_READY/);
 await assert.rejects(rpc('start_attempt',['22222222-2222-4222-8222-222222222222']),/SET_NOT_READY/);
 attempt=await rpc('start_attempt',[sets[0].id]);
 assert.equal(await rpc('start_attempt',[sets[0].id]),attempt);
 const view=await rpc('get_attempt',[attempt]);assert.equal(view.questions.length,10);
 assert(!JSON.stringify(view).includes('correct_option_id'));assert(!JSON.stringify(view).includes('explanation'));
 await assert.rejects(db.query('SELECT content_snapshot FROM public.attempts'),/permission denied/);
 await assert.rejects(db.query("UPDATE public.attempts SET correct_count=10"),/permission denied/);
 await assert.rejects(db.query('SELECT * FROM public.answer_keys'),/permission denied/);
}));
test('user B cannot read, submit or see user A attempt in history',async()=>asUser(B,async()=>{
 assert.equal((await db.query('SELECT id FROM public.attempts')).rows.length,0);
 await assert.rejects(rpc('get_attempt',[attempt]),/ATTEMPT_NOT_FOUND/);
 await assert.rejects(rpc('submit_attempt',[attempt,JSON.stringify({})]),/ATTEMPT_NOT_FOUND/);
}));
test('reject foreign questions, cross-question options and forged points; rollback stays in progress',async()=>asUser(A,async()=>{
 const q=sets[0].questions;
 for(const answers of [{[q[0].id]:q[1].correct_option_id},{[sets[1].questions[0].id]:null},{correct_count:10},{[q[0].id]:123}]) await assert.rejects(rpc('submit_attempt',[attempt,JSON.stringify(answers)]),/UNKNOWN_QUESTION|INVALID_OPTION/);
 assert.equal((await rpc('get_attempt',[attempt])).status,'in_progress');
}));
test('snapshot stable after editing original; scoring handles correct, wrong, blank; retry immutable',async()=>{
 const qs=sets[0].questions;
 await db.query("UPDATE public.questions SET prompt='Edited later' WHERE id=$1",[qs[0].id]);
 await db.query("UPDATE public.answer_keys SET correct_option_id=$1,explanation='Edited explanation' WHERE question_id=$2",[qs[0].options.find(o=>o.id!==qs[0].correct_option_id).id,qs[0].id]);
 await asUser(A,async()=>{
  const answers={};for(const q of qs.slice(0,7)) answers[q.id]=q.correct_option_id;
  answers[qs[7].id]=qs[7].options.find(o=>o.id!==qs[7].correct_option_id).id;
  answers[qs[8].id]=null;
  const result=await rpc('submit_attempt',[attempt,JSON.stringify(answers)]);
  assert.equal(result.correct_count,7);assert.equal(result.total_count,10);
  assert.equal(result.questions[0].prompt,qs[0].prompt);assert.equal(result.questions[0].explanation,qs[0].explanation);
  assert.deepEqual(await rpc('submit_attempt',[attempt,'{}']),result);
  assert.notEqual(await rpc('start_attempt',[sets[0].id]),attempt);
 });
});
test('incomplete options block starting despite published flag',async()=>{
 const s=sets[2],q=s.questions[0],unused=q.options.find(o=>o.id!==q.correct_option_id);
 await db.query('DELETE FROM public.question_options WHERE id=$1',[unused.id]);
 await asUser(B,async()=>assert.rejects(rpc('start_attempt',[s.id]),/SET_NOT_READY/));
});
test('zero options/key remains safely unready rather than crashing catalog',async()=>{
 const q=sets[2].questions[0];
 await db.query('DELETE FROM public.answer_keys WHERE question_id=$1',[q.id]);
 await db.query('DELETE FROM public.question_options WHERE question_id=$1',[q.id]);
 const rows=(await db.query('SELECT * FROM public.list_practice_sets()')).rows;
 assert.equal(rows.find(s=>s.id===sets[2].id).ready,false);
});
test('empty submission scores zero; role alone without auth uid cannot start',async()=>{
 await asUser(B,async()=>{
  const id=await rpc('start_attempt',[sets[1].id]);
  const result=await rpc('submit_attempt',[id,'{}']);assert.equal(result.correct_count,0);assert.equal(result.total_count,10);
 });
 await asUser('',async()=>assert.rejects(rpc('start_attempt',[sets[0].id]),/AUTH_REQUIRED/));
});
