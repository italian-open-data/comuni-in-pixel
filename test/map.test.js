import { test } from 'node:test';
import assert from 'node:assert/strict';
import { View, startView, contains, containsNearly, bounds, terrainOf } from '../js/map.js';

const square = (x, y, l) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l], [x, y]];
test('an archipelago opens on the largest island, not on the sea in between', () => {
  const islands = [square(15, 42, .03), square(15.3, 42.1, .005)], v = startView([], bounds(islands.flat()), islands);
  assert.ok(Math.abs(v.lon - 15.015) < .001 && v.m < View.fitting(bounds(islands.flat())).m / 3);
});
test('the first view is on the town, not on the faraway hamlet', () => {
  const town = Array.from({ length: 80 }, (_, i) => [12 + i % 9 * .001, 45 + (i / 9 | 0) * .001]), v = startView([...town, ...Array.from({ length: 12 }, () => [12.3, 45.2])], [11.9, 44.9, 12.4, 45.3], null);
  assert.ok(Math.abs(v.lon - 12.004) < .01 && Math.abs(v.lat - 45.004) < .01);
});
test('from pixels to degrees and back', () => { const v = new View(15.9, 41.26, 10), [x, y] = v.xy(...v.ll(40, 200)); assert.ok(Math.abs(x - 40) < 1e-6 && Math.abs(y - 200) < 1e-6); });
test('a hole in the boundary is outside', () => { const d = contains([square(0, 0, 10), square(4, 4, 2)]); assert.ok(d([1, 1]) && !d([5, 5]) && !d([11, 1])); });
test('the terrain comes from the data; without them it is plain', () => { assert.equal(terrainOf(null), 'plain'); assert.equal(terrainOf({ morfologia: { slope_mean: 17, elev_mean: 518 } }), 'mountain'); });
test('a point just off the coast counts, a faraway one does not', () => { const d = containsNearly([square(15, 42, .03)]); assert.ok(d([15.01, 42.01]) && d([15.032, 42.01]) && !d([15.04, 42.01])); assert.ok(containsNearly(null)([1, 1])); });
