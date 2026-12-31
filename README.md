# I comuni in pixel

*[Italiano](README.it.md)*

> Every municipality is a game. Its data build it.

Search for an Italian municipality and see it in pixel art: its real shape, the houses, the buses going by, the town hall with a window for every dataset the law asks it to publish. Every dataset that is there lights something up, and opens with its source. Where one cannot be seen there is a nebula that says why.

**[Play](https://italian-open-data.github.io/comuni-in-pixel/)** (in Italian). An independent, non-profit project: it is not the site of any municipality. The same thing without the game: [La pagina del comune](https://github.com/italian-open-data/pagina-del-comune).

**It is a prototype.**

## Where the data come from

There are no data of the municipalities in here, only the list of their names. The page asks the sources while you look, without a server:

| Source | What it gives |
|---|---|
| [Italian Open Data](https://github.com/italian-open-data/italian-open-data) | Which data are there, where, and why the others cannot be seen ([the file of a municipality](https://github.com/italian-open-data/italian-open-data/blob/main/docs/MUNICIPALITY-FILE.md)) |
| [Cruscotto Italia](https://cruscotto-italia.dati.gov.it/) by AgID, CC BY 4.0 | The numbers, and the positions of house numbers, pharmacies, fuel stations, charging points, places of culture |
| [openpolis](https://github.com/openpolis/geojson-italy), from ISTAT, CC BY 4.0 | The shape of the municipalities |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), through [OpenFreeMap](https://openfreemap.org) and © OpenMapTiles, ODbL | Roads, water, woods, and the buildings where house numbers have no position. They are only shown, never merged with the other data |
| Open Data Hub and Province of Bolzano, CC0 | Live buses, free parking spaces, defibrillators |
| Regions of Lombardy and Friuli-Venezia Giulia | Markets; free Wi-Fi |

If a source does not answer, the rest still works and the page says so.

## The rules

- **Everything you see comes from data**, and opens on its source. Only fields, mountains and scattered trees are symbolic, and the page says it.
- **Only "manca" (missing) is a shortcoming of the municipality.** A closed site, one that does not answer and a dataset we have not looked for yet are different things.
- **What is not there is not hidden**: a layer without data here stays in the list, in grey, and says why.
- **Never a made-up position.** A bus moves only where somebody publishes where it is.
- **The number out of 100 is not a mark**, and there are no rankings. It is the same as in La pagina del comune.
- **No accounts, no personal data**, and we do not record what you search for.

## Trying it

```bash
npm start   # serves http://localhost:8000, needs Python 3
npm test    # the tests, needs Node 22
```

| | |
|---|---|
| `js/sources.js` | Where the data are asked for, and the layers of the map |
| `js/status.js` | What we know of each dataset, and the score |
| `js/content.js` | From the data to what is seen: themes, windows, values, achievements |
| `js/map.js`, `js/tiles.js` | The map in pixels; roads, water and woods from OpenFreeMap |
| `js/art.js`, `js/icons.js` | The drawings, made of rectangles; the icons of the themes |
| `js/app.js` | The search and the page |
| `js/catalog.js`, `data/municipalities.json` | Copied from La pagina del comune: names and icons of the datasets, list of municipalities |
| `tools/` | `municipalities.py` writes the list; `snapshot.py` makes an offline copy with a few municipalities, to show the game |

Code, comments and documentation are in English, with an Italian translation of the documents. What the player reads is in Italian. Names that come from a source, such as `reddito_medio_eur`, stay as the source writes them.

**Automated tests:** OpenFreeMap's `robots.txt` asks programs not to download its tiles. The game uses them because a person opens the page; an automated test must intercept those requests and answer with made-up tiles, as `test/tiles.test.js` does.

## Licenses

Code and drawings: [MIT](LICENSE). Icons: [Lucide](LICENSE-lucide), ISC. Fonts: Jersey 15 and Atkinson Hyperlegible, OFL, in `fonts/`. The data stay with their sources, under their licenses.
