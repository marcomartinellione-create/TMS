# Modelli di programma inclusi nel TMS

I **modelli inclusi** sono i punti di partenza per un Training Set nuovo che il TMS porta con sé (menù dei Training
Set › «Nuovo da un modello…», scheda «Inclusi»). Sono divisi per categoria: corpo libero, manubri a casa,
powerlifting, forza, ipertrofia, potenza, allenamento generale. Ogni modello è per un numero di sedute a settimana e
per un livello (principiante, intermedio, avanzato, oppure tutti i livelli insieme).

Decisione 8 di `Doc/coordinamento/OPINIONI_APP_2026-12-06.md`. Marco, 07/12/2026: «facciamo la B con dei database
inclusi nell'app, usiamo tutti i dati degli esercizi finora raccolti per costruirli e dividiamoli in categorie, corpo
libero, power lifting, ipertrofia etc».

## Come si rigenerano

```
python tools/modelli/genera-modelli.py            # scrive src/dati/08-modelli.js e Doc/modelli/
python tools/modelli/genera-modelli.py --verifica # rifà il calcolo e dice se il file dell'app cambierebbe
```

Poi `npm run build` e `npm test`. Il file `src/dati/08-modelli.js` (`MODELLI_INCLUSI`) è GENERATO: non si modifica a
mano. Le tabelle di controllo vanno in `Doc/modelli/` (fuori da git):

- `modelli-controllo.txt`: per ogni modello, giorno per giorno, esercizio, serie × ripetizioni e quante schede della
  casella lo usano in quel giorno, più le schede da cui nasce;
- `schede-lette.csv`: tutte le schede lette, con fonte, livello, tipi, attrezzatura, sedute, serie, quota di esercizi
  riconosciuti e se sono entrate nei modelli.

Rigenerare quando si aggiungono schede alle raccolte della ragnatela, quando cambia il catalogo esercizi o
quando cambia l'aggancio dei nomi in `tools/genera-riferimenti.py`.

## Da dove vengono i dati

Le stesse schede pubblicate della ragnatela dei riferimenti (vedi `tools/riferimenti/LEGGIMI.md`), lette giorno per
giorno con esercizio, serie e ripetizioni:

| origine | dove (fuori da git) |
|---|---|
| schede trascritte dal web e riviste | `Doc/riferimenti-distribuzione/schede-web/schede-web.json` (+ `alias.json`) |
| tabelle delle pagine di StrengthLog e Muscle & Strength | `Doc/meta-analisi/` |
| prima settimana dei programmi incorporati di Liftosaur | `Doc/meta-analisi/liftosaur/` |

Restano fuori le schede Fable (generate) e i protocolli degli studi: i modelli nascono solo da schede vere. Nell'app
entrano solo il modello costruito, il numero di schede da cui nasce e i loro titoli e indirizzi, come per la
ragnatela (regola di `Doc/meta-analisi/README.md`: «nell'app entrano solo numeri aggregati, con la fonte citata»).

Il nome di ogni esercizio si aggancia al catalogo del TMS come per la ragnatela, ma **rispettando l'attrezzo**
(`con_attrezzo`, `ALIAS_MODELLI`, `ALIAS_PALESTRA`): per il volume della ragnatela «dumbbell lunge» e «barbell lunge»
sono la stessa cosa, per un modello a manubri no. Tutti gli esercizi dei modelli devono esistere nel catalogo di serie
(`seed/TMS_Dati/esercizi.json`): lo controlla lo scenario T33 di `tests/test-app.js`.

## Come si costruisce un modello

Una scheda entra se: 2–6 sedute, almeno il 75 % degli esercizi riconosciuti, 15–150 serie a settimana, almeno 4
gruppi muscolari su 6 con 2 serie (`utile`). La categoria viene dall'attrezzatura (corpo libero e manubri: almeno il
90 % delle serie con quell'attrezzatura, o il 75 % se la scheda lo dichiara) e dal tipo di allenamento dichiarato.

Le schede si dividono in **caselle**: categoria × sedute × livello. Una casella diventa un modello solo con almeno
**5 schede** (`MIN_SCHEDE`, la stessa soglia delle fasce della ragnatela); se nessun livello ne ha 5, si prova con
tutti i livelli insieme. Per corpo libero e manubri, che di schede ne hanno poche, se quelle con quel numero di sedute
non bastano il modello nasce da tutte le schede della categoria (`MESCOLA`).

Dentro la casella:

1. ogni giorno di ogni scheda diventa un vettore dei gruppi che allena;
2. la settimana di partenza è la **medoide**: fra le schede con quel numero di sedute, quella che somiglia di più a
   tutte le altre, coi giorni allineati per somiglianza;
3. a ogni giorno della medoide si associa il giorno più simile di ogni altra scheda; fra quei giorni si scelgono gli
   esercizi **più usati** (da almeno due schede; uno di una scheda sola solo per arrivare a tre), quanti ne ha di
   solito quel giorno, senza due della stessa famiglia (due panche, due squat, due rematori…), nell'ordine in cui
   compaiono di solito e con gli addominali in fondo;
4. serie = mediana delle serie di quell'esercizio in quei giorni; ripetizioni = mediana dei limiti bassi e alti. Con
   una fascia (8–12) la riga parte dal basso e la fascia diventa la regola «doppia progressione» di Progressioni;
5. niente kg (sono di ogni cliente) e niente RIR (le schede di solito non lo dicono); il recupero è quello della
   categoria (corpo libero 1:00; manubri, ipertrofia e generale 1:30; forza e potenza 2:30; powerlifting 3:00).

Il tipo di giorno (tutto il corpo, parte alta, gambe, spinta, trazione) si legge dagli esercizi scelti e si vede
nell'anteprima.

## Nell'app

`src/app/06k-modelli.js`: la finestra «Nuovo da un modello…» (Inclusi, I miei, Altri clienti), «Salva come modello…»
e Impostazioni › «I tuoi modelli». I modelli del coach stanno in `TMS_Dati/modelli.json`. Dettagli nella guida per AI
(`src/app/13c-guida-ai.js`, «Modelli di programma»).
