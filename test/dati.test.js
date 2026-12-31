import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMI, finestraDi, perche, valore, traguardi } from '../js/dati.js';
import { CATALOGO } from '../js/catalogo.js';
import { stato } from '../js/risposte.js';

const mun = { kind: 'municipality', publisher: 'Comune' }, naz = { kind: 'list', publisher: 'Ministero' };
test('ogni dato del catalogo sta in un tema, una volta sola', () => {
  assert.deepEqual(TEMI.flatMap(t => t.dati).sort(), Object.keys(CATALOGO).sort());
});
test('la finestra distingue chi pubblica, che cosa manca e che cosa non sappiamo', () => {
  assert.equal(finestraDi({ id: 'A01', state: 'available', latest: '2026', expected: '2026', sources: [mun] }), 'si');
  assert.equal(finestraDi({ id: 'A01', state: 'available', latest: '2024', expected: '2026', sources: [mun] }), 'vecchio');
  assert.equal(finestraDi({ id: 'A03', state: 'not_searched', reason: 'unreachable', sources: [naz] }), 'altri');
  assert.equal(finestraDi({ id: 'A01', state: 'missing', sources: [] }), 'manca');
  assert.equal(finestraDi({ id: 'A33', state: 'may_be_none', sources: [] }), 'fuori');
  assert.equal(finestraDi({ id: 'A01', state: 'not_searched', reason: 'unreachable', sources: [] }), 'boh');
});
test('solo missing è una mancanza', () => {
  for (const state of ['not_searched', 'unreadable', 'section_not_found', 'not_in_timetables', 'not_recognised']) { assert.notEqual(stato({ id: 'B06', state }), 'manca'); assert.notEqual(perche({ state })[1], 'manca'); }
  assert.equal(perche({ state: 'missing' })[0], 'manca');
  assert.equal(perche({ state: 'not_searched', reason: 'unreachable' })[1], 'il sito non risponde');
});
test('senza Cruscotto Italia i valori non si inventano', () => {
  for (const id of Object.keys(CATALOGO)) assert.doesNotMatch(JSON.stringify(valore({ id, sources: [naz], national: [] }, null) || ''), /NaN|undefined|null/);
  assert.deepEqual(valore({ id: 'C01', national: [{ counts: { residents: 56711 } }], sources: [naz] }, null), ['56.711', 'abitanti']);
});
test('i traguardi: un sito che non risponde è inesplorato, non in colpa', () => {
  const t = traguardi({ reading: { result: 'no_answer' }, datasets: [{ id: 'A01', state: 'not_searched', reason: 'unreachable', sources: [] }, { id: 'B01', state: 'available', sources: [{ kind: 'timetable', publisher: 'STA', license: 'CC0-1.0' }] }] });
  const n = Object.fromEntries(t.map(q => [q[0], q]));
  assert.equal(n['Porte aperte'][1], false); assert.match(n['Porte aperte'][2], /Non ancora esplorato/);
  assert.equal(n['Parla con le macchine'][1], true); assert.equal(n['Casa di vetro'][1], false);
});
test('un dato di un altro ente non sblocca i traguardi del comune', () => {
  const t = traguardi({ reading: { result: 'partial' }, datasets: [{ id: 'A03', state: 'available', best_format: 'CSV', sources: [naz] }] });
  assert.equal(t.find(q => q[0] === 'Prima pietra')[1], false); assert.equal(t.find(q => q[0] === 'Parla con le macchine')[1], false);
});
