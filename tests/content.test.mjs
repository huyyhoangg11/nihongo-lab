import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent, validatePractice, validateLessons } from '../scripts/content/validate.mjs';

const sets = () => JSON.parse(readFileSync('content/practice/n3-starter.json', 'utf8'));
const lessons = () => JSON.parse(readFileSync('tests/fixtures/lesson-sample.json', 'utf8'));

test('repository content passes validation: 3 × 10 questions, N5–N1 vocabulary lessons', () => {
  const { practice, lessons: l, errors } = loadContent();
  assert.deepEqual(errors, []);
  assert.equal(practice[0].data.length, 3);
  for (const set of practice[0].data) assert.equal(set.questions.length, 10);
  const all = l.flatMap(f => f.data);
  assert.deepEqual([...new Set(all.map(x => x.level))].sort(), ['N1', 'N2', 'N3', 'N4', 'N5']);
  assert(all.every(x => x.status === 'published' && x.source && x.license));
  assert(all.reduce((n, x) => n + x.items.length, 0) > 7000);
});

test('practice validator rejects duplicate ids, bad keys, thin explanations and wrong option counts', () => {
  const dup = sets(); dup[1].questions[0].id = dup[0].questions[0].id;
  assert(validatePractice(dup).some(e => e.includes('id trùng')));
  const key = sets(); key[0].questions[0].correct_option_id = '00000000-0000-4000-8000-000000000000';
  assert(validatePractice(key).some(e => e.includes('correct_option_id')));
  const thin = sets(); thin[0].questions[0].explanation = 'ngắn';
  assert(validatePractice(thin).some(e => e.includes('explanation')));
  const three = sets(); three[0].questions[0].options.pop();
  assert(validatePractice(three).some(e => e.includes('4 lựa chọn')));
  const same = sets(); same[0].questions[0].options[1].content = same[0].questions[0].options[0].content;
  assert(validatePractice(same).some(e => e.includes('trùng nội dung')));
  assert(validatePractice([]).length > 0);
});

test('lesson validator enforces kind content, provenance for published, unique slug/position', () => {
  const noTerm = lessons(); delete noTerm[0].items[0].content.term;
  assert(validateLessons(noTerm).some(e => e.includes('content.term')));
  const published = lessons(); published[0].status = 'published'; published[0].license = '';
  assert(validateLessons(published).some(e => e.includes('source và license')));
  const question = lessons(); question[0].items[0].kind = 'question';
  assert(validateLessons(question).some(e => e.includes('kind')));
  const twice = [...lessons(), ...lessons()];
  const errors = validateLessons(twice);
  assert(errors.some(e => e.includes('slug trùng')) && errors.some(e => e.includes('vị trí trùng')));
  const badLevel = lessons(); badLevel[0].level = 'N9';
  assert(validateLessons(badLevel).some(e => e.includes('level')));
});
