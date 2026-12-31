// Dai dati di un comune a ciò che si vede nel gioco. Solo funzioni, provate in test/.
// f: il file di Italian Open Data; k: la scheda di Cruscotto Italia, null se non risponde.
import { stato, euro } from './risposte.js';

/** I temi del sito Italian Open Data, nello stesso ordine e con le stesse icone (Lucide). Il colore è del gioco. */
export const TEMI = [
  ['budget', 'Bilancio e pagamenti', 'Quanto entra, quanto si spende e se il comune paga in tempo', '#f0c659', 'A01 A02 A03 A04 A13 A14 A19 A36 C03 C05 C06'],
  ['grants', 'Contributi e servizi', 'Chi riceve aiuti e quali servizi si possono chiedere', '#e39a6b', 'A05 A25 A26 A27'],
  ['staff', 'Personale', 'Quante persone lavorano in comune, con quali costi e quali concorsi', '#6cb8d3', 'A06 A07 A15 A30 A31 A32 A33 C12'],
  ['organisation', 'Organizzazione', 'Come è fatto il comune e con quali regole', '#b79be0', 'A12 A28 A29'],
  ['assets', 'Patrimonio e società', 'Immobili, affitti e società del comune', '#c9b8a3', 'A08 A16 A17 A35'],
  ['territory', 'Territorio e opere', 'Cantieri, piani urbanistici, ambiente, rischi', '#7fb35f', 'A09 A10 A11 A34 C09 C16 C18'],
  ['controls', 'Controlli', 'Chi controlla il comune e che cosa ha trovato', '#5fe0d0', 'A18 A20 A21 A22 A23 A24'],
  ['residents', 'Abitanti e voto', 'Quante persone ci vivono, quanto guadagnano e quando si è votato', '#ee8478', 'C01 C08 C15'],
  ['services', 'Servizi locali', 'Quello che serve ogni giorno', '#f59038', 'B01 B02 B03 B04 B05 B06 B07 B08 B09 C04 C10 C11 C13 C14 C17 C19'],
].map(([id, nome, testo, colore, dati]) => ({ id, nome, testo, colore, dati: dati.split(' ') }));

/** Le finestre del municipio sono i dati che la legge chiede al comune. A36 no: lo pubblica il ministero. */
export const delMunicipio = id => id[0] === 'A' && id !== 'A36';
const delComune = x => x.sources?.some(s => s.kind === 'municipality');

/** si, vecchio (edizione superata), altri (si trova, ma da un altro ente), manca, fuori (forse non c'è nulla), boh. */
export function finestraDi(x) {
  const s = stato(x);
  if (s !== 'si') return s ?? 'boh';
  if (!delComune(x)) return 'altri';
  return x.latest && x.expected && x.latest !== 'current' && x.latest < x.expected ? 'vecchio' : 'si';
}
export const PAROLE = { si: 'Lo pubblica il comune', vecchio: 'Lo pubblica il comune, ma è un\'edizione vecchia', altri: 'Si trova da un altro ente', manca: 'Manca: cercato e non trovato', fuori: 'Forse qui non c\'è nulla da pubblicare', boh: 'Non lo sappiamo' };

/** Il segno della nebulosa e il perché, in due parole. */
export function perche(x) {
  if (x.state === 'missing') return ['manca', 'manca'];
  if (['unreachable', 'server_error', 'incomplete'].includes(x.reason)) return ['attesa', 'il sito non risponde'];
  if (x.reason && x.reason !== 'queue' || x.state === 'unreadable') return ['attesa', 'il sito non si lascia leggere'];
  if (x.state === 'not_searched') return ['cerca', 'non ancora cercato'];
  return ['boh', { not_recognised: 'non riconosciuto', section_unreadable: 'pagina non leggibile' }[x.state] ?? 'non trovato'];
}

const num = (n, c = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: c, useGrouping: 'always' });
const plur = (n, uno, molti) => `${num(n)} ${n === 1 ? uno : molti}`;
const conta = x => (x?.national ?? []).reduce((o, n) => { for (const [a, b] of Object.entries(n.counts ?? {})) o[a] = (o[a] ?? 0) + b; return o; }, {});

/** Il valore grande e la riga piccola di un edificio; null: resta il nome del dato. */
export function valore(x, k) {
  const c = conta(x), s = x.sources?.[0], q = k?.kpi_summary ?? {};
  switch (x.id) {
    case 'A36': return s?.period && ['Multe', `relazione ${s.period.slice(0, 4)}`];
    case 'C03': return q.siope?.totale_uscite_eur && [euro(q.siope.totale_uscite_eur), `usciti dalla cassa nel ${q.siope.anno}`];
    case 'C05': return q.contratti_anac?.n_aggiudicazioni ? [plur(q.contratti_anac.n_aggiudicazioni, 'contratto', 'contratti'), 'in un anno'] : c.tender_call && [plur(c.tender_call, 'bando', 'bandi'), 'sopra le soglie europee'];
    case 'C06': return q.pnrr?.n_progetti ? [plur(q.pnrr.n_progetti, 'progetto', 'progetti'), `PNRR, per ${euro(q.pnrr.importo_assegnato_eur)}`] : c.project_paid && [plur(c.project_paid, 'progetto', 'progetti'), 'digitali, pagati dal PNRR'];
    case 'C12': return c.employees != null && [num(c.employees), c.employees === 1 ? 'dipendente' : 'dipendenti'];
    case 'C09': return q.ambiente?.consumo_suolo_pct != null && [`${num(q.ambiente.consumo_suolo_pct, 1)}%`, 'del territorio è costruito'];
    case 'C16': { const i = k?.veicoli?.incidenti?.ultimo_anno; return i?.incidenti != null && [plur(i.incidenti, 'incidente', 'incidenti'), `stradali con feriti nel ${i.anno}`]; }
    case 'C18': { const z = x.sources?.find(s => s.zones?.length)?.zones; return z && [`${z.length > 1 ? 'Zone' : 'Zona'} ${z.join(' e ')}`, 'rischio sismico']; }
    case 'C01': return c.residents && [num(c.residents), c.residents === 1 ? 'abitante' : 'abitanti'];
    case 'C08': return x.sources?.length && [plur(new Set(x.sources.map(s => s.says)).size, 'elezione', 'elezioni'), 'risultati consultabili'];
    case 'C15': return q.redditi_mef?.reddito_medio_eur ? [`${num(q.redditi_mef.reddito_medio_eur)} €`, `reddito medio, ${q.redditi_mef.anno_fiscale}`] : c.taxpayers && [num(c.taxpayers), 'contribuenti'];
    case 'B01': return Number.isFinite(s?.lines) && [plur(s.lines, 'linea', 'linee'), plur(s.stops, 'fermata', 'fermate')];
    case 'B02': return ['Dal vivo', 'gli autobus di adesso'];
    case 'B03': return ['Calendario', 'della raccolta rifiuti'];
    case 'B04': return x.service_page?.items && x.service_page.is_total ? [plur(x.service_page.items, 'luogo', 'luoghi'), 'sul sito del comune'] : ['Luoghi', 'sul sito del comune'];
    case 'B05': return c.parking ? [plur(c.parking, 'parcheggio', 'parcheggi'), 'con i posti liberi'] : c.traffic_cameras && ['Telecamere', 'ZTL autorizzata'];
    case 'B06': { const n = (c.defibrillator ?? 0) + (c.defibrillator_always ?? 0); return n && [plur(n, 'defibrillatore', 'defibrillatori'), c.defibrillator_always ? `${num(c.defibrillator_always)} sempre accessibili` : '']; }
    case 'B07': return x.service_page?.items ? [plur(x.service_page.items, 'evento', 'eventi'), 'sul sito del comune'] : ['Eventi', 'sul sito del comune'];
    case 'B08': return ['Wi-Fi', 'pubblico'];
    case 'B09': return ['Mercati', 'e fiere'];
    case 'C04': return q.ambiente?.raccolta_differenziata_pct != null && [`${num(q.ambiente.raccolta_differenziata_pct, 1)}%`, `raccolta differenziata${k.territorio?.rifiuti?.ultimo_anno ? `, ${k.territorio.rifiuti.ultimo_anno}` : ''}`];
    case 'C10': return (c.pharmacy ?? c.dispensary) && (c.pharmacy ? [plur(c.pharmacy, 'farmacia', 'farmacie'), ''] : [plur(c.dispensary, 'dispensario', 'dispensari'), '']);
    case 'C11': { const n = ['nursery', 'primary', 'lower_secondary', 'upper_secondary'].reduce((t, g) => t + (c[g] ?? 0), 0); return n && [plur(n, 'scuola', 'scuole'), 'statali e paritarie']; }
    case 'C13': { const n = (c.fuel_station ?? 0) + (c.motorway_fuel_station ?? 0), b = q.carburanti_mimit?.prezzo_medio_benzina_self; return n && [plur(n, 'distributore', 'distributori'), b ? `benzina self ${num(b, 3)} € in media` : '']; }
    case 'C14': { const n = q.ricarica_ev_pun?.n_totale; return n ? [plur(n, 'presa', 'prese'), 'per auto elettriche'] : c.charging_station && [plur(c.charging_station, 'colonnina', 'colonnine'), 'per auto elettriche']; }
    case 'C17': return q.banda_larga_agcom?.copertura_ftth_pct != null && [`${num(q.banda_larga_agcom.copertura_ftth_pct)}%`, 'delle famiglie ha la fibra'];
    case 'C19': return c.hospital ? [plur(c.hospital, 'ospedale', 'ospedali'), q.sanita_mds?.posti_letto_ospedalieri ? plur(q.sanita_mds.posti_letto_ospedalieri, 'posto letto', 'posti letto') : ''] : c.accredited_clinic && [plur(c.accredited_clinic, 'clinica', 'cliniche'), c.accredited_clinic === 1 ? 'accreditata' : 'accreditate'];
  }
  return null;
}

/** I traguardi, dalle regole di VISIONE.md: contano i dati che pubblica il comune, e un traguardo mancato non è mai una colpa. */
export function traguardi(f) {
  const D = Object.fromEntries(f.datasets.map(x => [x.id, x])), letto = ['full', 'partial', 'almost_nothing'].includes(f.reading?.result);
  const A = f.datasets.filter(x => delMunicipio(x.id)), prova = f.datasets.filter(x => delComune(x) && x.state === 'available');
  const chiuso = 'Non ancora esplorato: non siamo riusciti a leggere il sito del comune.';
  const aperto = prova.find(x => ['CSV', 'JSON', 'XML', 'ODS'].includes(x.best_format)), orari = D.B01?.state === 'available' && D.B01.sources?.find(s => s.kind === 'timetable');
  const vivo = f.datasets.find(x => x.realtime?.length || x.sources?.some(s => s.kind === 'live')), mancano = A.filter(x => stato(x) === 'manca').length, dubbi = A.filter(x => ['boh', 'altri'].includes(finestraDi(x))).length;
  const licenza = f.datasets.flatMap(x => (x.sources ?? []).filter(s => ['municipality', 'timetable'].includes(s.kind) && /^(CC0|CC-BY|IODL)/i.test(s.license ?? '') && !/NC/i.test(s.license)))[0];
  return [
    ['Porte aperte', letto, letto ? 'Il sito del comune si lascia leggere dai programmi.' : chiuso],
    ['Prima pietra', prova.some(x => delMunicipio(x.id)), prova.some(x => delMunicipio(x.id)) ? 'C\'è almeno un dato obbligatorio, e si apre.' : letto ? 'Prossimo passo: un primo dato obbligatorio che si apra.' : chiuso],
    ['Parla con le macchine', !!(aperto || orari), aperto ? 'Almeno un dato è in un formato che i programmi leggono.' : orari ? `Gli orari degli autobus sono in un formato aperto. Li pubblica ${orari.publisher}.` : 'Prossimo passo: un dato in formato aperto, per esempio CSV.'],
    ['Fatto per essere riusato', !!licenza, licenza ? `Un dato ha una licenza aperta. Lo pubblica ${licenza.publisher}.` : 'Prossimo passo: una licenza aperta scritta accanto a un dato.'],
    ['In diretta', !!vivo, vivo ? 'Un servizio del territorio ha dati in tempo reale, anche se di solito li pubblica il gestore.' : 'Prossimo passo: un servizio con i dati in tempo reale.'],
    ['Casa di vetro', letto && !mancano && !dubbi, letto && !mancano && !dubbi ? 'Ci sono tutti i dati obbligatori che cerchiamo.' : !letto ? chiuso : mancano ? `Prossimo passo: ${mancano === 1 ? 'il dato che manca' : `i ${mancano} dati che mancano`} nel municipio.` : `Restano ${plur(dubbi, 'dato', 'dati')} che non abbiamo potuto leggere.`],
  ];
}
