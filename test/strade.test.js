import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiTessera, tessere, gradi } from '../js/strade.js';
import { Vista } from '../js/scena.js';

// Una tessera scritta a mano: una strada da (0,0) a (0.5,0.25) e un lago quadrato.
const v = n => { const o = []; do { o.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
const pezzo = (n, b) => [...v(n * 8 + 2), ...v(b.length), ...b], intero = (n, x) => [...v(n * 8), ...v(x)], testo = s => [...new TextEncoder().encode(s)], z = n => n < 0 ? -n * 2 - 1 : n * 2;
const forma = (tipo, tag, g) => pezzo(2, [...pezzo(2, tag), ...intero(3, tipo), ...pezzo(4, g.flatMap(v))]);
const strato = (nome, valore, f) => pezzo(3, [...intero(15, 2), ...pezzo(1, testo(nome)), ...f, ...pezzo(3, testo('class')), ...pezzo(4, pezzo(1, testo(valore))), ...intero(5, 4096)]);
const T = new Uint8Array([...strato('transportation', 'primary', forma(2, [0, 0], [9, 0, 0, 10, z(2048), z(1024)])), ...strato('water', 'lake', forma(3, [0, 0], [9, z(100), z(100), 26, z(50), 0, 0, z(50), z(-50), 0, 15])), ...strato('poi', 'shop', forma(1, [0, 0], [9, 2, 2]))]);

test('legge strade e laghi, e salta ciò che non serve', () => {
  const o = leggiTessera(T);
  assert.deepEqual(Object.keys(o), ['transportation', 'water']);
  assert.deepEqual(o.transportation[0], { tipo: 2, classe: 'primary', ponte: '', parti: [[[0, 0], [.5, .25]]] });
  assert.equal(o.water[0].parti[0].length, 5); assert.deepEqual(o.water[0].parti[0][0], o.water[0].parti[0][4]);
});
test('poche tessere, e coprono tutta la vista', () => {
  for (const m of [2, 6, 20, 90, 400]) { const w = new Vista(12.3, 45.4, m), t = tessere(w); assert.ok(t.length <= 20, `${m}: ${t.length}`);
    const [a, b] = w.ll(0, 0), [c, d] = w.ll(w.w, w.h), p = t.map(q => [gradi(q, [0, 0]), gradi(q, [1, 1])]); assert.ok(Math.min(...p.map(q => q[0][0])) <= a && Math.max(...p.map(q => q[1][0])) >= c && Math.max(...p.map(q => q[0][1])) >= b && Math.min(...p.map(q => q[1][1])) <= d); }
});
