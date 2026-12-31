// The map of the municipality in pixel art. Real: the shape, the positions, where there are house numbers. Symbolic: fields and mountains.
import { masks } from './tiles.js';
import { HOUSES, BUS, MARKERS, P, draw, drawNumber, surface } from './art.js';
export const W = 320, H = 226;
const PALETTE = { plain: ['#d9b04c', '#cfa544', '#a9b04f', '#8aa64a', '#e3bf62'], hill: ['#a9b04f', '#8aa64a', '#c4b254', '#78994a', '#98a94e'], mountain: ['#6fa055', '#5f924c', '#80ad5c', '#548548', '#4c7a42'] };
export function terrainOf(k) { const m = k?.morfologia; return !m ? 'plain' : m.slope_mean > 12 || m.elev_mean > 700 ? 'mountain' : m.slope_mean > 4 || m.elev_mean > 300 ? 'hill' : 'plain'; }
const random = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const patch = (x, y, a, b) => Math.abs(Math.sin(Math.floor((x + y * .35) / a) * 91.7 + Math.floor((y - x * .22) / b) * 47.3) * 999) % 1;

/** Inside the boundary? Rings in [lon, lat]. Without a boundary everything is. */
export const contains = rings => !rings ? () => true : ([x, y]) => {
  let c = false;
  for (const r of rings) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
};
export const bounds = pts => pts.reduce((r, [x, y]) => [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)], [1e9, 1e9, -1e9, -1e9]);
const KY = 111200, kx = lat => 111320 * Math.cos(lat * Math.PI / 180);

/** Like contains, with a margin in metres: boundaries are simplified, and a point on the coast can fall just into the sea. */
export const containsNearly = (rings, metres = 300) => { const d = contains(rings); return p => d(p) || (rings ?? []).some(r => r.some((b, i) => {
  if (!i) return false;
  const k = kx(p[1]), [ax, ay, bx, by] = [(r[i - 1][0] - p[0]) * k, (r[i - 1][1] - p[1]) * KY, (b[0] - p[0]) * k, (b[1] - p[1]) * KY], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + t * dx, ay + t * dy) < metres;
})); };

/** A view: its centre and the metres of a pixel. */
export class View {
  constructor(lon, lat, m, w = W, h = H) { Object.assign(this, { lon, lat, m, w, h, k: kx(lat) }); }
  xy(lon, lat) { return [this.w / 2 + (lon - this.lon) * this.k / this.m, this.h / 2 - (lat - this.lat) * KY / this.m]; }
  ll(x, y) { return [this.lon + (x - this.w / 2) * this.m / this.k, this.lat - (y - this.h / 2) * this.m / KY]; }
  static fitting([x0, y0, x1, y1], w = W, h = H, margin = 1.12) { const la = (y0 + y1) / 2; return new View((x0 + x1) / 2, la, Math.max((x1 - x0) * kx(la) / w, (y1 - y0) * KY / h, .1) * margin, w, h); }
}
/** The first view: where the house numbers are thick, not the whole territory. */
export function startView(addresses, box, rings) {
  const whole = View.fitting(box);
  if (addresses.length < 4) { // the largest island, not the sea in between
    const g = (rings ?? []).map(bounds).sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0], v = g ? View.fitting(g, W, H, 1.6) : whole;
    v.m = Math.min(whole.m, v.m); return v;
  }
  // The most built-up cell, then the addresses around it: faraway hamlets stay out.
  const c = {}; for (const [x, y] of addresses) { const q = `${Math.round(x / .012)},${Math.round(y / .009)}`; (c[q] ??= []).push([x, y]); }
  const g = Object.values(c).sort((a, b) => b.length - a.length)[0], cx = g.reduce((s, p) => s + p[0], 0) / g.length, cy = g.reduce((s, p) => s + p[1], 0) / g.length;
  const d = addresses.map(([x, y]) => [Math.hypot((x - cx) * kx(cy), (y - cy) * KY), x, y]).sort((a, b) => a[0] - b[0]);
  const v = View.fitting(bounds(d.slice(0, Math.ceil(d.length * .8)).filter(p => p[0] < 4500).map(p => [p[1], p[2]])), W, H, 1.25);
  v.m = Math.min(whole.m, Math.max(5, v.m)); return v;
}
const insideMask = (v, rings) => {
  if (!rings) return () => true;
  const x = surface(document.createElement('canvas'), v.w, v.h); x.beginPath();
  for (const r of rings) { r.forEach((p, i) => { const q = v.xy(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); }
  x.fill('evenodd'); const m = x.getImageData(0, 0, v.w, v.h).data; return (a, b) => a >= 0 && b >= 0 && a < v.w && b < v.h && m[(b * v.w + a) * 4 + 3] > 120;
};
const drawMountain = (x, X, Y, h, snow) => { for (let j = 0; j < h; j++) { const w = Math.round(j * .8) + 1; x.fillStyle = snow && j < h * .35 ? '#fff' : '#94826f'; x.fillRect(X - w, Y - h + j, w, 1); x.fillStyle = snow && j < h * .28 ? '#c9d6e4' : '#6f6259'; x.fillRect(X, Y - h + j, w, 1); } };
const drawTree = (x, X, Y) => { x.fillStyle = '#2b1a3b'; x.fillRect(X, Y - 2, 1, 2); x.fillStyle = '#35683c'; x.fillRect(X - 2, Y - 4, 5, 2); x.fillRect(X - 1, Y - 7, 3, 3); x.fillStyle = '#4f8a4a'; x.fillRect(X - 1, Y - 6, 1, 3); };

/** The backdrop: territory, built-up areas, houses and, when they arrive, roads, water and woods (tiles: what tiles.js loads). */
export function drawBackdrop(v, { rings, addresses, knownPlaces, terrain, peak, istat, tiles }) {
  const { w, h } = v, c = document.createElement('canvas'), x = surface(c, w, h), inside = insideMask(v, rings), pal = PALETTE[terrain], rnd = random(+istat + 7), builtUp = new Uint8Array(w * h);
  const nearby = l => l.map(p => v.xy(...p).map(Math.round)).filter(([a, b]) => a > -20 && b > -20 && a < w + 20 && b < h + 20), near = nearby(addresses);
  // Without addresses the ground around the places we know is coloured: no houses are drawn.
  const R = knownPlaces ? Math.max(5, Math.min(18, Math.round(350 / v.m))) : Math.max(4, Math.min(11, Math.round(150 / v.m)));
  const M = tiles && masks(v, tiles, surface), c1 = (m, a, b) => M && M[m][b * w + a];
  if (M?.town.some(Boolean)) for (let i = 0; i < builtUp.length; i++) builtUp[i] = M.town[i];
  for (const [a, b] of knownPlaces ? (M?.town.some(Boolean) ? [] : nearby(knownPlaces)) : near) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R && a + i >= 0 && b + j >= 0 && a + i < w && b + j < h) builtUp[(b + j) * w + a + i] = 1;
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const d = inside(a, b), t = patch(a, b, 32, 22);
    if (c1('water', a, b)) { x.fillStyle = d ? ((a * 3 + b * 7) % 23 ? '#4b9fc6' : '#8cc9e0') : (a + b) % 4 ? '#35557f' : '#3b5d89'; x.fillRect(a, b, 1, 1); continue; }
    x.fillStyle = !d ? ((a + b) % 4 ? '#4a3065' : '#533771') : builtUp[b * w + a] ? ((a * 7 + b * 13) % 29 ? '#dccba8' : '#cbb992') : c1('wood', a, b) ? ((a * 5 + b * 3) % 7 < 2 ? '#3f7a45' : '#4a8a4c') : pal[t * 5 | 0]; x.fillRect(a, b, 1, 1);
    if (d && !c1('wood', a, b) && !builtUp[b * w + a] && (t > .5 ? (a + b * 2) % 6 === 0 : (b - (a * .22 | 0)) % 4 === 0)) { x.fillStyle = '#00000016'; x.fillRect(a, b, 1, 1); }
    if (d && rings && (!inside(a - 1, b) && a || !inside(a + 1, b) && a < w - 1 || !inside(a, b - 1) && b || !inside(a, b + 1) && b < h - 1)) { x.fillStyle = P.w; x.fillRect(a, b, 1, 1); }
  }
  if (M) for (const [m, colorInside, colorOutside] of [['rail', '#4a3a55', '#3a2650'], ['casing', '#5b4a63', '#3a2650'], ['road', '#a596ab', '#5a4474']]) for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (M[m][b * w + a] && (m !== 'rail' || (a + b) % 3)) { x.fillStyle = inside(a, b) ? colorInside : colorOutside; x.fillRect(a, b, 1, 1); }
  const isTaken = (a, b) => M && (M.casing[b * w + a] || M.water[b * w + a]);
  const isFree = (a, b, r) => { for (let j = -r; j <= 0; j += 2) for (let i = -r; i <= r; i += 2) { const X = a + i, Y = b + j; if (X < 0 || Y < 0 || X >= w || Y >= h || !inside(X, Y) || builtUp[Y * w + X] || isTaken(X, Y)) return false; } return true; };
  const nature = []; for (let i = 0; i < 900 && nature.length < (terrain === 'plain' ? 26 : 70); i++) { const m = terrain === 'mountain' && rnd() < .4, a = rnd() * w | 0, b = rnd() * h | 0, r = m ? 12 : 4; if (isFree(a, b, r) && !nature.some(n => Math.hypot(n[0] - a, n[1] - b) < (m || n[2] ? 17 : 8))) nature.push([a, b, m ? 11 + (rnd() * 8 | 0) : 0]); }
  nature.sort((a, b) => a[1] - b[1]).forEach(([a, b, m]) => m ? drawMountain(x, a, b, m, peak > 1800) : drawTree(x, a, b));
  const houses = [], occ = new Set(); const overlaps = (a, b) => { for (let j = 0; j < 9; j += 2) for (let i = 0; i < 8; i += 2) if (isTaken(a + i, b + j)) return true; return false; };
  // Where addresses have no position, the houses are the buildings of OpenStreetMap.
  for (const [a, b] of knownPlaces && M ? M.buildings : near) { const q = `${a / 10 | 0},${b / 11 | 0}`; if (a < 4 || b < 9 || a > w - 5 || b > h - 1 || occ.has(q) || !inside(a, b)) continue; const X = (a / 10 | 0) * 10, Y = (b / 11 | 0) * 11, s = [[(a * 5 + b) % 3, (a + b * 5) % 3], [0, 0], [2, 0], [0, 2], [2, 2]].find(([i, j]) => !overlaps(X + i, Y + j)); if (!s) continue;
    occ.add(q); houses.push([X + s[0], Y + s[1], HOUSES[(a * 7 + b * 3) % 3]]); }
  houses.sort((a, b) => a[1] - b[1]).forEach(([a, b, s]) => { x.fillStyle = '#2b1a3b44'; x.fillRect(a + 1, b + 9, 8, 1); draw(x, s, a, b); });
  return c;
}
/** The whole territory, small. */
export function drawTerritory(x, v, { rings, addresses, terrain }) {
  const d = insideMask(v, rings), pal = PALETTE[terrain], { w, h } = v; x.clearRect(0, 0, w, h);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { if (d(a, b)) x.fillStyle = rings && (!d(a - 1, b) || !d(a + 1, b) || !d(a, b - 1) || !d(a, b + 1)) ? P.k : pal[patch(a, b, 12, 9) * 5 | 0]; else if (d(a, b - 3) || d(a - 1, b - 2)) x.fillStyle = P.k; else continue; x.fillRect(a, b, 1, 1); }
  x.fillStyle = P.w; for (const p of addresses) { const [a, b] = v.xy(...p).map(Math.round); if (d(a, b)) x.fillRect(a, b, 1, 1); }
}
/** Near points of the same layer become one, with their number. */
export function cluster(layers, v) {
  const o = [];
  for (const { k, points } of layers) { const [s, w, h] = MARKERS[k], mine = [], r = points.length > 60 ? 24 : 9; for (const p of points) { const [a, b] = v.xy(p.lon, p.lat).map(Math.round); if (a < 0 || b < 4 || a > v.w || b > v.h) continue; const g = mine.find(g => Math.abs(g.a - a) < r && Math.abs(g.b - b) < r); g ? g.points.push(p) : mine.push({ k, s, w, h, a, b, x: a - (w >> 1), y: b - h, points: [p] }); } o.push(...mine); }
  return o.sort((a, b) => a.b - b.b);
}
export function drawForeground(x, backdrop, updateMarkers, bus, v, t) {
  x.drawImage(backdrop, 0, 0);
  for (const g of updateMarkers) { draw(x, g.s, g.x, g.y); const q = g.points[0].share; if (g.k === 'park') { x.fillStyle = P.r; x.fillRect(g.x + 1, g.y + 11, 11, 2); x.fillStyle = '#7ed957'; x.fillRect(g.x + 1, g.y + 11, Math.round(q * 11), 2); } if (g.points.length > 1) drawNumber(x, g.points.length, g.x + g.w, g.y - 3, v.w); }
  const seen = [];
  for (const b of bus.values()) { const k = Math.max(0, Math.min(1, (t - b.t0) / b.duration)), lon = b.from[0] + (b.to[0] - b.from[0]) * k, lat = b.from[1] + (b.to[1] - b.from[1]) * k, [X, Y] = v.xy(lon, lat).map(Math.round); if (X < 0 || Y < 0 || X > v.w || Y > v.h) continue; x.save(); if (b.to[0] < b.from[0]) { x.translate(2 * X + 1, 0); x.scale(-1, 1); } draw(x, BUS, X - 8, Y - 8); x.restore(); drawNumber(x, b.line, X, Y - 16, v.w); seen.push({ ...b, X, Y }); }
  return seen;
}
