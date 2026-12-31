import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vista, partenza, contiene, contieneCirca, riquadro, rilievo } from '../js/scena.js';

const quadrato = (x, y, l) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l], [x, y]];
test('un arcipelago si apre sull\'isola più grande, non sul mare in mezzo', () => {
  const isole = [quadrato(15, 42, .03), quadrato(15.3, 42.1, .005)], v = partenza([], riquadro(isole.flat()), isole);
  assert.ok(Math.abs(v.lon - 15.015) < .001 && v.m < Vista.su(riquadro(isole.flat())).m / 3);
});
test('la vista di partenza sta sulla città, non sulla frazione lontana', () => {
  const citta = Array.from({ length: 80 }, (_, i) => [12 + i % 9 * .001, 45 + (i / 9 | 0) * .001]), v = partenza([...citta, ...Array.from({ length: 12 }, () => [12.3, 45.2])], [11.9, 44.9, 12.4, 45.3], null);
  assert.ok(Math.abs(v.lon - 12.004) < .01 && Math.abs(v.lat - 45.004) < .01);
});
test('da pixel a gradi e ritorno', () => { const v = new Vista(15.9, 41.26, 10), [x, y] = v.xy(...v.ll(40, 200)); assert.ok(Math.abs(x - 40) < 1e-6 && Math.abs(y - 200) < 1e-6); });
test('un buco nel confine è fuori', () => { const d = contiene([quadrato(0, 0, 10), quadrato(4, 4, 2)]); assert.ok(d([1, 1]) && !d([5, 5]) && !d([11, 1])); });
test('il rilievo viene dai dati; senza, è pianura', () => { assert.equal(rilievo(null), 'pianura'); assert.equal(rilievo({ morfologia: { slope_mean: 17, elev_mean: 518 } }), 'montagna'); });
test('un punto appena oltre la costa conta, uno lontano no', () => { const d = contieneCirca([quadrato(15, 42, .03)]); assert.ok(d([15.01, 42.01]) && d([15.032, 42.01]) && !d([15.04, 42.01])); assert.ok(contieneCirca(null)([1, 1])); });
