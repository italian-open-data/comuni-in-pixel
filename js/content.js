// From the data of a municipality to what the game shows. Functions only, tested in test/.
// f: the file of Italian Open Data; k: the dashboard of Cruscotto Italia, null when it does not answer.
import { status, euro } from './status.js';

/** The themes of the Italian Open Data site, in the same order and with the same icons (Lucide). The colour is the game's. */
export const THEMES = [
  ['budget', 'Bilancio e pagamenti', 'Quanto entra, quanto si spende e se il comune paga in tempo', '#f0c659', 'A01 A02 A03 A04 A13 A14 A19 A36 C03 C05 C06'],
  ['grants', 'Contributi e servizi', 'Chi riceve aiuti e quali servizi si possono chiedere', '#e39a6b', 'A05 A25 A26 A27'],
  ['staff', 'Personale', 'Quante persone lavorano in comune, con quali costi e quali concorsi', '#6cb8d3', 'A06 A07 A15 A30 A31 A32 A33 C12'],
  ['organisation', 'Organizzazione', 'Come è fatto il comune e con quali regole', '#b79be0', 'A12 A28 A29'],
  ['assets', 'Patrimonio e società', 'Immobili, affitti e società del comune', '#c9b8a3', 'A08 A16 A17 A35'],
  ['territory', 'Territorio e opere', 'Cantieri, piani urbanistici, ambiente, rischi', '#7fb35f', 'A09 A10 A11 A34 C09 C16 C18'],
  ['controls', 'Controlli', 'Chi controlla il comune e che cosa ha trovato', '#5fe0d0', 'A18 A20 A21 A22 A23 A24'],
  ['residents', 'Abitanti e voto', 'Quante persone ci vivono, quanto guadagnano e quando si è votato', '#ee8478', 'C01 C08 C15'],
  ['services', 'Servizi locali', 'Quello che serve ogni giorno', '#f59038', 'B01 B02 B03 B04 B05 B06 B07 B08 B09 C04 C10 C11 C13 C14 C17 C19'],
].map(([id, name, text, color, datasets]) => ({ id, name, text, color, datasets: datasets.split(' ') }));

/** The windows of the town hall are the data the law asks of the municipality. Not A36: the ministry publishes it. */
export const inTownHall = id => id[0] === 'A' && id !== 'A36';
const fromMunicipality = x => x.sources?.some(s => s.kind === 'municipality');

/** found, old (an edition out of date), elsewhere (it is there, from another body), missing, maybe_none (perhaps there is nothing), unknown. */
export function windowState(x) {
  const s = status(x);
  if (s !== 'found') return s ?? 'unknown';
  if (!fromMunicipality(x)) return 'elsewhere';
  return x.latest && x.expected && x.latest !== 'current' && x.latest < x.expected ? 'old' : 'found';
}
export const STATE_TEXT = { found: 'Lo pubblica il comune', old: 'Lo pubblica il comune, ma è un\'edizione vecchia', elsewhere: 'Si trova da un altro ente', missing: 'Manca: cercato e non trovato', maybe_none: 'Forse qui non c\'è nulla da pubblicare', unknown: 'Non lo sappiamo' };

/** The sign on the nebula, and why in a few words. */
export function whyUnseen(x) {
  if (x.state === 'missing') return ['missing', 'manca'];
  if (['unreachable', 'server_error', 'incomplete'].includes(x.reason)) return ['waiting', 'il sito non risponde'];
  if (x.reason && x.reason !== 'queue' || x.state === 'unreadable') return ['waiting', 'il sito non si lascia leggere'];
  if (x.state === 'not_searched') return ['search', 'non ancora cercato'];
  return ['unknown', { not_recognised: 'non riconosciuto', section_unreadable: 'pagina non leggibile' }[x.state] ?? 'non trovato'];
}

const num = (n, c = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: c, useGrouping: 'always' });
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
const countsOf = x => (x?.national ?? []).reduce((o, n) => { for (const [a, b] of Object.entries(n.counts ?? {})) o[a] = (o[a] ?? 0) + b; return o; }, {});

/** The big value and the small line of a building; null: it keeps the name of the dataset. */
export function headline(x, k) {
  const c = countsOf(x), s = x.sources?.[0], q = k?.kpi_summary ?? {};
  switch (x.id) {
    case 'A36': return s?.period && ['Multe', `relazione ${s.period.slice(0, 4)}`];
    case 'C03': return q.siope?.totale_uscite_eur && [euro(q.siope.totale_uscite_eur), `usciti dalla cassa nel ${q.siope.anno}`];
    case 'C05': return q.contratti_anac?.n_aggiudicazioni ? [plural(q.contratti_anac.n_aggiudicazioni, 'contratto', 'contratti'), 'in un anno'] : c.tender_call && [plural(c.tender_call, 'bando', 'bandi'), 'sopra le soglie europee'];
    case 'C06': return q.pnrr?.n_progetti ? [plural(q.pnrr.n_progetti, 'progetto', 'progetti'), `PNRR, per ${euro(q.pnrr.importo_assegnato_eur)}`] : c.project_paid && [plural(c.project_paid, 'progetto', 'progetti'), 'digitali, pagati dal PNRR'];
    case 'C12': return c.employees != null && [num(c.employees), c.employees === 1 ? 'dipendente' : 'dipendenti'];
    case 'C09': return q.ambiente?.consumo_suolo_pct != null && [`${num(q.ambiente.consumo_suolo_pct, 1)}%`, 'del territorio è costruito'];
    case 'C16': { const i = k?.veicoli?.incidenti?.ultimo_anno; return i?.incidenti != null && [plural(i.incidenti, 'incidente', 'incidenti'), `stradali con feriti nel ${i.anno}`]; }
    case 'C18': { const z = x.sources?.find(s => s.zones?.length)?.zones; return z && [`${z.length > 1 ? 'Zone' : 'Zona'} ${z.join(' e ')}`, 'rischio sismico']; }
    case 'C01': return c.residents && [num(c.residents), c.residents === 1 ? 'abitante' : 'abitanti'];
    case 'C08': return x.sources?.length && [plural(new Set(x.sources.map(s => s.says)).size, 'elezione', 'elezioni'), 'risultati consultabili'];
    case 'C15': return q.redditi_mef?.reddito_medio_eur ? [`${num(q.redditi_mef.reddito_medio_eur)} €`, `reddito medio, ${q.redditi_mef.anno_fiscale}`] : c.taxpayers && [num(c.taxpayers), 'contribuenti'];
    case 'B01': return Number.isFinite(s?.lines) && [plural(s.lines, 'linea', 'linee'), plural(s.stops, 'fermata', 'fermate')];
    case 'B02': return ['Dal vivo', 'gli autobus di adesso'];
    case 'B03': return ['Calendario', 'della raccolta rifiuti'];
    case 'B04': return x.service_page?.items && x.service_page.is_total ? [plural(x.service_page.items, 'luogo', 'luoghi'), 'sul sito del comune'] : ['Luoghi', 'sul sito del comune'];
    case 'B05': return c.parking ? [plural(c.parking, 'parcheggio', 'parcheggi'), 'con i posti liberi'] : c.traffic_cameras && ['Telecamere', 'ZTL autorizzata'];
    case 'B06': { const n = (c.defibrillator ?? 0) + (c.defibrillator_always ?? 0); return n && [plural(n, 'defibrillatore', 'defibrillatori'), c.defibrillator_always ? `${num(c.defibrillator_always)} sempre accessibili` : '']; }
    case 'B07': return x.service_page?.items ? [plural(x.service_page.items, 'evento', 'eventi'), 'sul sito del comune'] : ['Eventi', 'sul sito del comune'];
    case 'B08': return ['Wi-Fi', 'pubblico'];
    case 'B09': return ['Mercati', 'e fiere'];
    case 'C04': return q.ambiente?.raccolta_differenziata_pct != null && [`${num(q.ambiente.raccolta_differenziata_pct, 1)}%`, `raccolta differenziata${k.territorio?.rifiuti?.ultimo_anno ? `, ${k.territorio.rifiuti.ultimo_anno}` : ''}`];
    case 'C10': return (c.pharmacy ?? c.dispensary) && (c.pharmacy ? [plural(c.pharmacy, 'farmacia', 'farmacie'), ''] : [plural(c.dispensary, 'dispensario', 'dispensari'), '']);
    case 'C11': { const n = ['nursery', 'primary', 'lower_secondary', 'upper_secondary'].reduce((t, g) => t + (c[g] ?? 0), 0); return n && [plural(n, 'scuola', 'scuole'), 'statali e paritarie']; }
    case 'C13': { const n = (c.fuel_station ?? 0) + (c.motorway_fuel_station ?? 0), b = q.carburanti_mimit?.prezzo_medio_benzina_self; return n && [plural(n, 'distributore', 'distributori'), b ? `benzina self ${num(b, 3)} € in media` : '']; }
    case 'C14': { const n = q.ricarica_ev_pun?.n_totale; return n ? [plural(n, 'presa', 'prese'), 'per auto elettriche'] : c.charging_station && [plural(c.charging_station, 'colonnina', 'colonnine'), 'per auto elettriche']; }
    case 'C17': return q.banda_larga_agcom?.copertura_ftth_pct != null && [`${num(q.banda_larga_agcom.copertura_ftth_pct)}%`, 'delle famiglie ha la fibra'];
    case 'C19': return c.hospital ? [plural(c.hospital, 'ospedale', 'ospedali'), q.sanita_mds?.posti_letto_ospedalieri ? plural(q.sanita_mds.posti_letto_ospedalieri, 'posto letto', 'posti letto') : ''] : c.accredited_clinic && [plural(c.accredited_clinic, 'clinica', 'cliniche'), c.accredited_clinic === 1 ? 'accreditata' : 'accreditate'];
  }
  return null;
}

/** The achievements, by the rules of docs/VISION.md in italian-open-data: what the municipality publishes counts, and one not reached is never a fault. */
export function achievements(f) {
  const D = Object.fromEntries(f.datasets.map(x => [x.id, x])), wasRead = ['full', 'partial', 'almost_nothing'].includes(f.reading?.result);
  const A = f.datasets.filter(x => inTownHall(x.id)), evidence = f.datasets.filter(x => fromMunicipality(x) && x.state === 'available');
  const unexplored = 'Non ancora esplorato: non siamo riusciti a leggere il sito del comune.';
  const openFormat = evidence.find(x => ['CSV', 'JSON', 'XML', 'ODS'].includes(x.best_format)), timetable = D.B01?.state === 'available' && D.B01.sources?.find(s => s.kind === 'timetable');
  const live = f.datasets.find(x => x.realtime?.length || x.sources?.some(s => s.kind === 'live')), missing = A.filter(x => status(x) === 'missing').length, unsure = A.filter(x => ['unknown', 'elsewhere'].includes(windowState(x))).length;
  const openLicense = f.datasets.flatMap(x => (x.sources ?? []).filter(s => ['municipality', 'timetable'].includes(s.kind) && /^(CC0|CC-BY|IODL)/i.test(s.license ?? '') && !/NC/i.test(s.license)))[0];
  return [
    ['Porte aperte', wasRead, wasRead ? 'Il sito del comune si lascia leggere dai programmi.' : unexplored],
    ['Prima pietra', evidence.some(x => inTownHall(x.id)), evidence.some(x => inTownHall(x.id)) ? 'C\'è almeno un dato obbligatorio, e si apre.' : wasRead ? 'Prossimo passo: un primo dato obbligatorio che si apra.' : unexplored],
    ['Parla con le macchine', !!(openFormat || timetable), openFormat ? 'Almeno un dato è in un formato che i programmi leggono.' : timetable ? `Gli orari degli autobus sono in un formato aperto. Li pubblica ${timetable.publisher}.` : 'Prossimo passo: un dato in formato aperto, per esempio CSV.'],
    ['Fatto per essere riusato', !!openLicense, openLicense ? `Un dato ha una licenza aperta. Lo pubblica ${openLicense.publisher}.` : 'Prossimo passo: una licenza aperta scritta accanto a un dato.'],
    ['In diretta', !!live, live ? 'Un servizio del territorio ha dati in tempo reale, anche se di solito li pubblica il gestore.' : 'Prossimo passo: un servizio con i dati in tempo reale.'],
    ['Casa di vetro', wasRead && !missing && !unsure, wasRead && !missing && !unsure ? 'Ci sono tutti i dati obbligatori che cerchiamo.' : !wasRead ? unexplored : missing ? `Prossimo passo: ${missing === 1 ? 'il dato che manca' : `i ${missing} dati che mancano`} nel municipio.` : `Restano ${plural(unsure, 'dato', 'dati')} che non abbiamo potuto leggere.`],
  ];
}
