// Strade, acque, boschi ed edifici da OpenStreetMap, attraverso OpenFreeMap: tessere vettoriali che il browser legge da solo.
// Attribuzione obbligatoria: OpenFreeMap © OpenMapTiles, dati OpenStreetMap (ODbL). Si mostrano e basta: non si uniscono all'indice.
const INDIRIZZO = 'https://tiles.openfreemap.org/planet';
const SERVONO = { water: 1, waterway: 1, transportation: 1, landcover: 1, landuse: 1, building: 1 };

/** Legge una tessera (formato Mapbox Vector Tile 2): { strato: [{ tipo, classe, parti: [[[x, y], ...], ...] }] }, con x e y da 0 a 1. */
export function leggiTessera(b) {
  let p = 0; const testo = new TextDecoder();
  const v = () => { let r = 0, s = 1, c; do { c = b[p++]; r += (c & 127) * s; s *= 128; } while (c > 127); return r; };
  const campi = (fine, f) => { while (p < fine) { const t = v(), n = t >> 3, w = t & 7; if (w === 2) { const l = v(), q = p + l; f(n, q); p = q; } else if (w === 0) f(n, null, v()); else if (w === 1) p += 8; else if (w === 5) p += 4; else throw new Error('tessera rovinata'); } };
  const o = {};
  campi(b.length, (n, fine) => {
    if (n !== 3) return;
    let nome = '', lato = 4096; const chiavi = [], valori = [], pezzi = [];
    campi(fine, (n, q, x) => {
      if (n === 1) nome = testo.decode(b.subarray(p, q));
      else if (n === 2) pezzi.push([p, q]);
      else if (n === 3) chiavi.push(testo.decode(b.subarray(p, q)));
      else if (n === 4) { let s = null; campi(q, (n, q) => { if (n === 1) s = testo.decode(b.subarray(p, q)); }); valori.push(s); }
      else if (n === 5) lato = x;
    });
    if (!SERVONO[nome]) return;
    o[nome] = pezzi.map(([da, a]) => {
      p = da; let tipo = 0, classe = '', ponte = ''; const parti = [];
      campi(a, (n, q, x) => {
        if (n === 3) tipo = x;
        else if (n === 2) while (p < q) { const k = chiavi[v()], s = valori[v()]; if (k === 'class') classe = s; if (k === 'brunnel') ponte = s; }
        else if (n === 4) { let X = 0, Y = 0, l; const d = () => { const n = v(); return n % 2 ? -(n + 1) / 2 : n / 2; }; while (p < q) { const c = v(), op = c & 7; for (let i = c >> 3; i--;) { if (op === 7) { l.push(l[0]); break; } X += d(); Y += d(); if (op === 1) parti.push(l = []); l.push([X / lato, Y / lato]); } } }
      });
      return { tipo, classe, ponte, parti };
    });
  });
  return o;
}

const GIRO = 40075016.7;
/** Le tessere che coprono una vista: poche, al massimo 4x4. */
export function tessere(v) {
  const largo = v.w * v.m, z = Math.max(6, Math.min(14, Math.floor(Math.log2(GIRO * Math.cos(v.lat * Math.PI / 180) * 3 / largo)))), n = 2 ** z;
  const X = lon => Math.floor((lon + 180) / 360 * n), Y = lat => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n); };
  const [x0, y0] = v.ll(0, 0), [x1, y1] = v.ll(v.w, v.h), o = [];
  for (let x = X(x0); x <= X(x1); x++) for (let y = Y(y0); y <= Y(y1); y++) o.push([z, x, y]);
  return o;
}
/** Da un punto della tessera a longitudine e latitudine. */
export const gradi = ([z, x, y], [a, b]) => { const n = 2 ** z; return [(x + a) / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + b) / n))) * 180 / Math.PI]; };

let modello; const lette = new Map();
async function una(t) {
  const k = t.join('/');
  if (!lette.has(k)) {
    if (lette.size > 150) lette.delete(lette.keys().next().value);
    lette.set(k, (async () => {
      modello ??= fetch(INDIRIZZO).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(j => j.tiles[0]);
      const u = (await modello.catch(e => { modello = undefined; throw e; })).replace('{z}', t[0]).replace('{x}', t[1]).replace('{y}', t[2]);
      const r = await fetch(u, { signal: AbortSignal.timeout?.(20000) }); if (r.status === 404) return {}; if (!r.ok) throw new Error(r.status);
      return leggiTessera(new Uint8Array(await r.arrayBuffer()));
    })().catch(e => { lette.delete(k); throw e; }));
  }
  return lette.get(k);
}
/** Tutto quello che c'è in una vista. Se una tessera manca, valgono le altre; se mancano tutte, errore. */
export async function terreno(v) {
  if (globalThis.COPIE) throw new Error('niente rete in una copia di prova');
  const t = tessere(v), r = await Promise.allSettled(t.map(una)), buone = r.flatMap((x, i) => x.status === 'fulfilled' ? [[t[i], x.value]] : []);
  if (!buone.length) throw r[0].reason;
  return buone;
}

const LARGA = { motorway: 2, trunk: 2, primary: 2, secondary: 1, tertiary: 1 };
/** Disegna gli strati in maschere di pixel: acqua, bosco, abitato, strada (bordo e fondo), ferrovia; e i centri degli edifici. */
export function maschere(v, tess, tela) {
  const { w, h } = v, nuova = f => { const x = tela(document.createElement('canvas'), w, h); x.lineCap = x.lineJoin = 'round'; f(x); const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110; return m; };
  const traccia = (x, t, parti, chiudi) => { x.beginPath(); for (const l of parti) { l.forEach((p, i) => { const q = v.xy(...gradi(t, p)); i ? x.lineTo(...q) : x.moveTo(...q); }); if (chiudi) x.closePath(); } };
  const aree = (strato, vale) => x => { for (const [t, o] of tess) for (const f of o[strato] ?? []) if (f.tipo === 3 && vale(f.classe)) { traccia(x, t, f.parti, true); x.fill('evenodd'); } };
  const linee = (x, strato, largo) => { for (const [t, o] of tess) for (const f of o[strato] ?? []) { const l = f.tipo === 2 && largo(f); if (!l) continue; x.lineWidth = l; traccia(x, t, f.parti); x.stroke(); } };
  const piccole = v.m <= 14, vicoli = v.m <= 7;
  const via = extra => x => linee(x, 'transportation', f => f.ponte === 'tunnel' ? 0 : LARGA[f.classe] ? LARGA[f.classe] + extra : f.classe === 'minor' && piccole || f.classe === 'service' && vicoli ? 1 + extra * .6 : 0);
  const acqua = nuova(x => { aree('water', () => true)(x); linee(x, 'waterway', f => f.ponte === 'tunnel' ? 0 : f.classe === 'river' ? 2.4 : f.classe === 'canal' || v.m < 12 ? 1.2 : 0); });
  const case_ = []; if (v.m <= 45) for (const [t, o] of tess) for (const f of o.building ?? []) if (f.parti[0]?.length > 2) { const l = f.parti[0], n = l.length - 1; case_.push(v.xy(...gradi(t, [0, 1].map(i => l.slice(0, n).reduce((s, p) => s + p[i], 0) / n))).map(Math.round)); }
  return { acqua, bosco: nuova(aree('landcover', c => c === 'wood')), citta: nuova(aree('landuse', c => ['residential', 'suburb', 'neighbourhood', 'quarter', 'commercial', 'industrial', 'retail'].includes(c))), bordo: nuova(via(2)), strada: nuova(via(0)), treno: nuova(x => linee(x, 'transportation', f => f.classe === 'rail' && f.ponte !== 'tunnel' ? 1 : 0)), case: case_ };
}
