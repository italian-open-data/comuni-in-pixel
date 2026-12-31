import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, windowState, whyUnseen, headline, achievements } from '../js/content.js';
import { CATALOG } from '../js/catalog.js';
import { status, score } from '../js/status.js';

const own = { kind: 'municipality', publisher: 'Comune' }, national = { kind: 'list', publisher: 'Ministero' };
test('every dataset of the catalog is in one theme, once', () => {
  assert.deepEqual(THEMES.flatMap(t => t.datasets).sort(), Object.keys(CATALOG).sort());
});
test('a window tells who publishes, what is missing and what we do not know', () => {
  assert.equal(windowState({ id: 'A01', state: 'available', latest: '2026', expected: '2026', sources: [own] }), 'found');
  assert.equal(windowState({ id: 'A01', state: 'available', latest: '2024', expected: '2026', sources: [own] }), 'old');
  assert.equal(windowState({ id: 'A03', state: 'not_searched', reason: 'unreachable', sources: [national] }), 'elsewhere');
  assert.equal(windowState({ id: 'A01', state: 'missing', sources: [] }), 'missing');
  assert.equal(windowState({ id: 'A33', state: 'may_be_none', sources: [] }), 'maybe_none');
  assert.equal(windowState({ id: 'A01', state: 'not_searched', reason: 'unreachable', sources: [] }), 'unknown');
});
test('only "missing" is something missing', () => {
  for (const state of ['not_searched', 'unreadable', 'section_not_found', 'not_in_timetables', 'not_recognised']) { assert.notEqual(status({ id: 'B06', state }), 'missing'); assert.notEqual(whyUnseen({ state })[0], 'missing'); }
  assert.deepEqual(whyUnseen({ state: 'missing' }), ['missing', 'manca']);
  assert.equal(whyUnseen({ state: 'not_searched', reason: 'unreachable' })[1], 'il sito non risponde');
});
test('the score leaves out what does not count', () => {
  const s = score({ datasets: [{ id: 'A01', sources: [own] }, { id: 'A02', state: 'missing' }, { id: 'A16', state: 'may_be_none' }, { id: 'C02', state: 'not_searched' }] });
  assert.equal(s.total, 2); assert.equal(s.score, 50);
});
test('without Cruscotto Italia no value is made up', () => {
  for (const id of Object.keys(CATALOG)) assert.doesNotMatch(JSON.stringify(headline({ id, sources: [national], national: [] }, null) || ''), /NaN|undefined|null/);
  assert.deepEqual(headline({ id: 'C01', national: [{ counts: { residents: 56711 } }], sources: [national] }, null), ['56.711', 'abitanti']);
});
test('achievements: a site that does not answer is unexplored, not at fault', () => {
  const t = achievements({ reading: { result: 'no_answer' }, datasets: [{ id: 'A01', state: 'not_searched', reason: 'unreachable', sources: [] }, { id: 'B01', state: 'available', sources: [{ kind: 'timetable', publisher: 'STA', license: 'CC0-1.0' }] }] });
  const n = Object.fromEntries(t.map(q => [q[0], q]));
  assert.equal(n['Porte aperte'][1], false); assert.match(n['Porte aperte'][2], /Non ancora esplorato/);
  assert.equal(n['Parla con le macchine'][1], true); assert.equal(n['Casa di vetro'][1], false);
});
test('what another body publishes unlocks no achievement of the municipality', () => {
  const t = achievements({ reading: { result: 'partial' }, datasets: [{ id: 'A03', state: 'available', best_format: 'CSV', sources: [national] }] });
  assert.equal(t.find(q => q[0] === 'Prima pietra')[1], false); assert.equal(t.find(q => q[0] === 'Parla con le macchine')[1], false);
});
test('what is missing in the town hall is the next step, before what could not be read', () => {
  const t = achievements({ reading: { result: 'partial' }, datasets: [{ id: 'A01', state: 'missing', sources: [] }, { id: 'A02', state: 'not_recognised', sources: [] }] });
  assert.match(t.find(q => q[0] === 'Casa di vetro')[2], /il dato che manca/);
});
