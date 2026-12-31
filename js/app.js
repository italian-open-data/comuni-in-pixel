import { CATALOGO, GENERICA } from './catalogo.js';
import { punteggio, stato, motivo, bello } from './risposte.js';
import { ICONE_TEMI } from './temi.js';
import { TEMI, delMunicipio, finestraDi, PAROLE, perche, valore, traguardi } from './dati.js';
import { indice, cruscotto, confine, autobus, LIVELLI, carica } from './fonti.js';
import { SEGNI, EDIFICI, BUS, CASE, tela, draw, edificio, pixel, insegna, finestra, nebulosa } from './disegni.js';
import { terreno } from './strade.js';
import { W, H, Vista, partenza, rilievo, contiene, contieneCirca, riquadro, sfondo, territorio, gruppi, primoPiano } from './scena.js';

const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const url = u => /^https?:\/\//i.test(u ?? '') ? esc(u) : '';
const nome = id => CATALOGO[id]?.[0] ?? id;
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const num = (n, c = 0) => n.toLocaleString('it-IT', { maximumFractionDigits: c, useGrouping: 'always' });
const giorno = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

// ---- la ricerca
const piano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let comuni, trovati = [], scelto = -1;
const elenco = () => comuni ??= fetch('dati/comuni.json').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(l => l.map(([i, n, p]) => ({ i, n: bello(n), p, c: piano(n) }))).catch(e => { comuni = undefined; throw e; });
async function suggerisci() {
  const q = piano($('nome').value); let l = [];
  try { if (q) l = await elenco(); } catch { $('msg').textContent = 'L\'elenco dei comuni non si è caricato. Riprova tra poco.'; return; }
  if (q !== piano($('nome').value)) return;
  const voto = c => c.c === q ? 0 : c.c.startsWith(q) ? 1 : ` ${c.c}`.includes(` ${q}`) ? 2 : 9;
  trovati = q ? l.map(c => [voto(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(x => x[1]) : [];
  scelto = -1; mostraElenco(); $('msg').textContent = q && !trovati.length ? 'Nessun comune con questo nome.' : '';
}
function mostraElenco() {
  $('lista').innerHTML = trovati.map((c, i) => `<li id="o${i}" role="option" aria-selected="${i === scelto}" data-i="${c.i}">${esc(c.n)} <span>${esc(c.p)}</span></li>`).join('');
  $('lista').hidden = !trovati.length; $('nome').setAttribute('aria-expanded', String(!!trovati.length));
  if (scelto >= 0) $('nome').setAttribute('aria-activedescendant', `o${scelto}`); else $('nome').removeAttribute('aria-activedescendant');
}
const richiudi = () => { trovati = []; scelto = -1; mostraElenco(); };
function vai(i) { richiudi(); $('nome').value = ''; $('nome').blur(); if (location.hash === `#${i}`) apri(); else location.hash = i; }
$('nome').addEventListener('input', suggerisci);
$('nome').addEventListener('focus', () => elenco().catch(() => {}));
$('nome').addEventListener('keydown', e => {
  if (e.key === 'Escape') return richiudi();
  if (!trovati.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault(); scelto = (scelto + (e.key === 'ArrowDown' ? 1 : -1) + trovati.length) % trovati.length; mostraElenco();
});
$('lista').addEventListener('pointerdown', e => { const l = e.target.closest('li'); if (l) { e.preventDefault(); vai(l.dataset.i); } });
$('cerca').addEventListener('submit', async e => { e.preventDefault(); if (scelto < 0) await suggerisci(); const c = trovati[Math.max(scelto, 0)]; if (c) vai(c.i); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#cerca')) richiudi(); });

// ---- la finestra di dialogo
let ritorno;
function dialogo(da, t, html) { ritorno = da; $('dt').textContent = t; $('db').innerHTML = html; $('dlg').hidden = false; $('dlg').scrollTop = 0; $('dt').focus({ preventScroll: true }); }
const chiudi = () => { if ($('dlg').hidden) return; $('dlg').hidden = true; ritorno?.focus?.({ preventScroll: true }); };
$('chiudi').onclick = chiudi;
addEventListener('keydown', e => { if (e.key === 'Escape') chiudi(); });
const a = (u, t) => url(u) ? `<a href="${url(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
function scheda(da, x) {
  const v = valore(x, G.k), s = stato(x), q = x.page?.url ?? x.service_page?.url ?? x.search?.section ?? (delMunicipio(x.id) ? G.f.transparency_section ?? G.f.website : null);
  const parti = [`<p><b>${esc(delMunicipio(x.id) ? PAROLE[finestraDi(x)] : { si: 'Si trova', manca: PAROLE.manca, fuori: PAROLE.fuori }[s] ?? `Non lo vediamo: ${perche(x)[1]}`)}.</b> ${x.latest && x.latest !== 'current' ? `Ultima edizione: ${esc(x.latest)}.` : ''}</p>`];
  if (x.id === 'B06') parti.push('<p>In un\'emergenza chiama il 112.</p>');
  if (x.id === 'C18') parti.push('<p>La scala va da 1, la più pericolosa, a 4. Dice quanto è pericoloso il territorio, non quanto sono sicuri gli edifici.</p>');
  if (x.sources?.length) parti.push(`<ul>${x.sources.map(o => `<li>${a((o.links?.find(l => ['timetable', 'page'].includes(l.kind)) ?? o.links?.[0])?.url, o.publisher || o.name)}${o.via ? `, attraverso ${esc(o.via)}` : ''}: ${esc(o.says)}${o.period && o.period !== 'current' ? ` (${esc(o.period)})` : ''}</li>`).join('')}</ul>`);
  else if (q) parti.push(`<p>${a(q, 'Prova sul sito del comune')}</p>`);
  dialogo(da, v ? `${v[0]} ${v[1]}`.trim() : nome(x.id), (v ? `<p>${esc(nome(x.id))}</p>` : '') + parti.join(''));
}

// ---- lo stato del gioco: un comune alla volta
let G = null, richiesta;
const fermi = () => { clearTimeout(G?.battito); G = null; };
const mostra = v => { document.body.dataset.vista = v; };
async function apri() {
  chiudi(); richiesta?.abort(); fermi();
  const i = location.hash.slice(1);
  if (!i) { document.title = 'I comuni in pixel'; return mostra('inizio'); }
  if (!/^\d{6}$/.test(i)) { $('avviso').textContent = 'Questo indirizzo non porta a nessun comune. Cercalo per nome.'; return mostra('avviso'); }
  richiesta = new AbortController(); const s = richiesta.signal;
  $('avviso').textContent = 'Costruisco il comune con i suoi dati…'; mostra('avviso');
  try {
    const [f, k, anelli] = await Promise.all([indice(i, s), cruscotto(i, s), confine(i, s)]);
    if (s.aborted) return;
    if (!f) { $('avviso').textContent = 'Non conosciamo un comune con questo codice. Cercalo per nome.'; return; }
    G = { f, k, anelli, D: Object.fromEntries(f.datasets.map(x => [x.id, x])), livelli: [], bus: new Map(), visti: [], segni: [] };
    mostra('comune'); disegna(); scrollTo(0, 0);
  } catch (e) { if (!s.aborted) { console.error(e); $('avviso').textContent = 'I dati non si sono caricati. Controlla la connessione e riprova.'; mostra('avviso'); } }
}

// ---- la pagina
const IC = { C01: 't 5 1 6 6;k 5 1 6 2;r 3 8 10 7', km: 'g 2 3 12 11;G 2 10 12 4;y 4 5 5 3;k 1 2 1 13;k 1 14 14 1', alt: 'S 7 2 2 2;S 5 4 6 3;S 3 7 10 3;S 1 10 14 4;W 7 2 2 1;W 6 4 3 2;G 1 13 14 2', C18: 'S 1 11 14 4;T 3 3 10 2;w 4 5 8 6;k 8 5 1 3;k 7 8 1 3;k 8 11 1 4', voto: 'k 4 1 8 8;y 5 2 6 6;l 6 3 2 2;r 3 9 3 6;r 10 9 3 6;R 6 9 4 3' };
const MEDAGLIA = 'k 3 0 4 6;r 4 0 3 6;k 9 0 4 6;b 9 0 3 6;k 3 5 10 10;y 4 6 8 8;l 5 7 3 3;Y 6 12 5 1', LUCCHETTO = 'k 3 5 10 10;v 4 6 8 8;k 7 8 2 4';
function disegna() {
  const { f, k, D } = G, p = punteggio(f);
  document.title = `${bello(f.name)} in pixel`; $('h').textContent = bello(f.name); $('dove').textContent = [f.province, f.region].filter(Boolean).join(', ');
  const m = k?.morfologia, basso = m && !(m.elev_min <= 0 && m.elev_mean > 800), km = k?.territorio?.kpi?.ar_kmq ?? m?.area_km2, ab = valore(D.C01, k), si = valore(D.C18, k);
  const st = [ab && ['C01', ab[0], ab[1], b => scheda(b, D.C01)],
    km && ['km', `${num(km, km < 10 ? 1 : 0)} km²`, 'estensione', b => dialogo(b, 'Estensione', `<p>${num(km, 1)} km². Fonte: ISPRA, attraverso Cruscotto Italia.</p>`)],
    m && ['alt', basso ? `${num(m.elev_min)}–${num(m.elev_max)} m` : `fino a ${num(m.elev_max)} m`, 'altitudine', b => dialogo(b, 'Altitudine', `<p>${basso ? `Dal punto più basso, ${num(m.elev_min)} metri, al più alto, ${num(m.elev_max)}` : `Il punto più alto è a ${num(m.elev_max)} metri`}. La media è ${num(m.elev_mean)}. Da qui vengono campi, colline e monti della mappa. Fonte: CNR, attraverso Cruscotto Italia.</p>`)],
    si && ['C18', si[0], si[1], b => scheda(b, D.C18)],
    ['voto', `${p.voto} su 100`, 'dati che troviamo', b => dialogo(b, `${p.voto} su 100`, `<p>Su ${p.totale} dati cercati, ${p.si.length} si trovano, da qualunque ente ufficiale; ${p.manca.length} mancano e ${p.boh.length} non li vediamo.</p><p><b>Non è un voto al comune:</b> se il suo sito non risponde ai nostri programmi, il punteggio scende anche quando ha pubblicato tutto. Per questo non c'è una classifica.</p><p>${esc(motivo(f))}</p>`)]].filter(Boolean);
  $('stats').innerHTML = st.map(s => `<button><canvas></canvas><span><b>${esc(s[1])}</b>${esc(s[2])}</span></button>`).join('');
  [...$('stats').children].forEach((b, i) => { draw(tela(b.firstChild, 16, 16), IC[st[i][0]]); b.onclick = () => st[i][3](b); });
  municipio(); temi(); mappa();
  const t = traguardi(f); $('traguardi').innerHTML = t.map(([n, , d]) => `<li><canvas></canvas><span><b>${esc(n)}</b>${esc(d)}</span></li>`).join('');
  $('traguardi').querySelectorAll('canvas').forEach((c, i) => draw(tela(c, 16, 16), t[i][1] ? MEDAGLIA : LUCCHETTO));
  $('piede').innerHTML = `Ultima lettura del sito del comune: ${esc(giorno(f.reading?.last_attempt)) || 'non ancora fatta'}. ${k ? '' : 'Cruscotto Italia non ha risposto: mancano molti numeri e posizioni. '}${a(`https://italian-open-data.github.io/pagina-del-comune/#${f.istat}`, 'La stessa pagina, senza gioco')}.`;
}

function municipio() {
  const { f, D } = G, x = tela($('hall'), 216, 104), ali = TEMI.map(t => [t, t.dati.map(i => D[i]).filter(d => d && delMunicipio(d.id))]).filter(q => q[1].length), chiuso = ['blocked', 'no_answer'].includes(f.reading?.result);
  draw(x, 'b 0 0 216 84;W 14 12 20 3;W 19 9 9 3;W 178 7 18 3;g 0 84 216 20;G 0 84 216 1;s 0 97 216 7;k 10 20 196 76;w 11 21 194 75;T 7 17 202 5;R 7 17 202 1;k 97 3 22 17;w 98 4 20 16;T 95 1 26 3;k 103 7 10 10;W 104 8 8 8;k 108 9 1 4;k 108 12 3 1;s 11 93 194 3;k 170 4 1 14;g 171 4 4 5;W 175 4 4 5;r 179 4 4 5;k 100 70 16 26;R 101 71 14 25;l 112 83 1 2');
  if (chiuso) draw(x, 'v 0 88 70 4;V 20 91 80 3;v 60 95 90 4;V 130 90 86 4;v 150 86 50 3;V 0 97 50 4;v 110 99 106 3;V 60 87 30 2');
  const g = G; ali.forEach(([t, dati], i) => { const X = 14 + i * 27; pixel(t.id, ICONE_TEMI[t.id]).then(q => g === G && insegna(x, q, t.colore, X, 25)); dati.forEach((d, j) => finestra(x, finestraDi(d), X + 1 + j % 3 * 8, 55 + (j / 3 | 0) * 13)); });
  $('hall').onclick = e => { const r = e.target.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * 216, Y = (e.clientY - r.top) / r.height * 104, i = Math.floor((X - 14) / 27), q = ali[i]; if (!q || Y < 22) return; const d = Y > 54 && Y < 94 && q[1][Math.floor((Y - 55) / 13) * 3 + Math.floor((X - 15 - i * 27) / 8)]; d ? scheda(e.target, d) : verso($(`t-${q[0].id}`)); };
  const n = {}; for (const [, dati] of ali) for (const d of dati) { const s = finestraDi(d); n[s] = (n[s] ?? 0) + 1; }
  const T = { si: 'dal comune', vecchio: 'dal comune, in un\'edizione vecchia', altri: 'da un altro ente', manca: 'cercato e non trovato: manca', fuori: 'forse qui non c\'è nulla da pubblicare', boh: 'non trovato o non leggibile da noi' };
  const c = Object.keys(T).filter(s => n[s]); $('chiave').innerHTML = c.map(s => `<li><canvas></canvas><span><b>${n[s]}</b> ${T[s]}</span></li>`).join(''); $('chiave').querySelectorAll('canvas').forEach((q, i) => finestra(tela(q, 7, 11), c[i]));
  $('muntesto').textContent = `Ogni finestra è un dato che la legge chiede al comune di pubblicare. ${chiuso ? `${motivo(f)} Potrebbe averli pubblicati tutti.` : 'Ogni insegna è un tema.'}`;
}
const verso = el => el?.scrollIntoView({ behavior: calmo.matches ? 'auto' : 'smooth', block: 'start' });

function temi() {
  const { D, k } = G, nebule = [];
  const html = TEMI.map(t => {
    const dati = t.dati.map(i => D[i]).filter(Boolean), righe = dati.filter(d => delMunicipio(d.id)), ed = dati.filter(d => !delMunicipio(d.id)).sort((p, q) => (stato(p) !== 'si') - (stato(q) !== 'si')), n = dati.filter(d => stato(d) === 'si').length;
    return `<section class="tema" id="t-${t.id}" style="--c:${t.colore}"><div class="testa"><canvas data-t="${t.id}"></canvas><div><h3>${t.nome}</h3><p>${t.testo}</p></div><b>${n === 1 ? '1 si trova' : `${n} si trovano`}</b></div>${ed.length ? `<ul class="edifici">${ed.map(d => { const s = stato(d), v = s === 'si' ? valore(d, k) || [nome(d.id), ''] : [nome(d.id), s === 'fuori' ? 'forse qui non c\'è nulla' : perche(d)[1]]; return `<li class="${s === 'si' ? '' : s === 'fuori' ? 'prato' : 'neb'}"><button data-d="${d.id}"><canvas></canvas><span><b>${esc(v[0])}</b>${esc(v[1])}</span></button></li>`; }).join('')}</ul>` : ''}${righe.length ? `<ul class="righe">${righe.map(d => { const s = finestraDi(d); return `<li><button data-d="${d.id}"><canvas data-f="${s}"></canvas><span><b>${esc(nome(d.id))}</b><small>${esc(s === 'si' && d.latest && d.latest !== 'current' ? `edizione ${d.latest}` : s === 'boh' ? perche(d)[1] : PAROLE[s])}</small></span></button></li>`; }).join('')}</ul>` : ''}</section>`;
  });
  $('temi').innerHTML = html.slice(0, -1).join(''); $('servizi').innerHTML = html.at(-1);
  document.querySelectorAll('[data-t]').forEach(c => { const x = tela(c, 26, 26), t = TEMI.find(t => t.id === c.dataset.t); pixel(t.id, ICONE_TEMI[t.id]).then(q => insegna(x, q, t.colore)); });
  document.querySelectorAll('[data-f]').forEach(c => finestra(tela(c, 7, 11), c.dataset.f));
  document.querySelectorAll('.edifici button').forEach((b, i) => {
    const d = D[b.dataset.d], x = tela(b.firstChild, 64, 44), s = stato(d), t = TEMI.find(t => t.dati.includes(d.id));
    if (s === 'si') { if (EDIFICI[d.id]) edificio(x, d.id); else pixel(d.id, CATALOGO[d.id]?.[1] ?? GENERICA).then(q => edificio(x, d.id, (x, X, Y) => insegna(x, q, t.colore, X, Y))); }
    else if (s === 'fuori') draw(x, 'b 0 0 64 24;W 8 6 12 2;g 0 24 64 20;G 0 24 64 1;G 9 32 4 1;G 48 36 5 1;k 31 22 2 14;k 21 12 22 12;w 22 13 20 10;s 26 17 12 2');
    else { nebule.push([x, i, perche(d)[0]]); nebulosa(x, i, 0, perche(d)[0]); }
    b.onclick = () => scheda(b, d);
  });
  document.querySelectorAll('.righe button').forEach(b => { b.onclick = () => scheda(b, D[b.dataset.d]); });
  G.nebule = nebule;
}

// ---- la mappa
function mappa() {
  const g = G, { f, k, anelli } = g; g.civici = (k?.anncsu?.punti ?? []).filter(p => p.lat && p.lon).map(p => [p.lon, p.lat]);
  const dentro = contieneCirca(anelli); g.civici = g.civici.filter(contiene(anelli));
  const e = k?.territorio?.geo?.extent, box = anelli ? riquadro(anelli.flat()) : e ? riquadro(e) : g.civici.length ? riquadro(g.civici) : null;
  document.querySelector('.gioco').hidden = !box; $('vere').hidden = !box; if (!box) return;
  g.tutto = Vista.su(box); const noti = [k?.sanita_mds?.farmacie?.punti, k?.beni_culturali?.luoghi, k?.pun?.punti, k?.carburanti?.punti].flatMap(l => l ?? []).filter(p => p.lat && p.lon).map(p => [p.lon, p.lat]).filter(dentro);
  const pochi = g.civici.length < 20; if (pochi) g.abitati = [...g.civici, ...noti];
  g.v = partenza(g.abitati ?? g.civici, box, anelli); g.tipo = rilievo(k); g.x = tela($('mappa'), W, H); g.tx = tela($('terra'), 150, 110); g.tv = Vista.su(box, 150, 110);
  g.piccolo = document.createElement('canvas'); territorio(tela(g.piccolo, 150, 110), g.tv, g);
  g.pochi = pochi; nota();
  g.livelli = LIVELLI.filter(l => !l.vale || l.vale(f)).map(l => ({ ...l, acceso: !!l.acceso, punti: [], totale: null }));
  g.chiediBus = autobus(f); if (g.chiediBus) g.livelli.unshift({ k: 'bus', nome: 'Autobus dal vivo', acceso: true, id: 'B02', punti: [], totale: null, fonte: f.datasets.find(x => x.id === 'B02').realtime[0].publisher });
  pulsanti(); rifai();
  $('linfo').textContent = g.livelli.length ? '' : 'Nessuna posizione da mostrare per ora.';
  for (const l of g.livelli) if (l.k !== 'bus') (async () => { try { Object.assign(l, await carica({ ...l, punti: LIVELLI.find(q => q.k === l.k).punti }, f, k, dentro)); } catch (e) { console.warn(l.k, e); l.errore = true; } if (g === G) { pulsanti(); segni(); } })();
  $('vivo').textContent = g.chiediBus ? 'Chiedo dove sono gli autobus…' : g.D.B02?.realtime?.some(r => r.kind === 'vehicle_positions') ? 'Qui gli autobus dal vivo ci sono, ma la fonte non si lascia leggere da una pagina web.' : stato(g.D.B01) === 'si' ? 'Qui conosciamo solo gli orari degli autobus, non dove sono adesso.' : 'Non conosciamo né orari né posizioni degli autobus di qui.';
  if (g.chiediBus) { // ogni 10 secondi finché non si muovono, al massimo per due minuti; poi ogni 30
    let volte = 0; const ancora = async () => { if (!document.hidden) { volte++; await chiediBus(g); } if (g === G) g.battito = setTimeout(ancora, g.partiti || volte > 12 ? 30000 : 10000); }; ancora();
  }
}
function nota() {
  const { pochi, civici, osm } = G, case_ = pochi ? (G.terra?.some(t => t[1].building) ? ', le case, messe dove OpenStreetMap ha un edificio,' : '') : `, le case, messe dove ci sono numeri civici (un campione di ${num(civici.length)}),`;
  $('vere').innerHTML = `Vere: la forma del comune${osm ? ', strade, acque e boschi' : ''}${case_} e le posizioni.${pochi && !case_ && osm !== undefined ? ` Qui quasi nessun numero civico ha una posizione: ${osm ? 'ingrandisci la mappa per vedere gli edifici' : 'le case non si vedono'}.` : ''} ${osm ? 'Simbolici: campi, monti e alberi sparsi.' : `Simbolici: campi, alberi e monti. ${osm === false ? 'Strade e acque non si sono caricate.' : 'Strade e acque arrivano tra poco.'}`}${osm ? ' Mappa: <a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, dati <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>.' : ''}`;
}
async function chiediBus(g) {
  const l = g.livelli.find(l => l.k === 'bus');
  try {
    const p = await g.chiediBus(), t = performance.now(), n = new Map(); if (g !== G) return;
    for (const b of p) { const o = g.bus.get(b.id), a = [b.lon, b.lat]; if (o?.ora === b.ora) { n.set(b.id, o); continue; }
      const q = o ? Math.min(1, (t - o.t0) / o.dura) : 1; if (o) g.partiti = true;
      // Scorre per il tempo passato tra le due posizioni, più un po': così non si ferma prima che arrivi la prossima.
      n.set(b.id, { ...b, t0: t, dura: o ? Math.max(20, Math.min(120, b.ora - o.ora + 15)) * 1000 : 1, a, da: o ? [0, 1].map(i => o.da[i] + (o.a[i] - o.da[i]) * q) : a }); }
    g.bus = n; const qui = p.filter(b => contiene(g.anelli)([b.lon, b.lat])).length; l.totale = qui; l.punti = [];
    $('vivo').textContent = `${qui ? `${qui === 1 ? '1 autobus' : `${qui} autobus`} nel comune` : 'Nessun autobus in viaggio nel comune'} ${p.length ? `alle ${new Date(Math.max(...p.map(b => b.ora)) * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : 'adesso'}. Fonte: ${l.fonte}.${qui && !g.partiti && !calmo.matches && !globalThis.COPIE ? ' Le posizioni nuove arrivano circa ogni minuto: gli autobus partono con la prossima.' : ''}`;
  } catch { if (g === G) { l.errore = true; $('vivo').textContent = 'La fonte degli autobus non risponde. Riprovo tra poco.'; } }
  if (g === G) { pulsanti(); quadro(performance.now()); }
}
function pulsanti() {
  const fuoco = [...$('livelli').children].indexOf(document.activeElement);
  $('livelli').innerHTML = G.livelli.map(l => `<button aria-pressed="${l.acceso}" ${l.errore || l.totale === 0 ? 'disabled' : ''}><canvas></canvas><span>${l.nome}</span><span>${l.errore ? 'non risponde' : l.totale == null ? '…' : l.k !== 'bus' && l.punti.length < l.totale ? `${num(l.punti.length)} di ${num(l.totale)}` : num(l.totale)}</span></button>`).join('');
  [...$('livelli').children].forEach((b, i) => { const l = G.livelli[i], [s, w, h] = l.k === 'bus' ? [BUS, 17, 10] : SEGNI[l.k]; draw(tela(b.firstChild, w, h), s);
    b.onclick = () => { l.acceso = !l.acceso; pulsanti(); segni(); $('linfo').textContent = l.acceso ? `${l.nome}. Fonte: ${l.fonte}.${l.k !== 'bus' && l.punti.length < l.totale ? ` ${num(l.totale - l.punti.length)} ${l.nota && l.punti.length >= 20 ? `non si vedono. ${l.nota}` : 'non hanno una posizione sicura.'}` : ''}` : ''; }; });
  if (fuoco >= 0) $('livelli').children[fuoco]?.focus();
}
function segni() { G.segni = gruppi(G.livelli.filter(l => l.acceso && l.punti.length), G.v); quadro(performance.now()); }
async function rifai() {
  const g = G, v = g.v; if (g.terraDi !== v) { g.terra = null; clearTimeout(g.attesa); g.attesa = setTimeout(async () => { try { const t = await terreno(v); if (g !== G || g.v !== v) return; g.terra = t; g.terraDi = v; g.osm = true; } catch (e) { console.warn('strade', e); if (g !== G) return; g.terraDi = v; g.osm = false; } nota(); if (g.terra) rifai(); }, 150); }
  g.fondo = sfondo(g.v, { ...g, istat: g.f.istat, quota: g.k?.morfologia?.elev_max ?? 0 });
  g.tx.clearRect(0, 0, 150, 110); g.tx.drawImage(g.piccolo, 0, 0); const p = g.v.ll(0, 0), q = g.v.ll(W, H), [a, b] = g.tv.xy(...p).map(Math.round), [c, d] = g.tv.xy(...q).map(Math.round); g.tx.strokeStyle = '#fff'; g.tx.strokeRect(a + .5, b + .5, Math.max(3, c - a), Math.max(3, d - b));
  $('piu').disabled = g.v.m <= 2.5; $('meno').disabled = $('tutto').disabled = g.v.m >= g.tutto.m * .99; segni();
}
const quadro = t => { if (!G?.fondo) return; const l = G.livelli.find(l => l.k === 'bus'); G.visti = primoPiano(G.x, G.fondo, G.segni, l?.acceso ? G.bus : new Map(), G.v, t); };
function zoom(q, lon = G.v.lon, lat = G.v.lat) { const m = Math.max(2, Math.min(G.tutto.m, G.v.m * q)); G.v = m === G.tutto.m ? G.tutto : new Vista(lon, lat, m); rifai(); }
$('piu').onclick = () => zoom(.6); $('meno').onclick = () => zoom(1 / .6); $('tutto').onclick = () => zoom(1e6);
const punto = (e, c, w, h) => { const r = c.getBoundingClientRect(), s = Math.min(r.width / w, r.height / h); return [(e.clientX - r.left - (r.width - w * s) / 2) / s, (e.clientY - r.top - (r.height - h * s) / 2) / s]; };
$('terra').onclick = e => { const [lon, lat] = G.tv.ll(...punto(e, e.target, 150, 110)); if (G.v === G.tutto) G.v = new Vista(lon, lat, G.tutto.m * .5); zoom(1, lon, lat); };
$('mappa').onclick = e => {
  const c = e.target, [x, y] = punto(e, c, W, H), b = G.visti.find(b => Math.abs(b.X - x) < 10 && y > b.Y - 17 && y < b.Y + 3);
  if (b) return dialogo(c, `Autobus ${b.linea}`, `<p>Era qui alle ${new Date(b.ora * 1000).toLocaleTimeString('it-IT')}. Tra una posizione e l'altra il movimento è completato dal disegno.</p><p>Fonte: ${esc(G.livelli[0].fonte)}.</p>`);
  const g = [...G.segni].reverse().find(g => x >= g.x - 1 && x <= g.x + g.w + 1 && y >= g.y - 1 && y <= g.y + g.h + 1); if (!g) return;
  const l = G.livelli.find(l => l.k === g.k), p = g.punti;
  dialogo(c, p.length === 1 ? p[0].titolo : `${l.nome}: ${p.length} qui vicino`, `${p.length === 1 ? `<p>${esc(p[0].testo)}</p>` : `<ul>${p.slice(0, 40).map(p => `<li>${p.titolo && !['Farmacia', 'Punto di ricarica', 'Defibrillatore', 'Mercato', 'Wi-Fi gratuito'].includes(p.titolo) ? `<b>${esc(p.titolo)}</b>: ` : ''}${esc(p.testo)}</li>`).join('')}</ul>${p.length > 40 ? `<p>E altri ${p.length - 40}: ingrandisci la mappa.</p>` : ''}`}<p>Fonte: ${esc(l.fonte)}.</p>`);
};

// ---- il movimento
let prima = 0, neb = 0;
function battito(t) {
  if (G && !document.hidden && !calmo.matches) {
    if (G.bus.size && t - prima > 100) { prima = t; quadro(t); }
    if (G.nebule && t - neb > 250) { neb = t; for (const [x, n, s] of G.nebule) { const r = x.canvas.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) nebulosa(x, n, t / 1600, s); } }
  }
  requestAnimationFrame(battito);
}
{ const x = tela($('insegna'), 240, 70); draw(x, 'b 0 0 240 50;W 20 12 22 3;W 26 8 10 4;W 176 16 26 3;W 184 12 10 4;g 0 48 240 22;G 0 48 240 1;s 0 58 240 9;k 0 57 240 1;k 0 67 240 1'); for (let i = 0; i < 9; i++) draw(x, CASE[i % 3], 8 + i * 12 + (i > 3 ? 118 : 0) - (i > 6 ? 0 : 0), 40); x.save(); x.translate(88, 6); draw(x, EDIFICI.C11.replace(/r 46[^;]*;/, 'r 46 2 7 4;'), 0, 13); x.restore(); draw(x, SEGNI.pharm[0], 66, 42); draw(x, BUS, 40, 54); draw(x, BUS, 186, 55); }
addEventListener('hashchange', apri); apri(); requestAnimationFrame(battito);
