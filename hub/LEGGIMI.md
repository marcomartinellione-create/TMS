# TMS Hub

L'**ufficio smistamento** fra il TMS sul PC dei **personal** e l'app TMS Scheda (APK) dei loro **clienti**.
Gira su **Cloudflare Workers** con un database **D1**, sul piano gratuito. Progetto completo, con le
decisioni di Marco del 24/11/2026: `Doc/hub-cloudflare/PROGETTO.md` (fuori da git).

**Dal 06/12/2026 ogni personal ha il suo hub**, sul suo account Cloudflare (`Doc/coordinamento/HUB_PER_PERSONAL.md`).
Lo crea e lo aggiorna il TMS per PC: ⚙ Impostazioni › Telefono collegato › **Crea il tuo hub** (`src/app/15f-hub.js`,
con l'API di Cloudflare). Il TMS ha dentro questo `worker.js` e `schema.sql` (`src/dati/07-hub.js`, generato da
`tools/genera-hub-incorporato.js` a ogni `npm run build`): quando `HUB_VERSIONE` sale, all'avvio ripubblica da solo
l'hub di ogni personal che ha salvato la chiave. Quindi:
- a ogni modifica di `worker.js` o `schema.sql` alza `HUB_VERSIONE` (in testa a `worker.js`);
- l'hub deve capire anche le app più vecchie (telefoni e PC non ancora aggiornati): si aggiunge, non si toglie;
- lo schema si riesegue a ogni aggiornamento: solo istruzioni `IF NOT EXISTS`, separate da `;`, senza `;` nei commenti.

La web app per iPhone non sta più qui: è sul sito (`docs/APP/web/`, `prepara-app.cjs`); `/app/` rimanda lì.

**Cosa fa:** passa i file cifrati fra il PC di un personal e il telefono di ogni suo cliente.
- Tiene solo l'ultima versione dei file di scambio: scheda collegata, piano alimentare, stato.
- Pesate e foto le toglie il PC appena le ha salvate. Quelle mai ritirate spariscono dopo 30 giorni,
  con la pulizia notturna.
- Lo storico vero sta solo sul PC del personal.
- Dalla versione 3 ricorda **quando** ha sentito l'ultima volta il PC e il telefono di ogni legame (tabella `visti`: solo l'ora,
  al massimo una scrittura ogni 5 minuti): serve all'indicatore del collegamento. Il PC lo legge da `GET /v1/legami`
  (`visto` di ogni legame), il telefono da `GET /v1/io` (`pc_visto`). Un codice nuovo o un legame tolto lo cancellano.
- Dalla versione 4 i file di `dal-pc/rip/` (la storia che il PC rimanda a un telefono nuovo dello stesso cliente:
  pesate, foto, sedute cardio, sonno e bracciale; può pesare decine di MB) non entrano nell'elenco col contenuto: il
  telefono li legge uno alla volta. Il PC li toglie appena il telefono dice di averli letti, o dopo un giorno. Con un
  hub più vecchio il PC manda una storia ridotta (al massimo circa 2 MB), per non appesantire l'elenco.

**Cosa non vede mai:** codici, chiavi, nomi o contenuti. Ogni file è cifrato (AES-GCM) con la chiave
del singolo cliente, ricavata dal suo codice. Dei personal e dei legami l'hub conosce solo un numero
e l'impronta SHA-256 del gettone d'accesso.

| file | cosa |
|---|---|
| `worker.js` | l'hub: API, regole d'accesso, file spezzati in più righe, pulizia notturna |
| `schema.sql` | le tabelle D1 (`personal`, `inviti`, `legami`, `file`, `visti`) |
| `wrangler.toml` | la configurazione di Cloudflare (nome `tms-hub`, database, pulizia alle 3:17 UTC) |
| `pubblica-hub.cjs` | mette online l'hub A MANO, con wrangler (la prima volta crea anche database e primo invito) |
| `invito.cjs` | un codice d'invito nuovo per un personal |
| `comune.cjs` | funzioni comuni agli script (wrangler, inviti) |
| `d1-finto.cjs` | un D1 finto su `node:sqlite`, per le prove in locale (`tests/test-hub.js` e lo scenario T14 di `tests/test-app.js`) |

## Metterlo online a mano (per chi sviluppa)

Di solito non serve: lo fa il TMS. A mano:

1. Crea un account Cloudflare gratuito su [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
   Alla prima apertura di **Workers & Pages** Cloudflare ti fa scegliere il sottodominio `….workers.dev`.
2. Dalla cartella `hub/` lancia:
   ```
   node pubblica-hub.cjs
   ```
   Lo script scarica `wrangler` con `npx` e ti fa entrare in Cloudflare dal browser. Poi crea il
   database `tms-hub` (in Europa occidentale), le tabelle, pubblica l'hub e stampa **indirizzo** e
   **primo codice d'invito**.
3. Nel TMS: **⚙ Impostazioni › Telefono collegato › Ho già un hub**, con l'indirizzo e il codice d'invito.
   Conserva il **codice di recupero** che compare. (`TEL_HUB` / `COL_HUB` restano solo per l'hub di Marco di prima.)

Per ripubblicare dopo una modifica a `worker.js`, rilancia `node pubblica-hub.cjs`. Lo schema si
riapplica senza toccare i dati.

## Un personal nuovo

```
node invito.cjs
```
Stampa un codice d'invito, valido una volta sola. Il personal lo scrive nel suo TMS.

## API

Le API sono descritte in testa a `worker.js`. Tutte le chiamate usano il gettone in `Authorization: Bearer …`:
- il gettone di un cliente apre solo il suo legame;
- quello del personal apre tutti e soli i legami suoi;
- `dal-pc/*` lo scrive solo il personal, `dal-telefono/*` solo il cliente.

## Codici e chiavi (identici nel TMS e nell'APK)

| | lunghezza | cosa sblocca |
|---|---|---|
| codice di recupero del personal | 24 segni (120 bit) | nasce nel TMS all'attivazione |
| codice del cliente | 20 segni (100 bit) | uno per profilo, si scrive una volta sul telefono |

Da ogni codice, con HKDF-SHA256 e sale `tms-hub-v1`, si ricavano:
- l'**id** (`info "id"`, 8 byte esadecimali);
- il **gettone** (`info "gettone"`, 32 byte in base64url);
- la **chiave AES-GCM 256** (`info "chiave"`).

La busta di ogni file è `{tms:'hub', v:1, iv, dati}`, con AAD `tms-hub-v1`. L'etichetta di ogni
legame (`{slug, nome, codice}` del cliente) è cifrata con la chiave del personal: col solo codice di
recupero, un PC nuovo ritrova i suoi clienti.

## Limiti del piano gratuito (novembre 2026)

- 100.000 richieste al giorno.
- D1: 5 GB di spazio e 100.000 righe scritte al giorno.
- Righe del database di circa 2 MB: `worker.js` spezza i file in parti da 1.000.000 caratteri.

Stima per 20 clienti: 15-20 mila richieste al giorno. Il PC fa un giro ogni 20 s, solo sul profilo
aperto; il telefono fa una chiamata al minuto ad app aperta. Oltre il limite non si paga: l'hub si
ferma fino a mezzanotte UTC e le app riprovano.
