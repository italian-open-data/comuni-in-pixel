// What we know of each dataset, and the number out of 100: the same rules as "La pagina del comune" (pagina-del-comune, js/risposte.js),
// so that the two pages never disagree. When they change there, they change here.

const MAYBE_NONE = new Set(['may_be_none', 'nothing_recent', 'none_listed', 'not_applicable']);
// Harmonised budgets and transparency checks: the index does not look for them in any municipality yet, so they do not count.
const NOT_SEARCHED = new Set(['C02', 'C07']);

/** 'found', 'missing' (searched and not there), 'unknown', 'maybe_none' (perhaps nothing to publish); null: it does not count. */
export function status(x) {
  if (x.sources?.length) return 'found';
  if (NOT_SEARCHED.has(x.id)) return null;
  if (x.state === 'missing') return 'missing';
  return MAYBE_NONE.has(x.state) ? 'maybe_none' : 'unknown';
}

/** The share of the datasets searched for that can be found, from any official body. */
export function score(f) {
  const g = { found: [], missing: [], unknown: [], maybe_none: [] };
  for (const x of f.datasets) { const s = status(x); if (s) g[s].push(x.id); }
  const total = g.found.length + g.missing.length + g.unknown.length;
  return { ...g, total, score: total ? Math.round(100 * g.found.length / total) : 0 };
}

const num = (n, c = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: c, useGrouping: 'always' });
/** An amount in words, in Italian: it is shown on the page. */
export function euro(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${num(n / 1e9, 1)} miliardi di €`;
  if (a >= 1e6) return `${num(n / 1e6, 1)} milioni di €`;
  if (a >= 1e4) return `${num(n / 1e3)} mila €`;
  return `${num(n)} €`;
}

/** Why the municipality's site says nothing, in one sentence of the page. */
export function siteReason(f) {
  return {
    blocked: 'Il sito del comune non lascia entrare i nostri programmi.',
    no_answer: 'Il sito del comune non risponde ai nostri programmi.',
    not_yet_read: 'Non abbiamo ancora letto il sito del comune.',
    almost_nothing: 'Dal sito del comune leggiamo quasi nulla: al nostro programma può essere sfuggito qualcosa.',
  }[f.reading?.result] ?? 'Il sito del comune si lascia leggere, ma non tutto ci è chiaro.';
}

/** Some names come all in capitals from the source: ALTAVALLE. */
export const tidyName = n => n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : n;
