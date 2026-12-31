// Our own pixel art, made of rectangles: "colour x y width height; ...". The signs come from Lucide icons.
export const P = { k: '#2b1a3b', w: '#fff2cf', W: '#ffffff', r: '#d2473a', R: '#9c2f35', o: '#ef6c00', y: '#f0c659', Y: '#c9963a', g: '#5c9a4a', G: '#3c7040', b: '#3f8fc4', B: '#2f6c94', s: '#c9b8a3', S: '#94826f', t: '#e39a6b', T: '#b56a4a', v: '#b79be0', V: '#7350a0', l: '#ffe98a', c: '#a9d3e6' };
export const surface = (c, w, h) => { c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; return x; };
export const draw = (x, s, ox = 0, oy = 0) => s.split(';').forEach(q => { const [c, a, b, w, h] = q.trim().split(/\s+/); if (!c) return; x.fillStyle = P[c]; x.fillRect(ox + +a, oy + +b, +w, +h); });
const win = (x0, y0, nx, ny, dx, dy, c = 'l', w = 3, h = 4) => { let s = ''; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s += `${c} ${x0 + i * dx} ${y0 + j * dy} ${w} ${h};`; return s; };
export const HOUSES = ['w 1 4 6 5;T 0 3 8 1;t 1 1 6 2;k 3 6 2 3;s 6 5 1 4', 'W 1 4 6 5;R 0 3 8 1;r 1 1 6 2;b 2 5 1 2;k 4 6 2 3', 'y 1 4 6 5;T 0 3 8 1;t 1 2 6 1;k 2 6 2 3;b 5 5 1 2'];
export const BUS = 'k 0 0 17 10;o 1 1 15 7;b 2 2 3 3;b 6 2 3 3;b 10 2 2 3;l 13 2 3 4;y 1 6 15 1;k 3 8 3 2;k 11 8 3 2;s 4 8 1 1;s 12 8 1 1';
/** The markers of the layers: drawing, width, height. */
export const MARKERS = {
  fuel: ['k 0 0 13 13;S 1 1 11 3;r 1 1 11 2;s 2 4 1 8;s 10 4 1 8;W 4 5 5 7;b 5 6 3 2;r 4 10 5 2;k 9 7 1 4', 13, 13],
  pharm: ['k 0 0 13 13;W 1 1 11 11;g 5 2 3 9;g 2 5 9 3', 13, 13],
  aed: ['k 0 0 11 10;W 1 1 9 8;r 2 2 3 3;r 6 2 3 3;r 2 4 7 2;r 3 6 5 1;r 4 7 3 1', 11, 10],
  charge: ['k 0 0 9 11;g 1 1 7 9;l 4 2 2 3;l 3 4 3 2;l 3 6 2 3', 9, 11],
  park: ['k 0 0 13 14;b 1 1 11 9;W 4 2 2 7;W 6 2 3 1;W 8 3 1 2;W 6 5 3 1;k 1 11 11 2', 13, 14],
  culture: ['k 0 3 13 9;k 2 1 9 3;k 5 0 3 2;s 1 4 11 7;w 3 2 7 1;W 2 5 2 5;W 6 5 1 5;W 9 5 2 5;S 1 10 11 1', 13, 12],
  market: ['k 0 0 13 12;r 1 1 2 4;W 3 1 2 4;r 5 1 3 4;W 8 1 2 4;r 10 1 2 4;s 1 5 11 6;o 3 7 3 2;g 7 7 3 2;S 1 9 11 2', 13, 12],
  wifi: ['k 0 0 13 11;v 1 1 11 9;W 3 2 7 1;W 2 3 1 1;W 10 3 1 1;W 4 5 5 1;W 6 7 1 2', 13, 11],
};
const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
export function drawNumber(x, s, X, Y, W = 1e9) {
  s = String(s).replace(/\D/g, '').slice(0, 4); if (!s) return;
  const w = s.length * 4 + 1; X = Math.max(0, Math.min(W - w, X - (w >> 1)));
  x.fillStyle = P.k; x.fillRect(X, Y, w, 7); x.fillStyle = P.w;
  [...s].forEach((c, i) => [...FONT[c]].forEach((p, j) => +p && x.fillRect(X + 1 + i * 4 + j % 3, Y + 1 + (j / 3 | 0), 1, 1)));
}
const sky = 'b 0 0 64 30;W 6 6 12 2;W 9 4 6 2;W 46 9 10 2;g 0 30 64 14;G 0 30 64 1;G 5 37 3 1;G 55 39 4 1;G 27 41 3 1;';
const coins = 'k 12 27 16 10;y 13 28 14 8;Y 13 31 14 1;Y 13 34 14 1;k 26 20 16 17;y 27 21 14 15;Y 27 24 14 1;Y 27 28 14 1;Y 27 32 14 1;k 40 12 14 25;y 41 13 12 23;Y 41 17 12 1;Y 41 22 12 1;Y 41 27 12 1;Y 41 32 12 1';
/** The buildings, 64x44. A dataset without a drawing gets its sign on a pole. */
export const BUILDINGS = {
  C01: 'k 11 12 10 10;t 12 13 8 8;k 9 22 14 14;r 10 23 12 13;k 27 8 11 11;t 28 9 9 9;k 24 19 17 18;B 25 20 15 17;k 44 14 9 9;t 45 15 7 7;k 42 23 13 13;y 43 24 11 12',
  C04: 'k 5 17 16 20;g 6 18 14 18;G 4 15 18 3;W 10 23 6 6;k 24 17 16 20;b 25 18 14 18;B 23 15 18 3;W 29 23 6 6;k 43 17 16 20;y 44 18 14 18;Y 42 15 18 3;W 48 23 6 6',
  C11: 'k 7 15 50 22;t 8 16 48 20;T 5 13 54 3;k 25 6 14 10;w 26 7 12 9;k 30 9 4 4;W 31 10 2 2;k 28 27 8 10;R 29 28 6 9;k 45 2 1 12;r 46 2 7 4;' + win(12, 20, 2, 2, 7, 8) + win(42, 20, 2, 2, 7, 8),
  C19: 'k 9 8 46 29;W 10 9 44 27;s 10 33 44 3;r 29 11 6 14;r 25 15 14 6;k 27 28 10 9;b 28 29 8 8;' + win(13, 14, 2, 3, 6, 7, 'b') + win(43, 14, 2, 3, 6, 7, 'b'),
  C06: 'k 14 6 2 31;y 15 6 2 31;y 8 7 40 3;k 8 10 40 1;k 42 10 1 8;s 38 18 10 7;k 38 25 10 1;t 25 27 24 10;T 25 31 24 1;T 32 27 1 10;T 41 27 1 10;y 10 34 12 3;k 10 34 3 3;k 16 34 3 3',
  C08: 'k 13 18 38 19;s 14 19 36 17;S 14 31 36 5;k 24 19 16 2;W 26 6 12 14;k 26 6 12 1;k 28 10 8 1;r 28 13 3 3;k 32 14 4 1',
  A36: 'k 12 5 3 32;S 13 5 1 32;k 8 3 11 13;r 9 4 9 3;y 9 8 9 3;g 9 12 9 3;k 28 21 28 12;B 29 22 26 10;b 32 17 18 6;k 32 16 18 1;b 34 18 6 4;l 53 25 3 3;k 32 31 6 6;s 34 33 2 2;k 46 31 6 6;s 48 33 2 2',
  B05: 'k 30 7 2 30;k 23 5 16 16;r 24 6 14 14;W 27 9 8 8;s 45 12 11 7;k 44 12 1 7;k 56 14 3 3;k 50 19 2 18;b 57 15 1 1;S 6 33 14 4;W 8 34 10 1',
  C12: 'k 6 23 52 3;T 7 24 50 3;T 9 27 4 10;T 51 27 4 10;k 24 10 18 13;b 26 12 14 9;k 10 17 10 6;W 11 18 8 4;k 46 14 8 9;t 47 15 6 6;B 45 20 10 3',
  C05: 'k 14 5 36 33;W 15 6 34 31;k 19 11 20 2;S 19 16 26 1;S 19 20 26 1;S 19 24 18 1;r 38 27 8 8;R 40 29 4 4',
  C15: coins,
  C03: 'k 6 16 52 21;S 7 17 50 19;k 12 20 14 14;s 13 21 12 12;k 18 24 2 6;k 16 26 6 2;' + 'k 32 25 20 11;y 33 26 18 9;Y 33 29 18 1;Y 33 32 18 1;k 8 12 48 4;s 9 13 46 2',
  C18: 'S 0 30 64 14;k 30 28 3 6;k 33 33 3 5;k 31 37 3 7;k 12 12 16 18;w 13 13 14 17;T 10 10 20 3;k 40 14 14 16;t 41 15 12 15;R 38 12 18 3;l 16 17 3 4;l 45 19 3 4;k 22 16 1 9;k 23 24 1 6',
  C09: 'g 0 26 64 18;S 6 28 52 12;s 7 29 50 10;k 14 10 12 20;w 15 11 10 18;k 34 4 14 26;t 35 5 12 24;' + win(17, 14, 2, 3, 4, 5, 'b', 2, 3) + win(37, 8, 2, 4, 5, 5, 'l', 3, 3) + 'W 10 35 8 1;W 24 35 8 1;W 38 35 8 1',
  C16: 'S 0 26 64 12;W 4 31 8 1;W 20 31 8 1;W 36 31 8 1;W 52 31 8 1;k 6 20 22 10;r 7 21 20 8;k 11 15 12 6;c 12 16 10 4;k 9 28 5 5;k 20 28 5 5;k 38 18 20 12;b 39 19 18 10;k 43 13 11 6;c 44 14 9 4;k 41 28 5 5;k 50 28 5 5',
  C17: 'k 20 8 24 28;S 21 9 22 26;k 24 12 16 8;g 26 14 2 2;g 30 14 2 2;y 34 14 2 2;k 24 23 16 2;k 24 27 16 2;o 44 30 14 2;o 56 24 2 8;v 6 34 14 2;v 6 26 2 8;l 55 21 4 4;l 5 23 4 4',
  B04: 'k 8 34 48 3;s 10 32 44 3;k 12 12 40 3;s 10 9 44 3;S 20 5 24 4;W 14 15 5 17;W 25 15 5 17;W 35 15 5 17;W 46 15 5 17;s 17 15 2 17;s 28 15 2 17;s 38 15 2 17;s 49 15 2 17',
  B07: 'k 9 14 46 23;R 10 15 44 20;r 10 15 8 20;r 46 15 8 20;y 9 12 46 3;T 10 32 44 5;l 27 17 10 12;k 30 18 4 4;k 29 22 6 8;y 14 5 2 2;v 32 3 2 2;r 48 6 2 2',
  B01: 'k 10 7 2 30;o 5 5 12 10;W 9 7 2 6;k 22 18 34 2;s 24 20 2 17;s 52 20 2 17;c 26 20 26 11;W 29 22 3 1;T 29 31 20 2',
  B03: 'k 12 8 40 30;W 13 9 38 28;r 13 9 38 7;k 20 5 2 7;k 42 5 2 7;' + win(16, 19, 5, 3, 7, 6, 's', 5, 4) + 'g 23 19 5 4;b 37 25 5 4;y 16 31 5 4',
};
const road = 'g 0 0 64 44;G 6 5 4 1;G 50 9 5 1;G 12 36 4 1;G 47 38 4 1;k 0 27 64 1;s 0 28 64 9;k 0 37 64 1';
const ENLARGED = { B02: [BUS, 17, 10], B06: MARKERS.aed, B08: MARKERS.wifi, B09: MARKERS.market, C10: MARKERS.pharm, C13: MARKERS.fuel, C14: MARKERS.charge };
export function drawBuilding(x, id, drawSign) {
  if (BUILDINGS[id]) return draw(x, sky + BUILDINGS[id]);
  if (ENLARGED[id]) { const [s, w, h] = ENLARGED[id]; draw(x, road); x.save(); x.scale(2, 2); draw(x, s, 16 - (w >> 1), 17 - h); x.restore(); return; }
  draw(x, sky + 'k 31 28 2 10'); drawSign?.(x, 19, 3);
}
/** From a Lucide icon (24x24, lines) to 24x24 solid pixels. */
const done = new Map();
export function pixelate(id, svg) {
  if (!done.has(id)) done.set(id, (async () => {
    const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`);
    await im.decode(); const x = surface(document.createElement('canvas'), 24, 24); x.drawImage(im, 0, 0, 24, 24);
    const m = x.getImageData(0, 0, 24, 24).data, o = []; for (let i = 0; i < 576; i++) if (m[i * 4 + 3] > 105) o.push([i % 24, i / 24 | 0]); return o;
  })());
  return done.get(id);
}
export function drawSign(x, dots, color, X = 0, Y = 0) { x.fillStyle = '#1d1029'; x.fillRect(X, Y, 26, 26); x.fillStyle = color; x.fillRect(X + 1, Y + 1, 24, 24); x.fillStyle = P.k; for (const [a, b] of dots) x.fillRect(X + 1 + a, Y + 1 + b, 1, 1); }
/** A window of the town hall, 7x11. */
export function drawWindow(x, k, X = 0, Y = 0) {
  draw(x, `k ${X} ${Y} 7 11;${{ found: 'l', old: 'l', elsewhere: 'c', missing: 'S', maybe_none: 'w' }[k] ?? 'v'} ${X + 1} ${Y + 1} 5 9`);
  draw(x, { found: 'W 1 1 2 2;Y 1 5 5 1', elsewhere: 'W 1 1 2 2;B 1 5 5 1', old: 'W 1 1 5 1;W 1 1 1 5;S 2 2 1 1;S 3 3 1 1;S 4 2 1 1;S 2 4 1 1', missing: 'T 1 2 5 2;T 1 6 5 2', maybe_none: 's 1 1 1 9;s 3 1 1 9;s 5 1 1 9', unknown: 'k 2 2 2 1;k 4 3 1 2;k 3 5 1 1;k 3 7 1 1' }[k] ?? '', X, Y);
}
const SYMBOLS = { missing: 'w 24 27 3 1;w 30 27 3 1;w 36 27 3 1;w 24 16 3 1;w 30 16 3 1;w 36 16 3 1;w 23 17 1 3;w 23 23 1 3;w 40 17 1 3;w 40 23 1 3', waiting: 'w 22 17 7 1;w 27 18 1 1;w 25 19 2 1;w 23 20 1 1;w 22 21 7 1;w 33 12 9 2;w 38 14 2 2;w 36 16 2 2;w 33 18 9 2', unknown: 'w 28 13 8 2;w 35 15 2 4;w 32 19 3 2;w 31 21 2 3;w 31 26 2 2', search: 'w 27 12 8 2;w 25 14 2 7;w 35 14 2 7;w 27 21 8 2;w 36 23 2 2;w 38 25 2 2;w 40 27 2 2' };
const VIOLETS = ['#33204a', '#4f3472', '#7350a0', '#9a78cc', '#c9b2ea'].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A nebula: the sign says why the data cannot be seen. */
export function drawNebula(x, n, t, sign) {
  const p = n * 37, im = x.createImageData(64, 44);
  for (let j = 0; j < 44; j++) for (let i = 0; i < 64; i++) {
    const a = (i - 32) / 30, b = (j - 21) / 19, s = Math.sin((i + p) * .13 + t) + Math.sin((j - p) * .21 - t * .7 + i * .06) + Math.sin((i + j + p) * .09 + t * .5);
    const c = VIOLETS[Math.max(0, Math.min(4, 2.6 + s * .62 - (a * a + b * b) * 1.7 + (DITHER[i % 4 + j % 4 * 4] - 7.5) / 15 | 0))]; im.data.set([...c, 255], (j * 64 + i) * 4);
  }
  x.putImageData(im, 0, 0);
  for (let q = 0; q < 9; q++) { x.fillStyle = q % 3 ? P.w : '#5fe0d0'; x.fillRect((q * q * 7 + p) % 64, (q * 17 + p * 3) % 44, 1, 1); }
  x.fillStyle = '#33204acc'; x.fillRect(19, 9, 26, 22); draw(x, SYMBOLS[sign]);
}
