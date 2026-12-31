"""Fa una copia del gioco che funziona senza rete, con i dati di pochi comuni fermi al momento in cui si lancia.

Serve a mostrarlo dove una pagina non può chiedere dati ad altri siti. Le copie non vanno mai pubblicate nel gioco vero.
Uso: python3 strumenti/prova.py <cartella> 071020 021008 ...
"""
import datetime
import gzip
import http.client
import json
import pathlib
import re
import shutil
import sys
import time
import urllib.error
import urllib.request

qui, fuori, comuni = pathlib.Path(__file__).parent.parent, pathlib.Path(sys.argv[1]), sys.argv[2:]
SERVONO = ("kpi_summary", "anncsu", "sanita_mds", "pun", "carburanti", "beni_culturali", "morfologia", "territorio", "veicoli")
PUNTI = ("lat", "lon", "indirizzo", "denom", "brand", "prezzi", "potenza_w", "stato")
copie = {}


def chiedi(u, prove=3):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "ItalianOpenData"}), timeout=60) as r:
            b = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    except (OSError, http.client.HTTPException):  # la connessione cade: si riprova
        if prove == 1:
            raise
        time.sleep(3)
        return chiedi(u, prove - 1)
    return json.loads(gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b)


def salva(u, nome, dati):
    copie[u] = f"copie/{nome}.json"
    (fuori / copie[u]).write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


for d in ("js", "font", "dati"):
    shutil.copytree(qui / d, fuori / d, dirs_exist_ok=True)
(fuori / "copie").mkdir(exist_ok=True)
shutil.copy(qui / "stile.css", fuori)
fonti = (qui / "js/fonti.js").read_text(encoding="utf8")
confini, bolzano, wifi = {}, re.search(r"bolzano: '([^']+)'", fonti)[1], re.search(r"wifi: '([^']+)'", fonti)[1]
for i in comuni:
    u = f"https://italian-open-data.github.io/italian-open-data/data/municipalities/{i}.json.gz"
    f = chiedi(u)
    for x in f["datasets"]:  # l'elenco dei file non si mostra
        for c in ("editions", "other_sources"):
            x.pop(c, None)
        x["search"] = {"section": (x.get("search") or {}).get("section")}
    salva(u, i, f)
    u = f"https://cruscotto-italia.dati.gov.it/data/dashboard/{i}.json"
    k = {c: v for c, v in (chiedi(u) or {}).items() if c in SERVONO}
    for lista in (k.get("anncsu"), (k.get("sanita_mds") or {}).get("farmacie"), k.get("pun"), k.get("carburanti")):
        if lista:
            lista["punti"] = [{c: p[c] for c in PUNTI if p.get(c) is not None} for p in lista.get("punti") or []]
    if k.get("beni_culturali"):
        k["beni_culturali"]["luoghi"] = [{c: p[c] for c in PUNTI if p.get(c) is not None} for p in k["beni_culturali"]["luoghi"]]
    k.get("sanita_mds", {}).pop("ospedali", None)
    k.get("sanita_mds", {}).pop("parafarmacie", None)
    salva(u, f"{i}-k", k)
    p = int(i[:3])
    u = f"https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_P_{p}_municipalities.geojson"
    confini.setdefault(u, chiedi(u) if u not in confini else None)
    if f["region"] == "Lombardia":
        u = f"https://www.dati.lombardia.it/resource/68zx-njaw.json?istat={int(i)}&$limit=2000"
        salva(u, f"{i}-mercati", chiedi(u))
    if i.startswith("021"):
        u = re.search(r"dae: n => `([^$]+)\$", fonti)[1].removesuffix("&per=") + "&CQL_FILTER=MUNICIPALITY_IT%3D'" + urllib.request.quote(f["name"]) + "'"
        salva(u, f"{i}-dae", chiedi(u))
    for r in next(x for x in f["datasets"] if x["id"] == "B02").get("realtime") or []:
        if r["kind"] == "vehicle_positions" and r["open_to_pages"]:
            salva(r["url"], "autobus", chiedi(r["url"]))
for u, g in confini.items():
    salva(u, "confini-" + re.search(r"P_(\d+)", u)[1], {"features": [{"properties": {"com_istat_code": x["properties"]["com_istat_code"]}, "geometry": x["geometry"]} for x in g["features"] if x["properties"]["com_istat_code"] in comuni]})
if any(i.startswith("021") for i in comuni):
    salva(bolzano, "parcheggi", chiedi(bolzano))
if any(i[:3] in ("030", "031", "032", "093") for i in comuni):
    salva(wifi, "wifi", chiedi(wifi))
nomi = [r for r in json.loads((qui / "dati/comuni.json").read_text(encoding="utf8")) if r[0] in comuni]
(fuori / "dati/comuni.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in nomi) + "\n]\n", encoding="utf8")
ora = datetime.datetime.now(datetime.timezone.utc).strftime("%d/%m/%Y %H:%M UTC")
avviso = f'<p class="nota" style="background:#4a3065;padding:8px 16px;margin:0;max-width:none">Copia di prova, con i dati fermi al {ora}: {", ".join(r[1] for r in nomi)}. Nel gioco vero ci sono tutti i comuni e gli autobus si muovono.</p>'
html = (qui / "index.html").read_text(encoding="utf8").replace("<nav>", avviso + "\n<nav>", 1)
html = re.sub(r'(<p class="prova">Comincia da:).*?</p>', lambda m: m[1] + " ".join(f' <a href="#{r[0]}">{r[1]}</a>' for r in nomi) + "</p>", html, flags=re.S)
html = html.replace('<script type="module"', "<script>{const C=" + json.dumps(copie) + ";globalThis.COPIE=u=>C[u]??'copie/manca.json';COPIE.ora=" + str(int(time.time() * 1000)) + "}</script>\n<script type=\"module\"", 1)
html = html.replace('<meta name="description" content=', '<meta name="claude:search" content=', 1)
(fuori / "index.html").write_text(html, encoding="utf8")
print(len(copie), "copie", sum(p.stat().st_size for p in (fuori / "copie").iterdir()) // 1024, "KB")
