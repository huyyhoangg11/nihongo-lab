import { spawn } from 'node:child_process';
const fixture=spawn(process.execPath,['scripts/mock-supabase.mjs'],{stdio:'inherit'});
const app=spawn('npm',['run','dev','--','--hostname','127.0.0.1','--port','3100'],{
 stdio:'inherit',env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54339',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'local-test-key'},
});
console.log('DEMO LOCAL: http://127.0.0.1:3100 — test@example.com / testpass123. Dữ liệu tạm, Auth giả lập, không gọi DB cloud.');
let closing=false;
function close(code=0){if(closing)return;closing=true;fixture.kill('SIGTERM');app.kill('SIGTERM');process.exitCode=code;}
process.on('SIGINT',()=>close());process.on('SIGTERM',()=>close());
fixture.on('exit',code=>close(code??0));app.on('exit',code=>close(code??0));
