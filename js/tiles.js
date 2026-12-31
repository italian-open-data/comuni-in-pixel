// Roads, water, woods and buildings from OpenStreetMap, through OpenFreeMap: vector tiles the browser reads by itself.
// Attribution is mandatory: OpenFreeMap © OpenMapTiles, data from OpenStreetMap (ODbL). They are only shown, never merged into the index.
const TILE_JSON = 'https://tiles.openfreemap.org/planet';
const NEEDED = { water: 1, waterway: 1, transportation: 1, landcover: 1, landuse: 1, building: 1 };

/** Reads a tile (Mapbox Vector Tile 2): { layer: [{ type, kind, parts: [[[x, y], ...], ...] }] }, with x and y from 0 to 1. */
export function readTile(b) {
  let p = 0; const decoder = new TextDecoder();
  const v = () => { let r = 0, s = 1, c; do { c = b[p++]; r += (c & 127) * s; s *= 128; } while (c > 127); return r; };
  const fields = (end, f) => { while (p < end) { const t = v(), n = t >> 3, w = t & 7; if (w === 2) { const l = v(), q = p + l; f(n, q); p = q; } else if (w === 0) f(n, null, v()); else if (w === 1) p += 8; else if (w === 5) p += 4; else throw new Error('broken tile'); } };
  const o = {};
  fields(b.length, (n, end) => {
    if (n !== 3) return;
    let name = '', extent = 4096; const keys = [], values = [], slices = [];
    fields(end, (n, q, x) => {
      if (n === 1) name = decoder.decode(b.subarray(p, q));
      else if (n === 2) slices.push([p, q]);
      else if (n === 3) keys.push(decoder.decode(b.subarray(p, q)));
      else if (n === 4) { let s = null; fields(q, (n, q) => { if (n === 1) s = decoder.decode(b.subarray(p, q)); }); values.push(s); }
      else if (n === 5) extent = x;
    });
    if (!NEEDED[name]) return;
    o[name] = slices.map(([start, a]) => {
      p = start; let type = 0, kind = '', brunnel = ''; const parts = [];
      fields(a, (n, q, x) => {
        if (n === 3) type = x;
        else if (n === 2) while (p < q) { const k = keys[v()], s = values[v()]; if (k === 'class') kind = s; if (k === 'brunnel') brunnel = s; }
        else if (n === 4) { let X = 0, Y = 0, l; const d = () => { const n = v(); return n % 2 ? -(n + 1) / 2 : n / 2; }; while (p < q) { const c = v(), op = c & 7; for (let i = c >> 3; i--;) { if (op === 7) { l.push(l[0]); break; } X += d(); Y += d(); if (op === 1) parts.push(l = []); l.push([X / extent, Y / extent]); } } }
      });
      return { type, kind, brunnel, parts };
    });
  });
  return o;
}

const EARTH = 40075016.7;
/** The tiles that cover a view: few, about 4x4 at most. */
export function tilesFor(v) {
  const width = v.w * v.m, z = Math.max(6, Math.min(14, Math.floor(Math.log2(EARTH * Math.cos(v.lat * Math.PI / 180) * 3 / width)))), n = 2 ** z;
  const X = lon => Math.floor((lon + 180) / 360 * n), Y = lat => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n); };
  const [x0, y0] = v.ll(0, 0), [x1, y1] = v.ll(v.w, v.h), o = [];
  for (let x = X(x0); x <= X(x1); x++) for (let y = Y(y0); y <= Y(y1); y++) o.push([z, x, y]);
  return o;
}
/** From a point of a tile to longitude and latitude. */
export const toLonLat = ([z, x, y], [a, b]) => { const n = 2 ** z; return [(x + a) / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + b) / n))) * 180 / Math.PI]; };

let template; const cache = new Map();
async function loadTile(t) {
  const k = t.join('/');
  if (!cache.has(k)) {
    if (cache.size > 150) cache.delete(cache.keys().next().value);
    cache.set(k, (async () => {
      template ??= fetch(TILE_JSON).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(j => j.tiles[0]);
      const u = (await template.catch(e => { template = undefined; throw e; })).replace('{z}', t[0]).replace('{x}', t[1]).replace('{y}', t[2]);
      const r = await fetch(u, { signal: AbortSignal.timeout?.(20000) }); if (r.status === 404) return {}; if (!r.ok) throw new Error(r.status);
      return readTile(new Uint8Array(await r.arrayBuffer()));
    })().catch(e => { cache.delete(k); throw e; }));
  }
  return cache.get(k);
}
/** All there is in a view. If a tile is missing the others are used; if all are, it fails. */
export async function loadTiles(v) {
  if (globalThis.SNAPSHOT) throw new Error('no network in an offline copy');
  const t = tilesFor(v), r = await Promise.allSettled(t.map(loadTile)), good = r.flatMap((x, i) => x.status === 'fulfilled' ? [[t[i], x.value]] : []);
  if (!good.length) throw r[0].reason;
  return good;
}

const WIDTH = { motorway: 2, trunk: 2, primary: 2, secondary: 1, tertiary: 1 };
/** Draws the layers as pixel masks: water, wood, town, road (casing and core), rail; and the centres of the buildings. */
export function masks(v, tiles, surface) {
  const { w, h } = v, mask = f => { const x = surface(document.createElement('canvas'), w, h); x.lineCap = x.lineJoin = 'round'; f(x); const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110; return m; };
  const trace = (x, t, parts, close) => { x.beginPath(); for (const l of parts) { l.forEach((p, i) => { const q = v.xy(...toLonLat(t, p)); i ? x.lineTo(...q) : x.moveTo(...q); }); if (close) x.closePath(); } };
  const areas = (layer, accepts) => x => { for (const [t, o] of tiles) for (const f of o[layer] ?? []) if (f.type === 3 && accepts(f.kind)) { trace(x, t, f.parts, true); x.fill('evenodd'); } };
  const lines = (x, layer, width) => { for (const [t, o] of tiles) for (const f of o[layer] ?? []) { const l = f.type === 2 && width(f); if (!l) continue; x.lineWidth = l; trace(x, t, f.parts); x.stroke(); } };
  const showMinor = v.m <= 14, showService = v.m <= 7;
  const roads = extra => x => lines(x, 'transportation', f => f.brunnel === 'tunnel' ? 0 : WIDTH[f.kind] ? WIDTH[f.kind] + extra : f.kind === 'minor' && showMinor || f.kind === 'service' && showService ? 1 + extra * .6 : 0);
  const water = mask(x => { areas('water', () => true)(x); lines(x, 'waterway', f => f.brunnel === 'tunnel' ? 0 : f.kind === 'river' ? 2.4 : f.kind === 'canal' || v.m < 12 ? 1.2 : 0); });
  const buildings = []; if (v.m <= 45) for (const [t, o] of tiles) for (const f of o.building ?? []) if (f.parts[0]?.length > 2) { const l = f.parts[0], n = l.length - 1; buildings.push(v.xy(...toLonLat(t, [0, 1].map(i => l.slice(0, n).reduce((s, p) => s + p[i], 0) / n))).map(Math.round)); }
  return { water, wood: mask(areas('landcover', c => c === 'wood')), town: mask(areas('landuse', c => ['residential', 'suburb', 'neighbourhood', 'quarter', 'commercial', 'industrial', 'retail'].includes(c))), casing: mask(roads(2)), road: mask(roads(0)), rail: mask(x => lines(x, 'transportation', f => f.kind === 'rail' && f.brunnel !== 'tunnel' ? 1 : 0)), buildings };
}
