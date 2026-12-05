# Leghe dei record: quanto è raro sollevare quel peso

Nella scheda «I miei record» dell'app del telefono ogni record ha una casella colorata con la sua
**lega**. Le leghe e i punteggi da 1 a 1000 sono quelli di Liftoff (Legno, Bronzo, Argento, Oro,
Platino, Diamante, Campione, Titano, Olimpico). Liftoff però non pubblica le sue curve. Qui la lega
nasce da una domanda precisa: **fra gli adulti dello stesso sesso e dello stesso peso corporeo, quanti
sollevano meno di questo carico?** Per rispondere serve la distribuzione della forza in tutta la
popolazione, non solo fra chi va in palestra.

`node tools/leghe/genera.js` (oppure `npm run leghe`) legge solo i file di `dati/`, adatta il modello e
scrive la tabella `LEGHE_MOD` nella pagina del telefono (`app-android/web/index.html`, fra i segni
`LEGHE:INIZIO` e `LEGHE:FINE`) e il rapporto `MODELLO.md` con parametri, bontà dell'adattamento, prove a
campione e prove di sensibilità. Con `--verifica` non scrive nulla e segnala se la pagina non è aggiornata.
Dopo una rigenerazione: alza `CVER` e `CACHE` come per ogni modifica della pagina.

## 1. Modello

La popolazione adulta occidentale (UE27, USA, Regno Unito) di un sesso è divisa in tre gruppi:

| gruppo | chi è | peso nella popolazione |
|---|---|---|
| **N** | chi non si allena con sovraccarichi | complemento degli altri due |
| **G** | chi fa rafforzamento muscolare almeno 2 giorni a settimana | indagini nazionali (sezione 2.1) |
| **P** | powerlifter che hanno gareggiato nell'anno | OpenPowerlifting (sezione 2.2) |

Dentro ogni gruppo il massimale (1RM, in kg) è **lognormale** e la mediana dipende dal peso corporeo:

    ln(1RM) ~ Normale( μ_g(peso), σ_g² )
    μ_g(peso) = a + b·x + c·x²,   con x = ln(peso)

La frazione della popolazione che solleva meno di `k` kg è la mescolanza:

    F(k) = w_N·F_N(k) + w_G·F_G(k) + w_P·F_P(k)

dove `F_g` è la ripartizione lognormale del gruppo. Il gruppo N è a sua volta una mescolanza di sei
fasce d'età (sezione 3.3). Si assume che l'appartenenza a un gruppo non dipenda dal peso corporeo.

**Popolazione di riferimento**: adulti dello stesso sesso e dello stesso peso, di qualsiasi età. Come in
Liftoff, l'età non entra nel confronto.

**Massimale**: si usa la stessa stima del PC (formula di `dati_utente.e1rm`, Epley di serie; RIR compreso
se attivo). Nelle trazioni e nei dip il carico è quello totale (peso del corpo + zavorra), come nei dati
di partenza.

## 2. Dati

| file | contenuto | fonte | licenza |
|---|---|---|---|
| `dati/fitnessvolt-percentili.csv` | percentili (10°–99°) del massimale per alzata, sesso, classe di peso e coorte | FitnessVolt, Strength Standards (API pubblica, letta il 2/12/2026) | CC BY 4.0, «Powered by FitnessVolt», https://fitnessvolt.com/strength-standards/ |
| · coorte `verified` | gare di powerlifting (squat, panca, stacco) | OpenPowerlifting | pubblico dominio |
| · coorte `gym` | massimali dichiarati da chi si allena (14 alzate) | Symmetric Strength, tramite FitnessVolt | FitnessVolt li pubblica in CC BY 4.0; la licenza dei dati di Symmetric Strength non è dichiarata |
| `dati/cooper-panca.csv` | percentili 5°–95° del rapporto panca/peso corporeo per sesso ed età | The Cooper Institute, *Physical Fitness Assessments and Norms for Adults and Law Enforcement*, ristampate da ACE (Bench Press Assessment Protocol) | tabella di fatti numerici, citata |
| `dati/popolazione.json` | pesi dei gruppi, età degli adulti, ipotesi | Eurostat, US HHS, NHS England, OpenPowerlifting (voce per voce nel file) | dati pubblici |

### 2.1 Quanti si allenano (gruppo G)

Quota di adulti che fa rafforzamento muscolare almeno 2 giorni a settimana:

| area | uomini | donne | adulti (milioni) | fonte |
|---|---|---|---|---|
| UE27 | 22,4 % | 17,3 % | 365 | Eurostat, EHIS 2019 (`hlth_ehis_pe9e`, MV_MSC, 18+) |
| USA | 37,7 % | 28,3 % | 262 | Healthy People 2030, PA-04 (NHIS 2024) |
| Regno Unito | 36 % | 29 % | 53 | Health Survey for England 2021 |
| **media pesata** | **29,3 %** | **22,4 %** | | |

L'Italia da sola è molto più bassa (14,1 % e 9,2 %): il riferimento scelto è l'Occidente, come chiesto.

### 2.2 Quanti gareggiano (gruppo P)

OpenPowerlifting conta circa 147.000 atleti in gara nel 2025, il 36 % donne. Si assume che il 72 % gareggi
in UE27, USA e Regno Unito (ipotesi): ne escono lo 0,020 % degli uomini adulti e lo 0,011 % delle donne.
La prova di sensibilità in `MODELLO.md` mostra che raddoppiare o dimezzare questa quota sposta le soglie
di 1 kg al massimo: i powerlifter decidono la forma della coda, non quanto è popolata.

## 3. Stima

### 3.1 Palestra (G) e powerlifter (P)

Per ogni alzata, sesso e coorte:

1. **Classe per classe** una lognormale: retta dei minimi quadrati fra `ln(kg)` del percentile e il suo
   quantile normale `z(p)`; l'intercetta è μ della classe, la pendenza è σ.
2. **Peso tipico della classe**: il centro; per la prima classe il limite meno mezza larghezza della
   classe successiva.
3. **μ in funzione del peso**: parabola pesata (peso = persone della classe) fra μ e `ln(peso)`; con
   meno di 20.000 persone in tutto una retta, per non adattare il rumore. La forza cresce col peso ma si
   appiattisce ai pesi alti: la parabola lo segue (scarto tipico 2–3 %, contro 10 % e più della retta).
4. **σ** è la media pesata delle classi.
5. **Classi aperte escluse** (120+ kg, 84+ kg): il peso tipico non si conosce e nei dati ci sono valori
   impossibili (dip e trazioni con carico totale sotto il peso del corpo).
6. **Nessuna estrapolazione**: fuori dalle classi misurate il peso si ferma al primo e all'ultimo peso
   tipico (per un uomo di 130 kg vale la curva dei 112,5 kg).

Solo squat, panca e stacco hanno la coorte delle gare. Per le altre alzate il gruppo P è il gruppo P
dell'alzata di gara più vicina (`rif` in `genera.js`: squat per il front squat; stacco per stacco sumo,
girata, trazioni e rematore; panca per le spinte e i dip), spostato del rapporto fra le due alzate
osservato in palestra allo stesso peso: `μ_P,alzata = μ_P,rif + (μ_G,alzata − μ_G,rif)`, con la σ dei
powerlifter.

### 3.2 Bontà dell'adattamento

`MODELLO.md` riporta, per ogni curva, lo scarto fra i percentili pubblicati e il modello. Negli uomini lo
scarto mediano è 1–4 % e il 90° percentile degli scarti 4–9 %. Nelle donne, con campioni più piccoli
(alcune alzate sotto le 10.000 persone), il 90° percentile arriva al 10–25 % per le alzate rare
(panca inclinata, lento dietro). Gli scarti maggiori stanno nel 10° percentile delle classi più leggere:
la coda bassa reale è più lunga di una lognormale, ma non decide nessuna lega sopra il Legno.

### 3.3 Non allenati (N)

Le norme Cooper danno, per sesso e fascia d'età (meno di 20, 20–29 … 60+), sei percentili del rapporto
panca/peso. Per ogni fascia una lognormale (R² 0,97–1,00). Le fasce si mescolano coi pesi della
popolazione adulta UE27 per sesso (Eurostat `demo_pjan`, 1/1/2024): il 32 % degli uomini e il 37 %
delle donne adulte ha più di 60 anni, e questo conta.

Per passare dal rapporto ai kg: `δ_età = ln(mediana Cooper) + ln(80 kg) − μ_G,panca(80 kg)` (65 kg per
le donne: peso tipico del campione, ipotesi che pesa pochissimo). Il gruppo N di **qualsiasi alzata** è il
gruppo G della stessa alzata spostato di `δ_età`, con la σ della fascia Cooper (tolta la piccola parte
dovuta alla dispersione del peso). In pratica: «chi non si allena solleva, rispetto a chi si allena, quanto
la panca Cooper rispetto alla panca di palestra», con la stessa forma rispetto al peso. Per le trazioni
ne esce che l'uomo non allenato mediano non riesce a farne una, i ventenni in gran parte sì.

## 4. Dalla percentuale alla lega

Le leghe seguono la **rarità** del carico (1 persona su N), non i decili: con i decili quasi chiunque vada
in palestra finirebbe nelle ultime leghe, perché più del 70 % degli adulti non si allena. Le soglie:

| lega | da (popolazione) | rarità | punteggio |
|---|---|---|---|
| Legno | 0 % | | 1–199 |
| Bronzo | 50 % | 1 su 2 | 200–299 |
| Argento | 75 % | 1 su 4 | 300–399 |
| Oro | 90 % | 1 su 10 | 400–499 |
| Platino | 95 % | 1 su 20 | 500–599 |
| Diamante | 98 % | 1 su 50 | 600–699 |
| Campione | 99,5 % | 1 su 200 | 700–799 |
| Titano | 99,9 % | 1 su 1.000 | 800–899 |
| Olimpico | 99,99 % | 1 su 10.000 | 900–1000 |

Dentro la lega il punteggio cresce col logaritmo della rarità (1000 = 1 su 100.000). Così la mediana di
chi si allena cade in Argento, il 90° percentile della palestra in Platino, i powerlifter in gara fra
Platino e Titano, e solo i carichi da gara internazionale arrivano a Olimpico (panca: uomo di 80 kg circa
195 kg, donna di 62 kg circa 113 kg; tabelle complete in `MODELLO.md`).

Il telefono calcola tutto ogni volta che mostra un record (regola dei dati grezzi): salva solo serie,
ripetizioni e kg; lega, percentuale e punteggio non si salvano mai.

## 5. Limiti

- **Non allenati più forti del vero.** Il campione Cooper è fatto di adulti che si presentano a una
  clinica della forma fisica (in prevalenza bianchi e laureati), e il massimale fu misurato a una macchina
  (Universal), che di solito dà più del bilanciere. Il gruppo N è quindi sovrastimato: le percentuali sono
  **prudenti** (un record vale almeno la lega mostrata).
- **Palestra dichiarata.** I massimali della coorte `gym` li scrive chi usa un'app di statistiche: gente più
  costante della media di chi fa «rafforzamento muscolare» (che comprende anche il corpo libero a casa).
  Anche questo rende le percentuali prudenti.
- **Rapporti fra alzate.** Per le alzate senza dati di gara e per tutto il gruppo N si usano i rapporti
  osservati in palestra: i non allenati potrebbero avere rapporti diversi (per esempio squat/panca).
- **Età della popolazione.** Le fasce d'età sono quelle dell'UE27; USA e Regno Unito sono un po' più
  giovani.
- **Esercizi riconosciuti.** La lega c'è solo per gli esercizi del catalogo che corrispondono a una delle
  14 alzate (`nomi` in `genera.js`); il rematore con bilanciere usa i dati del Pendlay row, il lento dietro
  quelli dello snatch press.

## 6. Riferimenti

- FitnessVolt, *Strength Standards* (dati delle due coorti, CC BY 4.0): https://fitnessvolt.com/strength-standards/
- OpenPowerlifting, dati in pubblico dominio: https://www.openpowerlifting.org — conteggi annuali in
  FitnessVolt, *State of Powerlifting*: https://fitnessvolt.com/powerlifting/state-of-powerlifting/
- The Cooper Institute, *Physical Fitness Assessments and Norms for Adults and Law Enforcement*; tabelle
  della panca ristampate da American Council on Exercise, *Bench Press Assessment Protocol*.
- Eurostat, European Health Interview Survey 2019, tabella `hlth_ehis_pe9e`; popolazione `demo_pjan`.
- US Department of Health and Human Services, Healthy People 2030, obiettivo PA-04.
- NHS England, Health Survey for England 2021, Part 2: Physical activity.
- Liftoff, *Strength Standards* (leghe e punteggi): https://liftoffrank.com/research/strength-standards

## 7. Le coppe e i manubri (immagini)

Marco, 03/12/2026: le coppe delle leghe e i manubri della serie di costanza sono disegni fatti con Nano Banana (Gemini).

- **Originali**, a 1024 px su fondo bianco, in `Doc/grafica-leghe/gemini/` (fuori da git):
  - `coppa-0-legno.jpeg` … `coppa-8-olimpico.jpeg`;
  - `manubrio-1.jpeg` … `manubrio-6.jpeg`.

  I prompt usati sono in `Doc/grafica-leghe/PROMPT_NANO_BANANA.md`.
- **Lo script**, `python -I tools/leghe/immagini.py`, fa tre cose:
  1. **Toglie il fondo.** È fondo il bianco raggiungibile dal bordo, più i buchi di bianco puro dentro i manici. I bordi sfumati, i raggi e l'alone diventano trasparenti togliendo il bianco. I riflessi chiari dentro la coppa restano pieni perché il contorno scuro li chiude.
  2. **Porta tutto alla stessa misura.**
     - Coppe: stessa altezza dall'orlo al fondo della base e stessa linea d'appoggio. L'orlo è la prima riga con un tratto pieno largo almeno un quarto del disegno, quindi i raggi sparsi dell'Olimpico non contano.
     - Manubri: stessa larghezza, centrati.
  3. **Scrive le immagini e i fogli di prova.**
     - `immagini/coppa-0.webp` … `coppa-8.webp` (192 px) e `immagini/manubrio-1.webp` … `manubrio-6.webp` (128 px), in git;
     - i fogli di prova su fondo chiaro, scuro e magenta, in `Doc/grafica-leghe/`.
- **Dove finiscono.** `npm run leghe` mette le immagini come WebP accanto a `LEGHE_MOD`, sia in `src/dati/06-leghe.js` sia nella pagina del telefono, col nome `LEGHE_IMG = {coppe, manubrio}`. `--verifica` controlla anche queste.
- **Come si usano.**
  - `coppaHtml(i)` dà l'immagine della lega `i`. Senza lega dà la coppa vuota tratteggiata, disegnata in SVG coi colori della tavolozza.
  - `serieImg(d)` dà il manubrio della tappa: sotto i 7 giorni il primo (grigio), poi un disegno nuovo a 7, 30, 90 e 180 giorni, e a 365 quello che brilla.
- **Per cambiare un disegno:** si sostituisce l'originale in `Doc/grafica-leghe/gemini/`, poi si lanciano `immagini.py` e `npm run leghe`.

## 8. La corsa (05/12/2026)

Marco, 05/12/2026: «applichiamo lo stesso sistema di leghe per la parte di cardio», partendo dalla corsa (poi il
vogatore). Stesse leghe, stesse soglie di rarità, stesse coppe e stessi punteggi dei pesi; cambia la domanda:
**fra gli adulti dello stesso sesso, di qualsiasi età, quanti hanno un VO2max più basso di quello che serve per
correre questo tempo?** Peso ed età non entrano (il VO2max è già per chilo; l'età no, come per i pesi).

- **Dal tempo al VO2max.** Ogni tempo diventa un **VDOT** con le formule di Daniels e Gilbert (1979):
  VO2(v) = −4,60 + 0,182258·v + 0,000104·v² (v in m/min) e %max(t) = 0,8 + 0,1894393·e^(−0,012778·t) +
  0,2989558·e^(−0,1932605·t) (t in minuti); VDOT = VO2(v) / %max(t). È la formula di Forma e andature; per le
  leghe vale fino a 10 ore (maratone lente) e si ferma a 95.
- **La popolazione.** Il registro americano **FRIEND** (Kaminsky e altri 2015, Tabella 3: 7.783 prove da sforzo
  col consumo d'ossigeno misurato, adulti sani dai 20 ai 79 anni), percentili 5-95 per sesso e decennio, in
  `dati/friend-vo2max.csv`. Per ogni sesso e decennio una **normale** adattata ai percentili (minimi quadrati);
  i decenni si mescolano coi pesi per età dell'Unione europea 2024 (`popolazione.json`, `eta_decenni`; 18-19 anni
  come 20-29, oltre gli 80 come 70-79). La lognormale è stata scartata: dava code impossibili (Olimpico sui 5 km
  in 10:36). Il risultato è `LEGHE_MOD.corsa[sesso] = [[peso, media, ds]…]`; le tabelle sono in `MODELLO.md`.
- **Il controllo.** I percentili di 35 milioni di arrivi di gara (RunRepeat, `dati/runrepeat-gare.csv`): il 10 %
  più veloce di chi gareggia cade fra Bronzo e Argento, l'1 % più veloce in Platino. Chi gareggia è già una
  minoranza in forma, quindi il modello è **prudente**: un record vale almeno la lega mostrata. Due motivi in più
  per la prudenza: chi fa le prove da sforzo è più in forma della media, e chi corre poco ha un VDOT più basso
  del suo VO2max di laboratorio. In `MODELLO.md` anche le prove di sensibilità (lognormale, VO2max −10 %, solo
  18-49 anni).
- **Gli altri campioni (letti il 05/12/2026).** I numeri di `dati/friend-vo2max.csv` sono identici alla Tabella 3
  di Kaminsky 2015 (84 percentili e 12 numerosità). Il FRIEND aggiornato (Kaminsky 2022: prove fino al 2021, anche
  80-89 anni) ha mediane più basse di 1,5-3,8 ml/kg/min negli uomini e di 0,4-1,9 nelle donne: con quello le leghe
  sarebbero più facili, quindi si resta al 2015, più prudente. I volontari sani norvegesi (HUNT: Loe 2013, Aspenes
  2011; la Norvegia in Peterman 2020) stanno 5-10 ml/kg/min sopra FRIEND, ma sono scelti e più attivi della media
  (14 % di inattivi contro il 21 % della loro regione). Un campione di popolazione tedesco (SHIP, Koch 2009, al
  cicloergometro: riportato al tapis roulant col 10 % in più che dicono gli autori) e la popolazione americana
  (NHANES, Wang 2010, 20-49 anni, VO2max stimato) stanno vicini a FRIEND, con mediane fra 4 sotto e 7 sopra. FRIEND
  è quindi una via di mezzo fra la popolazione generale e gli adulti sani e attivi: le leghe restano come sono.
- **I record** (righe 5 km, 10 km, mezza, maratona e test di Cooper): le corse di tipo «Corsa» (non il trail; il
  tapis roulant è un altro tipo); col GPS del telefono il tratto più veloce lungo esattamente la distanza, ovunque
  cominci (`sgMigliori` sul PC, `gpsMigliori` sul telefono, stesso codice; calcolato dal grezzo, non si salva);
  senza GPS le corse scritte lunghe fra la distanza e il 5 % in più, col tempo riportato alla distanza; le gare di
  «Test e gare» fra il 99,5 % e il 105 % della distanza; il test di Cooper nella sua riga.
- **Le soglie mostrate** stanno dalla parte sicura: il tempo troncato al secondo («Oro da 19:03» vuol dire 19:03 o
  meno), i metri del Cooper arrotondati ai 10 in su.
- **Dove si vede.** PC: Cardio › «Corsa · record e lega» (`src/app/08c-leghe-corsa.js`). Telefono: I miei record ›
  Corsa (blocco «LEGHE DELLA CORSA» della pagina). Al telefono vanno solo dati scritti (`corpo.corsa`: gare e test
  come sono scritti, corse senza grezzo); le corse col GPS il telefono le ha già. Nota «?» `record-corsa`.
- **Riferimenti.** Kaminsky LA, Arena R, Myers J (2015), *Mayo Clin Proc* 90(11):1515-1523; Daniels J, Gilbert J
  (1979), *Oxygen Power*; Eurostat `demo_pjan`; RunRepeat, *Compare running finish times*.
- **Raccolta dati aperta**: fonti candidate e controllo automatico mensile in `RACCOLTA_DATI.md`.

## 9. Il vogatore (05/12/2026)

Dopo la corsa («corsa poi vogatore»). Una riga, i **2000 m**; stesse leghe, stessa popolazione FRIEND della corsa.

- **Dal tempo al VO2max.** La formula di **Concept2** (VO2 Max Calculator, ricavata dai dati di F. Hagerman, Ohio
  University: VO2max misurato e 2000 m al vogatore sugli stessi atleti). Prima i litri al minuto, poi il VO2max per
  chilo: Y = 10,7 − 0,9·t (uomini), Y = 10,26 − 0,93·t (donne), t = tempo sui 2000 m in minuti; VO2max = Y·1000 ÷
  peso (kg). È la versione per chi «non è molto allenato», usata **per tutti**: quella per i molto allenati
  (15,7 − 1,5·t sopra i 75 kg e 15,1 − 1,5·t sotto per gli uomini; 14,9 − 1,5·t sopra i 61,36 kg e 14,6 − 1,5·t sotto
  per le donne) dà VO2max più alti e sopravvaluterebbe i clienti normali (uomo di 80 kg in 7:00: 65 contro 55
  ml/kg/min). La versione scelta torna anche coi pesi leggeri d'élite: 72 kg in 6:05 → 72,6 ml/kg/min.
- **Il peso** è quello del giorno della prova: l'ultimo punto del peso fino a quel giorno (pesate e misure, come la
  tendenza del peso), se no il peso del profilo. Per questo il record è la prova col VO2max più alto, non per forza
  la più veloce, e le soglie in tempo cambiano col peso.
- **Soglie** (uomo di 80 kg): Bronzo 8:41, Argento 7:55, Oro 7:12, Platino 6:46, Diamante 6:17, Campione 5:40;
  (donna di 62 kg): Bronzo 9:24, Argento 8:54, Oro 8:23, Platino 8:03, Diamante 7:41, Campione 7:12, Titano 6:45.
  Per chi pesa molto le leghe più alte sono fuori portata: il VO2max per chilo premia i leggeri, come nella corsa.
- **Limiti.** Sotto 10 ml/kg/min la formula è fuori dai suoi dati (lo dice Concept2): niente lega. Hagerman non
  aveva abbastanza dati sulle età più alte. Chi rema da anni è sottostimato: leghe **prudenti**. Controllo coi
  lavori originali (05/12/2026): la formula di Concept2 non è scritta in Hagerman 1978 né in Hagerman 1984 (i dati
  della regressione restano di Concept2). Dove ci sono sia il tempo sia il VO2max misurato, la versione scelta dà
  sempre meno del vero: −5 % sulle 12 rematrici di club di Riechman 2002 (2000 m in 7:47, 3,18 L/min misurati, 3,03
  stimati), −11 % sui 310 vogatori delle nazionali di Hagerman 1978 (5,95 L/min misurati in una gara simulata di 6
  minuti su un remoergometro d'altro tipo). Negli atleti d'élite di Ingham 2002 il VO2max è molto legato alla
  velocità sui 2000 m (r = 0,88; la potenza massima ancora di più, 0,95). Nessuno di questi lavori misura persone
  non allenate: per loro la formula resta da controllare. Le sedute del
  telefono tengono i secondi del cronometro (durataSec) e, al chiuso, la distanza letta sul display (distanzaScritta,
  scritta a fine seduta); quelle scritte a mano sul PC sono al minuto: lì un record preciso si scrive in «Test e gare».
- **I record**: le sedute del Cardio «Vogatore» (non la variante «Canottaggio», in barca) lunghe fra 2 e 2,1 km,
  col tempo riportato ai 2000 m, e le prove «Vogatore 2000 m» di «Test e gare» (`dati_utente.voga_test`, a parte
  dalle gare: andature e previsioni della corsa non le vedono).
- **Dove si vede.** PC: Cardio › «Vogatore · record e lega», sotto la corsa, per chi ha almeno una seduta al
  vogatore o una prova (`src/app/08c-leghe-corsa.js`). Telefono: I miei record › Vogatore. Al telefono
  `corpo.voga` con prove e sedute scritte, ognuna col suo peso. Nota «?» `record-voga`.
- **Riferimenti.** Concept2, *VO2 Max Calculator* (concept2.com/training/vo2max-calculator); Hagerman FC e altri
  (1978) *J Appl Physiol* 45(1):87-93 e Hagerman FC (1984) *Sports Med* 1(4):303-326 (da procurare, elenco in
  `Documentazione/DA_CONTROLLARE.md`).
