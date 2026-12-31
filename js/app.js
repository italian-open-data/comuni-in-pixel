import { CATALOG, GENERIC } from './catalog.js';
import { score, status, siteReason, tidyName } from './status.js';
import { THEME_ICONS } from './icons.js';
import { THEMES, inTownHall, windowState, STATE_TEXT, whyUnseen, headline, achievements } from './content.js';
import { municipalityFile, dashboard, boundary, liveBuses, LAYERS, loadLayer } from './sources.js';
import { MARKERS, BUILDINGS, BUS, HOUSES, surface, draw, drawBuilding, pixelate, drawSign, drawWindow, drawNebula } from './art.js';
import { loadTiles } from './tiles.js';
import { W, H, View, startView, terrainOf, contains, containsNearly, bounds, drawBackdrop, drawTerritory, cluster, drawForeground } from './map.js';

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const url = u => /^https?:\/\//i.test(u ?? '') ? esc(u) : '';
const nameOf = id => CATALOG[id]?.[0] ?? id;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const num = (n, c = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: c, useGrouping: 'always' });
const formatDay = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

// ---- search
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let municipalities, matches = [], chosen = -1;
const loadList = () => municipalities ??= fetch('data/municipalities.json').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(l => l.map(([i, n, p]) => ({ i, n: tidyName(n), p, c: plain(n) }))).catch(e => { municipalities = undefined; throw e; });
async function suggest() {
  const q = plain($('query').value); let l = [];
  try { if (q) l = await loadList(); } catch { $('msg').textContent = 'L\'elenco dei comuni non si è caricato. Riprova tra poco.'; return; }
  if (q !== plain($('query').value)) return;
  const rank = c => c.c === q ? 0 : c.c.startsWith(q) ? 1 : ` ${c.c}`.includes(` ${q}`) ? 2 : 9;
  matches = q ? l.map(c => [rank(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(x => x[1]) : [];
  chosen = -1; renderList(); $('msg').textContent = q && !matches.length ? 'Nessun comune con questo nome.' : '';
}
function renderList() {
  $('suggestions').innerHTML = matches.map((c, i) => `<li id="o${i}" role="option" aria-selected="${i === chosen}" data-i="${c.i}">${esc(c.n)} <span>${esc(c.p)}</span></li>`).join('');
  $('suggestions').hidden = !matches.length; $('query').setAttribute('aria-expanded', String(!!matches.length));
  if (chosen >= 0) $('query').setAttribute('aria-activedescendant', `o${chosen}`); else $('query').removeAttribute('aria-activedescendant');
}
const closeList = () => { matches = []; chosen = -1; renderList(); };
function goTo(i) { closeList(); $('query').value = ''; $('query').blur(); if (location.hash === `#${i}`) loadFromHash(); else location.hash = i; }
$('query').addEventListener('input', suggest);
$('query').addEventListener('focus', () => loadList().catch(() => {}));
$('query').addEventListener('keydown', e => {
  if (e.key === 'Escape') return closeList();
  if (!matches.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault(); chosen = (chosen + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; renderList();
});
$('suggestions').addEventListener('pointerdown', e => { const l = e.target.closest('li'); if (l) { e.preventDefault(); goTo(l.dataset.i); } });
$('search').addEventListener('submit', async e => { e.preventDefault(); if (chosen < 0) await suggest(); const c = matches[Math.max(chosen, 0)]; if (c) goTo(c.i); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#cerca')) closeList(); });

// ---- the dialog
let returnTo;
function openDialog(opener, t, html) { returnTo = opener; $('dialog-title').textContent = t; $('dialog-body').innerHTML = html; $('dialog').hidden = false; $('dialog').scrollTop = 0; $('dialog-title').focus({ preventScroll: true }); }
const closeDialog = () => { if ($('dialog').hidden) return; $('dialog').hidden = true; returnTo?.focus?.({ preventScroll: true }); };
$('close').onclick = closeDialog;
addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog(); });
const a = (u, t) => url(u) ? `<a href="${url(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
function openCard(opener, x) {
  const v = headline(x, G.k), s = status(x), q = x.page?.url ?? x.service_page?.url ?? x.search?.section ?? (inTownHall(x.id) ? G.f.transparency_section ?? G.f.website : null);
  const parts = [`<p><b>${esc(inTownHall(x.id) ? STATE_TEXT[windowState(x)] : { found: 'Si trova', missing: STATE_TEXT.missing, maybe_none: STATE_TEXT.maybe_none }[s] ?? `Non lo vediamo: ${whyUnseen(x)[1]}`)}.</b> ${x.latest && x.latest !== 'current' ? `Ultima edizione: ${esc(x.latest)}.` : ''}</p>`];
  if (x.id === 'B06') parts.push('<p>In un\'emergenza chiama il 112.</p>');
  if (x.id === 'C18') parts.push('<p>La scala va da 1, la più pericolosa, a 4. Dice quanto è pericoloso il territorio, non quanto sono sicuri gli edifici.</p>');
  if (x.sources?.length) parts.push(`<ul>${x.sources.map(o => `<li>${a((o.links?.find(l => ['timetable', 'page'].includes(l.kind)) ?? o.links?.[0])?.url, o.publisher || o.name)}${o.via ? `, attraverso ${esc(o.via)}` : ''}: ${esc(o.says)}${o.period && o.period !== 'current' ? ` (${esc(o.period)})` : ''}</li>`).join('')}</ul>`);
  else if (q) parts.push(`<p>${a(q, 'Prova sul sito del comune')}</p>`);
  openDialog(opener, v ? `${v[0]} ${v[1]}`.trim() : nameOf(x.id), (v ? `<p>${esc(nameOf(x.id))}</p>` : '') + parts.join(''));
}

// ---- the state of the game: one municipality at a time
let G = null, request;
const stop = () => { clearTimeout(G?.timer); G = null; };
const show = v => { document.body.dataset.view = v; };
async function loadFromHash() {
  closeDialog(); request?.abort(); stop();
  const i = location.hash.slice(1);
  if (!i) { document.title = 'I comuni in pixel'; return show('home'); }
  if (!/^\d{6}$/.test(i)) { $('notice').textContent = 'Questo indirizzo non porta a nessun comune. Cercalo per nome.'; return show('notice'); }
  request = new AbortController(); const s = request.signal;
  $('notice').textContent = 'Costruisco il comune con i suoi dati…'; show('notice');
  try {
    const [f, k, rings] = await Promise.all([municipalityFile(i, s), dashboard(i, s), boundary(i, s)]);
    if (s.aborted) return;
    if (!f) { $('notice').textContent = 'Non conosciamo un comune con questo codice. Cercalo per nome.'; return; }
    G = { f, k, rings, D: Object.fromEntries(f.datasets.map(x => [x.id, x])), layers: [], bus: new Map(), seen: [], markers: [] };
    show('municipality'); render(); scrollTo(0, 0);
  } catch (e) { if (!s.aborted) { console.error(e); $('notice').textContent = 'I dati non si sono caricati. Controlla la connessione e riprova.'; show('notice'); } }
}

// ---- the page
const IC = { C01: 't 5 1 6 6;k 5 1 6 2;r 3 8 10 7', km: 'g 2 3 12 11;G 2 10 12 4;y 4 5 5 3;k 1 2 1 13;k 1 14 14 1', alt: 'S 7 2 2 2;S 5 4 6 3;S 3 7 10 3;S 1 10 14 4;W 7 2 2 1;W 6 4 3 2;G 1 13 14 2', C18: 'S 1 11 14 4;T 3 3 10 2;w 4 5 8 6;k 8 5 1 3;k 7 8 1 3;k 8 11 1 4', score: 'k 4 1 8 8;y 5 2 6 6;l 6 3 2 2;r 3 9 3 6;r 10 9 3 6;R 6 9 4 3' };
const MEDAL = 'k 3 0 4 6;r 4 0 3 6;k 9 0 4 6;b 9 0 3 6;k 3 5 10 10;y 4 6 8 8;l 5 7 3 3;Y 6 12 5 1', PADLOCK = 'k 3 5 10 10;v 4 6 8 8;k 7 8 2 4';
function render() {
  const { f, k, D } = G, p = score(f);
  document.title = `${tidyName(f.name)} in pixel`; $('name').textContent = tidyName(f.name); $('where').textContent = [f.province, f.region].filter(Boolean).join(', ');
  const m = k?.morfologia, hasLowest = m && !(m.elev_min <= 0 && m.elev_mean > 800), km = k?.territorio?.kpi?.ar_kmq ?? m?.area_km2, ab = headline(D.C01, k), si = headline(D.C18, k);
  const st = [ab && ['C01', ab[0], ab[1], b => openCard(b, D.C01)],
    km && ['km', `${num(km, km < 10 ? 1 : 0)} km²`, 'estensione', b => openDialog(b, 'Estensione', `<p>${num(km, 1)} km². Fonte: ISPRA, attraverso Cruscotto Italia.</p>`)],
    m && ['alt', hasLowest ? `${num(m.elev_min)}–${num(m.elev_max)} m` : `fino a ${num(m.elev_max)} m`, 'altitudine', b => openDialog(b, 'Altitudine', `<p>${hasLowest ? `Dal punto più basso, ${num(m.elev_min)} metri, al più alto, ${num(m.elev_max)}` : `Il punto più alto è a ${num(m.elev_max)} metri`}. La media è ${num(m.elev_mean)}. Da qui vengono campi, colline e monti della mappa. Fonte: CNR, attraverso Cruscotto Italia.</p>`)],
    si && ['C18', si[0], si[1], b => openCard(b, D.C18)],
    ['score', `${p.score} su 100`, 'dati che troviamo', b => openDialog(b, `${p.score} su 100`, `<p>Su ${p.total} dati cercati, ${p.found.length} si trovano, da qualunque ente ufficiale; ${p.missing.length} mancano e ${p.unknown.length} non li vediamo.</p><p><b>Non è un voto al comune:</b> se il suo sito non risponde ai nostri programmi, il punteggio scende anche quando ha pubblicato tutto. Per questo non c'è una classifica.</p><p>${esc(siteReason(f))}</p>`)]].filter(Boolean);
  $('stats').innerHTML = st.map(s => `<button><canvas></canvas><span><b>${esc(s[1])}</b>${esc(s[2])}</span></button>`).join('');
  [...$('stats').children].forEach((b, i) => { draw(surface(b.firstChild, 16, 16), IC[st[i][0]]); b.onclick = () => st[i][3](b); });
  drawTownHall(); drawThemes(); setUpMap();
  const t = achievements(f); $('achievements').innerHTML = t.map(([n, , d]) => `<li><canvas></canvas><span><b>${esc(n)}</b>${esc(d)}</span></li>`).join('');
  $('achievements').querySelectorAll('canvas').forEach((c, i) => draw(surface(c, 16, 16), t[i][1] ? MEDAL : PADLOCK));
  $('foot').innerHTML = `Ultima lettura del sito del comune: ${esc(formatDay(f.reading?.last_attempt)) || 'non ancora fatta'}. ${k ? '' : 'Cruscotto Italia non ha risposto: mancano molti numeri e posizioni. '}${a(`https://italian-open-data.github.io/pagina-del-comune/#${f.istat}`, 'La stessa pagina, senza gioco')}.`;
}

function drawTownHall() {
  const { f, D } = G, x = surface($('hall'), 216, 104), wings = THEMES.map(t => [t, t.datasets.map(i => D[i]).filter(d => d && inTownHall(d.id))]).filter(q => q[1].length), closed = ['blocked', 'no_answer'].includes(f.reading?.result);
  draw(x, 'b 0 0 216 84;W 14 12 20 3;W 19 9 9 3;W 178 7 18 3;g 0 84 216 20;G 0 84 216 1;s 0 97 216 7;k 10 20 196 76;w 11 21 194 75;T 7 17 202 5;R 7 17 202 1;k 97 3 22 17;w 98 4 20 16;T 95 1 26 3;k 103 7 10 10;W 104 8 8 8;k 108 9 1 4;k 108 12 3 1;s 11 93 194 3;k 170 4 1 14;g 171 4 4 5;W 175 4 4 5;r 179 4 4 5;k 100 70 16 26;R 101 71 14 25;l 112 83 1 2');
  if (closed) draw(x, 'v 0 88 70 4;V 20 91 80 3;v 60 95 90 4;V 130 90 86 4;v 150 86 50 3;V 0 97 50 4;v 110 99 106 3;V 60 87 30 2');
  const g = G; wings.forEach(([t, datasets], i) => { const X = 14 + i * 27; pixelate(t.id, THEME_ICONS[t.id]).then(q => g === G && drawSign(x, q, t.color, X, 25)); datasets.forEach((d, j) => drawWindow(x, windowState(d), X + 1 + j % 3 * 8, 55 + (j / 3 | 0) * 13)); });
  $('hall').onclick = e => { const r = e.target.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * 216, Y = (e.clientY - r.top) / r.height * 104, i = Math.floor((X - 14) / 27), q = wings[i]; if (!q || Y < 22) return; const d = Y > 54 && Y < 94 && q[1][Math.floor((Y - 55) / 13) * 3 + Math.floor((X - 15 - i * 27) / 8)]; d ? openCard(e.target, d) : scrollToElement($(`theme-${q[0].id}`)); };
  const n = {}; for (const [, datasets] of wings) for (const d of datasets) { const s = windowState(d); n[s] = (n[s] ?? 0) + 1; }
  const T = { found: 'dal comune', old: 'dal comune, in un\'edizione vecchia', elsewhere: 'da un altro ente', missing: 'cercato e non trovato: manca', maybe_none: 'forse qui non c\'è nulla da pubblicare', unknown: 'non trovato o non leggibile da noi' };
  const c = Object.keys(T).filter(s => n[s]); $('legend').innerHTML = c.map(s => `<li><canvas></canvas><span><b>${n[s]}</b> ${T[s]}</span></li>`).join(''); $('legend').querySelectorAll('canvas').forEach((q, i) => drawWindow(surface(q, 7, 11), c[i]));
  $('hall-text').textContent = `Ogni finestra è un dato che la legge chiede al comune di pubblicare. ${closed ? `${siteReason(f)} Potrebbe averli pubblicati tutti.` : 'Ogni insegna è un tema.'}`;
}
const scrollToElement = el => el?.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });

function drawThemes() {
  const { D, k } = G, nebulae = [];
  const html = THEMES.map(t => {
    const datasets = t.datasets.map(i => D[i]).filter(Boolean), rows = datasets.filter(d => inTownHall(d.id)), ed = datasets.filter(d => !inTownHall(d.id)).sort((p, q) => (status(p) !== 'found') - (status(q) !== 'found')), n = datasets.filter(d => status(d) === 'found').length;
    return `<section class="theme" id="theme-${t.id}" style="--c:${t.color}"><div class="theme-head"><canvas data-t="${t.id}"></canvas><div><h3>${t.name}</h3><p>${t.text}</p></div><b>${n === 1 ? '1 si trova' : `${n} si trovano`}</b></div>${ed.length ? `<ul class="buildings">${ed.map(d => { const s = status(d), v = s === 'found' ? headline(d, k) || [nameOf(d.id), ''] : [nameOf(d.id), s === 'maybe_none' ? 'forse qui non c\'è nulla' : whyUnseen(d)[1]]; return `<li class="${s === 'found' ? '' : s === 'maybe_none' ? 'meadow' : 'nebula'}"><button data-d="${d.id}"><canvas></canvas><span><b>${esc(v[0])}</b>${esc(v[1])}</span></button></li>`; }).join('')}</ul>` : ''}${rows.length ? `<ul class="rows">${rows.map(d => { const s = windowState(d); return `<li><button data-d="${d.id}"><canvas data-f="${s}"></canvas><span><b>${esc(nameOf(d.id))}</b><small>${esc(s === 'found' && d.latest && d.latest !== 'current' ? `edizione ${d.latest}` : s === 'unknown' ? whyUnseen(d)[1] : STATE_TEXT[s])}</small></span></button></li>`; }).join('')}</ul>` : ''}</section>`;
  });
  $('themes').innerHTML = html.slice(0, -1).join(''); $('services').innerHTML = html.at(-1);
  document.querySelectorAll('[data-t]').forEach(c => { const x = surface(c, 26, 26), t = THEMES.find(t => t.id === c.dataset.t); pixelate(t.id, THEME_ICONS[t.id]).then(q => drawSign(x, q, t.color)); });
  document.querySelectorAll('[data-f]').forEach(c => drawWindow(surface(c, 7, 11), c.dataset.f));
  document.querySelectorAll('.buildings button').forEach((b, i) => {
    const d = D[b.dataset.d], x = surface(b.firstChild, 64, 44), s = status(d), t = THEMES.find(t => t.datasets.includes(d.id));
    if (s === 'found') { if (BUILDINGS[d.id]) drawBuilding(x, d.id); else pixelate(d.id, CATALOG[d.id]?.[1] ?? GENERIC).then(q => drawBuilding(x, d.id, (x, X, Y) => drawSign(x, q, t.color, X, Y))); }
    else if (s === 'maybe_none') draw(x, 'b 0 0 64 24;W 8 6 12 2;g 0 24 64 20;G 0 24 64 1;G 9 32 4 1;G 48 36 5 1;k 31 22 2 14;k 21 12 22 12;w 22 13 20 10;s 26 17 12 2');
    else { nebulae.push([x, i, whyUnseen(d)[0]]); drawNebula(x, i, 0, whyUnseen(d)[0]); }
    b.onclick = () => openCard(b, d);
  });
  document.querySelectorAll('.rows button').forEach(b => { b.onclick = () => openCard(b, D[b.dataset.d]); });
  G.nebulae = nebulae;
}

// ---- the map
function setUpMap() {
  const g = G, { f, k, rings } = g; g.addresses = (k?.anncsu?.punti ?? []).filter(p => p.lat && p.lon).map(p => [p.lon, p.lat]);
  const inside = containsNearly(rings); g.addresses = g.addresses.filter(contains(rings));
  const e = k?.territorio?.geo?.extent, box = rings ? bounds(rings.flat()) : e ? bounds(e) : g.addresses.length ? bounds(g.addresses) : null;
  document.querySelector('.game').hidden = !box; $('sources-note').hidden = !box; if (!box) return;
  g.whole = View.fitting(box); const known = [k?.sanita_mds?.farmacie?.punti, k?.beni_culturali?.luoghi, k?.pun?.punti, k?.carburanti?.punti].flatMap(l => l ?? []).filter(p => p.lat && p.lon).map(p => [p.lon, p.lat]).filter(inside);
  const fewAddresses = g.addresses.length < 20; if (fewAddresses) g.knownPlaces = [...g.addresses, ...known];
  g.v = startView(g.knownPlaces ?? g.addresses, box, rings); g.terrain = terrainOf(k); g.x = surface($('map'), W, H); g.tx = surface($('territory'), 150, 110); g.tv = View.fitting(box, 150, 110);
  g.small = document.createElement('canvas'); drawTerritory(surface(g.small, 150, 110), g.tv, g);
  g.fewAddresses = fewAddresses; showNote();
  // Every layer is always listed, in the same order: where there is nothing it is grey, and says why.
  g.layers = LAYERS.map(l => ({ ...l, on: !!l.on, points: [], total: null, absent: l.appliesTo && !l.appliesTo(f) ? l.absent : null }));
  g.pollBuses = liveBuses(f);
  const noBuses = g.pollBuses ? null : g.D.B02?.realtime?.some(r => r.kind === 'vehicle_positions') ? 'Qui gli autobus dal vivo ci sono, ma la fonte non si lascia leggere da una pagina web.' : status(g.D.B01) === 'found' ? 'Qui conosciamo solo gli orari degli autobus, non dove sono adesso.' : 'Non conosciamo né orari né posizioni degli autobus di qui.';
  g.layers.unshift({ k: 'bus', name: 'Autobus dal vivo', on: true, id: 'B02', points: [], total: null, absent: noBuses, source: f.datasets.find(x => x.id === 'B02')?.realtime?.[0]?.publisher });
  drawLayerButtons(); redraw(); $('layer-info').textContent = '';
  for (const l of g.layers) if (l.k !== 'bus' && !l.absent) (async () => { try { Object.assign(l, await loadLayer({ ...l, points: LAYERS.find(q => q.k === l.k).points }, f, k, inside)); } catch (e) { console.warn(l.k, e); l.failed = true; } if (g === G) { drawLayerButtons(); updateMarkers(); } })();
  $('live-note').textContent = noBuses ?? 'Chiedo dove sono gli autobus…';
  if (g.pollBuses) { // every 10 seconds until they move, for two minutes at most; then every 30
    let polls = 0; const again = async () => { if (!document.hidden) { polls++; await pollBuses(g); } if (g === G) g.timer = setTimeout(again, g.moving || polls > 12 ? 30000 : 10000); }; again();
  }
}
function showNote() {
  const { fewAddresses, addresses, osm } = G, housesText = fewAddresses ? (G.tiles?.some(t => t[1].building) ? ', le case, messe dove OpenStreetMap ha un edificio,' : '') : `, le case, messe dove ci sono numeri civici (un campione di ${num(addresses.length)}),`;
  $('sources-note').innerHTML = `Vere: la forma del comune${osm ? ', strade, acque e boschi' : ''}${housesText} e le posizioni.${fewAddresses && !housesText && osm !== undefined ? ` Qui quasi nessun numero civico ha una posizione: ${osm ? 'ingrandisci la mappa per vedere gli edifici' : 'le case non si vedono'}.` : ''} ${osm ? 'Simbolici: campi, monti e alberi sparsi.' : `Simbolici: campi, alberi e monti. ${osm === false ? 'Strade e acque non si sono caricate.' : 'Strade e acque arrivano tra poco.'}`}${osm ? ' Mappa: <a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, dati <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>.' : ''}`;
}
async function pollBuses(g) {
  const l = g.layers.find(l => l.k === 'bus');
  try {
    const p = await g.pollBuses(), t = performance.now(), n = new Map(); if (g !== G) return;
    for (const b of p) { const o = g.bus.get(b.id), a = [b.lon, b.lat]; if (o?.time === b.time) { n.set(b.id, o); continue; }
      const q = o ? Math.min(1, (t - o.t0) / o.duration) : 1; if (o) g.moving = true;
      // It slides for the time between the two positions, plus a little: so it does not stop before the next one comes.
      n.set(b.id, { ...b, t0: t, duration: o ? Math.max(20, Math.min(120, b.time - o.time + 15)) * 1000 : 1, to: a, from: o ? [0, 1].map(i => o.from[i] + (o.to[i] - o.from[i]) * q) : a }); }
    g.bus = n; const here = p.filter(b => contains(g.rings)([b.lon, b.lat])).length; l.total = here; l.points = [];
    $('live-note').textContent = `${here ? `${here === 1 ? '1 autobus' : `${here} autobus`} nel comune` : 'Nessun autobus in viaggio nel comune'} ${p.length ? `alle ${new Date(Math.max(...p.map(b => b.time)) * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : 'adesso'}. Fonte: ${l.source}.${here && !g.moving && !reducedMotion.matches && !globalThis.SNAPSHOT ? ' Le posizioni nuove arrivano circa ogni minuto: gli autobus partono con la prossima.' : ''}`;
  } catch { if (g === G) { l.failed = true; $('live-note').textContent = 'La fonte degli autobus non risponde. Riprovo tra poco.'; } }
  if (g === G) { drawLayerButtons(); drawFrame(performance.now()); }
}
function drawLayerButtons() {
  const focused = [...$('layers').children].indexOf(document.activeElement);
  const reason = l => l.absent ?? (l.failed ? 'La fonte non risponde: riprova tra poco.' : l.total === 0 ? l.k === 'bus' ? 'Nessun autobus in viaggio nel comune in questo momento.' : 'La fonte non ne ha in questo comune.' : l.k !== 'bus' && l.total && !l.points.length ? `${l.total === 1 ? 'Ce n\'è 1, ma non ha' : `Ce ne sono ${num(l.total)}, ma non hanno`} una posizione sicura.` : null);
  const count = l => l.absent ? 'non disponibile' : l.failed ? 'non risponde' : l.total == null ? '…' : l.k !== 'bus' && l.points.length < l.total ? `${num(l.points.length)} di ${num(l.total)}` : num(l.total);
  // Grey buttons can still be pressed: they do not switch anything on, they say why.
  $('layers').innerHTML = G.layers.map(l => `<button ${reason(l) ? 'class="absent"' : `aria-pressed="${l.on}"`}><canvas></canvas><span>${l.name}</span><span>${count(l)}</span></button>`).join('');
  [...$('layers').children].forEach((b, i) => { const l = G.layers[i], [s, w, h] = l.k === 'bus' ? [BUS, 17, 10] : MARKERS[l.k]; draw(surface(b.firstChild, w, h), s);
    b.onclick = () => { const why = reason(l); if (why) { $('layer-info').textContent = `${l.name}. ${why}`; return; }
      l.on = !l.on; drawLayerButtons(); updateMarkers(); $('layer-info').textContent = l.on ? `${l.name}. Fonte: ${l.source}.${l.k !== 'bus' && l.points.length < l.total ? ` ${num(l.total - l.points.length)} ${l.note && l.points.length >= 20 ? `non si vedono. ${l.note}` : 'non hanno una posizione sicura.'}` : ''}` : ''; }; });
  if (focused >= 0) $('layers').children[focused]?.focus();
}
function updateMarkers() { G.markers = cluster(G.layers.filter(l => l.on && l.points.length), G.v); drawFrame(performance.now()); }
async function redraw() {
  const g = G, v = g.v; if (g.tilesOf !== v) { g.tiles = null; clearTimeout(g.waiting); g.waiting = setTimeout(async () => { try { const t = await loadTiles(v); if (g !== G || g.v !== v) return; g.tiles = t; g.tilesOf = v; g.osm = true; } catch (e) { console.warn('tiles', e); if (g !== G) return; g.tilesOf = v; g.osm = false; } showNote(); if (g.tiles) redraw(); }, 150); }
  g.backdrop = drawBackdrop(g.v, { ...g, istat: g.f.istat, peak: g.k?.morfologia?.elev_max ?? 0 });
  g.tx.clearRect(0, 0, 150, 110); g.tx.drawImage(g.small, 0, 0); const p = g.v.ll(0, 0), q = g.v.ll(W, H), [a, b] = g.tv.xy(...p).map(Math.round), [c, d] = g.tv.xy(...q).map(Math.round); g.tx.strokeStyle = '#fff'; g.tx.strokeRect(a + .5, b + .5, Math.max(3, c - a), Math.max(3, d - b));
  $('zoom-in').disabled = g.v.m <= 2.5; $('zoom-out').disabled = $('zoom-all').disabled = g.v.m >= g.whole.m * .99; updateMarkers();
}
const drawFrame = t => { if (!G?.backdrop) return; const l = G.layers.find(l => l.k === 'bus'); G.seen = drawForeground(G.x, G.backdrop, G.markers, l?.on ? G.bus : new Map(), G.v, t); };
function zoom(q, lon = G.v.lon, lat = G.v.lat) { const m = Math.max(2, Math.min(G.whole.m, G.v.m * q)); G.v = m === G.whole.m ? G.whole : new View(lon, lat, m); redraw(); }
$('zoom-in').onclick = () => zoom(.6); $('zoom-out').onclick = () => zoom(1 / .6); $('zoom-all').onclick = () => zoom(1e6);
const canvasPoint = (e, c, w, h) => { const r = c.getBoundingClientRect(), s = Math.min(r.width / w, r.height / h); return [(e.clientX - r.left - (r.width - w * s) / 2) / s, (e.clientY - r.top - (r.height - h * s) / 2) / s]; };
$('territory').onclick = e => { const [lon, lat] = G.tv.ll(...canvasPoint(e, e.target, 150, 110)); if (G.v === G.whole) G.v = new View(lon, lat, G.whole.m * .5); zoom(1, lon, lat); };
$('map').onclick = e => {
  const c = e.target, [x, y] = canvasPoint(e, c, W, H), b = G.seen.find(b => Math.abs(b.X - x) < 10 && y > b.Y - 17 && y < b.Y + 3);
  if (b) return openDialog(c, `Autobus ${b.line}`, `<p>Era qui alle ${new Date(b.time * 1000).toLocaleTimeString('it-IT')}. Tra una posizione e l'altra il movimento è completato dal disegno.</p><p>Fonte: ${esc(G.layers[0].source)}.</p>`);
  const g = [...G.markers].reverse().find(g => x >= g.x - 1 && x <= g.x + g.w + 1 && y >= g.y - 1 && y <= g.y + g.h + 1); if (!g) return;
  const l = G.layers.find(l => l.k === g.k), p = g.points;
  openDialog(c, p.length === 1 ? p[0].title : `${l.name}: ${p.length} qui vicino`, `${p.length === 1 ? `<p>${esc(p[0].text)}</p>` : `<ul>${p.slice(0, 40).map(p => `<li>${p.title && !['Farmacia', 'Punto di ricarica', 'Defibrillatore', 'Mercato', 'Wi-Fi gratuito'].includes(p.title) ? `<b>${esc(p.title)}</b>: ` : ''}${esc(p.text)}</li>`).join('')}</ul>${p.length > 40 ? `<p>E altri ${p.length - 40}: ingrandisci la mappa.</p>` : ''}`}<p>Fonte: ${esc(l.source)}.</p>`);
};

// ---- movement
let lastFrame = 0, lastNebula = 0;
function tick(t) {
  if (G && !document.hidden && !reducedMotion.matches) {
    if (G.bus.size && t - lastFrame > 100) { lastFrame = t; drawFrame(t); }
    if (G.nebulae && t - lastNebula > 250) { lastNebula = t; for (const [x, n, s] of G.nebulae) { const r = x.canvas.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) drawNebula(x, n, t / 1600, s); } }
  }
  requestAnimationFrame(tick);
}
{ const x = surface($('banner'), 240, 70); draw(x, 'b 0 0 240 50;W 20 12 22 3;W 26 8 10 4;W 176 16 26 3;W 184 12 10 4;g 0 48 240 22;G 0 48 240 1;s 0 58 240 9;k 0 57 240 1;k 0 67 240 1'); for (let i = 0; i < 9; i++) draw(x, HOUSES[i % 3], 8 + i * 12 + (i > 3 ? 118 : 0), 40); x.save(); x.translate(88, 6); draw(x, BUILDINGS.C11, 0, 13); x.restore(); draw(x, MARKERS.pharm[0], 66, 42); draw(x, BUS, 40, 54); draw(x, BUS, 186, 55); }
addEventListener('hashchange', loadFromHash); loadFromHash(); requestAnimationFrame(tick);
