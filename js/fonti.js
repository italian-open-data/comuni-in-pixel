// Dove si chiedono i dati. Il gioco non ne conserva nessuno: li legge mentre lo guardi.
const F = { // nei defibrillatori "per" non cambia la risposta: quel server ricorda il permesso (CORS) dato al primo sito che chiede
  indice: i => `https://italian-open-data.github.io/italian-open-data/data/municipalities/${i}.json.gz`,
  cruscotto: i => `https://cruscotto-italia.dati.gov.it/data/dashboard/${i}.json`,
  confini: p => `https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_P_${p}_municipalities.geojson`,
  bolzano: 'https://mobility.api.opendatahub.com/v2/flat,node/ParkingStation/free/latest?limit=-1&where=sactive.eq.true',
  dae: n => `https://geoservices2.civis.bz.it/geoserver/pczs-PointsOfInterest/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=pczs-PointsOfInterest:Defibrillator-Stations&outputFormat=application/json&per=${encodeURIComponent(globalThis.location?.host ?? '')}&CQL_FILTER=${encodeURIComponent(`MUNICIPALITY_IT='${n.replace(/'/g, "''")}'`)}`,
  mercati: i => `https://www.dati.lombardia.it/resource/68zx-njaw.json?istat=${+i}&$limit=2000`,
  wifi: 'https://www.dati.friuliveneziagiulia.it/resource/53ur-f9mj.json?$limit=20000',
};
// Una pagina di prova senza rete esterna può dare le sue copie: vedi strumenti/prova.py
const copia = u => globalThis.COPIE?.(u.replace(/&per=[^&]*/, '')) ?? u;
async function json(u, segnale) {
  const s = [segnale, AbortSignal.timeout?.(30000)].filter(Boolean);
  const r = await fetch(copia(u), { signal: s.length > 1 && AbortSignal.any ? AbortSignal.any(s) : s[0] });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return copia(u) === u && u.endsWith('.gz') ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json() : r.json();
}
const piano = s => String(s ?? '').trim();

export const indice = (i, s) => json(F.indice(i), s);
export const cruscotto = (i, s) => json(F.cruscotto(i), s).catch(() => null);
// Comuni nati da una fusione che la fonte dei confini non ha ancora: valgono quelli di prima.
const PRIMA = { '024129': ['024027', '024071'] };
/** Gli anelli del confine, [lon, lat]; null se non si trova: la mappa si disegna lo stesso. */
export async function confine(i, s) {
  try {
    const g = await json(F.confini(+i.slice(0, 3)), s), cerca = l => g?.features.filter(f => l.includes(f.properties.com_istat_code)) ?? [];
    const f = cerca([i]), t = f.length ? f : cerca(PRIMA[i] ?? []);
    return t.length ? t.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat()) : null;
  } catch { return null; }
}

const punto = (lat, lon, titolo, testo, altro) => ({ lat: +lat, lon: +lon, titolo, testo, ...altro });
const buono = p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && p.lat > 35 && p.lat < 48 && p.lon > 6 && p.lon < 19;
const adesso = () => globalThis.COPIE?.ora ?? Date.now();
const vicino = (d, ore) => adesso() - Date.parse(String(d).replace(' ', 'T').replace('+0000', 'Z')) < ore * 3600e3;

/** Gli autobus di adesso, dove la fonte si lascia leggere da una pagina. */
export function autobus(f) {
  const r = f.datasets.find(x => x.id === 'B02')?.realtime?.find(r => r.kind === 'vehicle_positions' && r.open_to_pages && r.format === 'JSON');
  return r ? async () => (await json(r.url)).entity.filter(e => e.vehicle?.position && adesso() / 1000 - e.vehicle.timestamp < 300)
    .map(({ vehicle: v }) => punto(v.position.latitude, v.position.longitude, '', '', { id: v.vehicle?.id ?? v.trip?.trip_id, linea: piano(v.vehicle?.label), ora: v.timestamp })) : null;
}

/** I livelli della mappa: ognuno sa se riguarda questo comune (vale) e come trovare i suoi punti. */
export const LIVELLI = [
  { k: 'dae', id: 'B06', nome: 'Defibrillatori', acceso: true, vale: f => f.istat.startsWith('021'), fonte: 'Provincia di Bolzano',
    punti: async f => (await json(F.dae(f.name)))?.features.map(({ properties: p }) => punto(p.LATITUDE, p.LONGITUDE, 'Defibrillatore', `${piano(p.STREET_IT)} ${piano(p.HOUSE_NUMBER)}. ${piano(p.DESCRIPTION_IT)}. ${p.ACCESSIBILITY === 'IMMER' ? 'Sempre accessibile.' : 'Non è detto quando è accessibile.'} In un'emergenza chiama il 112.`)) },
  { k: 'park', id: 'B05', nome: 'Parcheggi', acceso: true, vale: f => f.istat.startsWith('021'), fonte: 'Open Data Hub',
    punti: async () => (await json(F.bolzano)).data.filter(p => p.scoordinate && p.smetadata?.capacity > 0 && p.mvalue <= p.smetadata.capacity && vicino(p.mvalidtime, 1))
      .map(p => punto(p.scoordinate.y, p.scoordinate.x, p.sname, `${p.mvalue} posti liberi su ${p.smetadata.capacity}, adesso.`, { quota: p.mvalue / p.smetadata.capacity })) },
  { k: 'pharm', id: 'C10', nome: 'Farmacie', acceso: true, conta: ['pharmacy', 'dispensary'], fonte: 'Ministero della Salute, con le posizioni di Cruscotto Italia',
    punti: (f, k) => k?.sanita_mds?.farmacie?.punti?.map(p => punto(p.lat ?? NaN, p.lon ?? NaN, 'Farmacia', piano(p.indirizzo))) },
  { k: 'market', id: 'B09', nome: 'Mercati', acceso: true, vale: f => f.region === 'Lombardia', fonte: 'Regione Lombardia',
    punti: async f => (await json(F.mercati(f.istat))).map(p => { const [, x, y] = /\(([\d.]+) ([\d.]+)\)/.exec(p.location?.coordinates ? `(${p.location.coordinates.join(' ')})` : JSON.stringify(p)) ?? []; return punto(y, x, 'Mercato', `${piano(p.ubicazione)}. ${[p.giorno?.toLowerCase(), p.dalle_ore_invernale && `dalle ${p.dalle_ore_invernale} alle ${p.alle_ore_invernale}`].filter(Boolean).join(', ')}`); }) },
  { k: 'wifi', id: 'B08', nome: 'Wi-Fi', acceso: true, vale: f => f.region.startsWith('Friuli'), fonte: 'Regione Friuli-Venezia Giulia',
    punti: async (f, k, dentro) => (await json(F.wifi)).filter(p => p.point && dentro(p.point.coordinates)).map(p => punto(p.point.coordinates[1], p.point.coordinates[0], 'Wi-Fi gratuito', `${piano(p.address)}. ${+p.ok_count ? 'Funziona.' : 'Non risulta funzionante.'}`)) },
  { k: 'culture', nome: 'Luoghi della cultura', acceso: true, fonte: 'Ministero della Cultura, con Cruscotto Italia',
    quanti: k => k?.beni_culturali?.kpi?.n_totale, nota: 'La fonte ne dà al massimo 30 per comune.',
    punti: (f, k) => k?.beni_culturali?.luoghi?.map(p => punto(p.lat, p.lon, p.denom, piano(p.indirizzo))) },
  { k: 'fuel', id: 'C13', nome: 'Distributori', conta: ['fuel_station', 'motorway_fuel_station'], fonte: 'Ministero delle Imprese, con Cruscotto Italia',
    punti: (f, k) => k?.carburanti?.punti?.map(p => punto(p.lat, p.lon, piano(p.brand) || 'Distributore', `${piano(p.indirizzo)}. ${[['benzina_self', 'Benzina self'], ['gasolio_self', 'gasolio self']].filter(([c]) => p.prezzi?.[c]).map(([c, n]) => `${n} ${p.prezzi[c].toLocaleString('it-IT', { minimumFractionDigits: 3 })} €`).join(', ')}`)) },
  { k: 'charge', id: 'C14', nome: 'Ricarica elettrica', fonte: 'Piattaforma Unica Nazionale, con Cruscotto Italia',
    punti: (f, k) => k?.pun?.punti?.map(p => punto(p.lat, p.lon, 'Punto di ricarica', `${piano(p.indirizzo)}. ${p.potenza_w ? `${Math.round(p.potenza_w / 1000)} kW. ` : ''}${p.stato === 'Attivo' ? 'Attivo.' : 'Non attivo.'}`)) },
];
export async function carica(l, f, k, dentro) {
  const chiedi = async () => l.punti(f, k, dentro), letti = await chiedi().catch(() => new Promise(r => setTimeout(r, 2500)).then(chiedi)); // una caduta capita: si riprova una volta
  if (!letti && !k) throw new Error('Cruscotto Italia non risponde');
  const t = letti ?? [];
  const p = t.filter(p => buono(p) && dentro([p.lon, p.lat]));
  // Quanti se ne vedono e quanti ne ha la fonte: la differenza si dice, non si nasconde.
  return { punti: p, totale: ['park', 'wifi'].includes(l.k) ? p.length : Math.max(t.length, l.quanti?.(k) ?? 0, l.conta ? (f.datasets.find(x => x.id === l.id)?.national ?? []).reduce((n, q) => n + l.conta.reduce((m, c) => m + (q.counts?.[c] ?? 0), 0), 0) : 0) };
}
