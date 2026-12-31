"""Makes a copy of the game that works offline, with the data of a few municipalities as they are when it runs.

It is for showing the game where a page cannot ask other sites for data. The copies never go into the real game.
Usage: python3 tools/snapshot.py <folder> 071020 021008 ...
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

HERE, OUT, CODES = pathlib.Path(__file__).parent.parent, pathlib.Path(sys.argv[1]), sys.argv[2:]
NEEDED = ("kpi_summary", "anncsu", "sanita_mds", "pun", "carburanti", "beni_culturali", "morfologia", "territorio", "veicoli")
POINT_KEYS = ("lat", "lon", "indirizzo", "denom", "brand", "prezzi", "potenza_w", "stato")
copies = {}


def ask(u, attempts=3):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "ItalianOpenData"}), timeout=60) as r:
            b = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    except (OSError, http.client.HTTPException):  # a dropped connection: try again
        if attempts == 1:
            raise
        time.sleep(3)
        return ask(u, attempts - 1)
    return json.loads(gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b)


def save(u, name, data):
    copies[u] = f"copies/{name}.json"
    (OUT / copies[u]).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


for d in ("js", "fonts", "data"):
    shutil.copytree(HERE / d, OUT / d, dirs_exist_ok=True)
(OUT / "copies").mkdir(exist_ok=True)
shutil.copy(HERE / "style.css", OUT)
sources = (HERE / "js/sources.js").read_text(encoding="utf8")
boundaries, parking, wifi = {}, re.search(r"bolzanoParking: '([^']+)'", sources)[1], re.search(r"wifi: '([^']+)'", sources)[1]
for i in CODES:
    u = f"https://italian-open-data.github.io/italian-open-data/data/municipalities/{i}.json.gz"
    f = ask(u)
    for x in f["datasets"]:  # the list of files is not shown
        for c in ("editions", "other_sources"):
            x.pop(c, None)
        x["search"] = {"section": (x.get("search") or {}).get("section")}
    save(u, i, f)
    u = f"https://cruscotto-italia.dati.gov.it/data/dashboard/{i}.json"
    k = {c: v for c, v in (ask(u) or {}).items() if c in NEEDED}
    for part in (k.get("anncsu"), (k.get("sanita_mds") or {}).get("farmacie"), k.get("pun"), k.get("carburanti")):
        if part:
            part["punti"] = [{c: p[c] for c in POINT_KEYS if p.get(c) is not None} for p in part.get("punti") or []]
    if k.get("beni_culturali"):
        k["beni_culturali"]["luoghi"] = [{c: p[c] for c in POINT_KEYS if p.get(c) is not None} for p in k["beni_culturali"]["luoghi"]]
    k.get("sanita_mds", {}).pop("ospedali", None)
    k.get("sanita_mds", {}).pop("parafarmacie", None)
    save(u, f"{i}-k", k)
    p = int(i[:3])
    u = f"https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_P_{p}_municipalities.geojson"
    boundaries.setdefault(u, ask(u) if u not in boundaries else None)
    if f["region"] == "Lombardia":
        u = f"https://www.dati.lombardia.it/resource/68zx-njaw.json?istat={int(i)}&$limit=2000"
        save(u, f"{i}-markets", ask(u))
    if i.startswith("021"):
        u = re.search(r"aed: n => `([^$]+)\$", sources)[1].removesuffix("&per=") + "&CQL_FILTER=MUNICIPALITY_IT%3D'" + urllib.request.quote(f["name"]) + "'"
        save(u, f"{i}-aed", ask(u))
    for r in next(x for x in f["datasets"] if x["id"] == "B02").get("realtime") or []:
        if r["kind"] == "vehicle_positions" and r["open_to_pages"]:
            save(r["url"], "buses", ask(r["url"]))
for u, g in boundaries.items():
    save(u, "boundaries-" + re.search(r"P_(\d+)", u)[1], {"features": [{"properties": {"com_istat_code": x["properties"]["com_istat_code"]}, "geometry": x["geometry"]} for x in g["features"] if x["properties"]["com_istat_code"] in CODES]})
if any(i.startswith("021") for i in CODES):
    save(parking, "parking", ask(parking))
if any(i[:3] in ("030", "031", "032", "093") for i in CODES):
    save(wifi, "wifi", ask(wifi))
names = [r for r in json.loads((HERE / "data/municipalities.json").read_text(encoding="utf8")) if r[0] in CODES]
(OUT / "data/municipalities.json").write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in names) + "\n]\n", encoding="utf8")
time_text = datetime.datetime.now(datetime.timezone.utc).strftime("%d/%m/%Y %H:%M UTC")
banner = f'<p class="note" style="background:#4a3065;padding:8px 16px;margin:0;max-width:none">Copia di prova, con i dati fermi al {time_text}: {", ".join(r[1] for r in names)}. Nel gioco vero ci sono tutti i comuni e gli autobus si muovono.</p>'
html = (HERE / "index.html").read_text(encoding="utf8").replace("<nav>", banner + "\n<nav>", 1)
html = re.sub(r'(<p class="examples">Comincia da:).*?</p>', lambda m: m[1] + " ".join(f' <a href="#{r[0]}">{r[1]}</a>' for r in names) + "</p>", html, flags=re.S)
html = html.replace('<script type="module"', "<script>{const C=" + json.dumps(copies) + ";globalThis.SNAPSHOT=u=>C[u]??'copies/none.json';SNAPSHOT.time=" + str(int(time.time() * 1000)) + "}</script>\n<script type=\"module\"", 1)
html = html.replace('<meta name="description" content=', '<meta name="claude:search" content=', 1)
(OUT / "index.html").write_text(html, encoding="utf8")
print(len(copies), "copies", sum(p.stat().st_size for p in (OUT / "copies").iterdir()) // 1024, "KB")
