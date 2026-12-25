// Chỉ dùng test local: Auth giả lập, SQL thật chạy PGlite. Không dùng để deploy.
import { createServer } from 'node:http';
import { createDb } from './lib/pglite.mjs';
const db=await createDb();
const uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
await db.query('INSERT INTO auth.users VALUES($1,$2)',[uid,JSON.stringify({display_name:'Người test'})]);
const user={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{display_name:'Người test'},created_at:new Date().toISOString()};
const token=()=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:uid,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'local-test-signature'].join('.');
let mode='normal',queue=Promise.resolve(),anonymous=false;
const currentUser=()=>anonymous?{...user,email:undefined,is_anonymous:true,user_metadata:{}}:{...user,is_anonymous:false};
async function handle(req,res){
 const url=new URL(req.url,'http://localhost');let raw='';for await(const c of req)raw+=c;const body=raw?JSON.parse(raw):{};
 const send=(code,data,headers={})=>{res.writeHead(code,{'Content-Type':'application/json',...headers});res.end(JSON.stringify(data));};
 if(url.pathname==='/test/mode'){mode=body.mode;return send(200,{ok:true});}
 if(url.pathname==='/auth/v1/token' && url.searchParams.get('grant_type')!=='refresh_token' && (body.email!=='test@example.com' || body.password!=='testpass123'))return send(400,{message:'Invalid test credentials'});
 if(url.pathname==='/auth/v1/token'){anonymous=false;return send(200,{access_token:token(),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer',user:currentUser()});}
 if(url.pathname==='/auth/v1/user')return req.method==='PUT'?send(body.email==='taken@example.com'?422:200,body.email==='taken@example.com'?{message:'email exists'}:{...currentUser(),new_email:body.email}):send(200,currentUser());
 if(url.pathname==='/auth/v1/logout'){anonymous=false;return send(200,{});}
 if(url.pathname==='/auth/v1/signup'){
  if(!body.email){anonymous=true;return send(200,{access_token:token(),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer',user:currentUser()});}
  return send(200,{user,session:null});
 }
 if(url.pathname==='/auth/v1/recover')return body.email==='slow@example.com'?send(429,{message:'rate limit'}):send(200,{});
 if(url.pathname==='/auth/v1/resend')return send(200,{message_id:'local'});
 if(url.pathname==='/auth/v1/verify'){
  if(body.token_hash==='bad')return send(400,{message:'invalid token'});
  anonymous=false;return send(200,{access_token:token(),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer',user:currentUser()});
 }
 if(url.pathname==='/test/reset'){await db.exec('DELETE FROM public.attempts');anonymous=false;mode='normal';return send(200,{ok:true});}
 if(url.pathname==='/test/study-reset'){
  await db.exec("DELETE FROM public.ai_usage; DELETE FROM public.ai_cache; DELETE FROM public.ai_drafts; DELETE FROM public.set_reports; DELETE FROM public.study_cards; DELETE FROM public.item_notes; DELETE FROM public.mistake_book; DELETE FROM public.review_log; DELETE FROM public.attempts; UPDATE public.profiles SET daily_goal=10, is_moderator=false");
  await db.exec("DELETE FROM public.practice_set_questions WHERE practice_set_id IN (SELECT id FROM public.practice_sets WHERE owner_id IS NOT NULL); DELETE FROM public.practice_sets WHERE owner_id IS NOT NULL; DELETE FROM public.questions WHERE source_note IN ('ocr','ai')");
  for(let i=0;i<(body.mistakes??0);i++)await db.query("INSERT INTO public.mistake_book(user_id,question_id,due_on,last_wrong_on) SELECT $1,question_id,public.app_today(),public.app_today() FROM public.practice_set_questions WHERE practice_set_id='d5d9a7e3-57bc-5989-92ab-cdc1eb07f50a' ORDER BY position LIMIT 1 OFFSET $2",[uid,i]);
  if(body.streakDays)await db.query("INSERT INTO public.review_log(user_id,kind,ref_id,rating,reviewed_on) SELECT $1,'card',$1,'good',public.app_today()-n FROM generate_series(1,$2::int) n",[uid,body.streakDays]);
  anonymous=false;mode='normal';return send(200,{ok:true});
 }
 if(url.pathname==='/test/moderator'){await db.query('UPDATE public.profiles SET is_moderator=$1 WHERE id=$2',[!!body.on,uid]);return send(200,{ok:true});}
 if(url.pathname==='/test/attempts'){
  await db.exec("DELETE FROM public.attempts");
  for(let i=0;i<(body.count??0);i++)await db.query("INSERT INTO public.attempts(user_id,practice_set_id,status,started_at,submitted_at,correct_count,total_count) VALUES($1,'d5d9a7e3-57bc-5989-92ab-cdc1eb07f50a','submitted',now()-($2||' minutes')::interval,now()-($2||' minutes')::interval,$3,10)",[uid,String(i+1),i%11]);
  return send(200,{ok:true});
 }
 const logged=req.headers.authorization?.includes('local-test-signature');
 await db.exec(`SET ROLE ${logged?'authenticated':'anon'}; SELECT set_config('request.jwt.claim.sub','${logged?uid:''}',false)`);
 try {
  let result;
  const name=url.pathname.split('/').pop();
  if(url.pathname.includes('/rpc/')){
   if(name==='list_practice_sets'){
    if(mode==='error')return send(503,{message:'fixture offline'});
    if(mode==='empty')return send(200,[]);
    if(mode==='slow')await new Promise(r=>setTimeout(r,1500));
    result=(await db.query('SELECT * FROM public.list_practice_sets()')).rows;
   }else{
    if(name==='submit_attempt' && mode==='submit-error')return send(503,{message:'fixture offline'});
    if(name==='get_attempt' && mode==='attempt-error')return send(503,{message:'fixture offline'});
    if(name==='get_attempt' && mode==='attempt-slow')await new Promise(r=>setTimeout(r,1500));
    const allowed={start_attempt:['p_set'],get_attempt:['p_attempt'],submit_attempt:['p_attempt','p_answers'],save_attempt_draft:['p_attempt','p_answers'],
     list_level_overview:[],list_lessons:['p_level'],get_lesson:['p_lesson'],search_vocab:['p_query','p_limit'],enroll_lesson:['p_lesson'],due_cards:['p_limit'],
     review_card:['p_item','p_rating'],mistake_reviews:['p_limit'],answer_mistake:['p_question','p_option'],set_daily_goal:['p_goal'],today_summary:[],get_kanji:['p_character'],search_kanji:['p_query','p_limit'],ai_reserve:['p_kind','p_key'],save_ai_draft:['p_level','p_topic','p_questions','p_source'],get_ai_draft:['p_id'],update_ai_draft:['p_id','p_topic','p_level','p_questions'],create_private_set:['p_draft','p_title'],list_my_sets:[],archive_my_set:['p_set'],set_link_sharing:['p_set','p_on'],get_set_info:['p_set'],my_trust:[],submit_for_review:['p_set'],list_community_sets:[],list_pending_sets:[],review_set:['p_set','p_approve','p_note'],report_set:['p_set','p_reason'],moderate_remove:['p_set','p_note'],list_ai_drafts:[],delete_ai_draft:['p_id'],ai_finish:['p_usage','p_status','p_model','p_input','p_output','p_key','p_response'],save_item_note:['p_item','p_body'],progress_overview:[]};
    if(mode==='study-error' && allowed[name] && !['start_attempt','get_attempt','submit_attempt','save_attempt_draft'].includes(name))return send(503,{message:'fixture offline'});
    if(name==='save_attempt_draft' && mode==='draft-error')return send(503,{message:'fixture offline'});
    if(!allowed[name])return send(404,{});
    const args=allowed[name].map(k=>body[k]!==null&&typeof body[k]==='object'?JSON.stringify(body[k]):body[k]);
    result=(await db.query(`SELECT public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) AS value`,args)).rows[0].value;
   }
  }else if(name==='profiles')result=(await db.query('SELECT display_name FROM public.profiles')).rows[0]??null;
  else if(name==='attempts'){
   const status=url.searchParams.get('status')?.replace('eq.','');
   const where=status?'WHERE status=$1':'';const args=status?[status]:[];
   const total=Number((await db.query(`SELECT count(*) n FROM public.attempts ${where}`,args)).rows[0].n);
   if(req.method==='HEAD')return send(200,{}, {'Content-Range':`*/${total}`});
   const offset=Number(url.searchParams.get('offset')??0),limit=Number(url.searchParams.get('limit')??50);
   if(offset>0&&offset>=total)return send(416,{code:'PGRST103',message:'Requested range not satisfiable'});
   const rows=(await db.query(`SELECT id,status,started_at,correct_count,total_count FROM public.attempts ${where} ORDER BY started_at DESC LIMIT ${limit} OFFSET ${offset}`,args)).rows;
   return send(200,rows,{'Content-Range':`${rows.length?offset:'*'}${rows.length?'-'+(offset+rows.length-1):''}/${total}`});
  }
  else return send(404,{});
  send(200,result);
 }catch(e){send(400,{message:String(e?.message??'fixture query rejected')});}finally{await db.exec('RESET ROLE');}
}
createServer((req,res)=>{queue=queue.then(()=>handle(req,res)).catch(()=>{res.writeHead(500);res.end('{}');});}).listen(54339,'127.0.0.1',()=>console.log('Local fixture ready'));
