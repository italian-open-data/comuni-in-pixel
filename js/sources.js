// Where the data are asked for. The game keeps none: it reads them while you look.
const F = { // for the defibrillators "per" does not change the answer: that server remembers the permission (CORS) given to the first site that asks
  index: i => `https://italian-open-data.github.io/italian-open-data/data/municipalities/${i}.json.gz`,
  dashboard: i => `https://cruscotto-italia.dati.gov.it/data/dashboard/${i}.json`,
  boundaries: p => `https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_P_${p}_municipalities.geojson`,
  bolzanoParking: 'https://mobility.api.opendatahub.com/v2/flat,node/ParkingStation/free/latest?limit=-1&where=sactive.eq.true',
  aed: n => `https://geoservices2.civis.bz.it/geoserver/pczs-PointsOfInterest/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=pczs-PointsOfInterest:Defibrillator-Stations&outputFormat=application/json&per=${encodeURIComponent(globalThis.location?.host ?? '')}&CQL_FILTER=${encodeURIComponent(`MUNICIPALITY_IT='${n.replace(/'/g, "''")}'`)}`,
  markets: i => `https://www.dati.lombardia.it/resource/68zx-njaw.json?istat=${+i}&$limit=2000`,
  wifi: 'https://www.dati.friuliveneziagiulia.it/resource/53ur-f9mj.json?$limit=20000',
};
// A copy that works offline can give its own files: see tools/snapshot.py
const snapshotOf = u => globalThis.SNAPSHOT?.(u.replace(/&per=[^&]*/, '')) ?? u;
async function json(u, signal) {
  const s = [signal, AbortSignal.timeout?.(30000)].filter(Boolean);
  const r = await fetch(snapshotOf(u), { signal: s.length > 1 && AbortSignal.any ? AbortSignal.any(s) : s[0] });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return snapshotOf(u) === u && u.endsWith('.gz') ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json() : r.json();
}
const plain = s => String(s ?? '').trim();

export const municipalityFile = (i, s) => json(F.index(i), s);
export const dashboard = (i, s) => json(F.dashboard(i), s).catch(() => null);
// Municipalities born from a merger that the source of the boundaries does not have yet: the old ones are used.
const BEFORE_MERGER = { '024129': ['024027', '024071'] };
/** The rings of the boundary, [lon, lat]; null when not found: the map is drawn all the same. */
export async function boundary(i, s) {
  try {
    const g = await json(F.boundaries(+i.slice(0, 3)), s), pick = l => g?.features.filter(f => l.includes(f.properties.com_istat_code)) ?? [];
    const f = pick([i]), t = f.length ? f : pick(BEFORE_MERGER[i] ?? []);
    return t.length ? t.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat()) : null;
  } catch { return null; }
}

const point = (lat, lon, title, text, extra) => ({ lat: +lat, lon: +lon, title, text, ...extra });
const isValid = p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && p.lat > 35 && p.lat < 48 && p.lon > 6 && p.lon < 19;
const now = () => globalThis.SNAPSHOT?.time ?? Date.now();
const isRecent = (d, hours) => now() - Date.parse(String(d).replace(' ', 'T').replace('+0000', 'Z')) < hours * 3600e3;

/** The buses of this moment, where the source lets a web page read it. */
export function liveBuses(f) {
  const r = f.datasets.find(x => x.id === 'B02')?.realtime?.find(r => r.kind === 'vehicle_positions' && r.open_to_pages && r.format === 'JSON');
  return r ? async () => (await json(r.url)).entity.filter(e => e.vehicle?.position && now() / 1000 - e.vehicle.timestamp < 300)
    .map(({ vehicle: v }) => point(v.position.latitude, v.position.longitude, '', '', { id: v.vehicle?.id ?? v.trip?.trip_id, line: plain(v.vehicle?.label), time: v.timestamp })) : null;
}

/** The layers of the map: each knows whether its source covers this municipality (appliesTo), what to say when it does not (absent) and how to find its points. */
export const LAYERS = [
  { k: 'aed', id: 'B06', name: 'Defibrillatori', on: true, absent: 'Le posizioni dei defibrillatori le troviamo solo in provincia di Bolzano. In un\'emergenza chiama il 112.', appliesTo: f => f.istat.startsWith('021'), source: 'Provincia di Bolzano',
    points: async f => (await json(F.aed(f.name)))?.features.map(({ properties: p }) => point(p.LATITUDE, p.LONGITUDE, 'Defibrillatore', `${plain(p.STREET_IT)} ${plain(p.HOUSE_NUMBER)}. ${plain(p.DESCRIPTION_IT)}. ${p.ACCESSIBILITY === 'IMMER' ? 'Sempre accessibile.' : 'Non è detto quando è accessibile.'} In un'emergenza chiama il 112.`)) },
  { k: 'park', id: 'B05', name: 'Parcheggi', on: true, absent: 'I posti liberi nei parcheggi li troviamo solo in provincia di Bolzano.', appliesTo: f => f.istat.startsWith('021'), source: 'Open Data Hub',
    points: async () => (await json(F.bolzanoParking)).data.filter(p => p.scoordinate && p.smetadata?.capacity > 0 && p.mvalue <= p.smetadata.capacity && isRecent(p.mvalidtime, 1))
      .map(p => point(p.scoordinate.y, p.scoordinate.x, p.sname, `${p.mvalue} posti liberi su ${p.smetadata.capacity}, adesso.`, { share: p.mvalue / p.smetadata.capacity })) },
  { k: 'pharm', id: 'C10', name: 'Farmacie', on: true, countKeys: ['pharmacy', 'dispensary'], source: 'Ministero della Salute, con le posizioni di Cruscotto Italia',
    points: (f, k) => k?.sanita_mds?.farmacie?.punti?.map(p => point(p.lat ?? NaN, p.lon ?? NaN, 'Farmacia', plain(p.indirizzo))) },
  { k: 'market', id: 'B09', name: 'Mercati', on: true, absent: 'Le posizioni dei mercati le troviamo solo in Lombardia.', appliesTo: f => f.region === 'Lombardia', source: 'Regione Lombardia',
    points: async f => (await json(F.markets(f.istat))).map(p => { const [, x, y] = /\(([\d.]+) ([\d.]+)\)/.exec(p.location?.coordinates ? `(${p.location.coordinates.join(' ')})` : JSON.stringify(p)) ?? []; return point(y, x, 'Mercato', `${plain(p.ubicazione)}. ${[p.giorno?.toLowerCase(), p.dalle_ore_invernale && `dalle ${p.dalle_ore_invernale} alle ${p.alle_ore_invernale}`].filter(Boolean).join(', ')}`); }) },
  { k: 'wifi', id: 'B08', name: 'Wi-Fi', on: true, absent: 'Le posizioni dei punti Wi-Fi le troviamo solo in Friuli-Venezia Giulia.', appliesTo: f => f.region.startsWith('Friuli'), source: 'Regione Friuli-Venezia Giulia',
    points: async (f, k, inside) => (await json(F.wifi)).filter(p => p.point && inside(p.point.coordinates)).map(p => point(p.point.coordinates[1], p.point.coordinates[0], 'Wi-Fi gratuito', `${plain(p.address)}. ${+p.ok_count ? 'Funziona.' : 'Non risulta funzionante.'}`)) },
  { k: 'culture', name: 'Luoghi della cultura', on: true, source: 'Ministero della Cultura, con Cruscotto Italia',
    howMany: k => k?.beni_culturali?.kpi?.n_totale, note: 'La fonte ne dà al massimo 30 per comune.',
    points: (f, k) => k?.beni_culturali?.luoghi?.map(p => point(p.lat, p.lon, p.denom, plain(p.indirizzo))) },
  { k: 'fuel', id: 'C13', name: 'Distributori', countKeys: ['fuel_station', 'motorway_fuel_station'], source: 'Ministero delle Imprese, con Cruscotto Italia',
    points: (f, k) => k?.carburanti?.punti?.map(p => point(p.lat, p.lon, plain(p.brand) || 'Distributore', `${plain(p.indirizzo)}. ${[['benzina_self', 'Benzina self'], ['gasolio_self', 'gasolio self']].filter(([c]) => p.prezzi?.[c]).map(([c, n]) => `${n} ${p.prezzi[c].toLocaleString('it-IT', { minimumFractionDigits: 3 })} €`).join(', ')}`)) },
  { k: 'charge', id: 'C14', name: 'Ricarica elettrica', source: 'Piattaforma Unica Nazionale, con Cruscotto Italia',
    points: (f, k) => k?.pun?.punti?.map(p => point(p.lat, p.lon, 'Punto di ricarica', `${plain(p.indirizzo)}. ${p.potenza_w ? `${Math.round(p.potenza_w / 1000)} kW. ` : ''}${p.stato === 'Attivo' ? 'Attivo.' : 'Non attivo.'}`)) },
];
export async function loadLayer(l, f, k, inside) {
  const ask = async () => l.points(f, k, inside), read = await ask().catch(() => new Promise(r => setTimeout(r, 2500)).then(ask)); // a dropped connection happens: try once more
  if (!read && !k) throw new Error('Cruscotto Italia does not answer');
  const t = read ?? [];
  const p = t.filter(p => isValid(p) && inside([p.lon, p.lat]));
  // How many are shown and how many the source has: the difference is said, not hidden.
  return { points: p, total: ['park', 'wifi'].includes(l.k) ? p.length : Math.max(t.length, l.howMany?.(k) ?? 0, l.countKeys ? (f.datasets.find(x => x.id === l.id)?.national ?? []).reduce((n, q) => n + l.countKeys.reduce((m, c) => m + (q.counts?.[c] ?? 0), 0), 0) : 0) };
}
