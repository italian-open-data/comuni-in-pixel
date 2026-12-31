// La mappa del comune in pixel art. Vere: la forma, le posizioni, dove ci sono numeri civici. Simbolici: campi, boschi e monti.
import { maschere } from './strade.js';
import { CASE, BUS, SEGNI, P, draw, numero, tela } from './disegni.js';
export const W = 320, H = 226;
const PALETTE = { pianura: ['#d9b04c', '#cfa544', '#a9b04f', '#8aa64a', '#e3bf62'], collina: ['#a9b04f', '#8aa64a', '#c4b254', '#78994a', '#98a94e'], montagna: ['#6fa055', '#5f924c', '#80ad5c', '#548548', '#4c7a42'] };
export function rilievo(k) { const m = k?.morfologia; return !m ? 'pianura' : m.slope_mean > 12 || m.elev_mean > 700 ? 'montagna' : m.slope_mean > 4 || m.elev_mean > 300 ? 'collina' : 'pianura'; }
const caso = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const terra = (x, y, a, b) => Math.abs(Math.sin(Math.floor((x + y * .35) / a) * 91.7 + Math.floor((y - x * .22) / b) * 47.3) * 999) % 1;

/** Dentro il confine? Anelli in [lon, lat]. Senza confine vale tutto. */
export const contiene = anelli => !anelli ? () => true : ([x, y]) => {
  let c = false;
  for (const r of anelli) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
};
export const riquadro = pts => pts.reduce((r, [x, y]) => [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)], [1e9, 1e9, -1e9, -1e9]);
const KY = 111200, kx = lat => 111320 * Math.cos(lat * Math.PI / 180);

/** Come contiene, ma con un margine in metri: i confini sono semplificati, e un punto sulla costa può cadere appena in mare. */
export const contieneCirca = (anelli, metri = 300) => { const d = contiene(anelli); return p => d(p) || (anelli ?? []).some(r => r.some((b, i) => {
  if (!i) return false;
  const k = kx(p[1]), [ax, ay, bx, by] = [(r[i - 1][0] - p[0]) * k, (r[i - 1][1] - p[1]) * KY, (b[0] - p[0]) * k, (b[1] - p[1]) * KY], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + t * dx, ay + t * dy) < metri;
})); };

/** Una vista: centro e metri per pixel. */
export class Vista {
  constructor(lon, lat, m, w = W, h = H) { Object.assign(this, { lon, lat, m, w, h, k: kx(lat) }); }
  xy(lon, lat) { return [this.w / 2 + (lon - this.lon) * this.k / this.m, this.h / 2 - (lat - this.lat) * KY / this.m]; }
  ll(x, y) { return [this.lon + (x - this.w / 2) * this.m / this.k, this.lat - (y - this.h / 2) * this.m / KY]; }
  static su([x0, y0, x1, y1], w = W, h = H, margine = 1.12) { const la = (y0 + y1) / 2; return new Vista((x0 + x1) / 2, la, Math.max((x1 - x0) * kx(la) / w, (y1 - y0) * KY / h, .1) * margine, w, h); }
}
/** La vista di partenza: dove si addensano i civici, non tutto il territorio. */
export function partenza(civici, box, anelli) {
  const tutto = Vista.su(box);
  if (civici.length < 4) { // l'isola più grande, non il mare in mezzo
    const g = (anelli ?? []).map(riquadro).sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0], v = g ? Vista.su(g, W, H, 1.6) : tutto;
    v.m = Math.min(tutto.m, v.m); return v;
  }
  // La cella più abitata, poi i civici intorno: le frazioni lontane restano fuori.
  const c = {}; for (const [x, y] of civici) { const q = `${Math.round(x / .012)},${Math.round(y / .009)}`; (c[q] ??= []).push([x, y]); }
  const g = Object.values(c).sort((a, b) => b.length - a.length)[0], cx = g.reduce((s, p) => s + p[0], 0) / g.length, cy = g.reduce((s, p) => s + p[1], 0) / g.length;
  const d = civici.map(([x, y]) => [Math.hypot((x - cx) * kx(cy), (y - cy) * KY), x, y]).sort((a, b) => a[0] - b[0]);
  const v = Vista.su(riquadro(d.slice(0, Math.ceil(d.length * .8)).filter(p => p[0] < 4500).map(p => [p[1], p[2]])), W, H, 1.25);
  v.m = Math.min(tutto.m, Math.max(5, v.m)); return v;
}
const maschera = (v, anelli) => {
  if (!anelli) return () => true;
  const x = tela(document.createElement('canvas'), v.w, v.h); x.beginPath();
  for (const r of anelli) { r.forEach((p, i) => { const q = v.xy(...p); i ? x.lineTo(...q) : x.moveTo(...q); }); x.closePath(); }
  x.fill('evenodd'); const m = x.getImageData(0, 0, v.w, v.h).data; return (a, b) => a >= 0 && b >= 0 && a < v.w && b < v.h && m[(b * v.w + a) * 4 + 3] > 120;
};
const monte = (x, X, Y, h, neve) => { for (let j = 0; j < h; j++) { const w = Math.round(j * .8) + 1; x.fillStyle = neve && j < h * .35 ? '#fff' : '#94826f'; x.fillRect(X - w, Y - h + j, w, 1); x.fillStyle = neve && j < h * .28 ? '#c9d6e4' : '#6f6259'; x.fillRect(X, Y - h + j, w, 1); } };
const albero = (x, X, Y) => { x.fillStyle = '#2b1a3b'; x.fillRect(X, Y - 2, 1, 2); x.fillStyle = '#35683c'; x.fillRect(X - 2, Y - 4, 5, 2); x.fillRect(X - 1, Y - 7, 3, 3); x.fillStyle = '#4f8a4a'; x.fillRect(X - 1, Y - 6, 1, 3); };

/** Lo sfondo: territorio, zone abitate, case e, quando arrivano, strade, acque e boschi (terra: le tessere di strade.js). */
export function sfondo(v, { anelli, civici, abitati, tipo, quota, istat, terra: tess }) {
  const { w, h } = v, c = document.createElement('canvas'), x = tela(c, w, h), dentro = maschera(v, anelli), pal = PALETTE[tipo], rnd = caso(+istat + 7), abitato = new Uint8Array(w * h);
  const vicini = l => l.map(p => v.xy(...p).map(Math.round)).filter(([a, b]) => a > -20 && b > -20 && a < w + 20 && b < h + 20), pti = vicini(civici);
  // Senza civici, si colora il suolo intorno ai luoghi che conosciamo: case non se ne disegnano.
  const R = abitati ? Math.max(5, Math.min(18, Math.round(350 / v.m))) : Math.max(4, Math.min(11, Math.round(150 / v.m)));
  const M = tess && maschere(v, tess, tela), c1 = (m, a, b) => M && M[m][b * w + a];
  if (M?.citta.some(Boolean)) for (let i = 0; i < abitato.length; i++) abitato[i] = M.citta[i];
  for (const [a, b] of abitati ? (M?.citta.some(Boolean) ? [] : vicini(abitati)) : pti) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R && a + i >= 0 && b + j >= 0 && a + i < w && b + j < h) abitato[(b + j) * w + a + i] = 1;
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const d = dentro(a, b), t = terra(a, b, 32, 22);
    if (c1('acqua', a, b)) { x.fillStyle = d ? ((a * 3 + b * 7) % 23 ? '#4b9fc6' : '#8cc9e0') : (a + b) % 4 ? '#35557f' : '#3b5d89'; x.fillRect(a, b, 1, 1); continue; }
    x.fillStyle = !d ? ((a + b) % 4 ? '#4a3065' : '#533771') : abitato[b * w + a] ? ((a * 7 + b * 13) % 29 ? '#dccba8' : '#cbb992') : c1('bosco', a, b) ? ((a * 5 + b * 3) % 7 < 2 ? '#3f7a45' : '#4a8a4c') : pal[t * 5 | 0]; x.fillRect(a, b, 1, 1);
    if (d && !c1('bosco', a, b) && !abitato[b * w + a] && (t > .5 ? (a + b * 2) % 6 === 0 : (b - (a * .22 | 0)) % 4 === 0)) { x.fillStyle = '#00000016'; x.fillRect(a, b, 1, 1); }
    if (d && anelli && (!dentro(a - 1, b) && a || !dentro(a + 1, b) && a < w - 1 || !dentro(a, b - 1) && b || !dentro(a, b + 1) && b < h - 1)) { x.fillStyle = P.w; x.fillRect(a, b, 1, 1); }
  }
  if (M) for (const [m, dentroC, fuoriC] of [['treno', '#4a3a55', '#3a2650'], ['bordo', '#5b4a63', '#3a2650'], ['strada', '#a596ab', '#5a4474']]) for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (M[m][b * w + a] && (m !== 'treno' || (a + b) % 3)) { x.fillStyle = dentro(a, b) ? dentroC : fuoriC; x.fillRect(a, b, 1, 1); }
  const occupato = (a, b) => M && (M.bordo[b * w + a] || M.acqua[b * w + a]);
  const libero = (a, b, r) => { for (let j = -r; j <= 0; j += 2) for (let i = -r; i <= r; i += 2) { const X = a + i, Y = b + j; if (X < 0 || Y < 0 || X >= w || Y >= h || !dentro(X, Y) || abitato[Y * w + X] || occupato(X, Y)) return false; } return true; };
  const natura = []; for (let i = 0; i < 900 && natura.length < (tipo === 'pianura' ? 26 : 70); i++) { const m = tipo === 'montagna' && rnd() < .4, a = rnd() * w | 0, b = rnd() * h | 0, r = m ? 12 : 4; if (libero(a, b, r) && !natura.some(n => Math.hypot(n[0] - a, n[1] - b) < (m || n[2] ? 17 : 8))) natura.push([a, b, m ? 11 + (rnd() * 8 | 0) : 0]); }
  natura.sort((a, b) => a[1] - b[1]).forEach(([a, b, m]) => m ? monte(x, a, b, m, quota > 1800) : albero(x, a, b));
  const cas = [], occ = new Set(); const sopra = (a, b) => { for (let j = 0; j < 9; j += 2) for (let i = 0; i < 8; i += 2) if (occupato(a + i, b + j)) return true; return false; };
  // Dove i civici non hanno una posizione, le case sono gli edifici di OpenStreetMap.
  for (const [a, b] of abitati && M ? M.case : pti) { const q = `${a / 10 | 0},${b / 11 | 0}`; if (a < 4 || b < 9 || a > w - 5 || b > h - 1 || occ.has(q) || !dentro(a, b)) continue; const X = (a / 10 | 0) * 10, Y = (b / 11 | 0) * 11, s = [[(a * 5 + b) % 3, (a + b * 5) % 3], [0, 0], [2, 0], [0, 2], [2, 2]].find(([i, j]) => !sopra(X + i, Y + j)); if (!s) continue;
    occ.add(q); cas.push([X + s[0], Y + s[1], CASE[(a * 7 + b * 3) % 3]]); }
  cas.sort((a, b) => a[1] - b[1]).forEach(([a, b, s]) => { x.fillStyle = '#2b1a3b44'; x.fillRect(a + 1, b + 9, 8, 1); draw(x, s, a, b); });
  return c;
}
/** Il territorio intero, piccolo, con il riquadro della vista. */
export function territorio(x, v, { anelli, civici, tipo }) {
  const d = maschera(v, anelli), pal = PALETTE[tipo], { w, h } = v; x.clearRect(0, 0, w, h);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { if (d(a, b)) x.fillStyle = anelli && (!d(a - 1, b) || !d(a + 1, b) || !d(a, b - 1) || !d(a, b + 1)) ? P.k : pal[terra(a, b, 12, 9) * 5 | 0]; else if (d(a, b - 3) || d(a - 1, b - 2)) x.fillStyle = P.k; else continue; x.fillRect(a, b, 1, 1); }
  x.fillStyle = P.w; for (const p of civici) { const [a, b] = v.xy(...p).map(Math.round); if (d(a, b)) x.fillRect(a, b, 1, 1); }
}
/** Punti vicini dello stesso livello diventano uno solo, con il numero. */
export function gruppi(livelli, v) {
  const o = [];
  for (const { k, punti } of livelli) { const [s, w, h] = SEGNI[k], miei = [], r = punti.length > 60 ? 24 : 9; for (const p of punti) { const [a, b] = v.xy(p.lon, p.lat).map(Math.round); if (a < 0 || b < 4 || a > v.w || b > v.h) continue; const g = miei.find(g => Math.abs(g.a - a) < r && Math.abs(g.b - b) < r); g ? g.punti.push(p) : miei.push({ k, s, w, h, a, b, x: a - (w >> 1), y: b - h, punti: [p] }); } o.push(...miei); }
  return o.sort((a, b) => a.b - b.b);
}
export function primoPiano(x, fondo, segni, bus, v, t) {
  x.drawImage(fondo, 0, 0);
  for (const g of segni) { draw(x, g.s, g.x, g.y); const q = g.punti[0].quota; if (g.k === 'park') { x.fillStyle = P.r; x.fillRect(g.x + 1, g.y + 11, 11, 2); x.fillStyle = '#7ed957'; x.fillRect(g.x + 1, g.y + 11, Math.round(q * 11), 2); } if (g.punti.length > 1) numero(x, g.punti.length, g.x + g.w, g.y - 3, v.w); }
  const visti = [];
  for (const b of bus.values()) { const k = Math.max(0, Math.min(1, (t - b.t0) / b.dura)), lon = b.da[0] + (b.a[0] - b.da[0]) * k, lat = b.da[1] + (b.a[1] - b.da[1]) * k, [X, Y] = v.xy(lon, lat).map(Math.round); if (X < 0 || Y < 0 || X > v.w || Y > v.h) continue; x.save(); if (b.a[0] < b.da[0]) { x.translate(2 * X + 1, 0); x.scale(-1, 1); } draw(x, BUS, X - 8, Y - 8); x.restore(); numero(x, b.linea, X, Y - 16, v.w); visti.push({ ...b, X, Y }); }
  return visti;
}
