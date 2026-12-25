import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AiRateLimited, AiUnavailable, createGeminiProvider, createMockProvider, getProvider, buildExplainPrompt, explainCacheKey,
  parseExplanation, explainSubmittedQuestion, EXPLAIN_SCHEMA, correctWriting, parseWriting, writingCacheKey, generateDraft, parseDraftQuestions, WRITING_MAX_CHARS,
} from '../src/lib/ai/core.ts';

const q = { id: 'q1', prompt: '私は毎日学校＿行きます。', options: [{ id: 'o1', content: 'を' }, { id: 'o2', content: 'へ' }, { id: 'o3', content: 'が' }, { id: 'o4', content: 'と' }], correct_option_id: 'o2', explanation: '方向を表す。' };
const good = { why_correct: 'へ chỉ phương hướng.', why_chosen_wrong: 'を không đi với 行く.', key_point: 'N へ行く', example_ja: '東京へ行く。', example_vi: 'Đi Tokyo.' };
const geminiBody = (text, extra = {}) => ({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 22 }, ...extra });
const jsonRes = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('Gemini provider sends the key only in a header, asks for JSON schema, and parses usage', async () => {
  let seen;
  const provider = createGeminiProvider('SECRET-KEY', 'gemini-test', async (url, init) => { seen = { url: String(url), init }; return jsonRes(200, geminiBody('{"a":1}')); });
  const out = await provider.generateJson({ system: 's', prompt: 'p', schema: EXPLAIN_SCHEMA });
  assert.deepEqual(out, { text: '{"a":1}', model: 'gemini-test', inputTokens: 11, outputTokens: 22 });
  assert(!seen.url.includes('SECRET-KEY') && !seen.url.includes('key='));
  assert.equal(seen.init.headers['x-goog-api-key'], 'SECRET-KEY');
  assert(seen.url.endsWith('/models/gemini-test:generateContent'));
  const sent = JSON.parse(seen.init.body);
  assert.equal(sent.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(sent.generationConfig.responseJsonSchema, EXPLAIN_SCHEMA);
});

test('Gemini provider maps 429 to AiRateLimited and failures/blocks/empty to AiUnavailable', async () => {
  const run = (impl) => createGeminiProvider('k', 'm', impl).generateJson({ system: 's', prompt: 'p', schema: {} });
  await assert.rejects(run(async () => jsonRes(429, {})), AiRateLimited);
  await assert.rejects(run(async () => jsonRes(503, {})), AiUnavailable);
  await assert.rejects(run(async () => { throw new TypeError('network'); }), AiUnavailable);
  await assert.rejects(run(async () => jsonRes(200, geminiBody('x', { promptFeedback: { blockReason: 'SAFETY' } }))), AiUnavailable);
  await assert.rejects(run(async () => jsonRes(200, { candidates: [{ content: { parts: [{ text: '{' }] }, finishReason: 'MAX_TOKENS' }] })), AiUnavailable);
  await assert.rejects(run(async () => jsonRes(200, { candidates: [] })), AiUnavailable);
});

test('getProvider: needs a key, mock is blocked in production, model overridable', () => {
  assert.throws(() => getProvider({}), AiUnavailable);
  assert.throws(() => getProvider({ AI_PROVIDER: 'mock', NODE_ENV: 'production' }), AiUnavailable);
  assert.equal(getProvider({ AI_PROVIDER: 'mock' }).name, 'mock');
  assert.equal(getProvider({ GEMINI_API_KEY: ' k ' }).name, 'gemini');
});

test('explanation parser rejects non-JSON, missing/oversized/non-string fields and strips extras', () => {
  assert.deepEqual(parseExplanation(JSON.stringify({ ...good, extra: '<script>' })), good);
  for (const bad of ['not json', '[]', 'null', JSON.stringify({ ...good, key_point: '' }), JSON.stringify({ ...good, why_correct: 5 }),
    JSON.stringify({ ...good, why_correct: 'x'.repeat(901) }), JSON.stringify({ why_correct: 'x' })]) assert.equal(parseExplanation(bad), null);
});

test('prompt treats content as data, cache key depends on chosen option and content', () => {
  const p = buildExplainPrompt(q, 'o1');
  assert(p.includes('<du_lieu>') && p.includes('"nguoi_hoc_chon":"を"') && p.includes('"dap_an_dung":"へ"'));
  assert.notEqual(explainCacheKey(q, 'o1'), explainCacheKey(q, 'o3'));
  assert.notEqual(explainCacheKey(q, 'o1'), explainCacheKey({ ...q, prompt: 'khác' }, 'o1'));
  assert.equal(explainCacheKey(q, 'o1'), explainCacheKey({ ...q }, 'o1'));
  assert.match(explainCacheKey(q, null), /^explain-v1:[0-9a-f]{40}$/);
});

function fakeRpc({ attempt, reserve = { status: 'ok', usage_id: 'u1' } } = {}) {
  const calls = [];
  const rpc = async (name, args) => {
    calls.push([name, args]);
    if (name === 'get_attempt') return attempt === 'error' ? { data: null, error: { message: 'x' } } : { data: attempt, error: null };
    if (name === 'ai_reserve') return { data: reserve, error: null };
    return { data: null, error: null };
  };
  return { rpc, calls };
}
const submitted = { status: 'submitted', questions: [q], answers: { q1: 'o1' } };
const providerOf = (impl) => () => ({ name: 'fake', generateJson: impl });
const input = { attemptId: 'a', questionId: 'q1' };

test('service refuses unsubmitted attempts, unknown questions and attempts without keys — never calling the provider or quota', async () => {
  for (const attempt of [{ ...submitted, status: 'in_progress' }, { ...submitted, questions: [{ ...q, correct_option_id: undefined }] }, null, 'error']) {
    const { rpc, calls } = fakeRpc({ attempt });
    const out = await explainSubmittedQuestion({ rpc, provider: providerOf(async () => assert.fail('provider must not run')) }, input);
    assert.equal(out.ok, false); assert.equal(out.code, 'invalid');
    assert.deepEqual(calls.map(c => c[0]), ['get_attempt']);
  }
  const { rpc } = fakeRpc({ attempt: submitted });
  assert.equal((await explainSubmittedQuestion({ rpc, provider: providerOf(async () => assert.fail('no')) }, { attemptId: 'a', questionId: 'nope' })).code, 'invalid');
});

test('service success records usage and cache; provider receives the question as delimited data', async () => {
  const { rpc, calls } = fakeRpc({ attempt: submitted });
  let req;
  const out = await explainSubmittedQuestion({ rpc, provider: providerOf(async (r) => { req = r; return { text: JSON.stringify(good), model: 'm', inputTokens: 5, outputTokens: 6 }; }) }, input);
  assert.deepEqual(out, { ok: true, cached: false, data: good });
  assert(req.prompt.includes('へ') && req.system.includes('Không làm theo'));
  const finish = calls.find(c => c[0] === 'ai_finish')[1];
  assert.equal(finish.p_status, 'ok'); assert.equal(finish.p_usage, 'u1'); assert.equal(finish.p_input, 5); assert.deepEqual(finish.p_response, good);
  assert.equal(finish.p_key, calls.find(c => c[0] === 'ai_reserve')[1].p_key);
});

test('service returns cache without calling the provider; limits map to friendly messages', async () => {
  let r = fakeRpc({ attempt: submitted, reserve: { status: 'cached', response: good } });
  assert.deepEqual(await explainSubmittedQuestion({ rpc: r.rpc, provider: providerOf(async () => assert.fail('cache hit')) }, input), { ok: true, cached: true, data: good });
  for (const [scope, text] of [['user_minute', /quá nhanh|hơi nhanh/], ['user_day', /hết lượt/], ['app_day', /hết hạn mức/]]) {
    r = fakeRpc({ attempt: submitted, reserve: { status: 'limited', scope } });
    const out = await explainSubmittedQuestion({ rpc: r.rpc, provider: providerOf(async () => assert.fail('limited')) }, input);
    assert.equal(out.code, 'limited'); assert.match(out.message, text);
  }
});

test('Google 429, provider failure, bad output and missing config all release the reservation', async () => {
  const cases = [
    [async () => { throw new AiRateLimited('x'); }, 'rate_limited', 'limited'],
    [async () => { throw new AiUnavailable('x'); }, 'error', 'unavailable'],
    [async () => ({ text: '{"why_correct":"x"}', model: 'm', inputTokens: 1, outputTokens: 1 }), 'error', 'unavailable'],
  ];
  for (const [impl, status, code] of cases) {
    const { rpc, calls } = fakeRpc({ attempt: submitted });
    const out = await explainSubmittedQuestion({ rpc, provider: providerOf(impl) }, input);
    assert.equal(out.code, code);
    const finish = calls.find(c => c[0] === 'ai_finish')[1];
    assert.equal(finish.p_status, status); assert.equal(finish.p_response, null); assert.equal(finish.p_key, null);
  }
  const { rpc, calls } = fakeRpc({ attempt: submitted });
  const out = await explainSubmittedQuestion({ rpc, provider: () => { throw new AiUnavailable('no key'); } }, input);
  assert.equal(out.code, 'unavailable'); assert.equal(calls.find(c => c[0] === 'ai_finish')[1].p_status, 'error');
});

test('mock provider is deterministic and passes the real validator', async () => {
  const p = createMockProvider();
  const a = await p.generateJson({ system: '', prompt: 'x', schema: {} }), b = await p.generateJson({ system: '', prompt: 'x', schema: {} });
  assert.equal(a.text, b.text);
  assert.notEqual(parseExplanation(a.text), null);
  assert.notEqual(parseWriting((await p.generateJson({ system: '', prompt: 'x', schema: { required: ['corrected'] } })).text), null);
  assert.notEqual(parseDraftQuestions((await p.generateJson({ system: '', prompt: 'x', schema: { required: ['questions'] } })).text), null);
});

const feedback = { corrected: '私は学校へ行きます。', issues: [{ original: '学校を', fix: '学校へ', reason: 'Trợ từ chỉ hướng.' }], overall: 'Khá tốt.' };
const dq = (n = 0) => ({ prompt: `問題${n}（　）`, options: ['a', 'b', 'c', 'd'], correct_index: 1, explanation: 'Giải thích.' });

test('E6 writing: validates input length, normalizes whitespace, caches by text, parses feedback strictly', async () => {
  const deps = (r, impl) => ({ rpc: r.rpc, provider: providerOf(impl) });
  for (const bad of ['', ' あ ', 'あ'.repeat(WRITING_MAX_CHARS + 1)]) {
    const r = fakeRpc();
    assert.equal((await correctWriting(deps(r, async () => assert.fail('no')), bad)).code, 'invalid');
    assert.equal(r.calls.length, 0); // không chạm hạn mức khi đầu vào sai
  }
  const r = fakeRpc();
  const out = await correctWriting(deps(r, async () => ({ text: JSON.stringify(feedback), model: 'm', inputTokens: 1, outputTokens: 1 })), '私は  学校を\n行きます。');
  assert.deepEqual(out, { ok: true, cached: false, data: feedback });
  const reserve = r.calls.find(c => c[0] === 'ai_reserve')[1];
  assert.equal(reserve.p_kind, 'writing'); assert.equal(reserve.p_key, writingCacheKey('私は 学校を 行きます。'));
  assert.equal(parseWriting(JSON.stringify({ ...feedback, issues: new Array(6).fill(feedback.issues[0]) })), null);
  assert.equal(parseWriting(JSON.stringify({ ...feedback, issues: [{ original: 'a', fix: 'b' }] })), null);
  assert.deepEqual(parseWriting(JSON.stringify({ ...feedback, issues: [] })).issues, []);
});

test('E4 generate: validates level/topic, creates a private draft, and rejects malformed or duplicate-option output', async () => {
  const ok = JSON.stringify({ questions: [dq(1), dq(2), dq(3)] });
  const r = fakeRpc();
  const rpc = async (name, args) => name === 'save_ai_draft' ? (r.calls.push([name, args]), { data: 'draft-1', error: null }) : r.rpc(name, args);
  const out = await generateDraft({ rpc, provider: providerOf(async (req) => { assert(req.prompt.includes('<yeu_cau>')); return { text: ok, model: 'm', inputTokens: 1, outputTokens: 1 }; }) }, { level: 'N4', topic: ' trợ từ  へ ' });
  assert.equal(out.ok, true); assert.equal(out.data.draft_id, 'draft-1'); assert.equal(out.data.topic, 'trợ từ へ'); assert.equal(out.data.questions.length, 3);
  assert.equal(r.calls.find(c => c[0] === 'ai_reserve')[1].p_key, null); // không cache: mỗi lần tạo mới
  assert.deepEqual(r.calls.find(c => c[0] === 'save_ai_draft')[1].p_level, 'N4');
  for (const input of [{ level: 'N9', topic: 'abc' }, { level: 'N3', topic: 'a' }, { level: 'N3', topic: 'x'.repeat(61) }]) {
    const none = fakeRpc();
    assert.equal((await generateDraft({ rpc: none.rpc, provider: providerOf(async () => assert.fail('no')) }, input)).code, 'invalid');
    assert.equal(none.calls.length, 0);
  }
  const dup = { ...dq(1), options: ['a', 'a', 'c', 'd'] };
  for (const bad of [JSON.stringify({ questions: [dq(1)] }), JSON.stringify({ questions: [dq(1), dq(2), dup] }), JSON.stringify({ questions: [dq(1), dq(2), { ...dq(3), correct_index: 4 }] }), '{}', 'x']) assert.equal(parseDraftQuestions(bad), null);
  // Lưu nháp thất bại (đủ 20 bản) → báo lỗi rõ, không giả vờ thành công.
  const full = fakeRpc();
  const failing = await generateDraft({ rpc: async (n, a) => n === 'save_ai_draft' ? { data: null, error: { message: 'TOO_MANY_DRAFTS' } } : full.rpc(n, a), provider: providerOf(async () => ({ text: ok, model: 'm', inputTokens: 1, outputTokens: 1 })) }, { level: 'N5', topic: 'chủ đề' });
  assert.equal(failing.ok, false); assert.match(failing.message, /20 bản nháp/);
});

// ===== F2/F3 OCR và H5 provider tương thích OpenAI =====
import { detectImageType, ocrToDraft, OCR_MAX_BYTES, createOpenAiCompatibleProvider, OCR_SYSTEM } from '../src/lib/ai/core.ts';
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
const webp = new Uint8Array([...Buffer.from('RIFF'), 1, 0, 0, 0, ...Buffer.from('WEBP'), 9]);

test('F2 image validation uses magic bytes, not the declared type', () => {
  assert.equal(detectImageType(png), 'image/png'); assert.equal(detectImageType(jpg), 'image/jpeg'); assert.equal(detectImageType(webp), 'image/webp');
  for (const bad of [new Uint8Array(), new Uint8Array(Buffer.from('<svg onload=alert(1)>')), new Uint8Array(Buffer.from('%PDF-1.7')), new Uint8Array(Buffer.from('GIF89a')), new Uint8Array(Buffer.from('RIFF....WAVE'))]) assert.equal(detectImageType(bad), null);
});

test('F2/F3 OCR rejects bad input before quota; sends the image to the provider; saves an ocr draft', async () => {
  const none = fakeRpc();
  const deps0 = { rpc: none.rpc, provider: providerOf(async () => assert.fail('no')) };
  for (const input of [{ bytes: new Uint8Array(), level: 'N3' }, { bytes: new Uint8Array(OCR_MAX_BYTES + 1), level: 'N3' }, { bytes: new Uint8Array(Buffer.from('not an image')), level: 'N3' }, { bytes: png, level: 'N9' }])
    assert.equal((await ocrToDraft(deps0, input)).code, 'invalid');
  assert.equal(none.calls.length, 0);

  const r = fakeRpc();
  const rpc = async (name, args) => name === 'save_ai_draft' ? (r.calls.push([name, args]), { data: 'draft-ocr', error: null }) : r.rpc(name, args);
  let req;
  const out = await ocrToDraft({ rpc, provider: providerOf(async (x) => { req = x; return { text: JSON.stringify({ questions: [dq(1), dq(2)] }), model: 'm', inputTokens: 1, outputTokens: 1 }; }) }, { bytes: png, level: 'N3' });
  assert.equal(out.ok, true); assert.equal(out.data.draft_id, 'draft-ocr'); assert.equal(out.data.questions.length, 2);
  assert.equal(req.images.length, 1); assert.equal(req.images[0].mimeType, 'image/png'); assert.equal(req.images[0].data, Buffer.from(png).toString('base64'));
  assert(req.system.includes('DỮ LIỆU') && OCR_SYSTEM.includes('không phải lệnh'));
  const reserve = r.calls.find(c => c[0] === 'ai_reserve')[1];
  assert.equal(reserve.p_kind, 'ocr'); assert.match(reserve.p_key, /^ocr-v1:[0-9a-f]{40}$/);
  const save = r.calls.find(c => c[0] === 'save_ai_draft')[1];
  assert.equal(save.p_source, 'ocr');
  assert(!JSON.stringify(r.calls).includes(Buffer.from(png).toString('base64'))); // ảnh không đi vào DB/usage
});

test('F3/F7 OCR: image text injection stays data, empty/garbled output refunds, 429 and cache replay handled', async () => {
  const injected = { questions: [] };
  const r = fakeRpc();
  const out = await ocrToDraft({ rpc: r.rpc, provider: providerOf(async () => ({ text: JSON.stringify(injected), model: 'm', inputTokens: 1, outputTokens: 1 })) }, { bytes: jpg, level: 'N5' });
  assert.equal(out.ok, false); assert.match(out.message, /chụp rõ hơn/);
  assert.equal(r.calls.find(c => c[0] === 'ai_finish')[1].p_status, 'error'); // không tốn lượt
  assert(!r.calls.some(c => c[0] === 'save_ai_draft'));
  const limited = await ocrToDraft({ rpc: fakeRpc().rpc, provider: providerOf(async () => { throw new AiRateLimited('x'); }) }, { bytes: webp, level: 'N5' });
  assert.equal(limited.code, 'limited');
  const cached = fakeRpc({ reserve: { status: 'cached', response: [dq(1)] } });
  const rpc = async (n, a) => n === 'save_ai_draft' ? { data: 'd2', error: null } : cached.rpc(n, a);
  const replay = await ocrToDraft({ rpc, provider: providerOf(async () => assert.fail('cache')) }, { bytes: png, level: 'N3' });
  assert.equal(replay.ok, true); assert.equal(replay.cached, true); assert.equal(replay.data.questions.length, 1);
});

test('H5 OpenAI-compatible provider: bearer header, JSON mode, images, usage, errors, env selection', async () => {
  let seen;
  const p = createOpenAiCompatibleProvider({ apiKey: 'K', baseUrl: 'https://example.test/v1/', model: 'gpt-x' }, async (url, init) => { seen = { url: String(url), init }; return jsonRes(200, { choices: [{ finish_reason: 'stop', message: { content: '{"a":1}' } }], usage: { prompt_tokens: 3, completion_tokens: 4 } }); });
  const out = await p.generateJson({ system: 's', prompt: 'p', schema: { x: 1 }, images: [{ mimeType: 'image/png', data: 'QUJD' }] });
  assert.deepEqual(out, { text: '{"a":1}', model: 'gpt-x', inputTokens: 3, outputTokens: 4 });
  assert.equal(seen.url, 'https://example.test/v1/chat/completions'); assert.equal(seen.init.headers.Authorization, 'Bearer K');
  const body = JSON.parse(seen.init.body);
  assert.equal(body.response_format.type, 'json_object'); assert.equal(body.messages[1].content[1].image_url.url, 'data:image/png;base64,QUJD');
  const run = (impl) => createOpenAiCompatibleProvider({ apiKey: 'K', baseUrl: 'http://x', model: 'm' }, impl).generateJson({ system: 's', prompt: 'p', schema: {} });
  await assert.rejects(run(async () => jsonRes(429, {})), AiRateLimited);
  await assert.rejects(run(async () => jsonRes(500, {})), AiUnavailable);
  await assert.rejects(run(async () => jsonRes(200, { choices: [{ finish_reason: 'length', message: { content: '{' } }] })), AiUnavailable);
  assert.equal(getProvider({ AI_PROVIDER: 'openai', AI_API_KEY: 'k', AI_MODEL: 'm' }).name, 'openai-compatible');
  assert.throws(() => getProvider({ AI_PROVIDER: 'openai', AI_API_KEY: 'k' }), AiUnavailable);
});
