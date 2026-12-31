# I comuni in pixel

> Ogni comune è un gioco. Lo costruiscono i suoi dati.

Cerchi un comune e lo vedi in pixel art: la sua forma vera, le case, gli autobus che passano, il municipio con una finestra per ogni dato che la legge chiede di pubblicare. Ogni dato che c'è accende qualcosa, e si apre con la sua fonte. Dove un dato non si vede c'è una nebulosa, che dice perché.

Un progetto indipendente e senza scopo di lucro. Non è il sito di nessun comune. La stessa cosa senza gioco: [La pagina del comune](https://github.com/italian-open-data/pagina-del-comune).

**È un prototipo.**

## Da dove vengono i dati

Qui dentro non c'è nessun dato dei comuni, solo l'elenco dei loro nomi. La pagina li chiede alle fonti mentre la guardi, senza un server:

| Fonte | Che cosa dà |
|---|---|
| [Italian Open Data](https://github.com/italian-open-data/italian-open-data) | Quali dati ci sono, dove, e perché gli altri non si vedono ([il file di un comune](https://github.com/italian-open-data/italian-open-data/blob/main/docs/it/FILE-DEL-COMUNE.md)) |
| [Cruscotto Italia](https://cruscotto-italia.dati.gov.it/) di AgID, CC BY 4.0 | I numeri, e le posizioni di numeri civici, farmacie, distributori, ricariche, luoghi della cultura |
| [openpolis](https://github.com/openpolis/geojson-italy), da ISTAT, CC BY 4.0 | La forma dei comuni |
| [OpenStreetMap](https://www.openstreetmap.org/copyright), attraverso [OpenFreeMap](https://openfreemap.org) e © OpenMapTiles, ODbL | Strade, acque, boschi, e gli edifici dove i civici non hanno una posizione. Si mostrano soltanto: non si uniscono agli altri dati |
| Open Data Hub e Provincia di Bolzano, CC0 | Autobus dal vivo, posti nei parcheggi, defibrillatori |
| Regione Lombardia, Regione Friuli-Venezia Giulia | Mercati; Wi-Fi gratuito |

Se una fonte non risponde, il resto funziona lo stesso e la pagina lo dice.

## Le regole

- **Ogni cosa che si vede viene da un dato**, e si apre sulla fonte. Di simbolico ci sono solo campi, monti e alberi sparsi, e la pagina lo scrive.
- **Solo «manca» è una mancanza del comune.** Un sito chiuso, uno che non risponde e un dato che non abbiamo ancora cercato sono cose diverse.
- **Mai una posizione inventata.** Un autobus si muove solo dove qualcuno pubblica dov'è.
- **Il numero su 100 non è un voto**, e non ci sono classifiche. È lo stesso della Pagina del comune.
- **Niente account, niente dati personali**, e non registriamo che cosa cerchi.

## Provarlo

```bash
npm start   # apre http://localhost:8000, serve Python 3
npm test    # le prove, serve Node 22
```

| | |
|---|---|
| `js/fonti.js` | Dove si chiedono i dati, e i livelli della mappa |
| `js/dati.js` | Dai dati a ciò che si vede: temi, finestre, valori, traguardi. Solo funzioni, provate in `test/` |
| `js/scena.js` | La mappa in pixel |
| `js/strade.js` | Strade, acque e boschi, dalle tessere di OpenFreeMap |
| `js/disegni.js` | I disegni, fatti di rettangoli |
| `js/app.js` | La ricerca e la pagina |
| `js/risposte.js`, `js/catalogo.js`, `dati/comuni.json`, `strumenti/comuni.py` | Copiati dalla Pagina del comune: si cambiano là |
| `strumenti/prova.py` | Una copia senza rete, con pochi comuni, per mostrarlo |

## Licenze

Codice e disegni: [MIT](LICENSE). Icone dei temi: [Lucide](LICENSE-lucide), ISC. Caratteri: Jersey 15 e Atkinson Hyperlegible, OFL, in `font/`. I dati restano delle loro fonti, con le loro licenze.

## Per chi fa prove automatiche

Il `robots.txt` di OpenFreeMap chiede ai programmi di non scaricare le tessere: il gioco le usa perché è una persona ad aprire la pagina. Una prova automatica deve intercettare quelle richieste e rispondere con tessere finte, come in `test/strade.test.js`.
