// G5: kiểm tra RLS/GRANT trên môi trường THẬT bằng khóa public + tài khoản thử. Chỉ đọc; không ghi dữ liệu thật.
// Dùng: node --env-file=.env.local scripts/ops/verify-rls.mjs   (cần RLS_TEST_EMAIL, RLS_TEST_PASSWORD của tài khoản thử riêng)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.RLS_TEST_EMAIL, password = process.env.RLS_TEST_PASSWORD;
if (!url || !key) { console.error('Thiếu NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'); process.exit(2); }

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + detail}`); };
const call = async (path, { token, method = 'GET', body } = {}) => {
  const res = await fetch(`${url}${path}`, { method, headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: body && JSON.stringify(body) });
  let json = null; try { json = await res.json(); } catch { /* không có thân */ }
  return { status: res.status, json };
};
const denied = (r) => [401, 403, 404].includes(r.status) || (r.status === 200 && Array.isArray(r.json) && r.json.length === 0);
const forbidden = (r) => [401, 403, 404].includes(r.status) || (r.status === 400 && /permission|denied|not found/i.test(JSON.stringify(r.json)));

// 1) Vai trò anon: bảng nhạy cảm phải không đọc/ghi được.
for (const table of ['answer_keys', 'attempts', 'profiles', 'study_cards', 'item_notes', 'ai_usage', 'ai_cache', 'ai_drafts', 'ai_limits', 'set_reports']) {
  const r = await call(`/rest/v1/${table}?select=*&limit=1`);
  check(`anon không đọc được ${table}`, denied(r), `HTTP ${r.status} ${JSON.stringify(r.json)?.slice(0, 80)}`);
}
for (const table of ['practice_sets', 'questions', 'ai_limits', 'profiles']) {
  const r = await call(`/rest/v1/${table}`, { method: 'POST', body: { title: 'x' } });
  check(`anon không ghi được ${table}`, forbidden(r), `HTTP ${r.status}`);
}
const sets = await call('/rest/v1/practice_sets?select=id,owner_id&limit=200');
check('anon chỉ thấy bộ chung (owner_id null)', sets.status === 200 && Array.isArray(sets.json) && sets.json.every((s) => s.owner_id === null), `HTTP ${sets.status}`);
for (const fn of ['ai_reserve', 'create_private_set', 'list_my_sets', 'list_pending_sets', 'start_attempt']) {
  const r = await call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: {} });
  check(`anon không gọi được RPC ${fn}`, forbidden(r) || r.status === 404, `HTTP ${r.status}`);
}
const pub = await call('/rest/v1/rpc/list_practice_sets', { method: 'POST', body: {} });
check('anon gọi được list_practice_sets', pub.status === 200 && Array.isArray(pub.json), `HTTP ${pub.status}`);
const pubJson = JSON.stringify(pub.json ?? '');
check('danh sách công khai không lộ đáp án', !/correct_option_id|explanation/.test(pubJson));

// 2) Người dùng thử: không đọc dữ liệu người khác, không tự nâng quyền.
if (!email || !password) console.log('BỎ QUA  phần tài khoản thử (đặt RLS_TEST_EMAIL/RLS_TEST_PASSWORD để chạy)');
else {
  const login = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const session = await login.json();
  if (!session.access_token) { check('đăng nhập tài khoản thử', false, `HTTP ${login.status}`); }
  else {
    const t = session.access_token, me = session.user.id;
    const own = await call('/rest/v1/profiles?select=id,is_moderator', { token: t });
    check('user chỉ thấy profile của mình', own.status === 200 && own.json.length === 1 && own.json[0].id === me, `HTTP ${own.status}`);
    check('user không phải người kiểm duyệt', own.json?.[0]?.is_moderator === false);
    const up = await call(`/rest/v1/profiles?id=eq.${me}`, { token: t, method: 'PATCH', body: { is_moderator: true } });
    check('user không tự nâng quyền kiểm duyệt', forbidden(up), `HTTP ${up.status}`);
    const att = await call('/rest/v1/attempts?select=user_id&limit=100', { token: t });
    check('user chỉ thấy lượt làm của mình', att.status === 200 && att.json.every((a) => a.user_id === me), `HTTP ${att.status}`);
    const keys = await call('/rest/v1/answer_keys?select=*&limit=1', { token: t });
    check('user không đọc được answer_keys', denied(keys), `HTTP ${keys.status}`);
    const lim = await call('/rest/v1/ai_limits?select=*', { token: t });
    check('user không đọc được ai_limits', denied(lim), `HTTP ${lim.status}`);
    const ins = await call('/rest/v1/ai_usage', { token: t, method: 'POST', body: { user_id: me, kind: 'explain' } });
    check('user không tự ghi ai_usage', forbidden(ins), `HTTP ${ins.status}`);
    const mod = await call('/rest/v1/rpc/list_pending_sets', { token: t, method: 'POST', body: {} });
    check('user thường không gọi được list_pending_sets', mod.status !== 200, `HTTP ${mod.status}`);
    const mine = await call('/rest/v1/rpc/list_my_sets', { token: t, method: 'POST', body: {} });
    check('user gọi được list_my_sets (chỉ bộ của mình)', mine.status === 200 && Array.isArray(mine.json), `HTTP ${mine.status}`);
  }
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} đạt`);
process.exit(failed ? 1 : 0);
