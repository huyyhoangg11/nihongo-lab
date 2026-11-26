// Chỉ dùng test local: Auth giả lập, SQL thật chạy PGlite. Không dùng để deploy.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const db=new PGlite();
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;`);
for(const p of ['db/migrations/0001_initial.sql','db/migrations/0002_practice_sets_read_policy.sql','db/migrations/0003_auth_practice.sql','db/seeds/0001_practice_sets_demo.sql','db/seeds/0002_n3_starter.sql']) await db.exec(readFileSync(p,'utf8'));
const uid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
await db.query('INSERT INTO auth.users VALUES($1,$2)',[uid,JSON.stringify({display_name:'Người test'})]);
const user={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{display_name:'Người test'},created_at:new Date().toISOString()};
const token=()=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:uid,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'local-test-signature'].join('.');
let mode='normal',queue=Promise.resolve();
async function handle(req,res){
 const url=new URL(req.url,'http://localhost');let raw='';for await(const c of req)raw+=c;const body=raw?JSON.parse(raw):{};
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
 if(url.pathname==='/test/mode'){mode=body.mode;return send(200,{ok:true});}
 if(url.pathname==='/auth/v1/token' && url.searchParams.get('grant_type')!=='refresh_token' && (body.email!=='test@example.com' || body.password!=='testpass123'))return send(400,{message:'Invalid test credentials'});
 if(url.pathname==='/auth/v1/token')return send(200,{access_token:token(),refresh_token:'local-test-refresh',expires_in:3600,token_type:'bearer',user});
 if(url.pathname==='/auth/v1/user')return send(200,user);
 if(url.pathname==='/auth/v1/logout')return send(200,{});
 if(url.pathname==='/auth/v1/signup')return send(200,{user,session:null});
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
    const allowed={start_attempt:['p_set'],get_attempt:['p_attempt'],submit_attempt:['p_attempt','p_answers']};
    if(!allowed[name])return send(404,{});
    const args=allowed[name].map(k=>k==='p_answers'?JSON.stringify(body[k]):body[k]);
    result=(await db.query(`SELECT public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) AS value`,args)).rows[0].value;
   }
  }else if(name==='profiles')result=(await db.query('SELECT display_name FROM public.profiles')).rows[0]??null;
  else if(name==='attempts')result=(await db.query('SELECT id,status,started_at,correct_count,total_count FROM public.attempts ORDER BY started_at DESC LIMIT 50')).rows;
  else return send(404,{});
  send(200,result);
 }catch{send(400,{message:'fixture query rejected'});}finally{await db.exec('RESET ROLE');}
}
createServer((req,res)=>{queue=queue.then(()=>handle(req,res)).catch(()=>{res.writeHead(500);res.end('{}');});}).listen(54339,'127.0.0.1',()=>console.log('Local fixture ready'));
