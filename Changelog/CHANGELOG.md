# CHANGELOG — TMS (Training Monitor System)
> Registro cronologico delle modifiche all'app TMS (`Io/TMS/Training Monitor System.html`) e ai suoi dati/sistemi.
> Spostato qui dal changelog generale del vault (`Claude/CHANGELOG.md`) il 2026-06-10. Voci più recenti in cima.

---

### 2026-12-22 — TMS v1.27.0 e TMS Scheda 1.27.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.26.1 (PC e telefono)
**Descrizione**:
- APK: la chiave di firma si cerca sempre nella cartella attuale del progetto
- Telefono: pagina divisa in parti (nessun cambiamento per chi la usa)
- PC: testi secondari più scuri e scritte piccole ingrandite, menù a tendina tutti uguali
- PC: catalogo degli esercizi con le categorie giuste, e sotto il peso si legge se è l'ultima pesata o la media della settimana
- PC: grafici con numeri tondi sugli assi
- PC: Cestino dei profili, per eliminare davvero i dati di un cliente; la domanda di Elimina dice il vero
- PC: il programma usa Electron 45 (di nuovo coperto dalle correzioni di sicurezza)
- Revisione: salvataggi che riprovano da soli se un file è bloccato, tabella Pesi intera anche su schermi piccoli, grafici del Corpo leggibili, date uniformi, massa grassa in %

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-22)

---

### 2026-12-15 — TMS Scheda 1.26.1 (PC invariato, v1.26.0): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.26.0 (solo il telefono)
**Descrizione**:
- Telefono: sveglie e avvisi del bracciale ora stanno in Impostazioni, Promemoria, sotto i promemoria della sera; la voce Promemoria dice quante sveglie sono accese. Menu dello stile delle sveglie piu leggibile e giorni della sveglia su una riga sola.
- Telefono: titolo «Promemoria della sera», menù dello stile delle sveglie leggibile, giorni della sveglia su una riga
- Telefono: sveglie e avvisi del bracciale in Impostazioni › Promemoria (prima in Smart band e orologi)

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-15)

---

### 2026-12-15 — TMS v1.26.0 e TMS Scheda 1.26.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.6 (PC e telefono)
**Descrizione**:
- Bracciale: vibrazioni, sveglie e notifiche. A fine recupero il bracciale vibra tre colpi brevi, anche a schermo spento (serve Tieni sempre collegato). Le sveglie del bracciale si leggono, aggiungono, cambiano e tolgono dal telefono, con giorni e sveglia intelligente, e con una vibrazione a scelta per riconoscerle. Le notifiche delle app che scegli fanno vibrare il bracciale una volta (il TMS non le legge e non le salva). Tutto in Impostazioni, Smart band e orologi, Vibrazioni e sveglie. Calorie: nei giorni in cui il bracciale non risulta indossato (meno di un ora) non si stimano più, su telefono, widget e PC. Widget: colori vivaci per sonno, passi, battito e calorie.
- Bracciale: vibrazione a fine recupero, sveglie con la loro vibrazione e notifiche delle app scelte (APK)
- Calorie: nessuna stima nei giorni senza bracciale (portato meno di un'ora), su telefono, widget e PC; widget con colori vivaci

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-15)

---

### 2026-12-12 — TMS Scheda 1.25.6 (PC invariato, v1.25.5): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.5 (solo il telefono)
**Descrizione**:
- Telefono: le sedute col battito preso dal bracciale (tramite il collegamento sempre attivo) arrivano al PC col nome del dispositivo.
- Telefono: la seduta col battito del servizio va al PC col nome del dispositivo (letto da Android)

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-12)

---

### 2026-12-12 — TMS v1.25.5 (telefono invariato, 1.25.4): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.4 (solo il PC)
**Descrizione**:
- PC: di nuovo ricevuto il battito delle sedute coi pesi registrato dal telefono (dal 27/11 restava in attesa sull hub); le tracce rimaste in attesa arrivano da sole al prossimo collegamento.
- PC: di nuovo accettato il battito delle sedute coi pesi mandato col grezzo dal telefono (dalla 1.10.0 restava sull'hub)

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-12)

---

### 2026-12-12 — TMS Scheda 1.25.4 (PC invariato, v1.25.0): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.3 (solo il telefono)
**Descrizione**:
- Telefono: tolto il test del battito provvisorio (la prova ha confermato che il bracciale manda un battito al secondo alla seduta, senza buchi); corretto un errore della 1.25.3 per cui le tracce del battito delle sedute coi pesi non restavano salvate sul telefono.
- Telefono: tolto il test del battito provvisorio; di nuovo salvate le tracce del battito delle sedute (la prova aveva rifatto fcpSalva)

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-12)

---

### 2026-12-12 — TMS Scheda 1.25.3 (PC invariato, v1.25.0): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.2 (solo il telefono)
**Descrizione**:
- Telefono: prova del battito di 10 minuti da fare quando vuoi, senza seduta (Impostazioni > Sensori > Test del battito), con il file da condividere che resta anche nei Download; widget a misura: anelli, numeri e manubrio si adattano alla grandezza del widget e il battito e il manubrio stanno ai lati, senza il vuoto in mezzo.
- Telefono: prova del battito di 10 minuti fuori dalle sedute col file da condividere, widget a misura

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-12)

---

### 2026-12-12 — TMS Scheda 1.25.2 (PC invariato, v1.25.0): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.1 (solo il telefono)
**Descrizione**:
- Telefono: widget a anelli col manubrio della serie, battito della seduta anche dalla fascia tenuta dal servizio, test del battito provvisorio

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-12)

---

### 2026-12-11 — TMS Scheda 1.25.1 (PC invariato, v1.25.0): pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.25.0 (solo il telefono)
**Descrizione**:
- modifiche varie

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-11)

---

### 2026-12-11 — TMS v1.25.0 e TMS Scheda 1.25.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.24.0 (PC e telefono)
**Descrizione**:
- modifiche varie

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-11)

---

### 2026-12-07 — TMS v1.24.0 e TMS Scheda 1.24.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.23.0 (PC e telefono)
**Descrizione**:
- Il tuo profilo: foto accanto ai pallini del collegamento, titoli e competenze dichiarati, uso per sé o coi clienti
- Telefono: «i» sul piano alimentare (cos'è il piano e chi in Italia può fare una dieta su misura), I miei record con Pesi | Cardio (corsa e vogatore dentro Cardio), Titano e Olimpico spiegati come gioco nelle note delle leghe
- Cambio di telefono: «Riprendi i miei dati dal personal» sul telefono nuovo, pannello per il telefono vecchio, «Nuovo codice» solo per telefoni persi
- Simbolo del collegamento più piccolo e asciutto, fisso nell'angolo in alto a destra della fila delle schede
- Simbolo o-o-o del collegamento nella fila delle schede, con lo schema al clic; finestre e menù che non si accorciano
- Modelli di programma: 33 inclusi per categoria (dalle schede pubblicate), modelli del coach e copia da un altro cliente
- Spunta degli esercizi sul telefono sempre al suo posto e niente spostamenti alla selezione

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-07)

---

### 2026-12-07 — TMS v1.23.0 e TMS Scheda 1.23.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.22.0 (PC e telefono)
**Descrizione**:
- Novità per il personal e per il cliente: «Chiudi le settimane» nel Profilo salva la settimana di più clienti in una volta; piano e fatto: il previsto del personal resta a vista, il cliente segna «Fatto» su ogni esercizio sul telefono e quelli non segnati restano fuori dallo Storico; dialogo col cliente: note del cliente separate da quelle del personal e report chiesto dal personal (una volta o ogni settimana); il cliente sceglie sul telefono cosa vedere (leghe, colori del peso, Stato, avviso di malattia, andature, suoni), il personal solo le kcal della dieta; il semaforo avvisa dei clienti in silenzio da 7 giorni; il telefono ricorda al cliente l’informativa privacy finché il personal non la registra; nel Profilo il pallino compare solo quando manca qualcosa; numeri onesti (stime a 50 kcal con la forbice, livello di attività stimato, «non è un dispositivo medico» a vista) e condizioni d’uso da accettare al primo avvio.
- Chiudi le settimane: dal tab Profilo si salva nello Storico la settimana di più clienti in una volta
- Piano e fatto: il previsto del personal resta a vista, il cliente segna «Fatto» sul telefono e gli esercizi non segnati restano fuori dallo Storico
- Cosa vedi: il cliente sceglie sul telefono leghe, colori del peso, Stato, avviso di malattia, andature e suoni; il personal solo le kcal della dieta
- Prove: la suite dell'app gira in parallelo (circa 1 minuto invece di 4 e mezzo), con le stesse prove e lo stesso conto
- Dialogo col cliente: note del cliente separate da quelle del personal e report chiesto dal personal (una volta o ogni settimana)
- Profilo: nelle tessere il pallino c'è solo se manca qualcosa (rosso); quando è tutto a posto nessun pallino
- Profilo: i pallini delle tessere dicono lo stato (verde dato scritto, rosso dato che manca, grigio opzione spenta)
- Clienti che tacciono: il semaforo guarda quello che fa il cliente, non solo il telefono
- Informativa privacy: il telefono del cliente ricorda di firmarla e riportarla finché il personal non la registra
- Numeri onesti: stime a 50 kcal con la forbice sul PC, livello di attività stimato, grasso intero, «non è un dispositivo medico» a vista; condizioni d'uso da leggere e accettare al primo avvio

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-07)

---

### 2026-12-06 — TMS v1.22.0 e TMS Scheda 1.22.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.21.0 (PC e telefono)
**Descrizione**:
- Novità: si vede se PC e telefono sono collegati: la catena PC — hub — telefono (verde quando si sentono, giallo se il telefono tace da più di 7 giorni, rosso quando un tratto manca) in Impostazioni › Telefono collegato, nella riga in cima ai Pesi e sul telefono in Impostazioni › TMS sul PC, con una frase che dice cosa fare; la chiave di Cloudflare per creare l’hub si fa con un pulsante che apre la pagina già compilata, e il TMS la controlla appena la incolli e dice quale permesso manca; nessuna finestra scorre più di lato (se serve si allarga); hub alla versione 3, che si aggiorna da solo all’avvio con la chiave salvata.
- Indicatore del collegamento PC — hub — telefono, chiave di Cloudflare già compilata e controllata, finestre senza scorrimento laterale

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-06)

---

### 2026-12-06 — TMS v1.21.0 e TMS Scheda 1.21.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.20.0 (PC e telefono)
**Descrizione**:
- Novità: ogni personal ha il suo hub, sul suo account Cloudflare gratuito, creato e aggiornato dal TMS (Impostazioni › Telefono collegato › Crea il tuo hub; per un PC nuovo «Ho già un hub» col codice di recupero); il QR del kit porta anche l’hub e sul telefono si scrivono hub e codice; la web app per iPhone sta sul sito; kit di benvenuto per i clienti nuovi (installazione con QR, codice, informativa, consenso da firmare, domande, storia e obiettivi) e condizioni d’uso per i personal; Modifica parametri a gruppi, con il consenso privacy: foglio da firmare da scaricare e foglio firmato da caricare, nei backup.
- Hub incorporato uguale anche se git riscrive worker.js con CRLF
- Un hub per ogni personal, creato e aggiornato dal TMS (soluzione B)
- Modifica parametri a gruppi, con il foglio del consenso privacy da scaricare e quello firmato da caricare
- Kit di benvenuto per i clienti nuovi, condizioni d'uso per i personal e consenso privacy nel profilo

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-06)

---

### 2026-12-06 — TMS v1.20.0 e TMS Scheda 1.20.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.19.0 (PC e telefono)
**Descrizione**:
- Novità: iPhone: web app sull’hub, dati da Salute di Apple coi Comandi rapidi, pesata a mano; calorie col metabolismo della persona anche nel movimento; pisolini scritti sul telefono, nel debito di sonno e con l’avviso prima di allenarsi, solo con un dispositivo che registra il sonno; HRV della settimana dalla notte; app ricontrollata sui documenti nuovi (dispositivi, calorie, NOVA, bilancia, costanza e leghe); leghe del cardio controllate con gli articoli originali; cardio dal telefono coi secondi del cronometro e la distanza letta sul display; leghe anche per il vogatore (record dei 2000 m con coppa e lega) e per la corsa (5 km, 10 km, mezza, maratona e Cooper), sul PC e sul telefono.
- Prove dell'APK: numeri delle calorie coi MET corretti
- iPhone: web app sull'hub, dati da Salute di Apple coi Comandi rapidi, pesata a mano
- Calorie col metabolismo della persona anche nel movimento; pisolini solo con un dispositivo che registra il sonno
- Pisolini: scritti sul telefono, nel debito di sonno, avviso prima di allenarsi; HRV della settimana dalla notte
- App ricontrollata sui documenti nuovi: dispositivi, calorie, NOVA, bilancia, costanza e leghe
- Leghe del cardio: controllo con gli articoli originali (FRIEND, HUNT, SHIP, NHANES, vogatore)
- Cardio dal telefono: secondi del cronometro e distanza letta sul display
- Leghe anche per il vogatore: record dei 2000 m con coppa e lega, sul PC e sul telefono
- Leghe anche per la corsa: record di 5 km, 10 km, mezza, maratona e Cooper con coppa e lega, sul PC e sul telefono

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-06)

---

### 2026-12-04 — TMS v1.19.0 e TMS Scheda 1.19.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.18.0 (PC e telefono)
**Descrizione**:
- Record e leghe col 1RM stimato o col massimale effettivo, sul PC e sul telefono

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-04)

---

### 2026-12-03 — TMS v1.18.0 e TMS Scheda 1.18.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.17.0 (PC e telefono)
**Descrizione**:
- Novità: sul PC e sul telefono il record si apre in una vetrina con la coppa grande e i dettagli, con effetti che crescono con la lega (dal Legno, che salta e basta, all'Olimpico con raggi doppi, anelli e scintille); quando una lega sale, sul PC la riga del fondamentale mostra la coppa nascosta e cliccandola parte il passaggio di lega, sul telefono parte la festa a tutto schermo, anche per le tappe della serie; la serie di costanza si conta in settimane complete e, per le settimane senza segni del telefono, vale lo Storico.
- Coppa nascosta: si ricorda la serie record vista, non la settimana
- Leghe: effetti diversi per ogni coppa e, sul PC, la coppa nascosta da scoprire
- Record: la coppa si apre in una vetrina coi dettagli, sul telefono e sul PC
- Animazioni di coppe e serie: festa per la nuova lega e le tappe, coppa che gira nei record
- Serie di costanza in settimane, con lo Storico per le settimane senza segni del telefono

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-03)

---

### 2026-12-03 — TMS v1.17.0 e TMS Scheda 1.17.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.16.0 (PC e telefono)
**Descrizione**:
- Nota delle leghe: le coppe in una galleria grande, tre per riga
- Coppe delle leghe e manubri della serie coi disegni rifatti con Gemini
- Leghe dei record con le coppe, I miei record sul telefono e serie di costanza (G34)
- Qualità degli alimenti e del piano (E26): punteggio nutrizionale, NOVA, allergeni
- Alternativa completa come il principale (B8), HRV della settimana (C13), pallino blu delle foto della settimana

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-03)

---

### 2026-12-02 — TMS v1.16.0 e TMS Scheda 1.16.0: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.15.0 (PC e telefono)
**Descrizione**:
- Novità: Cardio con «Forma e andature» (VO2max stimato, andature di allenamento e previsioni di gara da una gara o dal test di Cooper) e «Tempo nelle zone» del battito; le andature anche nel telefono, se il coach le accende. Consumo dal peso e deficit del cut col modello di Hall: un kg di peso vale secondo la massa grassa del cliente. Telefono: in Salute il riquadro «Stato» (era Recupero), coi valori che si aprono in grande con l’ultima misura e i grafici delle 24 ore e dei 14 giorni; pallini colorati delle notifiche. Sostituzione dell’esercizio con kg e ripetizioni per ogni alternativa; temperatura della pelle contata solo nel sonno.
- Telefono, Salute: «Stato» al posto di «Recupero», valori toccabili col grafico grande
- Suggerimento della dieta: deficit del cut col modello di Hall
- E21: consumo dal peso col modello di Hall
- C20: Cardio, forma e andature, tempo nelle zone; fasce del sonno controllate
- Guide IT/EN e guida per AI: i pallini colorati delle notifiche del telefono (rosso importante, blu da fare, giallo da sapere)
- Unione: N1, pallini delle notifiche nel telefono (membro telefono-hub)
- Unione: C14, temperatura della pelle solo nel sonno (membro corpo)
- Unione: B8 con kg e ripetizioni delle alternative (membro allenamento)
- N1 · Pallini delle notifiche interne nel telefono (rosso importante, blu da fare, giallo da sapere)
- B8: il coach scrive kg e ripetizioni per ogni alternativa (⇄ nei Pesi); sul telefono il cliente parte da quelli
- C14 · La temperatura della pelle conta solo nel sonno (PC e telefono)
- Pubblicazione con numeri allineati fra PC e telefono: tutte e due → seconda cifra, una sola → terza cifra (condivisa)

**Test**: suite completa passata prima della pubblicazione.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-02)

---

### 2026-12-02 — TMS v1.1.51: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.50
**Descrizione**:
- Esercizi sostitutivi decisi dal coach: nei Pesi il pulsante ⇄ sceglie le alternative e sul telefono (TMS Scheda 1.15.0) la pill «⇄ Cambia» fa l’esercizio alternativo, che va nello Storico «al posto di» quello della scheda. Tendenza del peso con ritmo e data prevista per il peso obiettivo (Corpo e Bilancia). Bisogno e debito di sonno e avviso di possibile malattia nel Recupero e nella Salute. Consumo calcolato dal peso e dalla dieta nel suggerimento per la fase. Nel Profilo ogni cliente mostra sedute, ultima pesata, dieta e telefono, con l’ordine per nome o per chi seguire prima.
- Unione delle migliorie E23, C17, C14, E21 e F27 (membro corpo) con la B8 (membro allenamento)
- C14 e C17 · Ritocchi dopo la prova a video
- F27 · Tutti i clienti in una vista nel Profilo (valori da confermare)
- E21 · Consumo reale dal peso e dalla dieta (PC e telefono, valori da confermare)
- C14 · Avviso di possibile malattia (Recupero, semaforo, telefono; valori da confermare)
- PC: alternative dell'esercizio decise dal coach (⇄ nei Pesi); l'esercizio fatto dal cliente va nello Storico «al posto di» quello della scheda
- Telefono 1.15.0: «⇄ Cambia» nel sommario della riga per fare un'alternativa del coach al posto dell'esercizio della scheda
- C17 · Bisogno e debito di sonno (PC e telefono, valori da confermare)
- E23 · Tendenza del peso, ritmo e data prevista (PC e telefono, valori da confermare)

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-02)

---

### 2026-12-01 — TMS v1.1.50: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.49
**Descrizione**:
- Palestre del coach: in Impostazioni › Palestre scrivi le palestre dei tuoi clienti (attrezzi e macchine, bilancieri, dischi, manubri a set o modulari); in cima c’è sempre «Tutto incluso», con tutti gli attrezzi. Ogni cliente ha la sua in Profilo › Modifica anagrafica e ogni gruppo di Training Set può averne una diversa: decide i kg che si caricano davvero e, quando scegli un esercizio, mostra solo quelli fattibili con i suoi attrezzi (togli la spunta per vederli tutti). App del telefono 1.14.0: Impostazioni a sotto-pagine come il Cardio, La mia palestra in sola lettura con la palestra scelta dal coach, bilanciere EZ e manubri a set o modulari nella riga «cosa caricare». Pesi: i giorni si rinumerano anche se resta il riscaldamento di giorni tolti; all’apertura il TMS aggiorna subito tutti i clienti collegati.
- Telefono 1.14.0: Impostazioni a sotto-pagine, La mia palestra scelta dal coach, bilanciere EZ e manubri a set o modulari; prova sul telefono virtuale
- PC: palestre del coach (anche per gruppo di Training Set, con Tutto incluso) che filtrano gli esercizi; giorni rinumerati col riscaldamento orfano; clienti aggiornati all'apertura

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-01)

---

### 2026-12-01 — TMS v1.1.49: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.48
**Descrizione**:
- Pesi: Progressioni (scegli la regola, poi approvi le proposte per la prossima settimana), Stato del carico con il verdetto sullo scarico e la settimana di scarico pronta in un clic (meno serie, kg più bassi, senza RIR; dopo il salvataggio la scheda torna com’era), carichi in % del massimale (clic sulla cella %1RM), kg del bilanciere sempre caricabili coi dischi del cliente. Salva nello Storico propone la settimana in cui è stato fatto l’allenamento. Telefono (TMS Scheda 1.13.0): La mia palestra con i dischi da mettere per lato, settimana di scarico, % del massimale accanto ai kg, «×» al posto di «@».
- Strumenti: percorsi della cartella Documentazione riordinata
- PC: stato del carico e scarico, carichi in % del massimale, kg vincolati ai dischi, settimana giusta nel salvataggio
- Telefono 1.13.0: la mia palestra coi dischi per lato, settimana di scarico, % del massimale, «×» nel sommario
- Pesi: Progressioni (progressione suggerita) e menù Colonne in riga

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-12-01)

---

### 2026-11-30 — TMS v1.1.48: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.47
**Descrizione**:
- App del telefono 1.12.0: nelle Impostazioni la sezione Smart band e orologi, dove scegli marca e modello del tuo dispositivo e parte un tutorial a passi fatto per quello. Collegamento completo come l Helio per la famiglia Amazfit Zepp OS, battito in diretta per gli orologi che lo trasmettono e le fasce cardio, Health Connect (Android 14 o piu recente) per sonno e dati del giorno di Samsung, Garmin, Fitbit, Oura, Whoop, Withings, Polar, Mi Fitness e altri. Ogni dispositivo ha il colore della sua categoria (Completo, Battito e giorno, Solo giorno, Solo battito, Non si collega) e un simbolo che dice se i dati restano sul telefono o passano dal produttore; ci sono la tabella dei dati che dà ogni dispositivo e i consigli su quale scegliere per qualità dei sensori (solo studi indipendenti), privacy e compatibilità col TMS. Gli allenamenti si avviano sempre dal TMS. App del telefono 1.12.0: la finestra mobile durante un allenamento mostra la scheda (battito, recupero che scende, esercizio attuale e tempo) e, toccandola, i comandi del recupero: Avvia, Pausa o Riprendi, +15 secondi, Ferma. Calorie bruciate: la digestione calcolata dalla dieta ora è la stessa sul PC e sul telefono, perché il PC manda al telefono i periodi della dieta.
- PC: periodi della dieta al telefono, spiegazioni e guide per smart band e orologi
- Telefono 1.12.0: smart band e orologi coi tutorial, Health Connect, finestra mobile con la scheda

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-30)

---

### 2026-11-28 — TMS v1.1.47: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.46
**Descrizione**:
- Alimentazione: il riquadro Suggerimento per la fase dice quante calorie mangiare in cut, mantenimento o massa partendo da quelle bruciate misurate dal bracciale (o dal fabbisogno del profilo), con proteine, grassi, il ritmo previsto e quanto il piano se ne scosta. Corpo, Recupero: ogni valore del bracciale ha il suo punto di domanda che spiega cosa misura, come leggerlo, i limiti e le fonti. Calorie bruciate: nei giorni in cui la dieta è nota la digestione si calcola dai macronutrienti del piano (proteine 25 per cento, carboidrati 7,5, grassi 1,5), negli altri resta il 10 per cento. App del telefono 1.11.0: widget della giornata a fasce sovrapposte che si riempiono (battito, passi, calorie contro la giornata tipica, sonno contro 8 ore), tasto i con la spiegazione di ogni valore del bracciale e, nella Salute, quante calorie mangiare per la fase.
- PC: suggerimento della dieta per la fase, spiegazioni dei valori del bracciale, digestione dalla dieta
- Telefono 1.11.0: widget a fasce, spiegazioni dei valori del bracciale, suggerimento della dieta

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-28)

---

### 2026-11-27 — TMS v1.1.46: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.45
**Descrizione**:
- Corpo: i pulsanti Salva misure nello Storico e Annulla ultimo stanno ora nel riquadro Dati corporei. Se arrivano le pesate della bilancia dal telefono, i campi che la bilancia misura sono bloccati e lo Storico misure si aggiorna da solo; con Modifica a mano si possono correggere. Dati salvati come misure: da questa versione il TMS conserva solo i dati misurati o scritti (peso e impedenze della bilancia, campioni del bracciale, battito al secondo e punti GPS delle sedute) e calcola ogni volta BMI, composizione, medie, calorie, distanze e dislivelli. Se un calcolo cambia, cambia tutto lo storico insieme. Corpo, Recupero: le calorie bruciate giorno per giorno (metabolismo, vita quotidiana, movimento, digestione), il livello di attività misurato da usare nel profilo e il bilancio con la dieta. Cardio: le uscite all aperto registrate col telefono arrivano al PC con distanza, dislivello, parziali e percorso. Backup: le copie automatiche, quella fuori dal PC e quella prima di un ripristino salvano le foto e gli altri file grandi una volta sola in un deposito comune, così lo spazio resta quello dei dati anche dopo anni. Il backup scaricato a mano resta un file unico con tutto. App del telefono 1.10.0: durante un allenamento la finestra mobile mostra solo il battito, la notifica Allenamento in corso tiene il tempo, i dettagli restano in alto su ogni pagina e non si apre un secondo allenamento finché il primo non è chiuso. App del telefono 1.10.0: nella Salute le calorie di oggi, una stima minuto per minuto basata su studi scientifici (metabolismo a riposo, vita quotidiana, passi, battito e sedute registrate). Nuovo widget della giornata per la schermata Home: punteggio del sonno dentro un anello con le fasi, battito, passi con la barra del traguardo giornaliero e calorie.
- PC: dati salvati come misure, calorie bruciate, Corpo bloccato con la bilancia, backup a deposito
- Telefono 1.10.0: calorie di oggi, widget della giornata, allenamento in corso sempre in vista

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-27)

---

### 2026-11-27 — TMS v1.1.45: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.44
**Descrizione**:
- App del telefono TMS Scheda 1.9.0: il Cardio è diviso in discipline (Corsa, Camminata, Bici, Nuoto…) e aprendone una si sceglie solo fra le sue sottocategorie, per esempio Strada, Mountain bike o Cyclette; la pagina è fatta come un giorno della Palestra. Nelle attività all’aperto il GPS del telefono registra il percorso anche a schermo spento e lo mostra sulla mappa di OpenStreetMap, con distanza, passo, dislivello, tempo in movimento e parziali al km: tutto arriva da solo al PC, nel tab Cardio, col percorso sulla mappa. La sezione Salute ha l’anello dei passi con l’obiettivo del giorno, i passi in diretta dal bracciale, il recupero a colori rispetto al proprio solito, il sonno a livelli e il battito e lo stress della giornata. Il bracciale resta collegato anche ad app chiusa, sonno e dati del giorno arrivano nel Corpo › Recupero del PC e il collegamento col bracciale è più affidabile, con i dettagli tecnici da copiare se qualcosa non va. L’interfaccia del telefono è più compatta. Sul PC l’avviso dello storico compare solo quando manca una settimana.
- Unione del ramo del bracciale (telefono 1.8.0–1.9.0) con la v1.1.44 e l'avviso dello storico
- Telefono 1.9.0: Cardio a discipline fatto come la Palestra, GPS all'aperto con la mappa (anche sul PC), Salute con passi, obiettivo e stati a colori, collegamento col bracciale più affidabile, interfaccia più compatta
- Telefono 1.8.1: bracciale sempre collegato anche ad app chiusa e sezione Salute
- Telefono 1.8.0: sonno e dati del giorno dal bracciale al PC (Corpo › Recupero) e Impostazioni ordinate
- Pesi e Corpo: l'avviso dello storico compare solo quando manca una settimana; con lo storico in regola non si vede nulla

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-27)

---

### 2026-11-27 — TMS v1.1.44: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.43
**Descrizione**:
- TMS Scheda 1.7.0: collegamento cifrato col bracciale Amazfit Helio Strap con la sua chiave (Impostazioni › Sensori › Bracciale; la chiave resta solo sul telefono), con firmware e batteria. Durante una seduta o una registrazione l’app resta attiva anche chiusa: una notifica mostra battito e tempo e il battito si registra anche a schermo spento. Uscendo dall’app con una seduta aperta compare una finestra mobile con battito, esercizio, recupero e tempo. Impostazioni ordinate in sezioni.
- Telefono: durante una seduta o una registrazione l'app resta attiva anche chiusa (servizio in primo piano con notifica fissa, battito preso anche a schermo spento) e uscendo diventa una finestra mobile col battito, l'esercizio, il recupero e il tempo
- Merge branch 'main' into claude/bracciale-studio-2fb8a9
- Telefono: collegamento cifrato col bracciale Zepp OS (Amazfit Helio Strap) con la sua chiave, in Impostazioni > Sensori > Bracciale, e Impostazioni ordinate in sezioni

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-27)

---

### 2026-11-26 — TMS v1.1.43: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.42
**Descrizione**:
- TMS Scheda 1.6.0: la seduta chiede conferma prima di partire (Inizia o Solo guardare) e si può annullare se avviata per sbaglio. Allenamento ha due linguette: Palestra, con i giorni della scheda, e Cardio, dove si sceglie lo sport, si avvia la registrazione e a Fine si chiede solo la fatica. La voce Collegamento e promemoria diventa Impostazioni, con dentro anche lingua, QR e la fascia cardio; in alto resta solo il battito.
- Telefono: Allenamento con due linguette, Palestra (i giorni della scheda) e Cardio (gli sport): si sceglie lo sport, si avvia la registrazione, a Fine si chiede solo la fatica; la fascia cardio si collega in Impostazioni
- Telefono: la seduta chiede conferma prima di partire (Inizia o Solo guardare) e si puo annullare se avviata per sbaglio; la voce Collegamento e promemoria diventa Impostazioni, con dentro anche lingua e QR, e in alto resta solo il battito

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-26)

---

### 2026-11-26 — TMS v1.1.42: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.41
**Descrizione**:
- Seduta in corso nell’app del telefono (TMS Scheda 1.5.0): aprire il giorno della scheda avvia la seduta; una zona nella barra in alto mostra sempre battito e tempo trascorso, e con Fine seduta durata e fatica si compilano da sole. Il battito della seduta arriva sul PC con quel giorno, nel tab Pesi e nello Storico (non nel Cardio né nel carico). Nel tab Corpo c’è la sezione Recupero (interruttore Misure | Recupero): sonno con le fasi, HRV, FC a riposo, SpO2, temperatura della pelle, stress e passi, ognuno confrontato col solito del cliente; i dati arriveranno dal bracciale collegato al telefono.
- Unione del Recupero nel tab Corpo (membro corpo) con la seduta in corso del telefono (membro telefono-hub)
- Recupero nel tab Corpo completato con le scelte di Marco: interruttore Misure | Recupero, fascia ± 1,5, guide e inglese
- Bozza della sezione Recupero nel tab Corpo: sonno e dati del giorno dal bracciale, coi dati finti
- Seduta in corso nell'app del telefono: aprire il giorno la avvia, una zona nella barra in alto mostra sempre battito e tempo, e alla fine durata e fatica si compilano da sole; il battito della seduta arriva sul PC con quel giorno, nel tab Pesi e nello Storico

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-26)

---

### 2026-11-26 — TMS v1.1.41: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.40
**Descrizione**:
- Fascia cardio nell’app del telefono (TMS Scheda 1.4.0): battito in diretta da qualunque fascia Bluetooth standard, con le zone; con Registra la seduta arriva da sola nel tab Cardio del PC con FC media, picco, TRIMP e il grafico del battito. I file .tmsb hanno la loro icona e si aprono col doppio clic. Backup automatici: oltre alle ultime cinque copie si tiene la prima di ogni mese per un anno, e il tab Profilo avvisa se la copia fuori dal PC non riesce da più di 14 giorni.
- Prova delle sagome uguali tra PC e telefono: non dipende più dalle terminazioni di riga del file
- Fascia cardio nell'app del telefono: battito in diretta da qualunque fascia Bluetooth standard (profilo Heart Rate 0x180D) e sedute registrate che arrivano da sole nel tab Cardio del PC
- Commento della copia dei backup fuori dal PC: la cartella accetta .json e .tmsb
- Backup automatici: oltre alle ultime cinque copie si tiene la prima di ogni mese per un anno, e il tab Profilo avvisa se la copia fuori dal PC non riesce da più di 14 giorni
- File .tmsb con la sua icona e apertura col doppio clic

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-26)

---

### 2026-11-26 — TMS v1.1.40: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.39
**Descrizione**:
- Backup completo in un solo file .tmsb: tutti i profili con le foto, il catalogo degli esercizi, le ricette, i video personali, le impostazioni e il taccuino (con la password anche i collegamenti dei telefoni). Con Ripristina si riprende tutto oppure un cliente solo. Il file .tms di un cliente porta con sé i suoi esercizi personalizzati coi video; il tab Profilo segnala i profili rimasti fuori dall’elenco e ricorda di scegliere una cartella per la copia dei backup fuori dal PC.
- Backup completo in un file .tmsb (profili, foto, catalogo, ricette, video personali, impostazioni, taccuino): si ripristina tutto o un cliente solo; il file .tms porta con sé gli esercizi personalizzati del cliente coi loro video

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-26)

---

### 2026-11-26 — TMS v1.1.39: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.38
**Descrizione**:
- Novità: la barra in alto fa da barra della finestra (si trascina, doppio clic per ingrandire) e i pulsanti di Windows seguono i colori del tema; un cliente in un file .tms, con la sua icona: nel tab Profilo «Esporta», «Archivia» e «Importa cliente», anche col doppio clic sul file, con password facoltativa; il TMS si apre una volta sola.
- I file .tms hanno la loro icona: un foglio pergamena con la stella del TMS (tools/genera-icona-tms.js → electron/build/tms.ico, registrata dall'installer)
- Un cliente in un file .tms: nel tab Profilo «Esporta», «Archivia» e «Importa cliente» (anche col doppio clic sul file), password facoltativa; il TMS resta una sola istanza aperta
- Barra della finestra nei colori dell'app: su Windows la barra in alto fa da barra del titolo (si trascina, doppio clic ingrandisce) e i pulsanti di Windows seguono il tema; la percentuale degli aggiornamenti compare nella barra

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-26)

---

### 2026-11-25 — TMS v1.1.38: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.37
**Descrizione**:
- Novità: la finestra delle Impostazioni resta dentro lo schermo e scorre con la rotella; si chiude con la ✕ in alto a destra o con Esc.
- Guida per l'AI: numero di versione allineato alla 1.1.37
- Impostazioni: la finestra resta dentro lo schermo e scorre con la rotella; al posto di «Chiudi» la ✕ in alto a destra (sempre a vista) ed Esc

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-25)

---

### 2026-11-25 — TMS v1.1.37: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.36
**Descrizione**:
- Novità: il PC riceve pesate, foto e giorni della dieta da tutti i clienti collegati, anche dai profili non aperti, con la panoramica dei clienti nelle Impostazioni; il telefono si collega inquadrando un QR (TMS Scheda 1.3.0); copia settimanale dei backup in una cartella a scelta (OneDrive, Google Drive, MEGA o chiavetta); nel tab Analisi la sezione «Dieta seguita e peso»; la versione dell’app nelle Impostazioni; la riga del codice del telefono non esce più dalla finestra.
- Collegamento del telefono col QR: il PC mostra il codice del cliente come QR (Impostazioni › Telefono collegato › QR) e TMS Scheda 1.3.0 lo inquadra e si collega da solo; guide aggiornate
- Analisi: «Dieta seguita e peso» — l'andamento del peso coi giorni di dieta segnati dal cliente, la percentuale di ogni settimana e il confronto del peso fra settimane con e senza dieta seguita
- Il PC riceve da tutti i clienti collegati: pesate, foto e giorni della dieta dei profili non aperti si salvano da soli nei loro file; panoramica dei clienti nelle Impostazioni
- Copia dei backup in una cartella scelta da te (OneDrive, Google Drive, MEGA, chiavetta): ogni settimana il backup completo va anche lì; la versione dell'app nelle Impostazioni; CI di GitHub sulle azioni nuove
- Guida per l'AI: numero di versione allineato alla 1.1.36
- Impostazioni › Telefono collegato: la riga del codice non esce più dalla finestra (scritta sopra, codice e pulsanti sotto, che vanno a capo se serve)

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-25)

---

### 2026-11-25 — TMS v1.1.36: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.35
**Descrizione**:
- TMS Scheda 1.2.9: nel calendario della dieta un tocco sul giorno apre la modifica con «Seguita» / «Non seguita» (niente più cambi a tocchi ripetuti); tolta la scritta sulle foto rimpicciolite

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-25)

---

### 2026-11-25 — TMS v1.1.35: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.34
**Descrizione**:
- La dieta segnata dal cliente sul telefono arriva al PC (calendario «Dieta seguita» nel tab Alimentazione); nell'APK la schermata d'analisi della pesata con musica e avviso di fine misura; figura del corpo maschile o femminile, uguale sul PC e sul telefono
- TMS Scheda 1.2.8: icona con la stella del PC, timer di recupero giusto anche in secondo piano (con la notifica di fine recupero), andamento del peso come in borsa, domanda serale sulla dieta col calendario, in alto solo «Ciao Nome»

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-25)

---

### 2026-11-25 — TMS v1.1.34: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.33
**Descrizione**:
- Telefono collegato: un esercizio aggiunto dal telefono entra nel suo giorno (niente più giorno doppio), chiudendo il TMS parte l'ultimo invio all'hub, e il recupero su un PC nuovo riprende anche settimana e ultima scheda

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-25)

---

### 2026-11-24 — TMS v1.1.33: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.32
**Descrizione**:
- Hub del TMS online (tms-hub.marco-martinellione.workers.dev): indirizzo scritto nel TMS e nell'APK 1.2.7, che si collega col codice dato dal personal
- Personal e clienti attraverso l'hub del TMS su Cloudflare al posto di Google Drive: ogni cliente ha il suo codice e i suoi file sono cifrati con quello; il TMS si attiva come personal con un codice d'invito e si ritrova su un PC nuovo col codice di recupero

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-24)

---

### 2026-11-23 — TMS v1.1.32: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.31
**Descrizione**:
- Menù Training Set rifatto nello stile dell'app: ricerca, bottoni dei gruppi, set divisi per gruppo con la spunta su quello aperto e azioni separate in fondo (Pesi e «Dati da analizzare» nei Progressi)
- Training Set in gruppi: si raccolgono in gruppi scelti da te (es. Palestra, Corpo libero) per filtrarli e cercarli nei Pesi e nei Progressi; i calcoli restano identici

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-23)

---

### 2026-11-20 — TMS v1.1.31: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.30
**Descrizione**:
- Report: il blocco «Progressione esercizi» mostra di nuovo il grafico della forza (cercava i fondamentali coi nomi vecchi e restava sempre «senza dati»)

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-20)

---

### 2026-11-18 — TMS v1.1.30: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.29
**Descrizione**:
- Sito e README: screenshot rifatti col nuovo profilo dimostrativo (Pesi, Progressi, Alimentazione, Analisi) e didascalie allineate all'app di oggi
- Profilo dimostrativo «Atleta Template» rifatto da zero: 14 mesi, cinque Training Set, fasi alimentari con un periodo in corso, pesate della bilancia e foto
- Report: una foto prima/dopo che manca dal disco non fa più ridisegnare il report all'infinito
- Traduzioni: tolte 18 chiavi doppie del riquadro «Tipo di corpo» (il lint fermava npm test; a video non cambia nulla)
- Pesi, rapporto corporeo e tab Corpo: via il pulsante Bilanciamento, «Rinumera da 1» per i giorni che partono dal 6, PDF della composizione impaginato meglio, e il tipo di corpo grande nel tab Corpo
- Telefono collegato: le ripetizioni segnate sul telefono non arrivavano al PC — il PC ora legge tutte le copie della scheda del telefono («scheda.json», «scheda (1).json»…) e le unisce
- release.js: il messaggio finale dice che su GitHub pubblica PUBBLICA.bat (non più «niente GitHub»)

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-18)

---

### 2026-11-18 — TMS v1.1.29: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.28
**Descrizione**:
- Il TMS torna su GitHub, con le novità arrivate dopo la v1.1.17. TMS Scheda è ora un’app Android (APK nelle Release) COLLEGATA al TMS: una scheda sola per PC e telefono, che si modifica da tutte e due le parti attraverso una cartella di Google Drive, con i file cifrati col codice di collegamento; Salva nello Storico cristallizza la settimana. Le pesate della bilancia Bluetooth a 8 elettrodi (famiglia FitDays) e le foto dei progressi arrivano da sole al profilo. Progressi: grafici compatti, Progresso reale a parità di esercizi, filtri Periodo e Alimentazione. Alimentazione: periodi che si avviano oggi e si terminano quando finiscono. Ragnatela con più fonti e schede Fable dove mancano i dati. Grafica rifatta, senza emoji, tre stili notte. TMS e TMS Scheda trovano da soli gli aggiornamenti nelle Release GitHub.
- Guide: TMS Scheda si scarica dalle Release GitHub e si aggiorna da sola da GitHub
- App del telefono (APK 1.2.6): gli aggiornamenti arrivano da GitHub, non più dalla cartella condivisa
- Sito e README: spiegato il nuovo flusso coach-cliente — la scheda non si spedisce più, PC e telefono condividono la stessa scheda collegata (cartella di Google Drive, file cifrati col codice, vince l'ultima modifica, Salva nello Storico cristallizza, pesate e foto da sole) — e TMS Scheda si scarica dalle Release GitHub
- Di nuovo su GitHub: l'app desktop cerca gli aggiornamenti nelle Release GitHub e PUBBLICA.bat pubblica lì (push, release con installer e APK nuovo di TMS Scheda)
- Unito il commit di GitHub che aveva tolto la vecchia app web dal sito: resta tolta, il sorgente dell'APK è in app-android/web/
- App del telefono: il sorgente passa da docs/app/ ad app-android/web/ — fuori dal sito, così pubblicando su GitHub la vecchia app web non torna online

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-18)

---

### 2026-11-17 — TMS v1.1.28: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.27
**Descrizione**:
- Dizionario inglese del PC: tolte 48 voci vecchie con emoji non più usate
- App del PC, rifinitura grafica (tappa 3): via le emoji anche dalla Guida, dalla guida per l'AI e dalle note dei grafici
- App del PC, rifinitura grafica (tappa 2): via le emoji da pulsanti, titoli, avvisi e tabelle di tutti i tab
- App del PC, rifinitura grafica (tappa 1): caratteri, icone disegnate nella barra e nei tab, pulsanti, campi e riquadri più puliti
- App del telefono (APK 1.2.5): grafica rifatta da capo, più pulita e della stessa famiglia del TMS sul PC

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-17)

---

### 2026-11-17 — TMS v1.1.27: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.26
**Descrizione**:
- Telefono: foto da spostare e ritagliare sulla sagoma, APK trovato anche col nome cambiato, impostazioni che non si perdono (APK 1.2.4)
- App del telefono (APK 1.2.3): foto progressi con la SAGOMA — «Scatta una foto» apre una fotocamera dentro l'app con la sagoma della vista (fronte, lato, retro) sopra l'immagine, la foto di prima in trasparenza a richiesta e l'autoscatto da 3 o 10 secondi, così le foto sono sempre inquadrate uguali; si salva esattamente il riquadro 3:4 che si vede
- Via i file Scheda/Rientro: la scheda passa solo dal collegamento col telefono — tolti «📲 Esporta scheda» e «🔄 Importa rientro» dal Profilo e, nell'app del telefono (APK 1.2.2), «📂 Carica la scheda», «📩 Crea il file per il coach» col suo riepilogo, «📤 Manda solo le pesate» e «Apri con TMS Scheda»; il benvenuto porta al collegamento col PC, pesate e foto arrivano solo da sole

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-17)

---

### 2026-11-17 — TMS v1.1.26: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.25
**Descrizione**:
- Telefono collegato: la scheda dei Pesi è COLLEGATA al telefono invece di essere mandata — si modifica da tutte e due le parti (valori, note, recupero, ★ test, esercizi aggiunti, tolti o spostati, fatica e durata) e l'altro si aggiorna da solo; se lo stesso campo cambia sui due vince l'ultima modifica; «💾 Salva nello Storico» cristallizza la settimana (anche sul telefono fatica, durata e spunte ripartono da zero) e la scheda resta collegata; via «🔗 Manda al telefono»
- App del telefono (APK 1.2.1): la scheda è COLLEGATA al TMS sul PC — una sola scheda, la si modifica dal telefono o dal PC e l'altro si aggiorna da solo (vince l'ultima modifica, campo per campo); i campi sono la scheda (RIR e note compresi), niente più «la apro?» né file per il coach; «💾 Salva nello Storico» sul PC azzera fatica, durata e spunte ✔ e la scheda resta collegata per la settimana dopo

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-17)

---

### 2026-11-17 — TMS v1.1.25: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.24
**Descrizione**:
- PUBBLICA.bat: una barra rovesciata nei messaggi di commit (es. «My Drive\6 - TMS») non ferma più la pubblicazione — nella nota di versione dentro l'app si raddoppia, come già si toglievano apici e backtick
- Telefono collegato: il TMS e l'app del telefono si scambiano tutto da soli attraverso una cartella condivisa di Google Drive (⚙ Impostazioni › 🔗 Telefono collegato: cartella, codice di collegamento, profilo) — «🔗 Manda al telefono» nel tab Pesi apre la settimana, quello che scrivi in palestra arriva da solo nella scheda Pesi (RIR e note non scritti restano quelli del coach), le modifiche fatte qui ripartono verso il telefono, «💾 Salva nello Storico» chiude la settimana anche lì, pesate e foto entrano da sole nel tab Corpo; file cifrati, mai cancellato un file arrivato a metà
- App del telefono (APK 1.2.0): «⚙ Collegamento e promemoria» — collegata alla cartella condivisa col TMS sul PC (come Movienaitor: una cartella del telefono tenuta uguale a «My Drive\6 - TMS» da un'app di sincronizzazione), riceve da sola la scheda nuova e i cambi di metà settimana tenendo quello che hai scritto, manda allenamento, pesate e foto senza file da passare a mano (✔ «al PC» quando sono salvate), tutto cifrato col codice di collegamento; promemoria ogni sera alle 21 per la pesata e il lunedì anche per le foto; l'APK nuovo messo da «Crea APK» nella cartella si propone e si installa da solo
- Corpo: rapporto di composizione corporea da una pesata della bilancia (📄 su ogni pesata) — una pagina A4 con la figura del corpo e i valori intorno, composizione in kg e in % del peso con la differenza dalla pesata prima, BMI e grasso su fasce di riferimento, tipo di corpo, altri indicatori, andamento, misure grezze e medie settimanali; «📄 Scarica PDF» lo salva
- App del telefono (APK 1.1.0): pagina «⚖ Bilancia» — con una bilancia Bluetooth a 8 elettrodi della famiglia FitDays (Healthkeep, Fitdays) ci si pesa con l'app aperta, si vedono peso in diretta e composizione (grasso, muscolo, acqua, viscerale, metabolismo, età metabolica) e le pesate partono col rientro o da sole con «📤 Manda solo le pesate»; crediti a openScale
- Progressi: filtri «Periodo» (tutto, ultime 4 settimane, ultimi 3 o 6 mesi, ultimo anno, da… a…) e «Alimentazione» (tutte le fasi, una fase con tutti i suoi periodi, un solo periodo) accanto al Training Set, ricordati per profilo; quando le settimane scelte non sono di seguito (due Bulk separati da un Cut) i grafici nel tempo mostrano uno stacco fra due linee tratteggiate con scritto cosa manca («Cut · 14 sett.») e le linee riprendono dopo
- Grafici a linee: nel riquadro dei valori le scritte non si accavallano più — la nota di un punto (il «○ cambio scheda» del Progresso reale) va su una riga sua in fondo invece di allungare il valore, e ogni riga ha colonne fisse per colore, nome e valore (un nome lungo va a capo nella sua colonna)
- Grafici a linee interattivi: passando col mouse in un punto qualsiasi del disegno una linea verticale segna la settimana più vicina, i punti di ogni linea si accendono e un riquadro accanto dice data e valore di ogni linea (nella Timeline dell'Analisi anche il periodo alimentare), con guida, punti e riquadro che scivolano da una settimana all'altra; all'apertura, o quando i dati cambiano, le linee si disegnano da sinistra a destra. Vale per tutti i grafici a linee (Progressi, Analisi, Corpo, Cardio, Esercizi); nel Report, nel PDF, in stampa e con «riduci movimento» i grafici restano interi e fermi
- Progressi: nuovo riquadro grande «Progresso reale · a parità di esercizi» — ogni settimana si confronta con la precedente solo sugli esercizi presenti in tutte e due, così i cambi scheda non falsano il conto; tre linee a base 100 con i numeri sopra (TL totale coi suoi salti, TL per serie a parità di esercizi, forza = 1RM stimato a parità di esercizi) e la % al mese degli ultimi 3 mesi; le settimane di cambio scheda si saltano (cerchietto vuoto), gli esercizi fuori misura (oltre ±20 % in una settimana) non contano, le pause sì. La sezione «Forza e record» è ridisegnata: Progresso reale grande a sinistra, a destra i record con sotto la progressione per esercizio; su finestra stretta tutto in colonna. Il grafico «Δ Variazione TL %» resta com'era
- App del telefono solo APK: il TMS non indica più la vecchia PWA ai clienti — dopo l'export della scheda spiega come installare l'APK Android, e le guide e il sito descrivono TMS Scheda come app Android

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-17)

---

### 2026-11-16 — TMS v1.1.24: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.23
**Descrizione**:
- Aspetto: tre stili per la modalità notte (Notte calda, Grafite, Blu notte) da scegliere nella nuova finestra ⚙ Impostazioni, che contiene anche 📕 Guida e 🐞 Segnala; in alto a destra tre comandi uguali (lingua, giorno/notte, ⚙); di notte grafici più leggibili e casella dell'esercizio della scheda Pesi rifatta
- Analisi e Progressi: vista compatta dei grafici, divisi per argomento (Progressi: Segnali, Carico e volume, Carico interno, Forza e record, Equilibrio e distribuzione, Cardio; Analisi: Quadro nel tempo, Dieta e peso, Carico e correlazioni), fino a quattro per riga e uno per riga su finestra stretta; un clic sulla card di un record mostra quell'esercizio nel grafico della progressione accanto
- Corpo: le pesate della bilancia arrivano col rientro e la media di ogni settimana va da sola nello Storico misure (una pesata al giorno, la prima; domanda solo se la settimana è già scritta a mano), riquadro «⚖ Pesate della bilancia» nel tab Corpo, campo Acqua e colonne Acqua % e N. pesate nello Storico misure

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-16)

---

### 2026-11-15 — TMS v1.1.23: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.22
**Descrizione**:
- Alimentazione: i periodi si possono avviare e terminare — «▶ Avvia un periodo…» lo fa partire (da oggi o da una data passata) e resta in corso finché non si preme «⏹ Termina», senza sapere prima quanto durerà
- Schede Fable: anche loro passano dal filtro «solo equilibrate», come le schede reali
- Schede Fable nella ragnatela, solo dove mancano i dati: con l'interruttore «Schede Fable» (spento di serie) le caselle con meno di 5 schede reali usano le schede generate da Fable, con fascia viola tratteggiata e avvertimento sempre visibile
- Riferimenti della ragnatela: più dati per le caselle scoperte — 56 schede pubbliche da 30 siti (powerlifting, pesistica, schede per donne e dai 40 anni in su) e 12 protocolli di studio ad accesso aperto; schede da 216 a 272, studi da 27 a 39

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-15)

---

### 2026-11-14 — TMS v1.1.22: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.21
**Descrizione**:
- Riferimento della ragnatela: i protocolli di studio dicono da dove vengono — «20 record del corpus + 14 da articoli ad accesso aperto» — invece di contare come record del corpus anche quelli presi dagli articoli aperti
- Riferimenti della ragnatela: annotato nel LEGGIMI che il nuovo riferimento predefinito (Gambe 16–37) è stato accettato da Marco
- Ragnatela «distribuzione fra i gruppi»: più dati per i riferimenti — 51 programmi Liftosaur e nomi degli esercizi riconosciuti meglio (schede da 114 a 216, avanzati da 4 a 15 equilibrate) e 14 protocolli da articoli ad accesso aperto (studi su avanzati da 0 a 10)
- App Android (APK) di TMS Scheda: la PWA del telefono impacchettata come app vera, con le stesse funzioni
- Pesi: i giorni della scheda sono numerati (Giorno 1, Giorno 2, Giorno 3…) invece dei giorni della settimana
- Più spazio sopra la barra delle schede (Pesi, Cardio, Progressi, Corpo, Alimentazione…)
- Ricette condivise fra tutti i profili: una ricetta creata per un cliente la ritrovi per tutti (file TMS_Dati/ricette.json accanto al catalogo esercizi)
- Alimentazione: ricette personali (ingredienti dalla banca dati con valori che si sommano da soli, porzioni, tempi, peso da cotto, descrizione e procedimento) e 💡 accanto ai nutrienti sotto il riferimento con gli alimenti che ne sono più ricchi
- Grafici: in alto a destra di ogni grafico un piccolo «?» che apre la sua nota metodologica, scritta come un breve articolo scientifico (sommario, dati, metodo e formule, esempio svolto coi numeri, come leggerlo, limiti, bibliografia), in italiano e in inglese

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-14)

---

### 2026-11-13 — TMS v1.1.21: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.20
**Descrizione**:
- Stampa dieta: barre dei pasti più basse e colonne di larghezza fissa, uguali in tutti i pasti, con grammi e valori incolonnati; mappa esterna: scartati i 3 abbinamenti in sospeso
- Mappa muscolare esterna: prima revisione dei 604 agganci (452 convalidati, 18 corretti, 16 rifiutati, 3 da decidere), col motivo di ogni scelta nel file di convalida
- Ragnatela «distribuzione fra i gruppi»: riferimento scelto per esperienza (anagrafica) e tipo di allenamento (Training Set), con quante schede, studi e fonti lo reggono e l'avviso quando i dati non bastano
- Corpo: composizione e i tre grafici in una griglia 2×2, riquadri tutti della stessa grandezza
- Stampa dieta: tolto il bug che rompeva «togli riga»; Corpo: box simmetrici e grafici in griglia
- Stampa dieta: tolta la classe CSS che andava in crash coi nomi dei pasti con lo spazio
- Corpo: grafici tornano a destra (compatti, come erano) e dati a sinistra; Stampa dieta più robusta
- Stampa dieta: stesso motore a blocchi del Report, a schermo intero
- Corpo: corretto come richiesto — niente scambio di contenuti, solo le proporzioni e l'ordine visivo
- Report: il motore a blocchi diventa generico (repCtx), pronto per servire anche la Stampa dieta
- Corpo: più respiro ai grafici, dati corporei compatti in orizzontale
- Report: il numero di pagina (Pagina N / M) va in fondo al foglio invece che in cima
- Report: lo scorrimento non torna più in cima, obiettivo/note/titolo si aggiornano mentre si scrive
- Report a blocchi: a sinistra l'anteprima in fogli A4 identica al PDF, a destra gli strumenti; i blocchi si trascinano, si nascondono, hanno impostazioni proprie (titolo, spiegazione, pagina nuova, tutto in una pagina, grandezza del testo, colore, grafici affiancati o in colonna); gli elementi si spostano o si tolgono e i testi si scrivono direttamente nel foglio
- Report modificabile a mano: con «✎ Modifica testi e tabelle» si scrive direttamente su titoli, testi e celle, si aggiungono o tolgono righe e sezioni, e il PDF esce come si vede (i dati salvati non cambiano)

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-13)

---

### 2026-11-13 — TMS v1.1.20: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.19
**Descrizione**:
- Aggiornamento dalla cartella che ora si vede, Profilo più pulito (Storico e Misure nella riga del profilo, Esporta e Importa in un blocco, backup automatici dietro un pulsante), niente guide in cima a Profilo Esercizi e Alimentazione, niente QR, report più compatto a video e nel PDF

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-13)

---

### 2026-11-12 — TMS v1.1.19: pubblicata con PUBBLICA.bat

**Tipo**: pubblicazione delle modifiche accumulate dopo la v1.1.18
**Descrizione**:
- Alimentazione su tre colonne: piano alimentare, sintesi del piano e indice dei nutrienti OMS/FAO, ognuna col suo titolo e il suo scorrimento
- Scorrimento che non si blocca più in fondo, titoli fissi in cima alle colonne con le intestazioni delle tabelle sempre visibili, Integratori come terza macro categoria degli alimenti
- PUBBLICA.bat: la pubblicazione nella cartella release la lancia Marco quando vuole

**Test**: suite completa passata dentro `npm run release`.
**Approvato da**: Marco (PUBBLICA.bat — 2026-11-12)

---

### 2026-11-12 — TMS v1.1.18: Ctrl+Z, Storico e Misure nel Profilo, integratori, aggiornamento dalla cartella release

**Tipo**: tre feature + riordino dell'interfaccia + cambio del canale di aggiornamento (niente più GitHub)
**File coinvolti**: `src/app/03b-annulla.js` (nuovo) · `src/app/03-persistenza.js` (`persist` registra l'annulla, pila
azzerata al caricamento e al cambio di profilo) · `src/manifest.json` · `src/pagina/03-corpo.html` e `02-stili.css` (icone
nella barra, footer tolto, riquadro `.prof-archivio`, avviso `.undo-avviso`) · `src/app/13b-profilo.js` · `src/app/17-init.js`
· `src/app/14-backup.js` (modale di aggiornamento locale) · `src/app/09-corpo.js` · `tools/genera-alimenti.py` +
`tools/alimenti-integratori.json` (nuovo) · `src/dati/02-alimenti-usav.js`, `src/dati/alimenti-usav.json` · `electron/main.js`
(blocco di aggiornamento riscritto) · `tools/release.js` · `src/app/00-i18n.js`, guide IT/EN e guida-AI · `tests/test-app.js`

**Descrizione** (richieste di Marco del 12/11):
- **Integratori**: nuova categoria «Integratori/Proteine in polvere» con **Whey Protein PBN** (valori per 100 g dall'etichetta:
  396 kcal, 78 g proteine, 5,9 g grassi di cui 3,6 saturi, 7,3 g carboidrati di cui 6 zuccheri, 1 g fibre, sale 0,4 g = sodio
  160 mg). Gli integratori stanno in `tools/alimenti-integratori.json` e la pipeline li accoda (fonte `IN`): rigenerando la
  banca restano. Gli amminoacidi dell'etichetta sono conservati lì, la banca non ha campi per loro.
- **Ctrl+Z / Ctrl+Y** (anche Ctrl+Maiusc+Z): ogni `persist()` mette da parte com'era la parte toccata (scheda, storico, corpo
  senza foto, alimentazione, esercizi); le modifiche ravvicinate alla stessa parte sono un passo solo; avviso in basso. Vale
  per il profilo aperto. Con un riquadro aperto o in un campo di ricerca/testo lungo resta l'annulla del campo.
- **📕 e 🐞** sono icone nella barra in alto, subito a sinistra della lingua (il nome nel suggerimento).
- **Storico e Misure** si aprono da un riquadro in cima al tab Profilo, coi pallini di stato; mentre li guardi resta acceso
  il tab Profilo. **Footer tolto** del tutto: la versione si legge passando su «TMS» in alto, e 5 click lì aprono il log errori.
- **Aggiornamento dalla cartella release**: l'app è per ora solo sul PC di Marco, niente release su GitHub. All'avvio l'app
  installata guarda in `release\v<x.y.z>\`, prende la versione più alta con il suo exe, chiede, verifica lo sha512 contro
  `latest.yml`, copia l'exe nella temp, si chiude salvando e lo lancia con `--updated /S --force-run`. `electron-updater` non
  si usa più. Questa versione va installata **a mano** la prima volta (la v1.1.17 cerca ancora su GitHub).

**Test**: suite jsdom 732 verifiche (22 nuove: integratore, annulla/rifai coi tasti veri, icone in alto, footer assente,
versione e log su «TMS», Storico e Misure dal Profilo, traduzioni), lint e `npm run verifica` puliti. Collaudo Electron: 16
controlli. Ricerca nella cartella release e controllo dell'impronta provati sui file veri (v1.1.17 riconosciuta, file
sbagliato rifiutato). Ctrl+Z provato a video con la tastiera nell'anteprima coi dati veri.
**Approvato da**: Marco («Sì, prepara 1.1.18» — 2026-11-12)

---

### 2026-11-12 — TMS v1.1.17: tutto schermo con pannelli laterali, avvisi in stile app, nuova banca alimenti

**Tipo**: ridisegno dell'impaginazione + quattro feature + nuova banca dati alimenti
**File coinvolti**: `src/pagina/02-stili.css` e `03-corpo.html` (`.pag`, `.lat`, strato `#dlg-bk`) · `src/app/04-modal.js`
(`avviso`, `conferma`, `adattaPag`, `conColonne`) · `src/app/17-init.js` · `src/app/06-allenamento.js` (`pannelloCostruzione`,
`bilRigheHTML`) · `src/app/11-alimentazione.js` (`pannelloPiano`, `trascinaPasto`, `trascinaAlimento`, filtri del selettore) ·
`src/app/07-storico.js`, `06b-cardio.js`, `09-corpo.js`, `12-esercizi.js`, `13b-profilo.js`, `11b-analisi.js`, `08-progressi.js`
(pannelli laterali, griglie fluide) · tutti i file con `alert`/`confirm` · `electron/main.js` (stato della finestra) ·
`tools/genera-alimenti.py`, `src/dati/02-alimenti-usav.js`, `src/dati/alimenti-usav.json` · `tools/collaudo-electron.js` ·
`src/app/00-i18n.js`, guide IT/EN e guida-AI · `tests/test-app.js`

**Descrizione** (cinque richieste di Marco, più due precisazioni in corso d'opera):
- **Tutto schermo, ripensato pagina per pagina.** Via il tetto di 1180 px. Su schermo largo (≥1320 px) ogni pagina ha due
  colonne che **scorrono ognuna per conto suo** (`adattaPag` dà l'altezza alla coppia, `conColonne` avvolge i render e
  conserva lo scorrimento); sotto quella larghezza il pannello scende sotto il contenuto. La **barra di scorrimento non viene
  mostrata**. Pannelli: Pesi (ragnatela della distribuzione, serie per gruppo sulla zona utile, spinta·trazione, carico per
  giorno, fasce di intensità — aggiornato a ogni tasto), Alimentazione (energia contro fabbisogno, macro con g/kg, kcal per
  pasto, nutrienti fuori riferimento), Corpo (composizione + grafici), Storico (carico per settimana, serie medie per gruppo,
  esercizi più pesanti sulle righe filtrate), Cardio (settimana contro i 150–300 min OMS, carico, sport), Esercizi (scheda
  dell'esercizio cliccato: muscoli, istruzioni, ultima volta, record, progressione), Profilo (riepilogo del profilo aperto e
  backup), Analisi (periodi e guida alla lettura). Progressi e Cardio affiancano fino a tre grafici. Guida e Report restano a
  larghezza di lettura.
- **Finestra che si ricorda**: posizione, dimensione, massimizzata o schermo intero (`userData/finestra.json`); F11.
- **Avvisi e conferme in stile app**: `avviso()` e `conferma()` (Promise, strato sopra il riquadro aperto, fuoco su Annulla,
  Esc annulla) al posto di 46 `alert` e 19 `confirm`. Un test controlla che nel sorgente non ne restino.
- **Pasti trascinabili** dal manico ⠿ (via le frecce ▲▼); si trascina anche un singolo alimento, pure in un altro pasto.
- **Nuova banca alimenti**: 4565 voci (1224 dalla banca svizzera aggiornata, 3341 dalla tabella Ciqual 2025 dell'ANSES), nomi
  in italiano, due macro categorie — **alimenti semplici** (come si comprano o crudi) e **ricette** (cucinati, conditi o
  composti, anche il semplice «pollo cotto») — con filtro nel selettore. I nomi della banca precedente sono rimasti identici
  (abbinati per ID): i piani già salvati non si staccano. Traduzione e classificazione fatte in dieci lotti da agenti Sonnet
  (`Doc/alimenti-2026-11/`), poi verificate: un lotto consegnato con le traduzioni di un altro è stato scoperto e rifatto. Le
  traduzioni Ciqual non sono ufficiali e sono state rilette a campione. L'HTML passa da 1,7 a circa 3,5 MB.

**Test**: suite jsdom 710 verifiche (45 nuove: banca alimenti, trascinamento, scenario T10 coi riquadri veri, colonne, scheda
dell'esercizio), lint e `npm run verifica` puliti. Collaudo sull'app Electron vera: 16 controlli (finestra che si riapre
com'era stata chiusa compresa). Collaudo a video a 1920 e 1280 px con `tools/anteprima.html`.
**Approvato da**: Marco («si pubblica» — 2026-11-12)

---

### 2026-11-11 — TMS v1.1.16: revisione completa — protezione dei dati, calcoli, Storico correggibile, più spazio in alto

**Tipo**: revisione dell'intera app (correzioni di integrità dei dati e di calcolo) + due feature + pulizia dei dati incorporati
**File coinvolti**: `electron/main.js` e `electron/preload.js` (canale `tmsfs:cestina`, attesa delle scritture
in chiusura) · `src/app/03-persistenza.js` (`leggiJson`, `bloccaScritture`, `scaricaSubito`, cambio ed eliminazione
profilo, `PROFILO_DEMO`) · `src/app/14-backup.js` (copia di sicurezza) · `src/app/01-costanti.js` (alias dei nomi,
`ultimaSchedaCon`) · `src/app/02-calcoli.js` (Brzycki) · `src/app/08-progressi.js` (`caricoCronico`) ·
`src/app/06-allenamento.js` · `src/app/06b-cardio.js` (`fcPicco`) · `src/app/07-storico.js` (`modificaRigaStorico`) ·
`src/app/04-modal.js` (`ridisegnaConFuoco`) · `src/app/05-grafici.js` · `src/app/09-corpo.js` · `src/app/12-esercizi.js` ·
`src/dati/03-seed.js` + `tools/genera-seed-incorporato.js` · `src/pagina/03-corpo.html` e `02-stili.css` ·
`tools/collaudo-electron.js`, `tools/anteprima.html` · `src/app/00-i18n.js`, guide IT/EN e guida-AI · `tests/test-app.js`

**Descrizione**:
Marco ha chiesto un controllo completo (logiche, codice, estetica) con piena autonomia. Letto tutto il desktop,
verificato ogni sospetto sull'app vera prima di toccare il codice.
- **File illeggibile ≠ file assente.** `readJson` rispondeva `null` in entrambi i casi: uno storico troncato, vuoto
  o tenuto bloccato da un altro programma veniva riscritto vuoto al primo salvataggio. Ora `leggiJson` distingue
  ok / assente / illeggibile; con un file illeggibile l'app sospende le scritture (`scrittureBloccate`), dice quale
  file è e non tocca nulla. Lo stesso controllo vale nel cambio profilo (si resta sul profilo corrente).
- **Eliminazione di un profilo.** Su desktop la cartella non veniva tolta (`fs.rm` senza `recursive` fallisce in
  silenzio) e un profilo nuovo con lo stesso nome ne ereditava i dati. Ora passa in `TMS_Dati/_eliminati/`. Inoltre,
  eliminando il profilo APERTO, il cambio profilo riscriveva la cartella appena tolta: ora ci si sposta prima.
- **Copia di sicurezza prima di un ripristino** (ultime 3, ripristinabili dal tab Profilo).
- **Chiusura della finestra**: le scritture in attesa (350 ms) partono subito e `main.js` le aspetta prima di uscire.
- **Cambio profilo**: la coda dei salvataggi viene chiusa prima, non poteva più scrivere i dati del vecchio nel nuovo.
- **Note della scheda Pesi**: non venivano salvate (la `<textarea>` non era fra gli elementi ascoltati).
- **Rinomina di un esercizio**: il vecchio nome diventa un alias; storico, schede e Training Set lo seguono.
- **Elimina settimana**: toglie anche RPE×min e cardio del riscaldamento. **Misure**: una per settimana.
- **Storico: correzione di una riga** (richiesta di Marco). Matita ✎ su ogni riga: serie, ripetizioni, peso, RIR, ★,
  oppure elimina solo quella riga.
- **ACWR e media mobile su 4 settimane di calendario** (`caricoCronico`): una settimana saltata vale zero, quindi il
  rientro dopo uno stop non risulta più «in zona». Solo per chi salva di norma ogni settimana; una sola funzione per
  Progressi, pallino del co-pilota, cruscotto clienti e Report.
- **Settimana precedente** corretta negli anni ISO da 53 settimane (il 2026 lo è). **Δ TL set e pallino**: confronto
  con l'ultima settimana in cui l'esercizio è stato fatto. **Δ settimana**: test ★ fuori da entrambi i lati.
- **TRIMP**: il picco di FC letto dal file dell'orologio non è più usato come FC max dell'atleta (`fcPicco`,
  con migrazione delle attività già importate).
- **Brzycki** fino a 10 ripetizioni (dove coincide con Epley), oltre prosegue con Epley: a 30 ripetizioni stimava 5×.
- **Interfaccia**: `ridisegnaConFuoco` (il cursore non si perde più in Corpo/Alimentazione; la ricerca nello Storico
  non scrive più al contrario), valore al passaggio del mouse nei grafici, date accanto ai codici settimana, massa
  grassa accettata anche in percento. **Tolta la fascia del titolo** (richiesta di Marco): ✦ e QR stanno nella barra
  in alto accanto a «TMS».
- **Dati incorporati** (richiesta di Marco: «elimina i miei dati»). `src/dati/03-seed.js` conteneva ancora lo storico
  personale dell'autore; ora è il profilo dimostrativo «Atleta Template», generato da
  `tools/genera-seed-incorporato.js` e controllato da `npm run verifica`. Il profilo creato su una cartella vuota è
  «Atleta Template». La cronologia git e gli installer precedenti non cambiano.
- Lasciati come sono, per scelta di Marco: avvisi e conferme di sistema; l'app del telefono (in vista di un APK).

**Test**: suite jsdom 665 verifiche (82 nuove: scenari T7, T8, T9), lint e `npm run verifica` puliti. Collaudo
sull'app Electron vera con `tools/collaudo-electron.js` (12 controlli: ponte dati, cestino, chiusura immediata);
è lui che ha trovato il difetto dell'eliminazione del profilo aperto. Collaudo a video con `tools/anteprima.html`.
**Approvato da**: Marco («hai piena autonomia decisionale», poi «pubblichiamo» — 2026-11-11)

---

### 2026-09-29 — TMS v1.1.15: ragnatela a distribuzione, record in zavorra, catalogo del coach nella scheda cliente

**Tipo**: cambio di metrica (ragnatela) + correzione di due bug + feature
**File coinvolti**: `src/app/01-costanti.js` (`RIF_QUOTA`, `distribuzione`, `vociDistribuzione`) ·
`src/app/02-calcoli.js` (`pesoMostrato`) · `src/app/06-allenamento.js` (Bilanciamento, avviso record) ·
`src/app/08-progressi.js` (ragnatela, barre col cardio, `progSetGet`/`progSetSet` senza cache, record) ·
`src/app/13-report.js` · `src/app/15-scambio.js` (catalogo nel file) · `docs/app/index.html` + `sw.js`
(PWA 2.5 e 2.6) · `src/app/00-i18n.js` · guide IT/EN e guida-AI · `tests/test-app.js`

**Descrizione**:
- **Ragnatela «Equilibrio» = distribuzione, non quantità** (Marco: «è un discorso di forma e proporzione»).
  Nelle tre ragnatele (⚖ Bilanciamento, Progressi, Report) ogni asse è la quota % del gruppo sul lavoro coi
  pesi, con la percentuale sull'etichetta. Settimana leggera e pesante distribuite allo stesso modo → stesso
  disegno. Fascia verde `RIF_QUOTA`: 10°–90° percentile della quota nelle schede equilibrate, simmetrica
  perché le quote fanno cento. Le quantità restano nell'elenco del Bilanciamento e nelle barre «Serie per
  gruppo» (fasce assolute `RIF_GRUPPO`). Il Cardio esce dalla ragnatela (cambierebbe la quota di tutti) e
  torna nelle barre, min÷10 col riscaldamento.
- **Meta-analisi ripristinata.** Le 932 pagine dell'8/9 erano rimaste nella cartella temporanea di sessione e
  sono andate perse. Riscaricate in `Doc/meta-analisi/` (fuori dal repo) con script e README: 61 schede
  equilibrate su ~930, spinta/trazione mediana 1,00, fasce assolute entro mezzo punto dalle precedenti.
- **Record in zavorra** (bug). La colonna 1RM mostrava la zavorra ma la card dei Record il totale (86,4 kg
  invece di 12, e un altro evento perché classificato sul totale), il grafico di progressione mescolava «1RM
  27,6» e «Peso max 77,8», e l'avviso 🎉 Nuovo record scattava prendendo peso corporeo. Ora `pesoMostrato`
  (il peso scritto) governa tutti i kg mostrati; record = zavorra massima, a parità più ripetizioni, e per
  il corpo libero conta anche lo 0. Bilancieri invariati.
- **Filtro di Progressi per profilo** (bug). Su disco si salvava, ma una copia in memoria non si azzerava
  cambiando profilo: ogni cliente vedeva il filtro dell'ultimo aperto. Ora si legge sempre dal profilo attivo.
- **Scheda cliente: esercizi dal catalogo del coach.** Esportando una scheda modificabile il file porta il
  catalogo (nome + gruppo dei soli esercizi da pesi, 746 voci, +38 KB). Nell'app del telefono (2.5) il nome di
  un esercizio aggiunto si sceglie da quell'elenco e un nome sconosciuto viene rifiutato; si salva il nome
  esatto, che è la chiave dei dati. Senza catalogo (file vecchi) resta il testo libero.
- **Rientro: il cliente sceglie dove salvarlo** (app del telefono 2.6): condividi, scegli la cartella, Download
  — solo le strade che quel dispositivo supporta.

**Test**: 583 OK (da 549), `npm run verifica` OK. **Verifica in app**: ragnatela con i dati veri; menu del
rientro e ricerca sul catalogo su schermo da telefono.
**Approvato da**: Marco (2026-09-29)

---

### 2026-09-14 — TMS v1.1.14: ricerca in inglese, editor esercizi rifatto, quota corpo per i leg raise

**Tipo**: feature + correzione di un bug di perdita dati + estensione di metrica
**File coinvolti**: `src/app/12-esercizi.js` (`exMatch` + `SIN_RICERCA`, `exEdit` riscritto) ·
`src/app/01-costanti.js` (`CORPO_LIBERO_PARZIALE`, `quotaCorpo`) · `src/app/02-calcoli.js`
(`corpoNelCarico`, `caricoEff`, `rmMostrato`) · `src/app/06-allenamento.js` (pillola 🧍) ·
`src/pagina/02-stili.css` (chip dei muscoli, errore inline) · `src/app/00-i18n.js` · guide IT/EN e
guida-AI · `tests/test-app.js`

**Descrizione**:
- **Ricerca esercizi anche per nome inglese.** `exMatch` cerca pure nel nome inglese originale del
  catalogo (mappa `ESEN`); i risultati restano nella lingua dell'interfaccia. Serviva anche una piccola
  tabella di sinonimi (`SIN_RICERCA`) per gli aggettivi da palestra in cui le due lingue divergono:
  senza, «flat bench» non arrivava alla panca piana, che il catalogo chiama «Barbell Bench Press -
  Medium Grip». Il sinonimo si prova solo quando la parola non si trova così com'è: le ricerche
  italiane non si allargano (test: «panca piana bilanciere» resta sui suoi 3 risultati).
- **Editor esercizio rifatto** (sei richieste di Marco):
  1. **Il salvataggio aggiorna invece di sostituire.** Bug pre-esistente: aprire un esercizio del
     catalogo in «Modifica» e premere Salva senza toccare nulla cancellava sette campi che il
     form non mostra (muscoli primari e secondari, istruzioni, livello, attrezzatura, categoria, id).
     Verificato in jsdom sulla panca piana: da {Pettorali:1, Spalle:0.5, Braccia:0.5} a {Pettorali:1}.
     Dalla v1.1.13 i muscoli governano il conteggio del volume, quindi un salvataggio bastava a far
     sparire un esercizio da Spinta·Trazione in silenzio.
  2. **Muscoli a chip** sui 17 nomi del catalogo, tre stati (primario → secondario → nessuno);
     serve almeno un primario, altrimenti non salva e lo dice nel modulo. `target` è derivato.
  3. **Tipo da elenco** (Multi-articolare, Isolamento, Stretching, Pliometria, Cardio, Accessorio).
  4. **Fattore TL fra 0 e 2**. 5. **Sottocategoria** con le esistenti proposte mentre si digita.
  6. **⧉ Duplica**: editor in modalità nuovo su una copia integrale, nome «… (copia)»,
     originale intatto. Elimina chiede conferma in stile app. Esercizi creati dall'app: `custom:true`.
- **Leg raise: quota parziale del peso corporeo.** `quotaCorpo(nome)`: 1 per trazioni e dip, 0 per
  il resto, e per i leg raise la massa delle due gambe secondo le tabelle di segmentazione di
  de Leva (1996): **0,40 uomo / 0,42 donna**, letto dal profilo. Non è metà corpo — Marco lo
  proponeva — è meno. A **ginocchia piegate 0,25**: stessa massa, leva a circa il 60%, e il modello
  ragiona in kg. Classificazione fatta leggendo le istruzioni, non il nome (il «Sollevamento
  ginocchia/anche alle parallele» è a gambe tese; i tre «Leg pull-in» a ginocchia piegate).
  Dragon Flag fuori. Pillola nella scheda: «🧍 +28 kg (40%)». Approssimazione dichiarata.
- Dati (fuori dal repo, dentro l'installer): riempiti `muscoli_primari`/`muscoli_secondari` sui 10
  esercizi CUSTOM che ne erano privi, dal campo `target` già scritto in prosa. Ora 883/883.

**Test**: 549 OK (da 512), `npm run verifica` OK. Nuovi: ricerca EN e non-regressione IT; editor
(Salva senza modifiche non perde campi, validazioni, chip, duplica, conferma eliminazione); quote
per sesso e per gesto, carico, 1RM, TL, pillola, esistenza dei nomi a catalogo.
**Verifica in app**: editor controllato a video in chiaro e in notte.
**Approvato da**: Marco (2026-09-14)

---

### 2026-09-08 — TMS v1.1.13: volume indiretto, fasce tarate su schede pubblicate, riordino a trascinamento

**Tipo**: correzione di metrica (il conteggio del volume era distorto) + feature + rifiniture d'uso
**File coinvolti**: `src/app/01-costanti.js` (`MUSCOLO_GRUPPO`, `quoteGruppi`, `direzioneOf`,
`RIF_GRUPPO`) · `src/app/06-allenamento.js` (bilanciamento, `spostaRiga`/`abilitaRiordino`, cella
riscaldamento) · `src/app/08-progressi.js` (`radarChart` con fasce per asse, `schedeAggr`,
`progSetGet`/`progSetSet`) · `src/app/13-report.js` · `src/pagina/02-stili.css` (palette notte,
manici, zona utile nelle barre) · `src/app/00-i18n.js` · guide IT/EN e guida-AI ·
`tests/test-app.js` · dati: `database/CUSTOM_*.json` + `TMS_Dati/esercizi.json`

**Descrizione**:
- **Il volume conta anche il lavoro indiretto.** Ogni serie vale piena sui gruppi dei
  `muscoli_primari` dell'esercizio e **mezza** su quelli dei `muscoli_secondari` (`quoteGruppi()`,
  con i 17 nomi di muscolo del catalogo mappati sui 6 gruppi dei pesi). Prima la panca contava
  100% Pettorali e nulla su spalle e braccia, che lavorano a ogni serie: una scheda di spinte e
  tirate sembrava scoprire le braccia. Un muscolo presente in entrambe le liste vale 1, non 1,5.
  Conseguenza voluta: i totali di gruppo **non sommano** alle serie della scheda — per quello c'è
  la riga «serie in scheda».
- **Fasce di riferimento per gruppo, tarate sui dati.** La zona utile non è più unica: Braccia e
  Gambe ne chiedono di più perché raccolgono più muscoli e tutto l'indiretto. I valori vengono da
  ~930 schede pubblicate (strengthlog, muscleandstrength): 308 con tabelle leggibili → 109
  settimane intere con ≥85% degli esercizi riconosciuti → **60 equilibrate** secondo un criterio
  **esterno** (linee guida sulla spalla: spinta/trazione fra 1:1 e 1:2). Il filtro è decisivo:
  sulle scartate la mediana spinta/trazione è 1,50 col 90° percentile a 3,50 — senza, si tarerebbe
  l'app sulla scheda media di internet. Sulle 60 tenute è 1,00. Fasce = 25° e 90° percentile.
  Le stime a occhio precedenti sbagliavano soprattutto su Spalle e Braccia, troppo strette:
  segnalavano come eccessivo ciò che è normale.
- **Spinta · Trazione** sotto l'elenco del Bilanciamento, con verdetto in chiaro. Contano **solo i
  multiarticolari**: un curl è flessione del gomito e le alzate laterali non sono una spinta, e
  come isolamenti sporcavano il rapporto. Soglie asimmetriche (0,8 / 0,6) perché le linee guida
  raccomandano semmai di tirare più di quanto si spinge.
- **Progressi e Report allineati**: stesso conteggio (`schedeAggr` usa `quoteGruppi`, col ritorno
  al macro salvato se l'esercizio non è più a catalogo) e stesse fasce. Il TL per gruppo resta
  attribuito al solo macro dello storico: è un'altra metrica. Via le soglie fisse 10/20 dal
  grafico a barre — la barra diventa rossa quando quel gruppo esce dalla propria fascia.
- **Progressi ricorda il Training Set scelto** (`dati_utente.progSet`, in corpo.json); se il set
  salvato non esiste più si torna da soli a «Tutto il percorso».
- **Riordino per trascinamento** di esercizi e riscaldamenti, dal manico ⠿ a sinistra del nome
  (solo dal manico: trascinando da tutta la riga non si potrebbe più selezionare il testo di una
  nota). Portare una riga sotto un altro giorno le cambia anche il giorno. L'aritmetica sta in
  `spostaRiga()`, pura apposta: il gesto non è riproducibile in jsdom, gli scarti di indice sì.
- **Riscaldamento**: il ▶ del video accanto al nome invece che sulla riga sotto.
- **Modalità notte meno accesa.** Misurato sul DOM: oltre mille elementi con colore molto saturo e
  chiaro, di cui **305 bordi oro pieni** (`.cell-in` usava `--gold-2`: uno per ogni campo della
  scheda). Ora bordo neutro con l'oro al passaggio del mouse, palette notte desaturata, via l'alone
  dietro al titolo, pillole delle fasce più tenui, nuovo token `--warn` al posto dell'esadecimale
  fisso `#c9961f` (in chiaro nulla cambia). Elementi vividi: oltre mille → 296.
- **Catalogo**: riempiti `muscoli_primari`/`muscoli_secondari` sui 10 esercizi CUSTOM che ne erano
  privi (contavano solo sul loro macro e non entravano mai in Spinta/Trazione). I valori vengono
  dal campo `target` già scritto in prosa, tradotto nel vocabolario chiuso; dove taceva si è
  seguita la convenzione del catalogo. Ora 883/883 hanno i muscoli. I 272 esercizi con primari ma
  senza secondari **non** sono stati toccati: vengono da free-exercise-db, dove il campo è vuoto
  all'origine e per gli isolamenti è spesso corretto che lo sia.

**Test**: 512 OK (da 495), `npm run verifica` OK. Nuovi: quote piene/dimezzate e muscolo in
entrambe le liste, isolamenti fuori da Spinta/Trazione, fasce diverse per gruppo, Core mai
segnalato come scarso, `spostaRiga` (in fondo, in cima, cambio giorno, indice fuori portata),
presenza dei manici e assenza delle frecce, radar di Progressi con la fascia e senza le soglie
fisse, memoria del filtro Training Set col ritorno a «Tutto il percorso».
**Verifica in app**: modale ⚖ Bilanciamento e schermata Pesi generati dall'app vera e ispezionati
in chiaro e in notte (due difetti di impaginazione trovati e corretti così: la riga Spinta·Trazione
finiva nella colonna da 42 px con barra alta 9, e «serie in scheda» veniva troncato).
**Approvato da**: Marco (2026-09-08)

---

### 2026-09-08 — TMS v1.1.12: eliminazione per settimana, conferme in stile app, ⚖ Bilanciamento

**Tipo**: feature + correzioni d'uso (sette richieste di Marco arrivate a raffica nella stessa
sessione, più la correzione di riferimenti obsoleti nelle guide)
**File coinvolti**: `electron/main.js` (finestra iniziale) · `src/app/04-modal.js`
(`chiediConferma`/`avvisa`) · `src/app/06-allenamento.js` (eliminaScheda, ⚖ Bilanciamento, cella
esercizio, via le frecce) · `src/app/07-storico.js` · `src/app/10-storico-corpo.js`
(`eliminaMisura`) · `src/app/12-esercizi.js` (preferiti nella ricerca) · `src/pagina/02-stili.css`
(`.btn--del`, `.ex-sub-row`, griglia del bilanciamento) · `src/app/00-i18n.js` · guide IT/EN e
guida-AI · `tests/test-app.js`
**Descrizione**:
- **Eliminazione per settimana**: nello Storico ogni settimana ha un **cestino bianco su rosso**
  nella sua barra; lo stesso su ogni rilevazione delle Misure. Si può togliere qualunque
  registrazione, anche una in mezzo allo storico. Sostituisce «↶ Annulla ultimo», che agiva solo
  sull'ultima scheda salvata.
- **Conferme in stile app**: `chiediConferma()` e `avvisa()` al posto di `confirm()`/`alert()` di
  sistema, che arrivavano come finestre grigie di Windows. Il fuoco parte da **Annulla**: un Invio
  distratto non cancella nulla. Nota per chi sviluppa: `confirm()` è sincrono, questi no — il
  seguito va dentro la callback.
- **⚖ Bilanciamento** (a sinistra di ▦ Colonne): radar delle serie per gruppo muscolare della
  scheda **in costruzione**, con l'elenco in chiaro a colonne fisse e il totale. **Cardio escluso**
  per scelta di Marco: i minuti convertiti in serie equivalenti gonfierebbero un asse che non
  riguarda il lavoro coi pesi.
- **Preferiti in cima anche nella ricerca** del selettore esercizi: premendo Invio si sceglie
  quello che si usa davvero.
- **Finestra iniziale** adattata allo schermo (fino a 1560×980, con minimo garantito): a 1280 i
  pulsanti fissi Guida e Segnala finivano sopra la scheda.
- **Cella esercizio reimpaginata** (`.ex-sub-row`): la riga sotto il nome spezzava «+65,8» da
  «kg». Tolte le frecce ▲▼ di riordino, che l'affollavano; il peso corporeo si mostra senza
  decimali.
- **Guide**: corretti i riferimenti a comandi non più esistenti e aggiunte le novità. Regola
  fissata con Marco: le guide descrivono **solo lo stato attuale** dell'app, mai cosa è cambiato.
**Test**: `npm test` <b>486/486</b> (+14: eliminazione per settimana e per misura con conferma a
modale, bilanciamento con cardio escluso, preferiti primi nella ricerca, assenza delle frecce).
`npm run verifica` OK. Verificato a schermo su dati reali.
**Nota**: verificato che `＋set` e `＋ Esercizio` inserivano già nel punto giusto (test aggiunti a
garanzia); nessuna correzione necessaria.
**Approvato da**: Marco (richieste puntuali; rilascio su «pubblichiamo»).

### 2026-09-08 — TMS v1.1.11: segnalazioni bug/idee, taccuino dell'autore, 1RM come zavorra

**Tipo**: feature + correzione (richieste di Marco: «inseriamo un sistema di report bug come è
stato fatto per Movienaitor», poi il disegno a due modalità — utenti verso GitHub/Instagram,
autore con un taccuino dentro la cartella dell'app; e prima ancora: il 1RM degli esercizi a corpo
libero mostrato come zavorra, «non come calcolo ma come informazione visiva»)
**File coinvolti**: nuovo `src/app/15b-segnalazioni.js` (+ `src/manifest.json`) ·
`src/pagina/03-corpo.html` (pulsante 🐞) · `src/app/17-init.js` (aggancio + gesto del taccuino) ·
`electron/main.js` (link esterni al browser di sistema) · `src/app/02-calcoli.js` (`rmMostrato`) ·
`src/app/06-allenamento.js`, `07-storico.js`, `08-progressi.js` (punti di visualizzazione) ·
`src/app/00-i18n.js` · guide IT/EN (nuova §13b) e guida-AI · `tests/test-app.js` · `.gitignore`
**Descrizione**:
- **🐞 Segnala** (in basso a sinistra, speculare al 📕 Guida): modulo per bug e idee con tipo,
  racconto e gravità. Il valore è la **scheda tecnica allegata in automatico** — versione,
  modalità dati, sistema, tab aperto e gli **ultimi errori interni**: senza, una segnalazione
  resta un «non funziona» non diagnosticabile. Il testo completo è **visibile e modificabile
  prima dell'invio** e nessuna chiamata di rete parte dall'app. Due canali paritari (GitHub con
  issue precompilata, Instagram col testo già copiato negli appunti) più copia e salvataggio su
  file. L'indirizzo della issue viene accorciato sotto i 6000 caratteri: oltre, alcuni browser
  troncano in silenzio.
- **Taccuino dell'autore** (5 click sul ✦ del titolo; gesto gemello del log errori, che sta sulla
  versione nel footer): due elenchi separati — le note scritte al volo, salvate in
  `TMS_Dati/taccuino.json` e quindi funzionanti **offline**, e le **issue aperte del repo**, lette
  da GitHub solo su richiesta e in **sola lettura**. Lo stato si cambia su GitHub: un elenco che
  rispecchia e basta non può divergere dalla realtà. L'ultima lettura resta salvata, così la lista
  si vede anche senza rete; da ogni nota si apre la issue già compilata.
- **1RM degli esercizi a corpo libero come zavorra**: la colonna mostra quanto ci si potrebbe
  appendere per una singola ripetizione invece del carico totale. È una trasformazione di sola
  **presentazione** (`rmMostrato`): `sRM()` continua a restituire il massimale del carico reale.
  La **%1RM resta sul carico totale**, altrimenti la fascia di allenamento risulterebbe sbagliata.
- **Difetto preesistente corretto**: `electron/main.js` non aveva `setWindowOpenHandler`, quindi i
  link esterni già presenti (GitHub, Instagram, YouTube del pannello QR) aprivano una **finestra
  Electron spoglia**, senza barra indirizzi né pulsante indietro. Ora vanno al browser di sistema.
- `PROVA_APP.bat` (lanciatore locale) tolto dal repo pubblico e messo in `.gitignore`.
**Test**: `npm test` <b>472/472</b> (+18 dalla v1.1.10: scheda tecnica e accorciamento della issue,
taccuino con salvataggio su disco, lettura GitHub simulata, scarto delle pull request, rifiuto 403
segnalato invece che silenzioso). `npm run verifica` OK. Provato nell'app vera col gesto reale.
**Approvato da**: Marco (disegno delle due modalità deciso da lui; rilascio su «pubblichiamo»).

### 2026-09-07 — TMS v1.1.10: trazioni e dip col peso del corpo nel carico

**Tipo**: feature + correzione di un difetto di misura (richiesta di Marco: «vorrei che tutti gli
esercizi a corpo libero prendessero il peso salvato in Corpo e nella colonna Peso venisse sommato
per dare il totale… per adesso fallo per trazioni e dip»; poi, su sua indicazione, cernita per
tenere solo gli esercizi al 100% del peso corporeo)
**File coinvolti**: `src/app/01-costanti.js` (costante `CORPO_LIBERO`, 16 voci + `isCorpoLibero`) ·
`src/app/02-calcoli.js` (`pesoCorpoScheda`, `caricoEff`; `sRM`/`sPct`/`sTL` usano il carico
effettivo) · `src/app/06-allenamento.js` (etichetta 🧍 sulla riga, suggerimento sul campo Peso,
rilevamento PR) · `src/app/08-progressi.js` (record, tonnellaggio, progressione, plateau) ·
guide IT/EN e guida-AI · `tests/test-app.js`
**Descrizione**: negli esercizi a corpo libero la colonna Peso vale come **zavorra** (0 = a corpo
libero) e l'app somma il **peso corporeo** per 1RM, %1RM, TL, record, tonnellaggio e primati.
Prima una serie di trazioni pulite produceva **TL zero**, cioè risultava «non allenamento».
Per le righe dello Storico si usa il peso corporeo **dell'epoca** (misura della stessa settimana,
altrimenti la più vicina precedente, poi l'ultima nota, infine l'anagrafica): un massimale di due
anni fa va valutato col corpo di allora. Nello storico resta salvata la **sola zavorra**: il corpo
si somma al volo, come ogni valore derivato. L'elenco è **esplicito** e non una regola sul nome —
nei dati reali esisteva già «Pull-up corda al cavo basso» (esercizio al cavo) che una regex
avrebbe falsato. Cernita su tutti i 111 esercizi a peso corporeo del catalogo: dentro solo i
**16 al 100%** (11 trazioni da appeso, 4 dip, salita alla corda); fuori cavo/macchina, assistiti,
carichi parziali (piegamenti ~65%, dip alla panca ~50%, squat ~70%) e chi sta appeso ma solleva le
sole gambe. Sulla riga compare l'etichetta con quanto corpo viene sommato: con «Peso 0» e un TL
alto, senza spiegazione, sembrerebbe un difetto.
**Impatto sui dati esistenti**: i valori derivati si ricalcolano, quindi i numeri passati cambiano
per questi esercizi — sui dati di Marco 25 righe su 896 (2,8%), record TRAZIONI **20 → 86,4 kg**,
TL e ACWR in leggero aumento nelle settimane con trazioni.
**Test**: `npm test` <b>448/448</b> (+20 dalla v1.1.9: riconoscimento ed esclusioni, carico
effettivo, peso dell'epoca, TL non più nullo, etichetta in scheda, e un controllo che tutti e 16 i
nomi esistano nel catalogo — un refuso renderebbe la regola muta). `npm run verifica` OK.
Verificato in app: record e TL aggiornati, nessun errore nel renderer.
**Approvato da**: Marco (elenco confermato voce per voce prima del commit; rilascio su «pubblica»).

### 2026-08-19 — TMS v1.1.9: estetica desktop più morbida, backup con foto, colonne scegliibili

**Tipo**: estetica + feature (richiesta esplicita di Marco: ispirarsi a Movienaitor per forme
più morbide senza toccare i colori né la funzione; poi tre miglioramenti aggiuntivi da lui
selezionati tra le proposte fatte durante il restyle — cardio nel carico rimandato a sua scelta)
**File coinvolti**: `src/pagina/02-stili.css` (sistema di token per raggi/superfici/ombre) ·
stili inline in vari `src/app/*.js` (foto, video, report, profilo, backup, QR) · `src/app/06-
allenamento.js` (▦ Colonne) · `src/app/14-backup.js` (backup completo con foto) · `src/app/13b-
profilo.js` (bottone + avviso backup) · `src/app/08-progressi.js` (stati vuoti) · `docs/app/
index.html`+`sw.js` (stesso stile sul telefono, CVER 2.4, cache v13) · `src/app/00-i18n.js` ·
guide (IT/EN + guida-AI) · `CLAUDE.md` (corretta nota .FIT non aggiornata) · `tests/test-app.js`
**Descrizione**:
- **Estetica**: gli angoli erano numeri sparsi decisi caso per caso (3-13px): ora una scala a
  gradini (`--r-xs/sm/md/lg/pill`), superfici con sfumatura verticale appena percettibile al
  posto della tinta piatta, ombre più ampie e diffuse, transizioni morbide. Colori invariati
  (pergamena/ember, giorno e notte). In stampa le superfici tornano piatte: il PDF non cambia.
  Stessa scala applicata anche alla PWA, che prima non aveva ombre.
- **Backup completo (con foto)**: il backup normale portava solo i riferimenti alle foto
  progressi, non le immagini — ripristinandolo su un altro PC mancavano. Il nuovo bottone le
  incorpora come data-URI e le riscrive al ripristino (byte-identiche, verificato nei test).
- **▦ Colonne** nella scheda Pesi: nasconde Note/Rest/1RM+%1RM/TL/Δ TL set, solo visivo,
  preferenza salvata per profilo.
- **Accessibilità**: `:focus-visible` — prima la navigazione da tastiera non si vedeva.
- **Stati vuoti** (scheda Pesi vuota, Progressi senza dati) con icona e pulsante dell'azione
  successiva al posto della riga in corsivo.
**Test**: `npm test` <b>428/428</b> (+8 dalla v1.1.8: colonne, backup con foto andata/ritorno,
stati vuoti). `npm run verifica` OK. Verificato a schermo su tutti i tab, tema notte e telefono.
**Approvato da**: Marco (implementazione su ramo separato con via di fuga a v1.1.8; rilascio
v1.1.9 su comando esplicito «pubblica»).

### 2026-08-18 — TMS v1.1.8: fix completamento giornata e timer di recupero (app telefono)

**Tipo**: bugfix (tre difetti segnalati da Marco sull'app del telefono dopo v1.1.7)
**File coinvolti**: `docs/app/index.html`+`sw.js` (CVER 2.3, cache v12) · `src/app/15-scambio.js`
· `tests/test-app.js`
**Descrizione**:
1. La casella «Giorno completato» (modalità senza Session-RPE) non si toglieva più una volta
   spuntata — restava segnata per sempre.
2. Modificare un esercizio (es. aumentare le serie) marcava il giorno come completato da solo.
   **Causa comune**: la spunta ✔ del giorno si basava su `TOCCATI` (insieme dei campi toccati,
   che cresce e non si svuota mai). Sostituita con `giornoCompletato(gi)`: il giorno risulta
   completato SOLO con un gesto esplicito di fine seduta (la casella, oppure fatica+durata in
   modalità RPE). Il file di rientro era già corretto: nessun cambiamento ai dati verso il coach.
3. Il **timer di recupero** poteva sparire dopo un giro coach→cliente→coach: l'import del
   rientro ricostruiva la scheda con `rest:''`, azzerando i tempi di riposo (il bottone ⏱
   compare solo se `rest` è impostato). Fix a due lati: il telefono ora riporta `rest` nel
   rientro; il PC lo conserva all'import (usa quello del rientro se presente, altrimenti quello
   della scheda attuale abbinando giorno+esercizio — copre anche i rientri di app già in giro).
**Test**: `npm test` <b>415/415</b> (+9 dalla v1.1.7: regressione completamento giorno, casella
senza RPE spunta/despunta, `rest` nel rientro, conservazione `rest` all'import nei due casi).
`npm run verifica` OK. Verificato dal vivo: modifica esercizio → giorno NON completato;
spunta→despunta funziona; timer ⏱ riparte a 1:30.
**Approvato da**: Marco (implementazione e rilascio v1.1.8 su comando esplicito).

### 2026-08-17 — TMS v1.1.7: app telefono senza sotto-menù, tasto indietro nativo, foto progressi

**Tipo**: feature (richieste esplicite di Marco: eliminare la vista a schermo pieno introdotta in
v2.0 — «troppi click, voglio tutto visibile insieme»; il tasto indietro del telefono deve navigare
dentro l'app invece di chiuderla; aggiungere una sezione foto progressi a tre riquadri
fronte/lato/retro che confluisca nel tab Corpo del TMS; nascondere RPE/durata quando il coach non
usa il Session-RPE)
**File coinvolti**: `docs/app/index.html`+`sw.js` (rimossa la vista a schermo pieno — via
`apriEx/chiudiEx/exNav/#exnav`; nuova navigazione a cronologia `navEntra/navIndietro/risali` +
`popstate`; sezione `#foto` con tre riquadri, `fotoRidimensiona`/`fotoAggiungi`/`fotoSalva`
(IndexedDB); casella «Giorno completato» quando `rpe:false`; CVER 2.2, cache v11) ·
`src/app/15-scambio.js` (`costruisciSchedaJSON` porta `rpe:useRpeActive()`;
`importaFotoRientro` decodifica le foto del rientro in file veri + metadati DOC.foto) ·
`src/app/09b-corpo-foto.js` (fix: `FOTO_VISTE` usava anteriore/laterale/posteriore mentre i tag
reali sono fronte/lato/retro — l'ordinamento delle foto non combaciava mai; ora riconosce anche i
sinonimi lunghi) · `src/pagina/02-stili.css` (scrollbar in tinta col tema, giorno e notte) ·
`src/app/00-i18n.js` · guide `13a-guida.js` (IT/EN) e `13c-guida-ai.js` (§8) + `docs/guida-ai.md`
rigenerata · `tests/test-app.js`
**Descrizione**: la vista "a schermo pieno" per esercizio (v2.0) viene **rimossa** — era pensata
per essere comoda ma in palestra costava troppi tocchi; ora <b>tutti i campi di tutti gli
esercizi</b> sono sempre visibili nella lista. Il <b>tasto indietro del telefono</b> ora risale un
livello alla volta dentro l'app (video/QR → riepilogo → giorno → lista giorni → menu; solo dal
menu l'app si chiude), invece di uscire subito. Nuova sezione <b>📸 Foto progressi</b>: tre
riquadri fronte/lato/retro, tocco → fotocamera o galleria, scatto <b>rimpicciolito</b> (lato lungo
1280px JPEG, orientamento EXIF rispettato) e incorporato nel rientro; il TMS le scrive come file
veri in `TMS_Dati/<profilo>/foto/` con gli stessi metadati di quelle aggiunte a mano, quindi
Riproduzione e Confronto le leggono senza distinzione. Se il profilo non usa il Session-RPE, la
fase Fine mostra solo una casella <b>«Giorno completato»</b> invece di fatica/durata (l'export ora
porta il campo `rpe`). Corretto anche un difetto latente: l'ordinamento delle foto sul PC
confrontava tag inesistenti (anteriore/laterale/posteriore) con quelli davvero usati
(fronte/lato/retro) e non funzionava mai.
**Test**: `npm test` <b>406/406</b> (18 nuove verifiche: campi tutti visibili senza click, tasto
indietro su tre livelli, tre riquadri foto con anteprima/conteggio/rientro, flag rpe nell'export,
giorni «completati» senza sedute inventate, import foto in file+metadati, ordine viste corretto).
`npm run verifica` OK. Verificato dal vivo con screenshot: sezione foto, casella giorno
completato, campi aperti.
**Approvato da**: Marco (implementazione e rilascio v1.1.7 su comando esplicito).

### 2026-08-15 — TMS v1.1.6: massimali sempre completi, riscaldamento con video+cardio a tempo, radar Volume/Equilibrio

**Tipo**: feature (richieste esplicite di Marco: i record personali devono restare gli stessi
qualunque Training Set sia filtrato; il riscaldamento deve poter includere video e cardio di
base misurato a minuti; il cardio del riscaldamento deve contare nel radar Volume/Equilibrio
SENZA toccare le metriche di carico/rischio)
**File coinvolti**: `src/app/08-progressi.js` (`realMax` senza filtro per le card record, pill
«su tutto il percorso», `riscEquivSets`) · `src/app/06-allenamento.js` (picker riscaldamento
esteso a `isStretching||isCardio`, colonna Min, video ▶, salvataggio `storico_risc` al «Salva
nello Storico») · `src/app/03-persistenza.js` + `src/app/14-backup.js` (nuovo contenitore
`storico_risc` in tutti i punti di lettura/scrittura/backup del profilo, come `storico_rpe`) ·
`src/app/13-report.js` (radar del Report aggiornato) · `src/app/15-scambio.js` (campo `min`
nell'export del riscaldamento) · `docs/app/index.html`+`sw.js` (PWA: cardio a minuti nel
riscaldamento, CVER 2.1/cache v10) · `src/app/00-i18n.js` · guide `13a-guida.js` (IT/EN) e
`13c-guida-ai.js` (§4, §5) + `docs/guida-ai.md` rigenerata · `tests/test-app.js`
**Descrizione**: le card <b>«Record personali · carico massimo»</b> in 📈 Progressi non seguono
più il selettore «Dati da analizzare» — un massimale resta il massimale di tutto il percorso,
con una pill «su tutto il percorso» quando un filtro è attivo, per chiarezza. Il <b>🔥
Riscaldamento</b> ora offre, oltre allo stretching, gli esercizi <b>cardio di base</b> del
catalogo (corsa/camminata su tapis roulant, cyclette, ellittica, vogatore, salto della corda…);
per quelle righe serie/ripetizioni lasciano il posto ai soli <b>minuti</b>, e un ▶ apre il video
se disponibile — arriva fino all'app del telefono (che mostra «8 min» invece di «serie×rip» per
il cardio). Al <b>💾 Salva nello Storico</b> i minuti di cardio del riscaldamento della
settimana vengono salvati in un contenitore <b>separato</b> (`storico_risc`) che alimenta
<b>solo</b> l'asse Cardio del radar «Volume ed equilibrio» (min÷10, come il tab 🏃 Cardio):
verificato che TL, ACWR, monotonia e sRPE restano <b>invariati</b> aggiungendo minuti di
riscaldamento, per costruzione (i calcoli di carico non leggono quel contenitore). Rispetta il
filtro Training Set; persistenza completa (profilo + backup).
**Test**: `npm test` <b>388/388</b> (14 nuove verifiche: massimali non filtrati, picker con
stretching+cardio, cardio a soli minuti, video nel riscaldamento, export/PWA col campo min,
contributo al radar che rispetta il filtro set, e la garanzia esplicita che TL/sRPE non cambiano).
`npm run verifica` OK. Verificato dal vivo sulla PWA (cardio coi minuti + video).
**Approvato da**: Marco (implementazione e rilascio v1.1.6 su comando esplicito).

### 2026-08-15 — TMS v1.1.5: revisione critica design/estetica desktop — imperfezioni, ridondanze, coerenza

**Tipo**: pulizia estetica (richiesta esplicita di Marco: analisi critica del design dell'app PC,
correggere imperfezioni/ridondanze SENZA toccare funzionalità, mantenendo l'estetica attuale)
**File coinvolti**: `src/pagina/02-stili.css` (fix sintassi, bordi badge, variabile `--topbar-h`,
CSS morto rimosso, `--danger-bd` per la modalità notte) · `src/pagina/03-corpo.html` (hero: style
inline → classe) · `src/app/05-grafici.js` e `src/app/11b-analisi.js` (etichette asse X che non
si sovrappongono più) · rimosso il glifo ▌ ridondante da 68 intestazioni `.sec` in 11 file
(`06-allenamento.js`, `06b-cardio.js`, `08-progressi.js`, `09-corpo.js`, `09b-corpo-foto.js`,
`10-storico-corpo.js`, `11-alimentazione.js`, `13-report.js`, `13a-guida.js`, `13b-profilo.js`,
`14-backup.js`) + testi allineati in `00-i18n.js`/`13c-guida-ai.js` · `tests/test-app.js` ·
`docs/img/*.png` rigenerati
**Descrizione**: analisi condotta guardando l'app realmente (screenshot Electron col profilo
template) e misurando il layout nel browser. <b>Difetti oggettivi</b>: (1) `.btn--danger` aveva
`border-color:#d9a)` — parentesi spuria, il browser scartava la dichiarazione e i bottoni
«pericolo» restavano col bordo neutro; (2) i badge fascia (Forza/Ipertrofia/Metabolico ecc.)
avevano bordi hex a 3 cifre sbagliati (es. `#e0a` = magenta acceso su un badge rosso) — ora la
tinta del testo, schiarita; (3) l'ultima etichetta dell'asse X nei grafici si disegnava sempre,
anche addosso alla precedente (es. «20/04/26» su «04/05/26») — stesso difetto corretto in due
punti (`lineChart` e la timeline di Analisi); (4) i tab sticky usavano `top:51px` fisso mentre la
topbar è alta 49px (70px sotto i 760px) → fino a 19px di tab nascosti sui telefoni — ora variabile
`--topbar-h`. <b>Ridondanza</b>: le intestazioni `.sec` disegnano già una barra arancione via CSS,
ma il testo iniziava anche col glifo «▌» → due barre a 16px di distanza (verificato campionando i
pixel dello screenshot); tolto ovunque tranne dove serve davvero (separatori di riga nelle
tabelle, dove la barra CSS non c'è). <b>CSS morto rimosso</b>: `.topbar__mark small` (elemento
inesistente), `.hero p` (l'hero non ha paragrafi), `.overlay__skip` (residuo della modalità
browser dismessa), `.pr-card::before` (duplicato di `.card::before`), due `@media` identici
uniti. <b>Coerenza</b>: hero allineato alla propria classe invece che a `style=` inline; etichetta
«Fase del piano:» ora condivide lo stile con le altre etichette di barra (`.bar__lab`); bordo
«pericolo» con valore dedicato per la modalità notte (altrimenti troppo acceso sul fondo scuro).
<b>Non toccato di proposito</b>: icone dei tab, colore del pulsante Riscaldamento, zebratura righe.
**Test**: `npm test` <b>370/370</b> (nuova verifica: nessun glifo doppio nelle intestazioni).
`npm run verifica` OK. Verificato in entrambi i temi (giorno/notte) e a 375px (mobile).
**Approvato da**: Marco (implementazione e rilascio v1.1.5 su comando esplicito).

### 2026-08-14 — TMS v1.1.4: app telefono v2.0 (seduta in fasi + riscaldamento + «ultima volta»); selettore Training Set nei Progressi

**Tipo**: feature (richiesta esplicita di Marco: ripensare la struttura dell'app cliente
mantenendo le funzioni, inserendo il riscaldamento; + patch temporanea alla confrontabilità del TL
tra Training Set con un selettore nei grafici)
**File coinvolti**: PWA `docs/app/index.html` (riscritta v2.0: giornata come SEDUTA in fasi
🔥/🏋/✅; lista esercizi compatta che si apre a schermo pieno sulla stessa riga — `.ex-row.open`,
`apriEx`/`chiudiEx`/`exNav`; «ultima volta» da `SCHEDA.ultima`; avanzamento + riepilogo pre-invio;
CVER 2.0) + `docs/app/sw.js` (cache v9) · desktop `src/app/15-scambio.js` (export di `riscaldamento`
e `ultima`; `collectRiscaldamentoVideos` per i video del riscaldamento) · `src/app/06-allenamento.js`
(campo `set` = Training Set attivo salvato in Storico e storico_rpe) · `src/app/08-progressi.js`
(selettore «Dati da analizzare»: filtro opzionale `sf` su schedeAggr/rpeByWeek/plateauList/realMax/
exerciseList/exProgression/prList — chiamanti esistenti invariati) · `src/app/00-i18n.js` (stringhe EN) ·
guide `src/app/13a-guida.js` (§10 IT/EN) e `src/app/13c-guida-ai.js` (§5, §8) + `docs/guida-ai.md` ·
`tests/test-app.js` · `01-costanti.js` + package.json ×2
**Descrizione**: la <b>PWA «TMS Scheda» è stata ripensata</b> mantenendo identiche import/export,
compilazione, RPE/durata, video, timer, bozza, aggiungi/modifica/elimina + ★, IT/EN, offline
(contratto dati e id dei campi invariati). Ogni giornata è ora una <b>seduta in tre fasi</b>: <b>🔥
Riscaldamento</b> (sola lettura coi video — NON torna nel rientro, puramente informativo), <b>🏋
Esercizi</b> (lista compatta; toccando una riga l'esercizio si apre <b>a schermo pieno</b> con
numeri grandi, video, timer e avanti/indietro) e <b>✅ Fine</b> (RPE e durata). Sotto ogni esercizio
compare <b>«l'ultima volta»</b> (ultima prestazione dallo Storico). Barra di avanzamento + spunte
✔ per giorno/esercizio; «Crea il file» apre prima un <b>riepilogo</b>. Il <b>riscaldamento del
Training Set</b> ora viaggia nell'export (coi video). Nel <b>tab Progressi</b> del PC un selettore
<b>«Dati da analizzare»</b> permette di guardare tutto il percorso o un singolo Training Set (patch
al limite noto della confrontabilità del TL tra schede diverse); prerequisito: ogni settimana salvata
porta ora il campo `set` (le settimane precedenti restano solo in «Tutto il percorso», con avviso).
**Test**: `npm test` <b>369/369</b> (27 nuove verifiche: export riscaldamento/ultima, fasi, sola
lettura del riscaldamento, apertura a schermo pieno + avanti/indietro, avanzamento, riepilogo, filtro
Progressi per Training Set). `npm run verifica` OK. Verificato dal vivo in anteprima (mobile 375×812).
**Approvato da**: Marco (implementazione e rilascio v1.1.4 su comando esplicito).

### 2026-08-14 — TMS v1.1.3: Riscaldamento per Training Set (tab Pesi), filtrato allo stretching

**Tipo**: feature (richiesta esplicita di Marco: una vista di riscaldamento per Training Set, con
gli esercizi scelti solo tra quelli di stretching, fuori da ogni calcolo) + fix estetico (allineamento
della barra Pesi)
**File coinvolti**: `src/app/06-allenamento.js` (vista `pesiView`, `riscaldaRows`, `renderRiscaldamento`,
`barSelettori`/`wireBarSelettori` condivisi, dati `DOC.scheda.riscaldamento` portati da
`switchTrainingSet`/`creaTrainingSet`/`eliminaTrainingSet`/`ensureSets`) · `src/app/12-esercizi.js`
(`isStretching(e)`, filtro applicato al selettore della scheda Pesi e a quello del riscaldamento) ·
`src/pagina/02-stili.css` (`.bar--bottom`) · `src/app/00-i18n.js` (stringhe EN) · guide
`src/app/13a-guida.js` (completa, IT ed EN) e `src/app/13c-guida-ai.js` (§4) + `docs/guida-ai.md`
rigenerata · `tests/test-app.js` · `src/app/01-costanti.js` + package.json ×2
**Descrizione**: nel tab <b>🏋 Pesi</b>, accanto al selettore Training Set, un nuovo <b>pulsante
arancione «🔥 Riscaldamento»</b> cambia vista e mostra, per il Training Set attivo, i riscaldamenti
<b>giorno per giorno</b> — i giorni sono ripresi da quelli già presenti nella scheda. Per ogni riga
si sceglie l'esercizio dal catalogo, ma il selettore è <b>filtrato ai soli esercizi di categoria
"stretching"</b> (123 nel catalogo standard); il selettore della scheda Pesi, di converso, ora
<b>esclude</b> lo stretching (oltre al cardio, già escluso) — le due liste non si mescolano più. Il
riscaldamento porta solo Esercizio/Serie/Ripetizioni/Note e <b>non entra mai in TL, Storico o alcun
calcolo</b> (vive in un array separato che nessun calcolo legge — garanzia verificata da test
dedicato). Ogni Training Set ha il proprio riscaldamento (viaggia con le copie profonde del set:
crea/cambia/elimina lo portano con sé); retro-compatibile (set precedenti senza riscaldamento →
vuoto). Il pulsante diventa <b>«◂ Scheda»</b> per tornare. Corretto anche un difetto di allineamento
nella barra Pesi: pulsanti e selettori "galleggiavano" ad altezze diverse — ora i bordi inferiori
sono allineati (nuova classe `.bar--bottom`, scoped alle barre Pesi).
**Test**: `npm test` **341/341** (nuove verifiche: apertura/chiusura vista, giorni ripresi dalla
scheda, selettore riscaldamento con SOLE 123 voci di stretching, selettore scheda che le esclude,
il riscaldamento non altera il TL, persistenza per Training Set, eliminazione riga). `npm run
verifica` OK (artefatti = sorgente). Collaudato da Marco con `PROVA_APP.bat` prima della release.
**Approvato da**: Marco (implementazione e rilascio v1.1.3 su comando esplicito).

### 2026-07-20 — TMS v1.1.2: Training Set — più schede alternative da scambiare al volo (tab Pesi)

**Tipo**: feature (richiesta esplicita di Marco: profili di scheda scambiabili, come i loadout nei
giochi di ruolo — es. una scheda per la palestra e una diversa per casa)
**File coinvolti**: `src/app/06-allenamento.js` (selettore Training Set nella barra Pesi;
`ensureSets`/`switchTrainingSet`/`creaTrainingSet`/`nuovoTrainingSetModal`/`rinominaTrainingSet`/
`eliminaTrainingSet`) · `src/app/00-i18n.js` (stringhe EN) · guide `src/app/13a-guida.js` (rapida
+ completa, IT ed EN) e `src/app/13c-guida-ai.js` (§4) + `docs/guida-ai.md` rigenerata ·
`tests/test-app.js` · `src/app/01-costanti.js` + package.json ×2
**Descrizione**: nel tab <b>🏋 Pesi</b>, accanto al selettore «Scheda» (settimanale/mensile), un
nuovo selettore <b>Training Set</b> permette di tenere più versioni alternative dell'intera scheda
Pesi (settimanale + mensile) e passare dall'una all'altra scegliendola dal menù — pensato per chi
si allena in contesti diversi (palestra/casa) con esercizi molto diversi. Il set su cui si stava
lavorando si <b>salva da solo</b> al cambio (nessuna perdita, nessun bottone da ricordare). Le
azioni sono <b>dentro il menù a tendina stesso</b> (gruppo «Azioni», compaiono solo aprendolo, su
richiesta di Marco): <b>➕ Nuovo Training Set…</b> chiede il nome e se partire da zero o copiare un
set esistente; <b>✎ Rinomina</b>; <b>🗑 Elimina</b> (solo se resta almeno un altro set). Architettura
pensata per l'integrità dei dati: il piano ATTIVO resta canonico in `DOC.scheda.settimanale/mensile`
(zero modifiche a report/scambio-scheda/esercizi/test 1RM, che continuano a leggerlo come sempre); i
set inattivi vivono in `DOC.scheda.setsSalvati` con **copie profonde** (nessun riferimento condiviso,
niente bug di sincronia). Migrazione idempotente e retro-compatibile: le schede esistenti diventano
da sole il set «Base» al primo avvio, senza toccare un solo esercizio.
**Test**: `npm test` **327/327** (17 nuove verifiche: migrazione, creazione da zero/da copia, cambio
con autosalvataggio, rinomina, eliminazione con almeno un set superstite, azioni dentro il menù).
`npm run verifica` OK (artefatti = sorgente). Collaudato da Marco con `PROVA_APP.bat` prima della release.
**Approvato da**: Marco (implementazione e rilascio v1.1.2 su comando esplicito).

### 2026-07-20 — TMS v1.1.1: il cliente modifica la scheda dal telefono (fissa/modificabile), timer di recupero, test 1RM

**Tipo**: feature (richiesta esplicita di Marco: aggiungere/eliminare/modificare esercizi e i massimali dall'app del telefono + un timer che legge il tempo di riposo dalla scheda; poi scelta fissa/modificabile al momento dell'export)
**File coinvolti**: PWA `docs/app/index.html` (nuovo modello di lavoro `WROWS` con id stabile `rid`; aggiungi/elimina/modifica esercizi; ★ test 1RM; timer di recupero `restSec`/`fmtSec` + barra fissa con pausa/±15s/beep+vibrazione; bozza estesa `_wrows`; `canEdit()`; CVER 1.5) + `docs/app/sw.js` (cache v6) · desktop `src/app/15-scambio.js` (popup `chiediModalitaScheda`, campo `modificabile` in `costruisciSchedaJSON`, flag `test` nell'export e in `caricaRientroInScheda`) · `src/app/00-i18n.js` (stringhe EN del popup) · guide `src/app/13a-guida.js` (rapida + completa §10, IT ed EN) e `src/app/13c-guida-ai.js` (§8) + `docs/guida-ai.md` rigenerata · `tests/test-app.js` · `src/app/01-costanti.js` + package.json ×2
**Descrizione**: l'app del telefono «TMS Scheda» non è più di sola compilazione. Ogni esercizio ha un **timer di recupero** che parte dal tempo di riposo scritto nella scheda (pausa, ±15 s, suono+vibrazione a fine recupero), disponibile **sempre**. All'**export** dal TMS un **popup** chiede se la scheda è **🔒 fissa** (sola compilazione, esattamente come prima) o **✏️ modificabile**; nelle modificabili il cliente può **aggiungere / eliminare / modificare** esercizi (rinomina, sposta di giorno, ritocca il previsto e il rest) e segnare i **test del massimale (★)**. Aggiunte/eliminazioni e il flag `test` tornano nel **rientro** (formato 'tms-rientro' invariato; l'import ricostruisce la scheda 🏋 Pesi dalle righe e l'esercizio arriva già col ★, che lo Storico esclude dalla progressione). Contratto dati **retro-compatibile**: file e coach senza i nuovi campi funzionano come prima (campo `modificabile` mancante = fissa). Guide aggiornate (rapida + completa §10 in IT/EN, guida-AI §8).
**Test**: `npm test` **310/310** (nuove verifiche: aggiunta/eliminazione/★ nel rientro, bozza `_wrows`, timer `restSec`/`fmtSec`/barra, scheda fissa vs modificabile, popup all'export, import del flag `test`). `npm run verifica` OK (artefatti = sorgente). Verifica dal vivo in anteprima: fissa (niente ➕/✎/🗑/★, timer sì) e modificabile (tutto).
**Approvato da**: Marco (implementazione e rilascio v1.1.1 su comando esplicito).

### 2026-07-13 — TMS v1.1.0: app bilingue IT/EN (desktop + PWA)

**Tipo**: feature (richiesta esplicita di Marco: tradurre entrambe le app in inglese, bilingue con selettore)
**File coinvolti**: nuovo strato i18n `src/app/00-i18n.js` (funzione `t()`, dizionario EN, `translateStatic()`, `exName()`) + `src/app/00b-esercizi-en.js` (mappa nome-IT→nome-EN esercizi, generata) · `tools/esercizi-en.json` + `tools/genera-esercizi-en.js` (fonte free-exercise-db) · `src/pagina/03-corpo.html` (markup `data-i18n` + pulsante lingua) · `src/manifest.json` · **tutti** i tab e i moduli in `src/app/*` (03→17) avvolti con `t()`/`exName()` · guide EN in `13a-guida.js` (`guidaRapidaEN`/`guidaCompletaEN`) · nota bilingue in `13c-guida-ai.js` · **PWA** `docs/app/index.html` (mini-i18n `tt()`/`TT`, `LANGP` con auto-rilevamento lingua telefono + toggle, CVER 1.4) e `sw.js` (cache v5) · `tests/test-app.js` (scenari IT/EN) · `01-costanti.js` + package.json ×2
**Descrizione**: l'intera app parla ora **italiano e inglese**, con **italiano predefinito** (i clienti italiani non vedono differenze) e un **interruttore IT/EN** nella barra in alto. Tradotti tutti i 12 tab, i messaggi (alert/confirm/tooltip), i componenti condivisi e **entrambe le guide**. I **nomi degli esercizi in inglese** provengono dalla banca dati originale free-exercise-db (mappa per nome, 868 voci; i CUSTOM restano in italiano). Giorni, gruppi muscolari, fasi, sport e nomi di alimenti/esercizi restano **dati in italiano nei file**: si traducono solo a schermo (nessun dato salvato viene toccato). L'**app del telefono «TMS Scheda»** è anch'essa bilingue e **riconosce da sola la lingua del cellulare**. Il *contenuto* del documento «documentazione per AI» resta in italiano (doc per assistenti AI); tradotti i suoi messaggi UI.
**Test**: `npm test` **288/288** (nuove verifiche: DOM in inglese, nomi esercizi via ESEN, PWA IT pinnata + EN auto-rilevata). `npm run verifica` OK (artefatti = sorgente). Verifica visiva in anteprima di disclaimer, tab Pesi e PWA.
**Approvato da**: Marco (traduzione e rilascio v1.1.0 minor su richiesta esplicita).

### 2026-07-06 — TMS v1.0.87: la logica «app principale + taccuino» spiegata in guida, README, sito e app del telefono

**Tipo**: documentazione/comunicazione (richiesta esplicita di Marco: rendere chiaro il rapporto tra le due app)
**File coinvolti**: README.md (nuova sezione «Le due app» + intro) · docs/index.html (sezione «Due app, un unico flusso» + riquadro hero) · src/app/13a-guida.js (rapida: sezione «Le due app»; completa: §10 riscritta col concetto e i due modi d'uso) · src/app/13c-guida-ai.js + docs/guida-ai.md (§8 col concetto chiave) · docs/app/index.html (benvenuto/sottotitoli «taccuino digitale», CVER 1.3) + sw.js (cache v4) · package.json ×2
**Descrizione**: il TMS desktop è l'**app principale** (centro di comando: si CREA scheda e dieta, si ANALIZZA storico/grafici/report); «TMS Scheda» per smartphone è la **derivata**: un **taccuino digitale da palestra** che riceve scheda e dieta, le mostra durante l'allenamento e raccoglie le annotazioni sul momento, per poi riconsegnarle al TMS (il PC progetta → il telefono annota → i dati tornano al PC). Due modi d'uso, ora esplicitati ovunque: ① **coach + atleta** (coach col TMS completo, atleta solo col taccuino); ② **atleta autonomo** (usa entrambi gli strumenti su di sé — scenario prima mai menzionato nelle guide). Nessuna modifica funzionale al codice dell'app.
**Test**: `npm test` **268/268** (le verifiche esistenti su guida rapida/completa e app cliente continuano a passare col nuovo testo). Verifica visiva di sito e PWA in anteprima. Build md5 identici, `npm run verifica` OK.
**Approvato da**: Marco (concetto confermato + comando «esegui tutte le modifiche e pubblica»)

### 2026-07-06 — TMS v1.0.86: alimentazione nell'export scheda + rinnovo dell'app cliente (menu 2 sezioni, icona nera, RIR vuoto, pannello QR)

**Tipo**: export dieta (desktop) + estensione dell'app cliente PWA (richieste esplicite di Marco del 2026-07-05/06)
**File coinvolti (desktop/installer)**: src/app/15-scambio.js (`costruisciDietaJSON`, campo `dieta` nell'export) · src/app/01-costanti.js (bump) · docs/guida-ai.md + guide · package.json ×2 · tests/test-app.js. **Solo PWA (docs/app/, GitHub Pages, non nell'installer)**: index.html (menu 2 sezioni, pagina Alimentazione, RIR vuoto, back-btn evidenti, pulsante+pannello QR), sw.js (cache v3), icon-192/512 (nere), qr-ig/yt/gh.png · tools/genera-icone-app.js (icona nera)
**Descrizione**:
- **Alimentazione nell'export (desktop)**: «📤 Esporta scheda» include ora il campo `dieta` — il piano della **fase attiva** con kcal/macro **precalcolati** per riga (il cliente non ha la banca USAV) e totale giornaliero. Unica modifica del TMS desktop in questa release.
- **App cliente «TMS Scheda» (PWA, live su Pages)**: si apre su un **menu con due macro-sezioni** — «🏋 Scheda allenamento» e «🍖 Alimentazione» (piano in sola lettura: pasti coi grammi in evidenza, kcal per riga/pasto; card disattivata se il file non contiene la dieta). Inoltre: **icona tutta nera** col simbolo ✦ (niente cornice pergamena); campo **RIR sempre vuoto** (non eredita il valore del coach: si inserisce dopo l'allenamento, il previsto resta indicato; rir null nel rientro se non toccato); bottoni **«‹ Torna ai giorni / al menu» ben visibili**; **pulsante QR in alto a destra** che apre il pannello «By Wander» coi tre QR (Instagram, YouTube, GitHub), come nel TMS desktop.
- L'app desktop NON è stata modificata per i QR (richiesta di Marco): il pannello QR sta solo nell'app del cliente.
**Test**: `npm test` **266/266** — dieta nell'export (fase attiva, 15 righe/2830 kcal dal template), menu a due sezioni, pagina Alimentazione, RIR non precompilato e null nel rientro, bottoni di ritorno. Verifica visiva della PWA in anteprima locale (menu, alimentazione, pagina giorno, pannello QR) + icona controllata a vista. Build md5 identici, `npm run verifica` OK.
**Approvato da**: Marco (richieste esplicite + comando «poi pubblica»)

### 2026-07-04 — TMS v1.0.85: «TMS Scheda», l'app del cliente (PWA) — l'export scheda diventa un file JSON

**Tipo**: nuova app companion (richiesta esplicita di Marco) + cambio del formato di export scheda
**File coinvolti**: docs/app/ (nuova PWA: index.html, manifest.webmanifest, sw.js, icon-192/512) · src/app/15-scambio.js (export JSON `costruisciSchedaJSON`, rimozione `costruisciSchedaCliente`) · src/app/01-costanti.js (`APP_CLIENTE_URL`) · src/app/13b-profilo.js (testi) · src/app/13a-guida.js + 13c-guida-ai.js + docs/guida-ai.md (guide, §10 riscritta) · docs/index.html (riquadro atleta) · tools/genera-icone-app.js (nuovo) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **TMS Scheda** (PWA su GitHub Pages, `/TMS/app/`): app che il cliente installa una volta dal browser («Aggiungi alla schermata Home», Android e iPhone) e che poi funziona **offline** e si aggiorna da sola. Una sola schermata «Allenamento»: carica il file `Scheda_*.json` del coach (resta memorizzato nell'app con IndexedDB→localStorage), naviga per giorni (design a due schermate della v1.0.83), mostra i ▶ **video** incorporati, compila serie/rip/peso/RIR/note + fatica/durata seduta con **bozza autosalvata** (spunta ✔ solo sui campi realmente toccati — fix del difetto latente dei campi precompilati), e genera `Rientro_*.json` con **condivisione diretta** (Web Share API) o download. **Privacy**: il sito serve solo il "guscio"; schede e rientri non passano da alcun server.
- **Export dal TMS**: «📤 Esporta scheda» ora genera `Scheda_<profilo>_<data>.json` (tipo interno 'tms-scheda': righe + previsto + mappa video in base64 + URL dell'app) al posto della pagina HTML, che è stata **rimossa** (scelta di Marco). Il formato del **rientro è invariato** ('tms-rientro'): l'import nel TMS non cambia e i vecchi rientri restano compatibili.
- Guide (rapida + completa §10 + AI) riscritte sul nuovo flusso con istruzioni d'installazione per il cliente; landing del sito con il riquadro «Sei un atleta?».
**Test**: `npm test` **256/256** — nuovi: struttura del JSON scheda (meta/righe/video/URL app), presenza PWA (index+manifest+sw), app cliente in jsdom (benvenuto senza scheda, home con card giorni, campi precompilati, bozza autosalvata e ricaricata, spunta ✔ sui campi toccati, validazione file) e **giro completo** export TMS → app cliente → rientro → scheda Pesi del coach. Verifica visiva della PWA in anteprima locale (benvenuto, home, pagina giorno, spunte, rientro). Build md5 identici, `npm run verifica` OK.
**Approvato da**: Marco (piano approvato con scelte esplicite: PWA su Pages, video nel file, solo compilazione, sostituzione dell'HTML; comando «procediamo e poi pubblichiamo»)

### 2026-06-19 — TMS v1.0.84: cruscotto multi-cliente (semaforo nei profili), foto progressi (Corpo + Report), co-pilota LED nella scheda Pesi

**Tipo**: tre nuove funzioni (le migliorie scelte da Marco il 2026-06-17) — proposte e approvate una alla volta
**File coinvolti**: src/app/13d-cruscotto.js (nuovo) · src/app/09b-corpo-foto.js (nuovo) · src/app/06-allenamento.js + 01-costanti.js (LED co-pilota, `lastBlockPesi`) · src/app/13b-profilo.js (semaforo nelle righe) · src/app/03-persistenza.js + 14-backup.js (campo `foto` in corpo.json: load/save/backup/restore; `mimeDi` webp/gif) · src/app/09-corpo.js + 13-report.js (sezione foto + prima/dopo) · src/app/13a-guida.js + 13c-guida-ai.js + docs/guida-ai.md (guide) · src/manifest.json · tools/genera-foto-demo.js (nuovo, foto demo template) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **Cruscotto multi-cliente** (tab 👤 Profilo, sola lettura): ogni profilo nella lista ha accanto al nome un **semaforo** 🟢/🟡/🔴/⚪ e una riga di sintesi (ACWR ultima settimana, da quante settimane non aggiorna la scheda, monotonia se RPE attivo, PR recenti) — triage di tutti i clienti senza aprirli uno per uno. Integrato nelle righe profilo (niente sezione separata, su richiesta di Marco), look invariato. Soglie: 🔴 ACWR>1.5 · scheda ferma ≥3 sett · monotonia>2 con ACWR>1.3; 🟡 ACWR 1.3–1.5 o <0.8 · 2 sett · monotonia>2. Riusa i calcoli esistenti scambiando temporaneamente `DOC` (ripristino garantito), legge i profili non attivi con `readProfileFull`. **Zero scrittura**.
- **Foto progressi** (tab 🜂 Corpo): foto datate salvate IN LOCALE in `TMS_Dati/<profilo>/foto/` (scrittura binaria via il ponte, come i video; nessun upload/cloud), metadati `{file,data,tag}` in `corpo.json`. Due modalità: **▶ Riproduzione** (timelapse, play/pausa; vista «tutti» = viste della stessa data affiancate, vista singola = una foto per volta) e **⚖ Confronto** (due date da **calendario** con aggancio alla sessione più vicina, vecchia sopra/recente sotto, con peso). Filtro per vista, gestione raggruppata per data. **Report**: nuova sezione «Foto progressi (prima/dopo)» con scelta delle date in compilazione, immagini incorporate in base64 (PDF + digitale offline). I backup JSON includono solo i metadati, non le immagini (come i video).
- **Co-pilota LED passivo** (scheda 🏋 Pesi): pallino 🟢/🟡/🔴 accanto alle frecce ▲▼ di ogni esercizio che valuta se il peso digitato è una progressione sensata, confrontandolo col set di pari posizione della scorsa scheda (`lastBlockPesi`) e coi segnali di affaticamento (ACWR, monotonia, RIR ultima volta). Soglie: 🟢 −5%…+10% · 🟡 +10%…+20% / calo oltre −5% / aumento con RIR≤1 / monotonia alta · 🔴 oltre +20% o aumento con ACWR>1.5 (meglio scaricare). Tooltip col motivo. **Solo visivo, nessuna scrittura automatica** (richiesta esplicita di Marco: niente generazione della scheda).
**Test**: `npm test` **244/244** (lint + sintassi + jsdom) — nuove verifiche: cruscotto (triage, soglie, sola lettura, DOC intatto), foto (scrittura binaria, metadati in corpo.json + backup, modalità a gruppi/calendario), LED (tutte le soglie, posizione, niente scrittura). Build md5 identici, `npm run verifica` OK. NB: rendering reale (immagini foto, PDF, LED dal vivo) collaudato in app/dev.
**Approvato da**: Marco (proposte approvate una alla volta + comando di pubblicazione «pubblichiamo»)

### 2026-06-17 — TMS v1.0.83: scheda cliente a due schermate (seleziona giorno → giorno), campi su una colonna più snelli

**Tipo**: UX — riscrittura della pagina del cliente per il telefono (accumulo dal 2026-06-17; richieste/feedback espliciti di Marco)
**File coinvolti**: src/app/15-scambio.js (riscrittura `costruisciSchedaCliente`: layout, CSS mobile-first, navigazione JS) · src/app/13a-guida.js + 13c-guida-ai.js (guide) · docs/guida-ai.md · package.json ×2 · tests/test-app.js
**Descrizione**: la pagina `Scheda_*.html` che il coach esporta con «📤 Esporta scheda» è stata rifatta mobile-first dopo il feedback di Marco (la versione responsive di v1.0.81 risultava «troppo zoomata/larga» con decine di esercizi):
- **Due schermate**: schermata 1 «Seleziona il giorno» con una card per ogni giorno della scheda (conteggio esercizi + spunta **✔** sui giorni già compilati); toccando un giorno si apre **solo quel giorno** (esercizi uno sotto l'altro), con «‹ Tutti i giorni» per tornare.
- **Campi su una colonna** (niente più tabella responsive né griglia 2 colonne → zero overflow orizzontale), **caselle snelle** (altezza 31px, larghezza 82px); mantenuto font 16px sugli input per non far zoomare iOS al focus.
- Navigazione via `mostra()` (show/hide, un file offline); gli input restano nel DOM → **bozza autosalvata** e **invio del rientro invariati** (stessi id `s-/r-/p-/rir-/n-/rpe-/min-`).
**Test**: `npm test` **193/193** (lint + sintassi + jsdom) — nuove verifiche: navigazione a due schermate (`day-card`/`data-go`/`day-page`/`data-back`), campi una colonna + tastiera numerica + font 16px; i test di bozza autosalvata/ripristino continuano a passare col nuovo markup. Build md5 identici, `npm run verifica` OK. NB: resa reale su telefono confermata da Marco.
**Approvato da**: Marco (feedback iterativi + comando di pubblicazione «pubblichiamo»)

### 2026-06-17 — TMS v1.0.82: stampa della dieta in PDF A4 orizzontale (grammi in evidenza) + README «progetto amatoriale»

**Tipo**: nuova funzione (PDF dieta) + nota README (richieste esplicite di Marco)
**File coinvolti**: src/app/11-alimentazione.js (`dietaPrintHTML`, `printDieta`, bottone, grammi in grassetto) · src/app/13-report.js (`imagesToPdf(images, landscape)` parametrico) · src/pagina/02-stili.css (`#pdf-stage.land`) · tools/lint.js (`printDieta` esportata) · src/app/13a-guida.js + 13c-guida-ai.js (guide) · docs/guida-ai.md · README.md (nota progetto amatoriale) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **Stampa dieta (PDF A4 orizzontale)**: nuovo bottone «⬇ Stampa dieta (PDF A4)» in cima al tab Alimentazione → PDF **A4 landscape** del piano della fase attiva: pasti separati (day-sep), per ogni alimento **grammi** (in grassetto/evidenza), kcal e macro, totale per pasto e **totale giornaliero**. Riusa il generatore PDF del Report senza toccarne il comportamento: `imagesToPdf(images, landscape)` è ora parametrico (landscape scambia le dimensioni pagina; default verticale → Report **identico**, verificato da test); `printDieta` impagina con `buildReportUnits`+`splitTable`+html2canvas in uno stage `#pdf-stage.land` (297×210mm). Tutto nel renderer, offline, un click.
- **README «progetto amatoriale»**: nota in cima al README di GitHub — il TMS è un progetto personale di un appassionato (non sviluppatore), realizzato interamente con l'aiuto di Claude (Anthropic), software gratuito e aperto «così com'è».
**Test**: `npm test` **192/192** (lint + sintassi + jsdom) — nuove verifiche: bottone «Stampa dieta», `dietaPrintHTML` (titolo/pasti/totale), MediaBox **A4 orizzontale** per la dieta vs **verticale** invariato per il Report. Build md5 identici, `npm run verifica` OK. NB: rendering reale (html2canvas) non testabile in jsdom → collaudo del PDF in app.
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione «pubblica»)

### 2026-06-17 — TMS v1.0.81: scheda cliente ottimizzata per smartphone + pulizia codice (no-unused-vars come errore)

**Tipo**: UX (export scheda cliente responsive) + igiene sorgente (accumulo dal 2026-06-16; richiesta esplicita di Marco)
**File coinvolti**: src/app/15-scambio.js (markup righe + media query mobile) · src/app/02-calcoli.js + 06-allenamento.js + 08-progressi.js (rimozione codice morto) · tools/lint.js (regola no-unused-vars) · src/app/13a-guida.js + 13c-guida-ai.js (guide) · docs/guida-ai.md (rigenerata) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **Scheda cliente ottimizzata per smartphone**: l'HTML che il coach esporta con «📤 Esporta scheda» (`costruisciSchedaCliente`) ora è responsive. Sotto i 640px la tabella a 7 colonne diventa una **scheda impilata per esercizio** con etichette dei campi (Serie/Ripetizioni/Peso/RIR/Note), input alti 42-44px e **font 16px** (evita lo zoom automatico di iOS al focus), `inputmode` numeric/decimal per la tastiera giusta; niente più scroll orizzontale. Su desktop il markup e la tabella restano **identici** (le classi nuove non hanno stile desktop).
- **Pulizia codice (comportamento invariato)**: rimosse funzioni/assegnazioni mai usate confermate da ESLint — `tl()` (superata da `sTL()` RIR-aware), `scheduleRerender()` (resta il timer `rerenderT`), e `dTL`/`lastPct`/`prs`/`prev` in renderProgressi. Aggiunta al lint la regola **`no-unused-vars` come errore** (args/caughtErrors:'none', `^_` ignorati; `RELEASE_NOTE`/`printReport`/`exportDigitalReport` dichiarati esportati via direttiva iniettata da lint.js): da ora `npm test` blocca il codice morto futuro.
- **Audit sicurezza** (nessuna modifica necessaria): IPC Electron blindato (contextIsolation/sandbox/nodeIntegration off, safeJoin + path.relative, whitelist permessi, scrittura atomica), `esc()` coerente sui dati utente, export con escape anti `</script>`, import coercito a stringhe/numeri, nessun eval/Function/document.write/insertAdjacentHTML.
**Test**: `npm test` **188/188** (lint + sintassi + jsdom) — nuove verifiche: export cliente responsive (media query + `data-label` + `inputmode`); le rimozioni di codice morto non cambiano i risultati della suite. Build md5 identici, `npm run verifica` OK.
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione «pubblica»)

### 2026-06-16 — TMS v1.0.80: Cardio più preciso (FC profilo, import .FIT), preferiti esercizi, Alimentazione (fase nel tab, pasti riordinabili, preferiti/recenti, ricerca a parole)

**Tipo**: raffinamenti UX su Cardio, selettore esercizi e Alimentazione (accumulo di più conversazioni dal 2026-06-16; richieste esplicite di Marco)
**File coinvolti**: src/app/01-costanti.js (bump) · src/app/06b-cardio.js (FC profilo nel TRIMP, parser `parseFIT`) · src/app/13b-profilo.js (campi FC riposo/max in anagrafica; rimossa la fase alimentare dal Profilo) · src/app/12-esercizi.js + src/pagina/02-stili.css (preferiti/recenti nel picker esercizi) · src/app/11-alimentazione.js (fase nel tab, riordino pasti `spostaPasto`, preferiti/recenti/ricerca «a parole» alimenti, guard anti-rerender) · src/app/13a-guida.js + 13c-guida-ai.js (guide) · docs/guida-ai.md (rigenerata) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **🏃 Cardio — FC nel Profilo**: l'anagrafica accetta **FC a riposo** e **FC massima**; `fcMaxStimata()` usa la FC max impostata (altrimenti Tanaka dall'età) e la FC riposo dal profilo → **TRIMP** (Banister) più accurato.
- **Import .FIT**: parser binario `parseFIT` fatto a mano (nessuna dipendenza) per i file **.FIT** di Garmin/orologi GPS, oltre a .TCX/.GPX. Legge il messaggio «session» (durata, distanza, FC media/max, dislivello, sport, data) con fallback sui «record». L'import lo consiglia con un breve testo. NB: validato su FIT sintetico, da collaudare su .fit reale.
- **Selettore esercizi: preferiti + recenti**: a ricerca vuota mostra in cima **★ Preferiti** e **🕐 Recenti** (da storico+scheda); stellina ☆/★ per ogni esercizio (flag `fav` sul catalogo, persistito).
- **🍖 Alimentazione**:
  - **Fase del piano nel tab**: Bulk/Mantenimento/Cut si scelgono coi **bottoni in cima al tab** (rimossa dal Profilo: select anagrafica + card + save line).
  - **Pasti riordinabili**: frecce **▲▼** accanto al nome del pasto (`spostaPasto` sposta in blocco le righe del pasto mantenendo l'ordine interno).
  - **Preferiti/recenti alimenti**: stellina ☆/★ (`DOC.alimentazione.fav`, persistito) + **🕐 Recenti** (alimenti già nel piano) in cima al picker a ricerca vuota.
  - **Ricerca «a parole»** sugli alimenti (`foodMatch`: tutte le parole, anche non contigue, in nome+categoria).
  - **Fix** «non mi fa digitare il nome del nuovo pasto» (best-effort): guard che evita il re-render del pannello mentre un modale è aperto (non riproducibile in jsdom, come il caso analogo dei Pesi risolto al riavvio).
**Test**: `npm test` **187/187** (lint + sintassi + jsdom) — verifiche: FC riposo/max in anagrafica + TRIMP, `parseFIT` su buffer sintetico, picker preferiti/recenti esercizi, selettore fase nel tab + cambio fase, riordino pasti, preferiti/recenti/ricerca a parole alimenti, fase rimossa dall'anagrafica. `npm run verifica` OK (artefatti = sorgente).
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione «pubblichiamo»)

### 2026-06-16 — TMS v1.0.79: Pesi (Δ TL per set, ＋Esercizio col giorno, riordino) + import rientro in revisione

**Tipo**: UX/raffinamenti tab Pesi + flusso scambio cliente (accumulo dal 2026-06-13; richieste esplicite di Marco)
**File coinvolti**: src/app/01-costanti.js (`lastBlockTL`→`lastBlockSets`, bump) · src/app/06-allenamento.js (Δ per set, ＋Esercizio col giorno, frecce ▲▼ nella cella esercizio) · src/app/15-scambio.js (`caricaRientroInScheda`, via `applicaRientro`) · src/app/13a-guida.js + 13c-guida-ai.js (guide) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **Δ TL per SET**: la colonna «Δ TL blocco» diventa «Δ TL set». Con i set incrementali (＋set) ogni set mostra il proprio Δ vs il set di pari posizione (1°vs1°, 2°vs2°…) della stessa seduta nella scorsa scheda, invece di un unico Δ di blocco sul primo set. `lastBlockSets` restituisce i TL dei singoli set in ordine.
- **＋ Esercizio chiede il giorno**: `aggiungiEsercizioModal` apre un selettore del giorno (default = ultimo usato) e inserisce la riga in quel giorno.
- **Riordino esercizi**: ogni riga ha le frecce **▲▼** (nella cella esercizio, accanto al ▶ video, allineate a destra) per spostare l'esercizio su/giù dentro il suo giorno; disabilitate ai bordi del giorno.
- **Import rientro cliente → scheda Pesi**: «📥 Importa rientro» non scrive più diretto nello Storico; carica l'allenamento del cliente (esercizi, valori effettivi, sedute RPE+durata) nella scheda Pesi per un controllo generale del coach, che poi salva a mano con «💾 Salva nello Storico» (sceglie la settimana). Conferma prima di sostituire una scheda non vuota. Rimossa `applicaRientro`.
**Test**: `npm test` **166/166** (lint + sintassi + jsdom) — verifiche: Δ per set su entrambi i set incrementali, `lastBlockSets`, ＋Esercizio nel giorno scelto, riordino ▲▼, caricaRientroInScheda (Storico invariato fino al salvataggio manuale, import porta al tab Pesi).
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione)

### 2026-06-13 — TMS v1.0.78: monitoraggio del CARDIO (tab dedicato, sRPE/TRIMP, import .TCX/.GPX, grafici per-sport)

**Tipo**: nuova funzione maggiore (accumulo di più conversazioni; richieste esplicite di Marco)
**File coinvolti**: src/app/06b-cardio.js (NUOVA parte, ~modulo cardio completo) · pagina/03-corpo.html (tab+panel) · src/app/17-init.js (RENDERERS) · 06-allenamento.js (rinomina label + esclusione cardio dal picker) · 12-esercizi.js (`isCardio`, filtro `pickExercise`) · 01-costanti.js (bump) · 03-persistenza.js + 14-backup.js (DOC.cardio in load/save/snapshot/restore) · 08-progressi.js (radar + grafici per-sport) · 13-report.js (sezione Cardio) · 13a-guida.js + 13c-guida-ai.js (guide) · src/manifest.json · tools/genera-profilo-template.py (17 sedute demo) · package.json ×2 · tests/test-app.js
**Descrizione**:
- **Tab Pesi/Cardio**: «Allenamento» rinominato **🏋 Pesi**, nuovo tab **🏃 Cardio** affiancato. Nei Pesi le attività cardio non sono selezionabili (`isCardio` + filtro su `pickExercise`).
- **Carico interno**: ogni seduta cardio (datata, per sport) → **sRPE** (Foster, RPE×min) e **TRIMP** (Banister, dalla FC media; FC max stimata Tanaka dall'età, FC riposo 60 default). Dati in `DOC.cardio` (corpo.json; snapshot/restore inclusi).
- **Sport con metadati**: catalogo `CARDIO_SPORT` (dist/ritmo/quota) + «➕ Altro…»; lo sport mostra/nasconde i campi giusti e decide la colonna «Ritmo» (passo min/km o velocità km/h).
- **Import .TCX/.GPX** (`parseAttivitaCardio`, DOMParser, nessuna dipendenza): da orologio/fascia estrae durata, FC media/max, distanza, dislivello D+ e apre il modale precompilato.
- **Progressi**: «Cardio · progressione per sport» (selettore + grafici sRPE/FC/distanza/passo|velocità/dislivello nel tempo); il cardio entra nel radar **«Equilibrio volume»** (min÷10, 2 h/sett ≈ 12 serie-equivalenti).
- **Report**: nuova sezione **«Cardio · attività e carico interno»** (riassunto, andamento sRPE, ultime attività), attivabile/riordinabile; vale per PDF e report digitale.
- **Template demo**: «Atleta Template» con 17 sedute cardio (Corsa con progressione passo/distanza/FC, Bici, HIIT) per mostrare i grafici.
**Test**: `npm test` **158/158** (lint + sintassi + jsdom) — verifiche su navigazione tab, sRPE/TRIMP, sport/ritmo, import TCX/GPX con D+, modale dinamico, radar, grafici per-sport, sezione Report, seed template.
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione)

### 2026-06-13 — TMS v1.0.77: selettore esercizi con ricerca, ricerca «a parole», fix ricerca, report riordinabile

**Tipo**: UX + bugfix (accumulo di più conversazioni dal 2026-06-13; P6 = igiene sorgente)
**File coinvolti**: src/app/06-allenamento.js · src/app/12-esercizi.js · src/app/01-costanti.js (bump + rimosso `exOptions`) · src/app/13-report.js · src/pagina/02-stili.css · src/app/13a-guida.js (NUOVA parte da P6) · src/app/13b-profilo.js (NUOVA da P6) · src/app/13c-guida-ai.js (rinominata da 13b in P6) · src/manifest.json · tools/genera-guida-ai.js · src/README.md · package.json ×2 · tests/test-app.js
**Descrizione** (novità visibili):
- **Selettore esercizio in Allenamento**: al posto del menù a tendina con ~900 voci, la cella «＋ scegli esercizio» apre un **picker in sovraimpressione** (`pickExercise`) con **barra di ricerca + lista per categoria** (gruppo → sottocategoria), come il tab Esercizi. Invio sceglie il primo risultato, «Svuota» azzera. La ricerca aggiorna solo la lista (input vivo, nessun cursore che salta). Rimosso `exOptions` (ora morto).
- **Ricerca «a parole»** (helper condiviso `exMatch`) nel tab Esercizi e nel picker: trova se TUTTE le parole digitate compaiono, anche non contigue, in nome+target+gruppo+sottocategoria. «panca piana bilanciere» → «Panca piana con bilanciere - presa media».
- **Fix ricerca tab Esercizi**: il testo digitato finiva «al contrario» perché la ricostruzione ad ogni tasto rimetteva il cursore a inizio campo; ora si salva/ripristina `selectionStart`.
- **Report a sezioni riordinabili**: oltre alle caselle on/off, ogni sezione ha le frecce ▲▼ per decidere l'ordine; l'ordine si salva per profilo (`u.report.ordine`) e vale sia per il PDF A4 sia per il report digitale.

**Igiene sorgente (P6, nessun impatto utente)**: `src/app/13-report.js` (~72 KB) spezzato per concern a confini di byte esatti (artefatto invariato in quel passaggio): `13-report.js` (Report), `13a-guida.js` (Guida), `13b-profilo.js` (Profilo); `13b-guida-ai.js` rinominato `13c-guida-ai.js`.
**Test**: `npm test` **127/127** (lint + sintassi + jsdom) — nuove verifiche: riordino sezioni report (default/custom/handler), fix cursore ricerca, picker (ricerca/filtri/selezione/chiusura), ricerca a parole in entrambe.
**Approvato da**: Marco (richieste esplicite + comando di pubblicazione)

### 2026-06-12 — CI su GitHub Actions: build + test a ogni push (nessun bump, l'app non cambia)

**Tipo**: infrastruttura (proposta n. 3 della revisione — approvata da Marco)
**File coinvolti**: .github/workflows/ci.yml (nuovo) · tests/test-app.js (guard T1b) · tools/build.js (mkdir) · README.md (badge)
**Descrizione**: workflow GitHub Actions su ubuntu (`npm ci` → `npm run build` → `npm test`)
a ogni push su main e PR; badge di stato nel README. Lo scenario **T1b** della suite legge la
`TMS_Dati/` locale (dati vivi, mai nel repo): dove non esiste si **auto-salta** con avviso e
restano gli altri scenari (53 verifiche in CI; in locale sempre tutte e 106). Fix collaterale
scoperto simulando la CI in un clone pulito: `tools/build.js` ora crea la cartella di
destinazione prima di scrivere (in un checkout fresco `electron/renderer/` non esiste e il
build crashava).
**Test**: in locale `npm test` 106/106 e `npm run verifica` OK; simulazione CI in clone
temporaneo senza TMS_Dati: build entrambi gli artefatti, T1b saltato, 53/53.
**Approvato da**: Marco («ok andiamo»)

### 2026-06-13 — TMS v1.0.76: scheda cliente offline — bozza autosalvata e istruzioni per il telefono

**Tipo**: robustezza scambio scheda (richiesta Marco: niente dati persi sul telefono, soluzione 100% offline)
**File coinvolti**: src/app/15-scambio.js (pagina esportata) · src/app/13-report.js (Guida §10) ·
src/app/13b-guida-ai.js (guida AI §8) · tests/test-app.js
**Descrizione**: la pagina «Scheda_*.html» che il coach manda al cliente ora è robusta sui
telefoni: **avviso in testa** («salva questo file nella memoria del telefono e apri sempre
quella copia, non l'anteprima della chat»), **bozza autosalvata** in localStorage ad ogni
inserimento (chiave per profilo+data export) con **ripristino automatico** alla riapertura
(«✔ Bozza ritrovata»), indicatore «💾 bozza salvata HH:MM» e **avviso esplicito** quando il
salvataggio automatico non è disponibile (es. anteprima sandbox della chat). La bozza resta
anche dopo l'invio del rientro. Consiglio per il cliente aggiunto all'alert di export e alle
guide. Scelta fatta dopo analisi delle alternative (PDF compilabile, pagina ospitata sul sito):
Marco ha voluto la soluzione interamente offline sul file HTML attuale; la pagina ospitata
resta annotata in Doc/MIGLIORIE_PROPOSTE.md come idea futura.
**Test**: `npm test` **114/114** — la pagina generata viene caricata in un jsdom dedicato come
farebbe il cliente: input → bozza in localStorage; riapertura → campi ricompilati e avviso;
markup (istruzioni+script) verificato anche in CI.
**Approvato da**: Marco (decisione esplicita dopo proposta di alternative)

### 2026-06-13 — TMS v1.0.76: guida per AI (download dal tab Guida + docs/guida-ai.md)

**Tipo**: nuova funzione (proposta «Guida per AI» approvata da Marco)
**File coinvolti**: src/app/13b-guida-ai.js (NUOVA parte: testo + download) · src/manifest.json ·
src/app/13-report.js (bottone nel tab Guida) · tools/genera-guida-ai.js (NUOVO: estrazione) ·
package.json (build/verifica concatenano l'estrazione; 1.0.76 ×2) · README.md · docs/index.html ·
tests/test-app.js · src/app/01-costanti.js
**Descrizione**: documentazione testuale completa dell'app **pensata per gli assistenti AI**
(ChatGPT, Claude, Gemini…): l'utente la carica in chat e si fa aiutare a usare il TMS.
Contiene istruzioni per l'AI, panoramica, tutti i tab e le loro funzioni (layout v1.0.75),
formule spiegate (1RM, TL, ACWR, monotonia/strain, sRPE, indice OMS), flusso coach↔cliente,
**bug noti e limitazioni** (video segnaposto, SmartScreen, impostazioni di stampa, import che
aggiunge, no multi-PC simultaneo…) e FAQ «domanda → dove si fa». Fonte di verità UNICA:
`GUIDA_AI_CORPO` in src/app/13b-guida-ai.js (template literal: niente backtick né dollaro-graffa).
Nell'app: tab **📕 Guida → «🤖 Scarica documentazione per AI»** (accanto a Rapida/Completa)
scarica `TMS-guida-AI-v<versione>.md` con intestazione di versione. Nel repo:
`tools/genera-guida-ai.js` estrae la copia pubblica **docs/guida-ai.md** — agganciato a
`npm run build` (rigenera) e `npm run verifica` (controlla l'allineamento, fallisce se diverge).
README: punto chiave nelle Caratteristiche; sito: link «🤖 Guida per AI» nel footer.
**Da ricordare**: il testo va AGGIORNATO ad ogni release che cambia funzioni visibili.
**Test**: `npm test` **110/110** (+4: testo completo con versione, sezioni chiave, bottone nel
tab Guida, nome file versionato del download — tutti nel blocco T1, quindi girano anche in CI)
**Approvato da**: Marco

### 2026-06-12 — Vetrina: screenshot nel README + sito GitHub Pages (nessun bump, l'app non cambia)

**Tipo**: vetrina/documentazione (proposta «Screenshot nel README + pagina GitHub Pages»)
**File coinvolti**: docs/index.html (landing) · docs/img/ (4 screenshot + logo) · tools/genera-screenshot.js (nuovo) · README.md · .claude/launch.json
**Descrizione**: `tools/genera-screenshot.js` avvia l'app Electron con **userData temporanea**
(i dati reali non vengono toccati), attiva il profilo "Atleta Template", chiude il disclaimer,
sposta la finestra lontano dal mouse (niente effetti hover), rimuove i promemoria "da aggiornare"
e fotografa 4 tab (Allenamento, Progressi, Alimentazione, Analisi) in `docs/img/`. README con
sezione **Screenshot** (tabella 2×2) e link al sito. `docs/index.html` = landing GitHub Pages
in stile pergamena: hero con download (release/latest), 4 schermate, griglia funzioni, sezione
Tutorial (bottone YouTube — il canale non ha ancora video pubblici, l'embed arriverà coi primi
video), footer con crediti e disclaimer. Pages servito da `main /docs`.
**Test**: nessun file dell'app toccato (`npm run verifica` OK); landing controllata in anteprima
(hero, schermate, griglia, footer); screenshot verificati a occhio uno per uno.
**Approvato da**: Marco (proposta confermata in chat)

### 2026-06-12 — TMS v1.0.75: i bottoni di scambio scheda nella riga di ogni profilo

**Tipo**: UX tab Profilo (raffina la v1.0.74, mai pubblicata come release: chi aggiorna arriva dalla 1.0.73)
**File coinvolti**: src/app/13-report.js (renderProfilo + Guida rapida/completa) · src/app/01-costanti.js (bump) · tests/test-app.js · package.json ×2 (1.0.75) · CLAUDE.md
**Descrizione**: richiesto da Marco: i bottoni di export/import del cliente devono essere **visibili nella riga del profilo** (a destra, accanto alla data), senza dover aprire la tendina. Ora ogni riga della lista profili ha:
- **📤 Esporta scheda** — crea `Scheda_<profilo>_<data>.html` (la pagina compilabile da mandare al cliente) **del profilo di quella riga**;
- **📥 Importa rientro** — registra nello Storico **di quel profilo** il file di rientro compilato dal cliente.
Se il profilo della riga non è quello attivo, l'app lo **attiva da sola** prima di esportare/importare. Il click sui bottoni **non apre/chiude la tendina** (stopPropagation, anche sulla label del file picker). Il riquadro espanso resta per parametri/Attiva/Modifica/Rinomina/Elimina; la vecchia sezione globale in fondo alla pagina non esiste più, mentre **Backup/Ripristina resta in fondo** col titolo esplicito "▌ Backup (tutti i profili insieme)" perché fotografa TUTTO l'archivio, non un singolo profilo. Guida aggiornata (rapida: passi Esporta/Importa + tabella; completa §10) coi nuovi nomi dei bottoni.
**Test**: `npm test` **106/106** — verifiche: bottoni nella riga di ogni profilo a tendina chiusa, bottoni globali rimossi, backup in fondo; e2e: click 📤 sulla riga di un profilo NON attivo → si attiva e scarica `Scheda_<suo-slug>_<data>.html`; click sulla label 📥 → la tendina non si muove.
**Approvato da**: Marco (richiesta esplicita, pubblicazione inclusa)

### 2026-06-12 — TMS v1.0.74: lo scambio scheda ↔ cliente entra nel riquadro di ogni profilo

**Tipo**: UX tab Profilo
**File coinvolti**: src/app/13-report.js (renderProfilo + Guida rapida/completa) · src/app/01-costanti.js (bump) · tests/test-app.js · package.json ×2 (1.0.74)
**Descrizione**: richiesto da Marco: con più clienti in lista non era chiaro su quale profilo lavorassero i bottoni di export/import (operavano sul profilo *attivo*, ma stavano in fondo alla pagina, fuori da ogni profilo). Ora:
- **Dentro il riquadro di ogni profilo** (quello che si apre cliccando il nome) c'è la sezione "⇄ Scheda ↔ cliente — <nome>" con **📤 Esporta scheda per il cliente** e **📥 Importa allenamento dal cliente**: lavorano su QUEL profilo. Se non è quello attivo, l'app lo **attiva da sola** prima di esportare/importare (stesso meccanismo di "✎ Modifica parametri").
- La sezione globale "▌ Scheda ↔ cliente" in fondo alla pagina è stata rimossa; il callout in alto spiega cosa si trova nei riquadri.
- **Backup/Ripristina resta in fondo** con il titolo esplicito "▌ Backup (tutti i profili insieme)": è una fotografia di tutto l'archivio, non di un singolo profilo — dentro un riquadro sarebbe stato fuorviante.
- Guida aggiornata (rapida: passi Esporta/Importa e tabella sezioni; completa §10: percorsi coi riquadri).
**Test**: `npm test` **106/106** — nuove verifiche: bottoni di scambio dentro il riquadro, bottoni globali rimossi, backup ancora in fondo; e2e: click 📤 nel riquadro di un profilo NON attivo → il profilo si attiva e si scarica `Scheda_<suo-slug>_<data>.html`.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-12 — TMS v1.0.73: l'annuncio degli aggiornamenti diventa una finestra in stile TMS

**Tipo**: UX aggiornamenti (wrapper + renderer via IPC)
**File coinvolti**: electron/{main.js, preload.js} · src/app/{14-backup.js, 17-init.js, 01-costanti.js} · tests/test-app.js · package.json ×2 (1.0.73)
**Descrizione**: richiesto da Marco: i dialoghi nativi di Windows per gli aggiornamenti stonavano con l'app. Ora il wrapper manda gli eventi dell'updater al renderer (canale `tms-update` via preload, API `window.tmsUpdate`) e l'app mostra **modali in stile pergamena**:
- **Annuncio**: "✦ Aggiornamento disponibile" (o "⚠ Aggiornamento MAGGIORE" con callout ember) con versione attuale/nuova, **anteprima delle novità** in riquadro scrollabile e bottoni "⭳ Scarica e installa" / "Più tardi"; la decisione torna al main via `tms-update-azione`.
- **Download pronto**: modale "riavvia ora / più tardi" (riavvio = `quitAndInstall`).
- Restano invariati: percentuale nel titolo/taskbar, chiusura trattenuta durante il download, errori, update.log. L'invio al renderer attende il caricamento della finestra (`did-finish-load`).
- NB: chi ha installato ≤1.0.72 vedrà il vecchio dialogo nativo per QUESTO passaggio (il dialogo vive nel wrapper installato); dal 1.0.73 in poi, sempre lo stile TMS.
**Test**: `npm test` **99/99** — stub del canale nel loader; scenario completo: annuncio maggiore con note → click Scarica → risposta 'scarica' e modale chiuso → evento 'pronto' → click Riavvia → risposta 'riavvia'. `node --check` su main.js e preload.js.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-12 — TMS v1.0.72: backup automatici settimanali · mini-log errori (P4) · ESLint sul concatenato (P10) · 2 bug veri sistemati

**Tipo**: Blocco "Strutturali" del report di revisione (P2 esclusa su decisione di Marco; agenti non disponibili per limite sessione → tutto eseguito in prima persona)
**File coinvolti**: tools/lint.js (NUOVO) · src/app/{14-backup.js (rifatto), 01-costanti.js, 03-persistenza.js, 13-report.js, 17-init.js, 15-scambio.js, 12-esercizi.js} · tests/test-app.js · package.json (lint nella catena test, deps eslint+globals) ×2 (1.0.72)
**1 · Backup automatico settimanale**: a ogni avvio connesso, se l'ultimo snapshot ha più di 7 giorni l'app salva l'intero archivio in `TMS_Dati/backup_automatici/TMS-auto-<data>.json` (rotazione: ultime 5 copie, elenco in `indice.json` — niente listing nel ponte). Nel Profilo, sotto Backup/Ripristina, la riga "🛟 Backup automatici" con le date e il **ripristino a un click** (conferma inclusa). `costruisciSnapshot()` estratta e condivisa col backup manuale.
**2 · Mini-log errori interni (P4)**: `logErrore(dove,e)` — ring buffer da 200 voci + scrittura best-effort in `TMS_Dati/log_errori.json`; strumentati i catch significativi (salvataggi, connectFlow, ripristino, import rientro, video personali, backup auto). Consultazione: **5 click sulla versione nel footer** → modale con log e bottone Copia.
**3 · ESLint sul sorgente concatenato (P10)**: `tools/lint.js` linta le parti JS concatenate nell'ordine del manifest (scope unico → niente falsi no-undef; righe rimappate alla parte d'origine; regole: no-undef, no-dupe-keys, no-dupe-args, no-unreachable). In testa a `npm test`.
**4 · Bug sistemati** (trovati durante il lavoro): **(a)** `getProfileData` era chiamata ma NON esisteva → espandere i parametri di un profilo non attivo restava su "Caricamento parametri…" per sempre (trovato dal lint al primo giro!); implementata (legge corpo.json del profilo, fallback cache). **(b)** Lo snapshot di backup perdeva `storico_rpe` dei profili non attivi e il ripristino non lo riscriveva mai → **perdita silenziosa delle sedute RPE** nel ciclo backup/ripristino; corretti snapshot e restore.
**P2 (catalogo embedded di riserva): RINVIATA** su decisione di Marco — caso limite solo browser+cartella vuota, prodotto ormai desktop-first.
**Test**: `npm test` **95/95** (lint + sintassi + jsdom) — nuove verifiche: backup creato all'avvio, niente doppioni nello stesso giorno, lista/indice, riga nel Profilo, ring buffer + modale log, storico_rpe del profilo non attivo nello snapshot, getProfileData su profilo non attivo.
**Approvato da**: Marco (richiesta esplicita "tutti i punti tranne P2")

### 2026-06-12 — TMS v1.0.71: lo scambio scheda coach ↔ cliente entra nella Guida (rapida + completa)

**Tipo**: Documentazione in-app (lavoro delegato a 2 agenti — Sonnet per la Guida, Haiku per i test — testi d'autore e revisione del chiamante)
**File coinvolti**: src/app/13-report.js (guidaRapida + guidaCompleta) · tests/test-app.js · src/app/01-costanti.js (bump) · package.json ×2 (1.0.71) · CLAUDE.md
**Descrizione**: richiesto da Marco: il flusso di comunicazione coach ↔ cliente via file scheda (feature v1.0.66) ora è spiegato nella Guida.
- **Guida rapida**: nuova sezione "▌ Coach ↔ cliente: la scheda che viaggia" (3 passi: esporta → il cliente compila → importa) dopo i 4 passi base.
- **Guida completa**: nuova sezione **"▌ 10 · Scheda ↔ cliente (per i coach)"** (id gc-scambio, voce nel nav) con i nomi dei file generati, cosa può/non può modificare il cliente, dove finiscono i dati all'import (Storico + sRPE → TL/ACWR/report) e l'elenco dei controlli di sicurezza. Le sezioni successive scalano: FAQ=11, Basi scientifiche=12, Documentazione=13, Licenza & crediti=14.
**Test**: `npm test` **86/86** — nuove verifiche: sezione gc-scambio nella completa, rinumerazione (Licenza=14), passo coach↔cliente nella rapida.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-12 — TMS v1.0.70: consolidamento — Rinomina profilo · via checkUpdate web · Zwieback disambiguato · hardening wrapper · crediti free-exercise-db

**Tipo**: Bugfix/pulizie dal report di revisione (P1, P3, P8, P9, P11) + crediti — parte del lavoro delegata ad agenti con supervisione e test
**File coinvolti**: src/app/{13-report.js, 14-backup.js, 17-init.js, 01-costanti.js} · src/pagina/{02-stili.css, 03-corpo.html} · electron/main.js · tools/genera-alimenti.py · src/dati/{02-alimenti-usav.js, alimenti-usav.json} (rigenerati) · tests/test-app.js · README.md · package.json ×2 (1.0.70)
- **P1 — "✏ Rinomina" profilo**: bottone nel pannello del profilo (accanto a "Modifica parametri") collegato alla `renameProfile` già esistente (modale): la funzione promessa dalla Guida ora esiste davvero.
- **P3 — rimosso il vecchio controllo aggiornamenti web**: via `checkUpdate`+`cmpVer`, costanti `UPDATE_URL`/`REPO_DL_URL`, div e CSS `#update-banner`, e il blocco `webRequest` in main.js che lo neutralizzava. Gli aggiornamenti sono SOLO via electron-updater.
- **P11 — banca alimenti senza omonimi**: `genera-alimenti.py` ora legge la colonna Sinonimi e disambigua i nomi duplicati (l'ultima occorrenza resta invariata → i piani salvati non cambiano valore; le precedenti diventano "nome (Sinonimi)"). Risultato: "Zwieback" + "Zwieback (Fette biscottate integrali)", 1190 nomi tutti univoci, blob rigenerato.
- **P8 — whitelist permessi Electron**: il default `callback(true)` diventa una whitelist esplicita (`fullscreen` per il player video, `clipboard-sanitized-write`); `fileSystem` resta vincolato all'origine app://tms; tutto il resto negato.
- **P9 — path-traversal check robusto** nel protocol handler: da `startsWith` a `path.relative` (copre i casi limite tipo cartelle "renderer-x").
- **Crediti**: catalogo esercizi attribuito a free-exercise-db di yuhonas (Unlicense) in Guida §13 (tabella fonti) e README (già committato il 2026-06-12).
**Test**: `npm test` **83/83** — nuove verifiche: bottone Rinomina presente nel pannello, Zwieback disambiguato in FOODBYNAME, `checkUpdate`/`UPDATE_URL`/banner assenti · `node --check` main.js OK · diff completo revisionato riga per riga.
**Approvato da**: Marco (richiesta esplicita del blocco "piccole ma giuste")

### 2026-06-11 — TMS v1.0.69: seed installer solo "Atleta Template" (privacy) · dieta template realistica · Guida rapida riscritta · repo GitHub vetrina

**Tipo**: Privacy + dati demo + documentazione + infrastruttura repo
**File coinvolti**: **tools/genera-seed.js (NUOVO)** · electron/package.json (`predist` + extraResources → `seed/TMS_Dati`) · tools/genera-profilo-template.py (dieta nuova) · TMS_Dati/template/* (rigenerato) · src/app/{13-report.js (guida rapida), 01-costanti.js} · .gitignore · package.json ×2 (1.0.69) · CLAUDE.md
**1 · Seed dell'installer senza dati personali**: il pacchetto pubblico ora parte con il SOLO profilo "Atleta Template" (attivo). `tools/genera-seed.js` costruisce `seed/TMS_Dati/` (template + catalogo, profili.json riscritto) ed è agganciato a electron-builder via `predist`. **Nessuna perdita per nessuno**: `TMS_Dati/` del progetto resta intatta (dati di Marco inclusi), le installazioni esistenti conservano i loro dati in userData, e in dev il seed resta la root. Decisione di Marco (2026-06-11), che supera la scelta del 2026-06-10 di includere i dati reali.
**2 · Dieta del template realistica** (atleta 74,5 kg, TDEE ~2600): tre giornate complete con nomi USAV verificati e finestre asserite dal generatore — bulk 2830 kcal · mant 2412 · cut 1863, proteine ~150 g (≈2 g/kg), 14-15 alimenti per fase con olio, frutta, pesce, quark. I 3 periodi demo del tab Analisi usano la dieta nuova.
**3 · Guida rapida riscritta**: via il passo "connetti la cartella: è obbligatorio" (gate rimosso in v1.0.56!) → "apri l'app: è già pronta" con profilo demo; passi e tabella sezioni aggiornati a TUTTE le funzioni recenti (video personali, sottocategorie, scambio scheda, Periodi, tab Analisi, report digitale).
**4 · Repo GitHub come vetrina**: .gitignore rivisto (esclusi dati personali, database, generati, Doc) e push del sorgente decomposto su `main` (README con DOI e canale YouTube, CHANGELOG, src/, tools/, tests/, electron/) al posto dei file del canale dismesso.
**Test**: `npm test` 80/80 · seed verificato (solo template, active=template, 6 file) · finestre caloriche asserite nel generatore.
**Approvato da**: Marco (richiesta esplicita: "atleta template, dieta sensata, non eliminare i miei dati, guida rapida, vetrina git")

### 2026-06-11 — TMS v1.0.68: periodi alimentari datati + nuovo tab 📊 Analisi (dieta × allenamento) + sezione nel Report

**Tipo**: Feature maggiore (richiesta esplicita di Marco, da proposta P13)
**File coinvolti**: **src/app/11b-analisi.js (NUOVO)** · src/app/{05-grafici.js, 11-alimentazione.js, 13-report.js, 17-init.js, 01-costanti.js} · src/pagina/03-corpo.html (tab+pannello) · src/manifest.json (28 parti) · tools/genera-profilo-template.py (3 periodi demo) · TMS_Dati/template/alimentazione.json · tests/test-app.js · package.json ×2 (1.0.68)
**1 · Periodi alimentari** (Alimentazione → "▌ Periodi"): "📅 Registra il piano attuale come periodo…" salva una **fotografia** del piano della fase scelta (righe alimento+grammi) con **dal → al** (input calendario); elenco con fase, date, kcal/giorno calcolate e cancellazione. Safe check: date invertite, piano vuoto, **sovrapposizione** con periodi esistenti (conferma; nelle settimane comuni vale l'ultimo). Dati in `DOC.alimentazione.periodi` (alimentazione.json); kcal sempre derivate al volo.
**2 · Tab 📊 Analisi** (subito dopo Alimentazione): incrocia i periodi con le serie settimanali esistenti (`schedeAggr` per il TL, `storico_io` per peso/metabolismo) su asse comune YYYYWW, con Δ calcolati SOLO tra settimane realmente consecutive (`settConsecutive`, gestisce il cambio anno):
- **Timeline**: fasce colorate dei periodi (con kcal/giorno) + TL (asse sx) e peso (asse dx);
- **Δpeso vs bilancio calorico**: scatter (kcal piano − metabolismo vs Δpeso settimana dopo) con retta di regressione, r di Pearson e lettura "ogni 100 kcal/g ≈ X kg/sett";
- **Correlazione con ritardo**: barre dell'r di Pearson fra TL della settimana N e Δpeso a +1…+5 settimane;
- **Confronto fasi**: boxplot (min/Q1/mediana/Q3/max) di ΔTL% e Δpeso per bulk/mant/cut.
Senza periodi registrati il tab guida l'utente verso Alimentazione → Periodi. Nuovi helper riusabili in 05-grafici: `scatterChart`, `boxChart`, `regressione`, `pearson`.
**3 · Report**: nuovo toggle "Dieta × allenamento" (default attivo) con la timeline nel PDF/report digitale.
**4 · Profilo template**: rigenerato con 3 periodi demo (bulk 202545–202602, cut 202603–202610, mant 202611–202619) — i grafici sono dimostrabili out-of-the-box.
**Test**: `npm test` **80/80** — 3 periodi nel template, `settimaneTra` (date→settimane ISO), `settConsecutive` (cambio anno e buchi), `pearson`=1 su serie perfetta, kcal del periodo, tab Analisi con 4 grafici e ≥4 SVG, sezione Periodi presente, report con la nuova sezione, navigazione 11 tab.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-11 — TMS v1.0.67: fix video non riproducibili nella scheda cliente · backup col nome del profilo · Guida senza link locali · via il motto

**Tipo**: Bugfix + pulizie (richieste esplicite di Marco)
**File coinvolti**: src/app/{03-persistenza.js, 13-report.js, 14-backup.js, 01-costanti.js} · src/pagina/03-corpo.html · tests/test-app.js · package.json ×2 (1.0.67)
**1 · Fix video nella scheda esportata per il cliente** (segnalato da Marco): i `<video>` con data-URI non partivano. Causa: lo shim del ponte desktop creava i `File` **senza tipo MIME** → `readAsDataURL` produceva `data:application/octet-stream` e il tag video lo rifiuta. Doppio fix: `mimeDi(nome)` nello shim (`video/mp4`, `webm`, `json`, `png`, `jpg`) + normalizzazione difensiva del prefisso in `embedVideoFiles` (copre anche handle FSA con tipi anomali). Beneficiati anche il **Report digitale su desktop** (stesso percorso) e il player in-app.
**2 · Backup col nome del profilo attivo**: `TMS-backup-<profilo>-<data>.json` (es. `TMS-backup-wander-2026-06-11.json`); il contenuto resta l'intero archivio (tutti i profili), invariato il ripristino.
**3 · Guida §12 senza link ai PDF locali**: rimosse la colonna "Locale" (12 celle), la riga ANALISI_E_PIANO e i riferimenti alle cartelle locali; l'intro ora spiega solo DOI + Scholar (le cartelle non esistono più nel progetto dal 2026-06-10).
**4 · Rimossa ogni istanza di «Rise, Tarnished»** (footer dell'app e piè di pagina del Report).
**Test**: `npm test` **71/71** — `File` dal ponte con `type='video/mp4'`, data-URI normalizzato, Guida completa senza `Documentazione/` ma con DOI, footer senza motto, nome backup verificato via intercettazione del click.
**Approvato da**: Marco (segnalazione + richieste esplicite)

### 2026-06-11 — TMS v1.0.66: scambio scheda trainer ↔ cliente · sottocategorie a tendina · tab Profilo col nome attivo

**Tipo**: Feature ×3 (richieste esplicite di Marco)
**File coinvolti**: **src/app/15-scambio.js (NUOVO)** · src/app/{03-persistenza.js, 12-esercizi.js, 13-report.js, 17-init.js, 01-costanti.js} · src/manifest.json (27 parti) · src/README.md · tests/test-app.js · package.json ×2 (1.0.66)
**1 · Scambio scheda trainer ↔ cliente** (Profilo → sezione "Scheda ↔ cliente"):
- **📤 Esporta scheda per il cliente**: genera `Scheda_<profilo>_<data>.html` — pagina autonoma stile pergamena con la scheda settimanale per giorno (previsto in chiaro), **input compilabili** (serie/rip/peso/RIR/note per esercizio, fatica sRPE+durata per seduta; gli esercizi NON sono modificabili) e **video incorporati** col player a overlay (riuso `collectSchedaVideos`/`embedVideoFiles` del Report digitale, su conferma).
- Il cliente compila e preme **"📩 Crea il file per il trainer"** → scarica `Rientro_<slug>_<data>.json` (formato `tms-rientro` v1: profilo, date, righe, sedute).
- **📥 Importa allenamento dal cliente**: legge il rientro con **safe check**: file non valido → errore; **profilo non corrispondente** → conferma; **esercizi fuori catalogo** → conferma con elenco; modale con **data di registrazione** (→ settimana ISO via `isoWeek`/`schedaCode`); **settimana già popolata** → conferma "verranno AGGIUNTE" (stesso pattern di Registra seduta). Il merge (`applicaRientro`, pura e testabile) numera le sedute continuando da quelle esistenti, compila `macro` dal catalogo e registra le sedute sRPE in `storico_rpe`.
**2 · Sottocategorie a tendina** (tab Esercizi): le famiglie (Affondi, Allungamento, Panca…) sono ora **chiuse di default** con conteggio `(n)`; click su ▸/▾ apre/chiude; la **ricerca apre tutto** automaticamente.
**3 · Tab Profilo = nome del profilo attivo**: "👤 Wander" invece di "Profilo" (`aggiornaTabProfilo()`, aggiornato a connessione, cambio profilo, rinomina, avvio).
**Test**: `npm test` **66/66** — export HTML (input+meta), conversione data→settimana (11/06/2026=202624), `applicaRientro` (sedute numerate, macro, sRPE), **import e2e** (file → modale data → righe nella settimana scelta), file non valido senza crash, tendine chiuse/aperte, tab col nome del profilo.
**Approvato da**: Marco (richiesta esplicita, con invito a safe check)

### 2026-06-11 — TMS: DOI dei 12 paper di riferimento nel README (sezione "Crediti e fonti")

**Tipo**: Documentazione (solo README; nessuna modifica all'app)
**File coinvolti**: README.md
**Descrizione**: richiesto da Marco: tabella "Basi scientifiche dei calcoli" nel README con i 12 riferimenti peer-reviewed e relativi DOI (Scott 2016, Foster 2001, Zourdos 2016, Helms 2016, Schoenfeld 2010/2017, Hulin 2016, Gabbett 2016, González-Badillo 2010, Sánchez-Medina 2011, Weakley 2021, Plews 2013) — estratti dalla Guida §12 dell'app (DOI già verificati). Nota sul non ridistribuire i paper (link agli editori).
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-11 — TMS v1.0.65: QR "Tutorial · YouTube" nel pannello contatti

**Tipo**: Feature (collegamento al canale YouTube dei tutorial)
**File coinvolti**: src/app/{01-costanti.js, 17-init.js} · tools/genera-qr.py (nuovo) · README.md · tests/test-app.js · package.json ×2 (1.0.65)
**Descrizione**: Marco ha creato il canale YouTube dei video tutorial (https://www.youtube.com/@TrainingMonitorSystem). Nel pannello che si apre cliccando il QR in alto a destra c'è ora un terzo riquadro **"Tutorial · YouTube"** (QR + bottone "Apri i Tutorial ↗"), accanto a Instagram e GitHub.
- Costanti `YT_URL` + `QR_YT_SRC`: con URL vuoto il riquadro resta nascosto (feature dormiente); il QR (370×370, base64) si genera/aggiorna con **`tools/genera-qr.py <url>`** (string-replace asserito sulle costanti). Layout del pannello ora a 3 colonne con `flex-wrap` (840px, degrada su schermi stretti).
- Link al canale anche nel README del repo.
**Test**: `npm test` **56/56** (nuova verifica: click sul QR → pannello con riquadro Tutorial, link corretto e bottone) · `npm run verifica` OK.
**Approvato da**: Marco (richiesta esplicita; URL fornito da lui)

### 2026-06-11 — TMS v1.0.64: download aggiornamenti visibile e protetto + download differenziali (blockmap)

**Tipo**: Miglioramento flusso auto-update (solo wrapper; HTML invariato salvo bump)
**File coinvolti**: electron/main.js · tools/release.js (blockmap negli allegati) · src/app/01-costanti.js (bump) · package.json ×2
**Descrizione**: segnalato da Marco testando 1.0.62→1.0.63: dopo "Scarica e installa" sembrava non succedere nulla (diagnosi: il download c'era — 39,8/89,7 MB nella cache updater — ma senza alcun feedback; chiudendo l'app a metà, l'aggiornamento non si completa mai).
- **Percentuale visibile**: durante il download il titolo della finestra mostra "scarico l'aggiornamento… N%" e la taskbar la barra di avanzamento (`setProgressBar`); nota anche nel dialogo di consenso.
- **Chiusura trattenuta**: se si prova a chiudere col download in corso, avviso con la percentuale e default "Continua il download" ("Chiudi comunque" resta possibile: mai intrappolare l'utente se un download si incaglia). A download finito, proposta di riavvio come prima.
- **Errori a video**: se il download fallisce, dialogo con il dettaglio tecnico e promemoria che riprende da dove si era fermato (solo per download avviati dall'utente; i controlli all'avvio offline restano silenziosi).
- **Log diagnostico**: eventi update (disponibile/avviato/scaricato/ERRORE) in `userData/TMS/update.log`.
- **Download differenziali**: `release.js` ora include `TMS-Setup-<v>.exe.blockmap` tra gli allegati (caricato a posteriori anche sulla v1.0.63 pubblicata): dal secondo auto-update in poi si scarica solo ciò che è cambiato, non ~90 MB.
**Test**: `node --check` su main.js OK · `npm test` 55/55 (HTML invariato salvo versione) · flusso dialoghi non testabile in jsdom → verifica nel collaudo reale 1.0.63→1.0.64.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-11 — TMS v1.0.63: fix "Nuovo profilo" muto su desktop (via prompt()) + sottocategorie nel catalogo Esercizi

**Tipo**: Bugfix (desktop) + Feature catalogo
**File coinvolti**: src/app/{04-modal.js, 13-report.js, 11-alimentazione.js, 03-persistenza.js, 12-esercizi.js, 01-costanti.js} · package.json ×2 (1.0.63) · tests/test-app.js
**Bugfix — segnalato da Marco**: il bottone "＋ Nuovo profilo" non rispondeva nell'app desktop. Causa: usava `window.prompt()`, che **Electron non supporta** (a differenza di alert/confirm): il click moriva in un'eccezione. Stessa sorte per "aggiungi pasto" e "rinomina pasto" (Alimentazione) e per `renameProfile`. Nuovo helper **`chiediTesto(titolo, valore, cb)`** in 04-modal.js (input nel modale pergamena, OK/Annulla, Invio conferma) e sostituiti TUTTI e 4 gli usi di `prompt()` — ora zero `prompt()` nel codice app.
**Feature — richiesta da Marco**: oltre al macro gruppo muscolare, il catalogo Esercizi raggruppa ora per **sottocategoria** (famiglia di movimento: tutti gli affondi insieme, tutta la panca insieme…).
- **`sottoOf(e)`**: override manuale (campo `sotto`, editabile da ✎ → "Sottocategoria") → 21 regole sul nome (Squat, Affondi, Stacco, Panca/Distensioni, Curl, Tricipiti, Trazioni, Rematore, Alzate, Core…) → fallback dalla `categoria` del database (stretching→Allungamento, pliometria/olimpici→Olimpici/Esplosivi, strongman, cardio) → "Varie". Copertura sul catalogo reale: **742/883 classificati (84%)**, 24 famiglie, 141 in Varie.
- Tab Esercizi: ordinamento macro → sottocategoria → nome con **intestazioni di sottocategoria** dentro ogni gruppo; la ricerca filtra anche per sottocategoria; nessun dato del catalogo modificato (derivazione a runtime: vale anche per i cataloghi già salvati dagli utenti).
**Test**: `npm test` **55/55** — regressione e2e "Nuovo profilo" (click → modale → conferma → profilo creato), derivazione sottocategorie su nomi reali, override manuale, fallback categoria, intestazioni renderizzate; verifica copertura standalone su tutti gli 883.
**Approvato da**: Marco (segnalazione + richiesta esplicita)

### 2026-06-10 — TMS v1.0.62: video personali (override dei video integrati, con toggle)

**Tipo**: Feature (tab Esercizi + player + Report digitale + shim persistenza)
**File coinvolti**: src/app/{12-esercizi.js, 13-report.js, 03-persistenza.js, 01-costanti.js} · package.json ×2 (1.0.62) · tests/test-app.js (T1c + origine https per localStorage)
**Descrizione**: richiesto da Marco: i video di base restano integrati, ma l'utente può caricare i propri e scegliere quale set usare.
- **Video personali in `TMS_Dati/video/`** (stesso nome file del catalogo): su desktop finiscono nei dati locali dell'utente (sopravvivono ad aggiornamenti e reinstallazioni; il seed integrato resta intatto), nel browser nella cartella collegata.
- **Caricamento dall'app**: ✎ esercizio → sezione "Video personale" → "⭱ Carica video personale…" (file picker; usa il nome del campo Video) con stato presente/assente e "✕ Rimuovi personale". Al primo caricamento proposta di attivare il toggle.
- **Toggle "Video personali"** nel tab Esercizi (persistito in `localStorage`, `tms-video-pers`): OFF = sempre i predefiniti integrati; ON = il personale dove esiste, **fallback automatico** al predefinito dove no.
- **Risoluzione centralizzata** (`videoSorgente`): vale per il player ▶ (Allenamento + Esercizi, badge "video personale" nel titolo) e per i video incorporati nel **Report digitale**.
- **Shim `localDirHandle` ora supporta la scrittura BINARIA** (`createWritable` accetta Blob/ArrayBuffer/TypedArray, concatena e passa `Uint8Array` al ponte; `fs.writeFile` di Node ignora l'encoding per i buffer — verificato standalone). Nessuna modifica a main.js/preload.js.
**Test**: `npm test` **48/48** — nuovo scenario T1c: toggle OFF→predefinito, upload binario via ponte (7 byte verificati intatti in `TMS_Dati/video/`), toggle ON→personale, fallback se personale assente, rimozione→ritorno al predefinito; suite jsdom ora con origine https (localStorage reale nei test). NB jsdom: riproduzione video reale non testabile → verifica in app.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.61: profilo dimostrativo "Atleta Template" nel seed (con diario sedute durata+intensità)

**Tipo**: Dati seed (nessuna modifica al codice dell'app; HTML invariato salvo bump versione)
**File coinvolti**: TMS_Dati/template/{scheda,storico,corpo,alimentazione}.json (nuovi) · TMS_Dati/profili.json (lista: wander + template, attivo wander) · tools/genera-profilo-template.py (nuovo, rigenerabile) · tests/test-app.js (nuovo scenario T1b) · src/app/01-costanti.js (bump) · package.json ×2
**Descrizione**: richiesto da Marco: profilo template con dati simili ai suoi ma leggermente diversi, completo della parte durata/intensità delle sedute.
- **"Atleta Template"** (slug `template`): atleta fittizio M, 1998, 178 cm, ~74,5 kg — stessa struttura e stessi esercizi di Wander, carichi ~90% arrotondati al mezzo kg, note personali di setup rimosse, obiettivo dimostrativo compilato. 40 righe scheda · 896 righe storico (25 settimane) · 15 misure corpo (trend con BMI ricalcolato sull'altezza) · **125 voci `storico_rpe`** (durata in minuti + sRPE per OGNI seduta, 5/settimana, con 2 settimane di scarico) → Training Load, monotonia e ACWR popolati da subito · alimentazione su TUTTE e tre le fasi (bulk/mant/cut), solo alimenti verificati nella banca USAV; `useRpe`+`useRir` attivi, fase attiva `mant`.
- Generato da **`tools/genera-profilo-template.py`** (deterministico, rigenerabile); il profilo attivo del seed resta `wander`.
- **Test**: nuovo scenario **T1b** nella suite: avvio desktop sul SEED REALE (stub tmsFS precaricato con i file veri di TMS_Dati), profili registrati, `switchProfile("template")`, conteggi esatti (40/896/125), `useRpe`/altezza, 7 tab renderizzati sul profilo template → **`npm test` 40/40**.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.60: aggiornamenti con consenso, anteprima novità e avviso "aggiornamento maggiore"

**Tipo**: Feature wrapper (flusso auto-update) + release di collaudo
**File coinvolti**: electron/main.js · src/app/01-costanti.js (bump) · package.json ×2 (1.0.60) · tools/release.js (pulizia dist pre-build)
**Novità del flusso di aggiornamento** (richiesto da Marco): `autoDownload` disattivato — quando c'è una release nuova l'app **chiede prima di scaricare**, mostrando un'**anteprima delle novità** (corpo della release GitHub, ripulito da markdown/HTML e troncato a ~900 caratteri). Se la versione sale nella cifra di mezzo o nella prima (es. **1.0.4 → 1.1.4**) il dialogo diventa un avviso di **AGGIORNAMENTO MAGGIORE** (icona warning). Confermato il download, a fine scaricamento resta la proposta di riavvio (o installazione alla chiusura). Logica `isMaggiore`/`anteprimaNote` verificata con test standalone (6 casi versione + markdown/HTML/troncamento). NB: il nuovo dialogo appare aggiornando DA 1.0.60 in poi; chi ha la 1.0.59 vede ancora il vecchio flusso per quell'unico passaggio.
**Descrizione**: richiesto da Marco: versione successiva alla 1.0.59 per verificare il flusso di auto-update dell'app installata (electron-updater + GitHub Releases). Nessuna modifica al codice: solo `APP_VERSION`/`RELEASE_NOTE`. Procedura di collaudo: installare la 1.0.59 in locale, pubblicare su GitHub SOLO la v1.0.60 (exe + latest.yml), riaprire l'app installata → deve scaricare l'aggiornamento e proporre il riavvio.
- **Fix pipeline**: il primo build NSIS è fallito ("no files found" su un video) per residui della build precedente in `electron/dist/`; `tools/release.js` ora svuota `dist/` prima di electron-builder. Con staging pulito il build riesce.
- **Scoperta durante la diagnosi**: dei 883 mp4 in `database/video/`, **882 sono copie byte-identiche dello stesso clip da 121 KB** (es. `3_4_Sit-Up.mp4`); l'unico video distinto è `Barbell_Bench_Press_-_Medium_Grip.mp4` (14 MB). **Chiarito da Marco: sono template intenzionali** — registrerà i video reali nel tempo, sostituendo i file a parità di nome (P12 nel report). Per questo l'exe pesa ~90 MB e non ~200: l'archivio solido comprime i duplicati.
**Test**: `npm run release` (build + sintassi + jsdom 29/29 + installer da staging pulito).
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS: pipeline ufficiale banca dati alimenti (Excel USAV → JSON dedicato → blob FOOD) — dati e artefatti INVARIATI

**Tipo**: Infrastruttura dati (nessuna modifica funzionale; blob FOOD riprodotto byte per byte)
**File coinvolti**: tools/genera-alimenti.py (nuovo) · src/dati/alimenti-usav.json (nuovo, JSON dedicato con metadati) · package.json (`npm run alimenti`) · src/README.md
**Descrizione**: richiesto da Marco: estrarre i dati alimentari da `Doc/Banca_dati_svizzera_dei_valori_nutritivi.xlsx` per i calcoli dell'Alimentazione, con JSON dedicato. L'analisi ha dimostrato che il blob `FOOD` (1190 alimenti) proveniva già da quell'Excel ma senza alcuno strumento nel progetto: ora la pipeline è ufficiale e riproducibile.
- **`tools/genera-alimenti.py`** (`npm run alimenti`): legge il foglio "Alimenti generici" (header riga 3, triplette valore/deduzione/fonte), mappa 27 nutrienti per chiave (`zuccheri` = glucidi disponibili cioè CARBOIDRATI, `zucch` = di cui zuccheri; vit. A = colonna **RAE**, verificato su 763/764 casi discriminanti), converte i valori speciali con le regole storiche (`tr.`/`nd` → 0, `<X` → X, vuoto → null) e scrive sia il JSON dedicato sia il blob `/*__FOOD_JSON__*/`.
- **Prova di fedeltà**: il blob rigenerato è **byte-identico** (md5 9db4e9f9…) a quello in produzione → zero modifiche a dati, artefatti e versione. Il foglio "Prodotti di marca" (30 alimenti) resta escluso come da scelta storica.
- **Scoperta**: "Zwieback" è duplicato nella banca dati svizzera (2 righe: sinonimi "Fette biscottate integrali" vs "Fette biscottate"); nell'app `FOODBYNAME` tiene l'ultimo → proposta P11 nel report di revisione (disambiguare i nomi).
**Test**: generatore eseguito → blob INVARIATO · `npm run verifica` OK · `npm test` 29/29.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.59: rimossi il bottone "Disconnetti" e il tab Dev

**Tipo**: Rimozione feature (richiesta esplicita)
**File coinvolti**: src/pagina/03-corpo.html · src/app/{01-costanti.js, 03-persistenza.js, 17-init.js} · src/app/15-dev.js (ELIMINATO) · src/manifest.json (26 parti) · package.json ×2 (1.0.59) · tests/test-app.js · CLAUDE.md · src/README.md
**Descrizione**: richiesto da Marco.
- **Disconnetti**: rimossi il bottone in alto a destra, `disconnectDirectory()` e ogni riferimento. Con l'avvio sempre sui dati locali (v1.0.56) la disconnessione non aveva più senso; "⛓ Connetti cartella" resta (collegamento per la sessione corrente e modalità browser).
- **Tab Dev** (diario/TODO interno, solo master): rimossi bottone tab, pannello, `renderDev`/`loadDev`/`persistDev`, l'array `DEV`, la costante `SHARE_ENABLED` e l'intera parte `src/app/15-dev.js`. Le note salvate restano in `localStorage` (`tms-dev`) ma non sono più lette: nessuna perdita, solo orfane.
**Test**: `npm test` **29/29** (nuove verifiche: bottone+funzione Disconnetti assenti, tab/pannello/funzioni/costante Dev assenti, navigazione 10 tab invariata, regressioni desktop/browser invariate) · sintassi OK · `npm run verifica` OK.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.58: rimosso l'indicatore del percorso in alto a destra

**Tipo**: Pulizia UI (richiesta esplicita) — prima release costruita dal sorgente decomposto `src/`
**File coinvolti**: src/app/{03-persistenza.js, 01-costanti.js} → artefatti rigenerati con `npm run build` (md5 ab775b46…, identici tra loro) · package.json + electron/package.json (1.0.58) · tests/test-app.js (estesa)
**Descrizione**: richiesto da Marco: via la scritta "TMS (dati locali)/TMS_Dati · wander" in alto a destra (residuo del check percorso). Rimossa `connOnTxt()`; `setConn` ora **nasconde l'intero indicatore quando la connessione è riuscita** e lo mostra solo per gli stati utili: "connessione…", "errore: …", "errore scrittura", "non connesso", "permesso negato". I bottoni Connetti/Disconnetti restano invariati.
**Test**: `npm test` **28/28** (nuove verifiche: indicatore nascosto a connessione riuscita su desktop; visibile con "non connesso" nel gate browser) · sintassi OK · `npm run verifica` OK (artefatti = sorgente).
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS: fix packaging — preload.js mancante dai "files" di electron-builder

**Tipo**: Bugfix packaging (solo installer; nessuna modifica all'HTML)
**File coinvolti**: electron/package.json
**Descrizione**: scoperto durante la revisione critica: `build.files` elencava solo `main.js, renderer/**, build/**` — **`preload.js` non veniva impacchettato** nell'app installata. Senza preload niente ponte `window.tmsFS` → nell'installer la modalità dati locali automatici non poteva attivarsi (l'app ricadeva sul flusso browser/FSA: plausibile concausa dei gate visti all'avvio). In sviluppo (`npm start`) il problema non si manifesta perché Electron legge i file dalla cartella. Aggiunto `"preload.js"` ai `files`. **Da verificare al prossimo `BUILD.bat`**: l'app installata deve partire direttamente sui dati locali.
**Test**: JSON valido; la verifica vera richiede il build NSIS (non testabile in jsdom).
**Approvato da**: Marco (rientra nella revisione richiesta)

### 2026-06-10 — TMS: sorgente decomposto in src/ + build riproducibile + suite test (HTML invariato) · scrittura atomica nel ponte desktop

**Tipo**: Infrastruttura / qualità (revisione critica completa; nessuna modifica funzionale)
**File coinvolti**: **src/** (nuova, 27 parti + manifest + README) · **tools/**{build.js, controlla-sintassi.js} (nuovi) · **tests/**test-app.js (nuova) · package.json + .gitignore (nuovi, root) · electron/main.js (scrittura atomica) · CLAUDE.md (workflow nuovo) · Doc/REVISIONE_CODICE_2026-06-10.md (nuovo report; in origine in Documentazione/, cartella poi rimossa dal progetto)
**Descrizione**: richiesto da Marco ("analizza tutto il codice e ottimizza, le funzionalità non devono cambiare").
- **Sorgente decomposto**: l'HTML monolitico (~1,2 MB = ~800 KB dati FOOD/SEED + ~199 KB html2canvas + ~177 KB codice in 18 sezioni) ora vive in `src/` (pagina/, lib/, dati/, app/ — un file per sezione, righe normali). `tools/build.js` concatena byte per byte secondo `src/manifest.json` e scrive entrambi gli artefatti; `--verifica` controlla senza scrivere; avviso se le versioni (sorgente vs package.json) sono disallineate. **L'artefatto riassemblato è md5-identico (40888b96…) al v1.0.57 esistente: zero modifiche funzionali per costruzione, APP_VERSION invariata.**
- **Test formalizzati**: `tests/test-app.js` (jsdom, 26 verifiche su 5 scenari desktop/browser, versione letta dal sorgente) + `tools/controlla-sintassi.js`; `npm run build / verifica / test` dalla root.
- **Scrittura atomica** in `electron/main.js` (`tmsfs:writeFile`): temp + rename (semantica verificata su Windows) con fallback diretto — un crash a metà scrittura non può più corrompere i JSON dei dati. Unica modifica di codice attivo; solo wrapper, entrerà nel prossimo installer.
- **Revisione critica completa** in `Doc/REVISIONE_CODICE_2026-06-10.md`: punti di forza, 10 proposte prioritizzate in attesa di approvazione (tra cui: `renameProfile` codice morto vs Guida che promette la rinomina; `REF.esercizi` vuoto = fallback catalogo inerte; `checkUpdate` legacy; git init).
**Test**: build `--verifica` OK su entrambi gli artefatti (md5 invariato) · `npm test` 26/26 + sintassi OK · `node --check` su main.js OK · semantica temp+rename verificata standalone su Windows (rimpiazzo file esistente, nessun residuo).
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.57: rimosso il banner "Cartella inattesa" (check percorso dismesso)

**Tipo**: Rimozione feature (residuo della modalità cartella collegata)
**File coinvolti**: Training Monitor System.html · electron/renderer/index.html (copia, md5 verificato) · electron/package.json (version 1.0.57) · CLAUDE.md
**Descrizione**: segnalato da Marco: in modalità dati locali appariva il banner "⚠️ Cartella inattesa: hai collegato TMS (dati locali)…" — il check del nome cartella (`checkDir` vs `EXPECTED_DIR='TMS'`) era pensato per la modalità cartella collegata e in locale scattava sempre (lo shim si chiama "TMS (dati locali)"). Funzione dismessa: rimossa con tutti i riferimenti.
- Rimossi: funzioni `checkDir`/`showDirWarn`/`hideDirWarn`, div `#dir-warn` (testo + bottone "Ricollega"), blocco CSS `.dir-warn`, chiamata `checkDir(dirHandle)` in `connectFlow`, `hideDirWarn()` in `disconnectDirectory`, handler `dir-warn-fix` in `init`. `EXPECTED_DIR` **resta** (usata nei testi del gate di connessione browser; commento aggiornato).
- Bump `APP_VERSION` 1.0.57 + `RELEASE_NOTE`; allineato `electron/package.json`.
**Test**: `node --check` su script estratto OK · **jsdom 27/27** (stessa suite della v1.0.56 estesa): banner assente dal DOM, funzioni rimosse (`typeof === 'undefined'`), nessun riferimento residuo nel sorgente (assert Python), `connectFlow` e `disconnectDirectory` senza eccezioni, avvio desktop locale senza gate invariato, regressione gate browser (reconnect/first/unsupported) invariata, 10 tab ok. md5 root=renderer verificato.
**Approvato da**: Marco (richiesta esplicita)

### 2026-06-10 — TMS v1.0.56: avvio desktop sempre sui dati locali (rimosso il gate "Ricollega la cartella")

**Tipo**: Bugfix avvio / semplificazione modalità dati
**File coinvolti**: Training Monitor System.html · electron/renderer/index.html (copia, md5 verificato) · electron/package.json (version 1.0.56) · CLAUDE.md
**Descrizione**: segnalato da Marco: all'avvio dell'app desktop compariva il gate "Ricollega la cartella" — residuo della vecchia modalità "cartella collegata", ormai dismessa. Causa: in `init()` un handle FSA salvato in IndexedDB (collegamento cartella di versioni precedenti) aveva priorità sui dati locali; in Electron `requestPermission` senza gesto utente fallisce → gate, e il fallback `localDirHandle()` non scattava (era solo nel ramo "nessun handle salvato" e nel `catch`).
- **Fix in `init()`**: su desktop (`window.tmsFS` presente) l'avvio va **sempre** in modalità dati locali automatici (`localDirHandle('')` → `TMS_Dati`), senza alcun gate; un eventuale handle FSA residuo in IndexedDB viene ignorato e **rimosso** (`idbDel`). Il flusso FSA con riconnessione/gate resta **solo per il browser** (Chrome/Edge senza ponte). Nota: il collegamento manuale di una cartella dal Profilo resta possibile ma vale per la sessione corrente — al riavvio l'app desktop torna ai dati locali.
- Bump `APP_VERSION` 1.0.56 + `RELEASE_NOTE`; allineato `electron/package.json`; aggiornata la sezione architettura dati di CLAUDE.md.
**Test**: `node --check` su script estratto OK · **jsdom 24/24** (stub `tmsFS` + mock IndexedDB pre-popolato con handle stantio, `showDirectoryPicker` presente come in Electron): T1 bug-scenario → nessun gate, `dirHandle._local`, `requestPermission` del vecchio handle mai chiamata, handle rimosso da IndexedDB, persistAll via ponte (profili+esercizi JSON validi), 10 tab senza eccezioni · T2 desktop senza handle invariato · T3 browser FSA+handle → gate "Ricollega" invariato · T4 browser FSA senza handle → gate "Connetti" · T5 senza FSA/ponte → gate "non supportato". **Controprova**: stesso scenario T1 sull'HTML v1.0.55 originale riproduce il bug (gate "Ricollega la cartella" visibile). md5 root=renderer verificato.
**Approvato da**: Marco (richiesta esplicita di fix)

### 2026-06-10 — TMS v1.0.55: dati inclusi nell'app desktop (doppia modalità, niente cartella obbligatoria)

**Tipo**: Feature architetturale (Piano B HANDOFF §8) + distribuzione
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/electron/{main.js, preload.js (nuovo), package.json, renderer/index.html} · Claude/TMS.md · Claude/INDEX.md
**Descrizione**: deciso da Marco: l'installer porta con sé **tutti i dati** (catalogo 883 + video 121 MB + TMS_Dati completo, ~200 MB) e l'app non richiede più di collegare una cartella.
- **Doppia modalità**: se una cartella è collegata (handle in IndexedDB) → File System Access come prima (Marco la usa con MEGA); altrimenti, su desktop, **dati locali automatici** senza gate. Nel browser senza FSA: gate invariato.
- **Ponte `window.tmsFS`** (preload + IPC, renderer sandboxato): exists/readFile/writeFile/mkdir/remove con percorsi relativi validati. **Scritture sempre in `userData/TMS`** (sopravvivono ad aggiornamenti/reinstallazioni); **letture overlay**: prima userData, poi il **seed di sola lettura** dell'installer (`resources/TMS` = TMS_Dati+database; in dev la cartella TMS reale). Niente copia al primo avvio.
- **Shim `localDirHandle()`** nell'HTML: imita l'interfaccia FSA usata dall'app (queryPermission/requestPermission/getDirectoryHandle/getFileHandle/getFile/createWritable/removeEntry) sopra il ponte → `connectFlow`, `readJson/writeJson`, `persistAll`, video e report **invariati**. Ritocchi: init (fallback locale al posto del gate), disconnectDirectory (su desktop torna ai dati locali con reload), pickDirectory (annullare il picker non blocca il gate in modalità locale).
- **Installer assistito**: NSIS `oneClick:false` + scelta del percorso di installazione (mostra dove installa, default `AppData\Local\Programs\Training Monitor System`); `extraResources` = TMS_Dati + database (escluso `exercises eng.zip`).
**Test**: `node --check` su script estratto, main.js, preload.js OK · **jsdom 23/23**: modalità locale con stub tmsFS (auto-connessione senza gate, dirHandle._local, catalogo dal seed, profilo wander, persistAll scrive via ponte, JSON validi) + regressione browser (senza ponte/FSA gate invariato, 9 tab ok, shim inerte). md5 vault=renderer verificato.
**Approvato da**: Marco

### 2026-06-10 — TMS v1.0.54: rimosso il Pacchetto condivisione + progetto Electron unito in Io/TMS/electron/

**Tipo**: Rimozione feature (distribuzione) + riorganizzazione cartelle
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS-Electron/ → **Io/TMS/electron/** (spostata) · Io/TMS/electron/{package.json, SYNC_HTML.bat, README.md, renderer/index.html} · Claude/TMS.md · Claude/INDEX.md
**Descrizione**: deciso da Marco: "d'ora in poi è un'app" — il Pacchetto condivisione non serve più, e senza di esso il progetto Electron può vivere dentro la cartella TMS.
- **HTML v1.0.54**: rimosso l'intero blocco "Pacchetto di condivisione" (~18 KB): funzioni `_crc32`, `zipStore`, `shareTemplate`, `cleanSource`, `addTmsTree`, `buildGitReadme`, `buildShareChangelog`, `makeSharePackage`; bottone "📦 Pacchetto condivisione" e sezione "▌ Condivisione" del tab Dev; handler `dev-share`; costanti `SHARE_HTML_NAME`, `SHARE_ZIP_NAME`, `RELEASE_LOG`. `SHARE_ENABLED` **resta** (gate del tab Dev). Aggiornati i testi: callout Dev, Guida (Doc/ non più "inclusa nel pacchetto"), commento RELEASE_NOTE. `checkUpdate`/`cmpVer` intatti (neutralizzati dal wrapper desktop).
- **Cartelle**: `Io/TMS-Electron/` spostata in `Io/TMS/electron/`; `SYNC_HTML.bat` aggiornato al nuovo percorso relativo; `renderer/index.html` = copia 1.0.54 (md5 verificato); `package.json` → 1.0.54; dist 1.0.53 (mai pubblicata) eliminata. Esclusioni MEGA da aggiornare: `Io/TMS/electron/node_modules/` e `dist/`.
**Test**: `node --check` sullo script estratto OK + **jsdom 26/26**: caricamento senza errori, APP_VERSION/RELEASE_NOTE nuove, funzioni e costanti share assenti, `SHARE_ENABLED`/tab Dev presenti e renderizzati senza errori, bottone pacchetto assente, diario Dev intatto, `checkUpdate`+`cmpVer` presenti, showTab su tutti i 9 tab senza eccezioni.
**Approvato da**: Marco

### 2026-06-10 — TMS Desktop: app Electron con installer auto-aggiornante (canale HTML dismesso)

**Tipo**: Infrastruttura / Distribuzione (nessuna modifica all'HTML dell'app)
**File coinvolti**: Io/TMS-Electron/ (nuovo progetto: main.js, package.json, renderer/index.html = copia v1.0.53, build/icon.ico, SYNC_HTML/START/BUILD.bat, README.md) · Io/TMS/version.json e README.md → spostati in zzz_superati/ · Claude/TMS.md · Claude/INDEX.md
**Descrizione**: il TMS diventa un'**app desktop Windows**.
- **Wrapper Electron**: l'HTML (copia identica, md5 verificato) è servito dallo scheme privilegiato sicuro `app://tms` → File System Access API attiva e origine stabile; renderer sandboxato (contextIsolation, no nodeIntegration). Permesso `fileSystem` auto-concesso alla sola origine app://tms → **riconnessione automatica** alla cartella come nel browser (Electron non ha la UI permessi di Chrome, senza handler l'app si fermava al gate ad ogni avvio).
- **Aggiornamenti**: installer NSIS 1-click (`TMS-Setup-<v>.exe`) + electron-updater su **GitHub Releases** (tag `v<versione>`, allegare exe + `latest.yml`); il vecchio banner `checkUpdate()` è neutralizzato dal wrapper bloccando il fetch di `version.json` (HTML intatto). Deciso in corso d'opera: si parte dal target portatile dell'handoff → **installer auto-aggiornante**, **canale unico desktop** (HTML/Pacchetto condivisione dismessi come flusso di distribuzione).
- **Pulizia**: `version.json`+`README.md` (mirror del canale HTML) da Io/TMS/ a `zzz_superati/`; dist/ portatile eliminata; HANDOFF.md marcato storico; da escludere `node_modules/`+`dist/` dalla sync MEGA (azione manuale Marco).
**Test**: npm start su PC Marco — gate connessione, collegamento cartella TMS, catalogo 883, salvataggio storico, video, Report PDF e digitale: **OK**. Riconnessione automatica: fix applicato, conferma test al riavvio successivo. Installer: build in corso al momento della voce. Sintassi main.js/package.json verificate.
**Approvato da**: Marco

### 2026-06-10 — TMS v1.0.53: pacchetto condivisione completo + rimossa la modalità "in locale"

**Tipo**: Feature (distribuzione) + UX
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/CHANGELOG.md
**Descrizione**: due modifiche.
- **Pacchetto condivisione**: l'HTML non è più un file sciolto nel `<versione>.zip` esterno (sta già dentro `TMS.zip`). `TMS.zip` ora è costruito da `addTmsTree()` che zippa **l'intera cartella TMS dal disco** — app "pulita" (`cleanSource`) + dati reali + `database/` (json + video) — **escludendo** `Documentazione/`, `zzz_superati/` e `database/exercises eng.zip`. Alert riscritto.
- **Rimossa la modalità "in locale"**: tolto il pulsante "Continua in locale" dal gate, eliminata la funzione `useLocal()` e il suo handler, ripulito `gateShow` (niente più `skip`); i browser senza File System Access (Firefox/Safari) ora si fermano con messaggio (niente fallback). La copia distribuita non incorpora più il catalogo (`shareTemplate` → `ref.esercizi:[]`): richiede comunque la cartella, da cui carica `esercizi.json`. Testi di Guida, LEGGIMI e README aggiornati ("collegare la cartella è obbligatorio"). Resta solo qualche regola CSS inerte `.overlay__skip`.
**Nota operativa**: durante la sessione il file nel vault era stato modificato a mano (percorso video → `database/video`); le patch sono state applicate **direttamente sul file aggiornato** per non perdere quella modifica (il walk del pacchetto include comunque `database/video`). **Test jsdom NON eseguito**: il sandbox era irraggiungibile (VM non avviata); modifiche applicate su esplicita richiesta di Marco con possibilità di rollback. Da rifare `node --check` + jsdom appena il sandbox torna.
**Approvato da**: Marco

### 2026-06-10 — TMS v1.0.52: catalogo esercizi unificato sul database (883) + migrazione storico

**Tipo**: Feature (architetturale) + Dati + Migrazione
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/TMS_Dati/esercizi.json (rigenerato, backup `esercizi.pre-database.bak.json`) · Io/TMS/database/ (873 arricchiti + 10 custom) · Io/TMS/version.json · Claude/CHANGELOG.md
**Descrizione**: il catalogo esercizi non è più hardcoded nell'HTML: ora l'app si riferisce **solo al database** `Io/TMS/database/`.
- **Database arricchito**: ai 873 esercizi tradotti aggiunti i due dati che servono al motore: **`macro`** (gruppo: Gambe/Pettorali/Schiena/Spalle/Braccia/Core/**Cardio**) e **`fattore`** (peso Training Load, scala 0–1,05, assegnato a regole per meccanica/categoria/attrezzatura, ritoccabile a mano). `target` e `tipo` restano **derivati** (da muscoli_primari/secondari e meccanica/categoria), niente ridondanza.
- **Esercizi custom importati**: i 10 esercizi del vecchio catalogo usati nello storico ma assenti dal DB (Dragon Flag, Bayesian Cable Curl, z-twists, Affondi/Split squat, Alzate a Y, Dumbbell Jump Squat, French press, Lat Pull Over, Pull-up corda al cavo basso, Shrug) aggiunti al database (`CUSTOM_*.json`) coi loro metadati. Totale **883**.
- **Build**: `esercizi.json` (in `TMS_Dati/`) ora è **generato** dal database (script `outputs/build_esercizi.py`, ri-eseguibile); 883 voci, ~983 KB.
- **HTML**: svuotato `REF` (catalogo interno rimosso); aggiunto gruppo **Cardio** a `GRUPPI`; senza cartella collegata il catalogo è **vuoto con avviso**; `MAINLIFTS` rimappati ai nomi del database; nuova migrazione **`migrateExNames()`** che rinomina lo storico e la scheda ai nuovi nomi (mappa di 19 voci) con **backup** (`storico.backup.json`, ora include anche la scheda). I 4 nomi già coincidenti e i 10 custom restano invariati.
- **Dati reali (profilo Wander)**: 608 record di storico su 896 verranno rinominati alla prima apertura (backup automatico); scheda settimanale (40 righe) idem.
**Test**: `node --check` ok + **jsdom 18/18**: REF vuoto, GRUPPI con Cardio, MAINLIFTS rimappati, EX_RENAME 19 voci, catalogo 883 caricato, lookup+fattore main lift, gruppo Cardio nel catalogo, migrazione storico+scheda (rinomina, custom preservati, macro aggiornato), **idempotenza** (2ª esecuzione = 0 modifiche), render tab Esercizi mostra 883 + gruppo Cardio. Backup `esercizi.pre-database.bak.json` creato.
**Approvato da**: Marco

### 2026-06-09 — TMS v1.0.51: risolto bug riproduzione video

**Tipo**: UX / Fix **File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md **Descrizione**: quando si chiudeva il video dal player non smetteva di essere riprodotto in back ground, risolto

### 2026-06-09 — TMS v1.0.50: campo Note in Allenamento multiriga (textarea auto-espandibile)

**Tipo**: UX / Fix **File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md **Descrizione**: il campo Note nella tabella scheda (tab Allenamento) era un `<input>` a singola riga che troncava il testo se superava la larghezza. Sostituito con un `<textarea class="note-area">` che:

- **va a capo automaticamente** quando il testo supera la larghezza della cella;
- **si espande in altezza** per mostrare tutto il contenuto senza scrollbar (resize:none, overflow:hidden);
- al **caricamento** (`renderAllenamento`) inizializza l'altezza di tutte le note esistenti;
- durante la **digitazione** (listener `input` delegato sul panel) adatta l'altezza in tempo reale;
- lo stile eredita font e dimensione della tabella, `vertical-align:top` per allineamento corretto con le altre celle; le note vuote restano alte una riga come prima. Il salvataggio (delegation handler `oninput` → `e.target.value`) funziona identico a prima perché `<textarea>` espone lo stesso `.value`. **Test**: `node --check` ok + jsdom: 40 `.note-area` TEXTAREA trovate nella scheda seed (tra cui `"H 80 - S 50"`, `"3" discesa 1" fermo"`); tab Allenamento renderizza senza errori; sintassi JS ok. **Approvato da**: Marco

### 2026-06-08 — TMS v1.0.49: export "Report digitale" HTML mobile con video (Fase 2)
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: seconda parte della feature video. Nuovo bottone **📱 Report digitale** nel tab Report (accanto a "⬇ Scarica PDF", che resta) + checkbox **video** (default ON). Genera un file **HTML standalone, mobile-friendly**, da inviare al cliente e aprire sullo smartphone:
- responsive (`<meta viewport>`, container max 820px, `.cards` flex, tabelle `overflow-x:auto`, grafici SVG a larghezza piena, breakpoint ≤560px), **tema chiaro forzato** (`data-theme="giorno"`);
- contenuto = lo stesso del report (`.rep-doc`, sezioni rispettano i toggle), più una sezione **"▶ Video degli esercizi"** con un `<video controls playsinline>` per ogni esercizio della scheda che ha un video;
- **video incorporati come data-URI** (`FileReader.readAsDataURL` sui file di `TMS/Video/` via `dirHandle`) → un unico file autonomo che funziona **offline** sul telefono, niente dipendenze esterne;
- avviso se il file supera ~20 MB (i video pesano); se i video sono disattivati o la cartella non è collegata, genera il report senza video.
Funzioni: `collectSchedaVideos`, `embedVideoFiles`, `buildVideoSection`, `exportDigitalReport`. Il **PDF è invariato**.
**Decisione di design**: video locali e portatili (no hosting online); per il cliente il "collegamento" avviene incorporando i video nel file HTML (l'unica via realmente offline+smartphone). Limite noto: con molti video il file diventa grande per la chat — da valutare insieme ("vediamo come viene").
**Test**: `node --check` ok + jsdom (11): `buildVideoSection` (player+data-URI), `collectSchedaVideos`, bottone+checkbox presenti, export no-video → HTML standalone valido (DOCTYPE, viewport, tema giorno, contiene report e scheda), download `Report_*.html`. Verificato a parte che `FileReader.readAsDataURL` produce il data-URI.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.48: video tutorial per esercizio (Fase 1 — riproduzione in-app)
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: prima parte della feature video (concordata: video locali e portatili in `TMS/Video/`).
- **Modello dati**: campo opzionale `video` (nome file) per esercizio nel catalogo `esercizi.json`; helper `videoOf(nome)` (lookup `ESBYNAME`). Retrocompatibile.
- **Editor**: nel modale di modifica esercizio nuovo campo "Video — nome file in TMS/Video/ (es. squat.mp4)"; salvato nel catalogo.
- **Box ▶**: gli esercizi con video mostrano un box play (classe `.vidbtn`) sia nella **lista Esercizi** sia nella **scheda** (Allenamento); chi non ha video non mostra nulla.
- **Player**: `playVideo(nome)` legge il file da `TMS/Video/<nome>` via il `dirHandle` (File System Access), crea un object URL e apre un modale con `<video controls autoplay playsinline>` (modale allargato a 760px). Revoca dell'URL precedente per evitare leak. Se la cartella non è collegata (modalità "in locale") avvisa.
- **Pacchetto condivisione**: inclusa anche la cartella `Video/` nello zip (come `Doc/`), così i video viaggiano con il pacchetto.
**Da fare lato utente**: creare la cartella `Video/` dentro `TMS/` e metterci i file; impostare il nome file nel catalogo esercizi.
**Prossima fase (Fase 2)**: export "Report digitale" HTML mobile-friendly con i video incorporati, accanto al PDF (PDF mantenuto).
**Test**: `node --check` ok + jsdom (10): `videoOf` vuoto/valorizzato, box ▶ in lista e scheda, campo `ex-video` nel modale + salvataggio, `playVideo` senza cartella → avviso, esercizio senza video → niente ▶.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.47: link "📖 Completa" cliccabile nella Guida rapida
**Tipo**: UX (minore)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: nella Guida rapida le due menzioni testuali "**📖 Completa**" (callout introduttivo + "Vuoi sapere come si calcola tutto e come leggere ogni grafico?") ora sono **cliccabili** e aprono la **Guida completa**. Implementazione pulita: sostituito `<b>📖 Completa</b>` con uno `<span data-gmode="completa">` stilizzato a link; l'handler già presente in `renderGuida` (`#panel-guida [data-gmode]` → `guidaMode=...; renderGuida(); scrollTo(0,0)`) lo aggancia in automatico, quindi nessun nuovo handler.
**Test**: `node --check` ok + jsdom (4): lo `span[data-gmode=completa]` è presente nei callout, il clic passa alla Guida completa (compare "Logica dei calcoli/Indicatori & formule"); changelog ≤10.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.46: pulizia commenti interni (riferimenti ad altri progetti)
**Tipo**: Pulizia (commenti, nessun impatto funzionale)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: rimossi da **commenti** del sorgente i riferimenti ad altri progetti di Marco: "**SustEner**" e "**Mappa Lore**" (4 occorrenze in tutto, tutte in commenti CSS/HTML/JS — header dello `<style>` + le 3 note "(stile Mappa Lore)" sul gate di connessione). Verificato il contesto: erano solo attribuzioni di stile, zero codice funzionale. Le altre occorrenze di "lore" sono parole legittime ("valore", "Florentin") e restano intatte. Lasciato "Elden Ring" (tema reale dell'app, non richiesto).
**Nota operativa**: durante la sessione Marco aveva eliminato per errore l'HTML; ripristinato dalla copia di lavoro (v1.0.45→46). Il mount MEGA ha avuto un quirk di sync (file lockato/stale, versione vecchia ~1.0MB transitoria); risolto sovrascrivendo il canonico una volta liberato il lock. Rimasta una copia duplicata `Training Monitor System (v1.0.46).html` che il mount non lascia eliminare via bash → da cancellare a mano.
**Test**: `node --check` ok + jsdom (7): boot, tutti i tab renderizzano, changelog ≤10; 0 occorrenze SustEner/Mappa Lore, parole "valore"/"Florentin" intatte. Canonico verificato a 1.0.46 con html2canvas presente.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.45: rifiniture Report PDF (scheda, grafici, asse tempo)
**Tipo**: Fix + miglioramenti (Report)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: tre richieste di Marco sul PDF del Report:
1. **Scheda che ripeteva l'intestazione** quando andava a capo (anche orfana a metà pagina, es. prima di "Dragon Flag"): ora la tabella scheda ha `table-layout:fixed` + `<colgroup>` (colonne sempre allineate) e `splitTable` la spezza **per giorno** (non più a blocchi ciechi di 22 righe) mettendo l'**intestazione colonne solo sul primo blocco**. I separatori di giorno fanno da contesto sulle pagine successive.
2. **Grafici "Equilibrio volume" (radar) e "Serie per gruppo" (barre)**: nomi dei gruppi muscolari **completi** (Gambe, Pettorali, Schiena, Spalle, Braccia, Core) invece delle sigle a 4 lettere.
3. **Asse X temporale**: invece del codice grezzo (es. "2619") ora mostra la **data del lunedì della settimana** in `gg/mm/aa` (helper `schedaLabel`/`isoWeekMonday`), anno civile reale. Applicato a tutti gli assi (Progressi, Corpo, Report).
**Test**: `node --check` ok + jsdom (11): `schedaLabel` combacia con `date.fromisocalendar` di Python (04/05/26, 29/12/25, 03/11/25); `splitTable` su tabella lunga con giorni → 1ª intestazione presente, successive assenti, `colgroup` e `table-layout:fixed` su tutti i blocchi; radar con nomi completi; assi con date. Pipeline PDF end-to-end ancora ok (10/10).
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.44: il Report genera un PDF A4 scaricabile (fuori dal motore di stampa)
**Tipo**: Feature (architetturale)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: cambio di paradigma sulla stampa. Invece di affidarsi a `window.print()` (Chrome tagliava), il bottone ora **genera e scarica un vero PDF A4**: l'impaginazione la decidiamo noi, quindi WYSIWYG e niente tagli. Pipeline (modulare, guidata dall'HTML del report → ogni modifica futura alle sezioni finisce nel PDF senza toccare l'export):
1. `buildReportUnits` costruisce le unità atomiche dal `.rep-doc` (titoli, tabelle spezzate a 22 righe, grafici interi);
2. impaginazione in uno `#pdf-stage` offscreen con pagine `.pg` A4 (misura px/mm con probe);
3. ogni pagina rasterizzata con **html2canvas 1.4.1** (incorporato inline, MIT, ~198KB) — tema chiaro forzato nel clone via `onclone` (niente flash anche in modalità notte), `scale:2`;
4. assemblatore PDF **scritto a mano** `imagesToPdf()`: ogni pagina = JPEG full-page (DCTDecode) in un PDF A4 multipagina (writer byte-accurato, nessuna libreria PDF esterna);
5. download `Report_<nome>.pdf`. Fallback a `window.print()` se html2canvas manca.
Aggiunto CSS `#pdf-stage`, bottone `#rep-pdf-btn` ("⬇ Scarica PDF (A4)") con stato "⏳ Genero PDF…". File app ~1.22MB (per l'inline di html2canvas — scelta condivisa: priorità a risultato e modularità).
**Test**: `imagesToPdf` validato in sandbox (pdfinfo: A4 2 pagine; pdfimages: JPEG RGB incorporati; render non vuoto). `node --check` ok + jsdom (10) con html2canvas stubbato: `printReport` impagina, chiama html2canvas (onclone→giorno), assembla un **PDF valido** (`%PDF-`, A4, 1 pagina via pdfinfo), scarica `Report_*.pdf`, pulisce lo stage. **NB**: la resa grafica reale di html2canvas è verificabile solo su Chrome vero (non in sandbox).
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.43: i due QR affiancati in orizzontale
**Tipo**: UI (minore)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: nel modale "By Wander" i due QR (Instagram + GitHub) ora sono **affiancati orizzontalmente** (`flex-wrap:nowrap`); il modale si allarga a `maxWidth 560px` per l'occasione (resettato da `closeModal`, che già azzera `maxWidth`). Immagini `max-width:40vw` per ridursi su schermi stretti restando in riga.
**Test**: `node --check` ok + jsdom — modale con 2 `<img>`, contenitore `nowrap`, `#modal` maxWidth 560px.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.42: doppio QR (Instagram + GitHub) nel modale "By Wander"
**Tipo**: Feature (UI)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: cliccando il QR in alto, il modale ora mostra **due codici affiancati/impilati**: Instagram (come prima) e il **repo GitHub** `https://github.com/marcomartinellione-create/TMS`. Aggiunte costanti `QR_GH_SRC` (PNG del QR GitHub in **base64 inline**, generato con `qrcode` e verificato in decodifica → URL corretto, funziona offline) e `GH_REPO_URL`. Ogni QR ha etichetta e pulsante "Apri ↗". L'immagine Instagram resta la miniatura in topbar.
**Test**: `node --check` ok + jsdom (9) — il modale contiene 2 `<img>` QR (alt Instagram/GitHub), link al repo e a Instagram corretti, QR GitHub è `data:image/png;base64` inline; changelog coerente. QR decodificato con OpenCV → `https://github.com/marcomartinellione-create/TMS`.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.41: stampa Report con impaginazione A4 custom (iframe)
**Tipo**: Refactor (stampa)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: la stampa nativa (1.0.40) lasciava a Chrome il taglio delle pagine, non soddisfacente. Reintrodotta un'**impaginazione custom controllata**, ma corretti i due bug che la rompevano in passato: (1) le altezze venivano misurate **prima** che font/SVG fossero renderizzati → ora si misura dentro `document.fonts.ready` + doppio `requestAnimationFrame`; (2) si assumeva 3.78 px/mm → ora si misura la **scala reale** con un probe alto 100mm. Render in un **iframe nascosto** (niente più permesso pop-up, a differenza del vecchio `window.open`). Pagine `.pg` ad **altezza fissa 296mm** + `overflow:hidden` + `@page margin:0` → Chrome non può ri-tagliare; area utile 265mm con 4mm di sicurezza. Tabelle lunghe spezzate per righe intere (`splitTable`, 22 righe/blocco) con header ripetuto; grafici `max-height:200mm`; card mai a metà. Cleanup iframe su `onafterprint` (+ fallback 60s).
**Test**: `node --check` ok + jsdom (10) — `printReport` crea l'iframe nascosto, costruisce `≥1` pagina `.pg` con le unità (19 distribuite), invoca `win.print`, **nessun** `window.open`; `splitTable` reinserita; changelog coerente. **NB**: il layout di stampa NON è misurabile in jsdom (offsetHeight=0) → la verifica della resa va fatta nell'anteprima reale.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.40: stampa Report con impaginazione nativa (fix pagine tagliate)
**Tipo**: Refactor (stampa) + Bugfix
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: la stampa del Report tagliava le pagine perché `printReport()` apriva un **popup con impaginazione manuale in JS** che misurava l'altezza in px a schermo (`297mm×3.78×0.95`) e la confrontava con pagine `.pg` ad altezza fissa: la conversione px↔mm non coincide col rendering di stampa → disallineamento e tagli. Esisteva già un blocco `@media print` corretto (chrome nascosta, grafici impilati, `thead{display:table-header-group}`, righe/card/grafici interi, `@page A4 12mm`) ma **non veniva usato**. Ora `printReport()` fa solo **`window.print()`** e affida l'impaginazione al browser. Rimosse `splitTable()` e tutto il popup (`window.open`). Niente più permesso pop-up. Rinforzi alle regole: `.cards` divisibile **tra** le card ma `.card` mai a metà; `max-height:240mm` ai grafici; `orphans/widows:2`.
**Test**: `node --check` ok + jsdom (12) — `printReport` chiama `window.print` una volta e **nessun** `window.open`; `splitTable` rimossa; bottone cablato; report renderizza; controlli `no-print`; regole CSS presenti (card unspittabile, orphans, max-height, header ripetuti). **NB**: la verifica visiva dell'impaginazione va fatta nell'anteprima di stampa reale (jsdom non fa layout di stampa).
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.39: rimossi i riferimenti residui "Erdtree"
**Tipo**: Pulizia (branding) + Refactor sicuro
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: rimosse tutte le 12 occorrenze di "Erdtree", categorizzate e trattate per implicazione:
- **Cosmetiche (4)** — `<title>`, footer, gate card, Guida: tolto "· Erdtree" / "— Erdtree Edition" (resta "by Wander"). Nessun impatto funzionale.
- **Valore tema (5)** — `data-theme="erdtree"` → **`giorno`** ovunque (default HTML, clone di stampa, default JS, toggle). **CSS-safe**: l'unico selettore a tema è `[data-theme="notte"]`, il chiaro è il fallback `:root`, quindi il valore del giorno è solo un'etichetta. Aggiunta micro-migrazione del valore salvato in `tms-theme` (`erdtree`→`giorno`).
- **Chiavi di storage (2)** — `IDB_NAME 'tms-erdtree'`→`'tms-store'`, `CACHE_KEY 'tms-erdtree-doc'`→`'tms-doc'`. Per non perdere dati né forzare riconnessioni: `loadCache()` fa fallback alla vecchia chiave localStorage e la migra; nuova `migrateLegacyStore()` copia l'handle cartella dal vecchio DB IndexedDB al nuovo (best-effort, try/catch). Restano nel sorgente 4 stringhe "erdtree" **solo** nel codice di migrazione (leggono i vecchi identificatori): non sono branding e vanno tenute.
**Test**: `node --check` ok + jsdom (8) — `title`/Guida/footer senza Erdtree; tema migrato `erdtree`→`giorno`; **cache legacy migrata** (`tms-doc` popolata, profilo di prova caricato); `RELEASE_NOTE` senza Erdtree. (Migrazione handle IndexedDB non testabile in jsdom — manca IDB —: best-effort, peggior caso = una riconnessione cartella, dati su disco salvi.)
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.38: CHANGELOG.md con storico delle ultime ~10 versioni
**Tipo**: Feature (distribuzione)
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Claude/TMS.md
**Descrizione**: il `CHANGELOG.md` generato nel pacchetto ora contiene lo **storico delle ultime ~10 versioni**, non solo quella corrente. Aggiunta costante **`RELEASE_LOG`** (array `{v,d,n}` delle versioni precedenti, seed 1.0.37→1.0.29); `buildShareChangelog()` compone `[corrente] + RELEASE_LOG` (dedup sulla corrente) e taglia a 10 voci, corrente in cima. **Manutenzione**: a ogni bump si aggiunge in cima a `RELEASE_LOG` la versione precedente e si taglia in fondo. Aggiornato il mirror `Io/TMS/version.json` a 1.0.38.
**Nota update GitHub**: verificato che il `version.json` pubblicato sul repo era ancora **1.0.27** (con `url` segnaposto `UTENTE/REPO`) → nessuna copia poteva vedere aggiornamenti. Serve caricare su GitHub il `version.json` aggiornato (quello del pacchetto/mirror). Le copie pre-1.0.28 hanno `UPDATE_URL` vuoto e non controllano comunque.
**Test**: `node --check` ok + jsdom — `buildShareChangelog` produce 10 intestazioni `## vX`, corrente (1.0.38, nota dal prompt) in cima, voci storiche presenti fino a 1.0.29, nessun duplicato.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.37: pacchetto condivisione come singolo `<versione>.zip`
**Tipo**: Modifica (distribuzione)
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md
**Descrizione**: il Pacchetto condivisione ora scarica **un unico file `<versione>.zip`** (es. `1.0.37.zip`) invece di 5 download separati. Dentro lo zip i file hanno i **nomi fissi** (quelli da sovrascrivere su GitHub, **senza** riferimento alla versione nel nome): `Training Monitor System.html`, `version.json`, `README.md`, `CHANGELOG.md` e `TMS.zip` (pacchetto amici, annidato). Lo zip della release è costruito con `zipStore()` riusato (gestisce sia stringhe sia binario annidato). Alert riscritto di conseguenza.
**Test**: `node --check` ok + jsdom (intercettando il download): **un solo** download di nome `1.0.37.zip`, e lo zip contiene esattamente i 5 file ai nomi fissi, nessun nome con la versione.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.36: fix render toggle nel modale Profilo
**Tipo**: Bugfix (UI)
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md
**Descrizione**: i checkbox dei toggle ("Considera il RIR…", "Abilita il Session-RPE…") venivano allargati al **100%** dalla regola globale `.modal input,.modal select{width:100%}`, occupando l'intera riga e facendo **traboccare il testo** fuori dal modale (la v1.0.35 con flex aveva peggiorato l'effetto). Fix: `width:auto` sui checkbox del modale, sia via regola CSS dedicata (`.modal label.optchk input[type=checkbox]`) sia via **`style` inline** (che batte sempre il foglio CSS, a prescindere dalla specificità). Layout `optchk` confermato leggibile (font body, sentence case, `align-items:flex-start` + `<span>`).
**Test**: `node --check` ok + jsdom — checkbox presenti, `width:auto` inline su `m-userir`/`m-userpe`, dentro `label.optchk`, render senza eccezioni. (Verifica pixel non possibile in sandbox: nessun browser headless disponibile.)
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.35: pacchetto in cartella per versione + CHANGELOG.md + render toggle
**Tipo**: Feature + UI
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md
**Descrizione**:
- **Render toggle Profilo**: i due checkbox del modale anagrafica ("Considera il RIR…", "Abilita il Session-RPE…") ereditavano lo stile `.field label` (maiuscolo, mono, 10.5px) e risultavano illeggibili/spezzati. Aggiunta classe **`.optchk`** che ripristina testo normale (font body, 13px, sentence case, niente letter-spacing); markup riscritto con `<span>` e `align-items:flex-start`.
- **Pacchetto condivisione**: i file generati vengono ora scaricati **dentro una cartella col numero di versione** (es. `1.0.35/`) anteponendo `APP_VERSION+'/'` al nome di ogni download (sottocartelle supportate da Chrome). Nomi file invariati → URL GitHub stabile.
- **Nuovo `CHANGELOG.md`** nel pacchetto (`buildShareChangelog()`): intestazione + `## v<versione> — <data>` + nota della release (la stessa del prompt/`version.json`). Quinto file della cartella.
- **Consistenza**: `corpo.json` del pacchetto amici e `getProfileData()` (lettura da disco) ora includono `storico_rpe`.
**Test**: `node --check` ok + jsdom — classe `optchk` nei toggle, `buildShareChangelog` contiene versione/nota e usa RELEASE_NOTE di default, checkbox presenti.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.34: carico interno session-RPE (Foster 2001)
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md
**Descrizione**: implementata la **Fase 1.1** del piano (`ANALISI_E_PIANO.md`) — **session-RPE / carico interno** secondo Foster 2001.
- **Toggle Profilo** `dati_utente.useRpe` (gemello di `useRir`): opzionale, in `corpo.json`. Card nel Profilo + checkbox nel modale anagrafica.
- **Input per giorno**: nella riga "giorno" della scheda (tab Allenamento) compaiono, se il toggle è attivo, **RPE 0–10** della seduta intera + **durata (min)** + badge **carico = RPE×min (AU)**.
- **Bozza autosalvata**: i valori RPE/durata vivono in `scheda.json` (nuova chiave `scheda.rpe[modalità][giorno]`), persistono mentre lavori e si **azzerano al salvataggio della scheda nello Storico**; in quel momento il carico interno dei giorni allenati viene archiviato in `storico_rpe` (nuovo array in `corpo.json`).
- **Calcoli Foster**: `carico seduta = RPE×min`; settimanale = somma; **monotonia** = media7gg ÷ SD7gg (riposi inclusi, SD di popolazione); **strain** = settimanale × monotonia.
- **Grafici Progressi** (solo se toggle attivo): carico interno settimanale, monotonia (zona ≤2), strain, e confronto interno-vs-esterno a indice base 100. Callout di segnale se monotonia >2.
- **Guida**: nuova riga §5 (indicatori), voce §6.10 (formule + bozza/reset), 3 righe §7 (lettura grafici + segnale Foster). Foster già linkato in §12.
- DEV `d3` (Fase 1.1) → fatto.
**Test**: `node --check` ok + jsdom (20 verifiche): calcoli Foster (load/monotonia/strain), `dayLoad`, render Allenamento con input RPE, card/checkbox Profilo, **commit in storico_rpe + reset bozza** al salvataggio, `rpeByWeek`, sezione Progressi presente con toggle ON e **assente con toggle OFF** (regressione).
**Approvato da**: Marco

### 2026-06-08 — TMS: rimossi riferimenti residui a SustEner e "Mappa Lore"
**Tipo**: Pulizia (no bump versione)
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md · memory tms-erdtree-app
**Descrizione**: rimossi i riferimenti residui a **SustEner** e **Mappa Lore** dal TMS. Erano solo in 4 commenti del codice (intestazione + 3 commenti gate/overlay), mai testo visibile all'utente; riformulati in modo neutro ("stile a manuale tecnico", "gate a tutto schermo"). Aggiornate anche le descrizioni in TMS.md e nella memoria. **NON toccati** (fuori scope e/o rischiosi): il tema `data-theme="erdtree"`, le diciture "Erdtree Edition", e le chiavi di storage `tms-erdtree`/`tms-erdtree-doc` (rinominarle cancellerebbe i dati esistenti). Verificato: zero residui SustEner/Mappa Lore, boot OK, 11 tab.
**Approvato da**: Marco

### 2026-06-08 — TMS: aggiornata lista miglioramenti (diario Dev) ai soli task aperti
**Tipo**: Manutenzione (interna, no bump versione)
**File coinvolti**: Io/TMS/Training Monitor System.html (array `DEV`)
**Descrizione**: ripulito il diario Dev tenendo solo i task non ancora fatti: (1) RIR avanzato target per fascia + segnalazione set [Helms2016]; (2) Session-RPE per giorno + monotonia/strain [Foster2001] — prossimo; (3) Volume landmarks [Schoenfeld2016]; (4) ACWR uncoupled + caveat [Impellizzeri2020]; (5) banner deload in Allenamento; (6) campo velocità VBT [Weakley2020]. Rimossi i completati (RIR effort-aware, e1RM multi-formula, fonti documentazione). Nessun bump versione (modifica interna master-only). NB: se in locale è già salvato `tms-dev`, ha la precedenza sul costante.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.33: guida — Fattore TL come valore indicativo/individuale
**Tipo**: Documentazione
**File coinvolti**: Io/TMS/Training Monitor System.html (guida §5 e §6.4)
**Descrizione**: chiarito nella guida che il **Fattore** del TL è un valore **indicativo e soggettivo**, legato alla **fatica percepita** dell'esercizio, quindi **individuale** e tarabile nel catalogo. Nessun cambiamento di calcolo.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.32: README distingue prima installazione (TMS.zip) vs aggiornamento (HTML)
**Tipo**: Documentazione
**File coinvolti**: Io/TMS/Training Monitor System.html (buildGitReadme) · Io/TMS/README.md · Io/TMS/version.json
**Descrizione**: sezione "Installazione e uso" del README riscritta: **prima installazione → scarica `TMS.zip`** (pacchetto completo con dati d'esempio e Doc); **aggiornamento → scarica solo `Training Monitor System.html`** e sostituisci. Aggiunti link relativi ai file del repo. `buildGitReadme()` rigenerato dal README aggiornato (versione tokenizzata su APP_VERSION). RELEASE_NOTE e version.json allineati.
**Test**: jsdom — buildGitReadme contiene v1.0.32, blocco "Prima installazione TMS.zip" e "Aggiornare HTML"; pacchetto genera i 4 file.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.31: ZIP condivisione rinominato in `TMS.zip`
**Tipo**: Modifica minore
**File coinvolti**: Io/TMS/Training Monitor System.html · Claude/TMS.md
**Descrizione**: `SHARE_ZIP_NAME` da `TMS - condivisione.zip` a **`TMS.zip`**. Gli altri 3 file generati restano invariati. Doc allineata.
**Test**: jsdom — i 4 download sono `Training Monitor System.html`, `version.json`, `README.md`, `TMS.zip`.
**Approvato da**: Marco

### 2026-06-08 — Bootstrap: nuovo file `Claude/TMS.md` + INDEX aggiornato
**Tipo**: Documentazione
**File coinvolti**: Claude/TMS.md (nuovo) · Claude/INDEX.md
**Descrizione**: creato `TMS.md`, boot dedicato all'app TMS (il "punto 2" per i task TMS): cosa leggere in ordine, moduli, modello dati, costanti chiave, workflow patch/test-jsdom/deploy, regola bump `APP_VERSION`+`RELEASE_NOTE`, distribuzione GitHub, gotcha, stato attuale — self-contained per trasferire il contesto ad altre istanze Claude. `INDEX.md` aggiornato: riga mappa di lettura per TMS, tabella sistemi (HTML v1.0.30 attivo + xlsm archivio), file in cartella, snapshot ultima sessione, connessioni, data 2026-06-08.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.30: fix sezione Dev vuota + nota release precompilata
**Tipo**: Bugfix + Feature
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**:
- **Bugfix (regressione 1.0.29)**: la sezione **Dev** risultava vuota perché il refactor di `makeSharePackage` aveva inglobato e cancellato la dichiarazione `let DEV=[...]` (la regex di fine funzione era arrivata fino a `function loadDev`). `node --check` non l'aveva intercettato (errore solo a runtime: `DEV is not defined`). Array DEV ripristinato.
- **Feature**: la **nota** del `version.json` (mostrata nel banner aggiornamenti) è ora precompilata con una costante `RELEASE_NOTE` (mini-changelog della versione), proposta come default nel prompt e modificabile. Da aggiornare a ogni release insieme ad `APP_VERSION`.
**Test**: jsdom — Dev di nuovo popolato; prompt pacchetto precompilato con RELEASE_NOTE; version.json 1.0.30 con la nota corretta.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.29: il "Pacchetto condivisione" pubblica anche per GitHub
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Io/TMS/README.md
**Descrizione**: `makeSharePackage()` ora genera **4 file con nomi fissi** (così su GitHub si sovrascrivono senza cambiare URL): `Training Monitor System.html` (anche dentro lo ZIP), `version.json` (versione corrente + `url` download + **nota chiesta via prompt**, mostrata nel banner), `README.md` (generato da `buildGitReadme()`, allineato a `APP_VERSION`), e lo ZIP `TMS - condivisione.zip` per gli amici. Aggiunte costanti `REPO_DL_URL`, `SHARE_HTML_NAME`, `SHARE_ZIP_NAME`. Download multipli sfalsati + alert riepilogativo. Così il pulsante master diventa il "publish": carichi i 3 file su GitHub e invii lo ZIP.
**Test**: jsdom — 4 download con nomi corretti; version.json {version 1.0.29, nota dal prompt, url GitHub}; README generato (versione interpolata); ZIP ~1MB con HTML a nome fisso. node --check OK.
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.28: controllo aggiornamenti attivato (repo di Marco)
**Tipo**: Config
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json · Io/TMS/README.md
**Descrizione**: impostato `UPDATE_URL` sul repo reale `marcomartinellione-create/TMS` (raw version.json). Versione portata a 1.0.28; `version.json` aggiornato (version 1.0.28, `url` alla pagina di download GitHub del file). README aggiornato coi dati reali del repo. Da caricare su GitHub: l'HTML 1.0.28, version.json e README. NB: le copie già condivise (1.0.27 senza URL) non si auto-aggiornano; va ridistribuita una volta la 1.0.28 perché l'URL resti "baked-in".
**Approvato da**: Marco

### 2026-06-08 — TMS v1.0.27: controllo aggiornamenti in-app (GitHub raw)
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html · Io/TMS/version.json (template per GitHub)
**Descrizione**: aggiunto controllo aggiornamenti. Costante `UPDATE_URL` (URL raw di un `version.json` su GitHub; vuota = disattivato). All'avvio `checkUpdate()` fa fetch del JSON `{version,nota,url}`, confronta con `APP_VERSION` (`cmpVer`) e, se più recente, mostra un **banner** sotto la topbar con nota e link "⭳ Scarica vX" (a `url`). Banner ignorabile per versione (memorizzato in localStorage `tms-upd-dismiss`). Fallisce in silenzio se offline/non raggiungibile. Funziona anche da file locale perché i raw GitHub espongono CORS `*`. Creato `version.json` template (UTENTE/REPO da sostituire). `UPDATE_URL` lasciata vuota in attesa dell'URL del repo di Marco.
**Test**: jsdom (copia con URL valorizzato + fetch stubbato) — versione nuova → banner con testo e link; dismiss memorizzato e persistente; versione uguale/vecchia → nessun banner; offline → nessun errore. node --check OK.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.26: calendario settimanale nel salvataggio scheda
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: nel modale "💾 Salva scheda nello Storico" aggiunto un selettore **settimana a calendario** (`<input type="week">`) sincronizzato bidirezionalmente con i campi Anno/Settimana ISO, con anteprima live del codice scheda. La logica di salvataggio resta su Anno/Settimana (validati), quindi nessun rischio di regressione; il calendario è solo un modo più comodo per scegliere la settimana.
**Test**: jsdom — default settimana corrente (2026-W23 → 202623); cambiando il calendario si aggiornano anno/sett/codice e viceversa; salvataggio su codice scelto OK.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.25: Backup/Ripristina di nuovo nel Profilo
**Tipo**: Refactor (UI)
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: spostati **⭳ Backup dati** e **⭱ Ripristina** dal tab Dev al **Profilo** (in fondo alla lista), perché servono anche agli utenti dei pacchetti condivisi mentre Dev è visibile solo al master. In Dev resta solo il **📦 Pacchetto condivisione** (sezione "Condivisione"). Rimossa la dicitura "Backup ed esportazione sono nel tab Dev" dal Profilo.
**Test**: jsdom — Profilo ha prof-backup/prof-restore; Dev non ha più backup/restore ma mantiene il pacchetto e il diario.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.24: Profilo come lista espandibile + export spostato in Dev
**Tipo**: Refactor (UI)
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**:
- Il tab Profilo è ora una **lista di profili**: di default ogni profilo mostra **solo il nome**; cliccandolo si apre a tendina coi **parametri impostati** (sesso, nascita/età, altezza, RIR, formula 1RM, fase alimentare). Azioni per profilo: **Attiva**, **✎ Modifica parametri** (apre il modale, attivando prima il profilo se serve), **✕ Elimina**. **＋ Nuovo profilo** in alto. I parametri dei profili non attivi sono letti via `getProfileData()` (lazy load all'espansione, cache `profParamCache`).
- Aggiunto **Fase alimentare** al modale di modifica (`m-fase`), così "Modifica parametri" copre anche la fase.
- **Box export spostato nel tab Dev** (Backup / Ripristina / Pacchetto condivisione), quindi master-only; rimosso dal Profilo. Dev ora ha sezioni "Esportazione & backup" e "Diario / TODO".
**Test**: jsdom — lista mostra solo nomi; espansione mostra i parametri (Brzycki/Cut/178); Modifica apre il modale con m-fase=cut; Dev contiene backup/ripristina/pacchetto; nessun pulsante export nel Profilo.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.23: Profilo più pulito (gestione in sottomenu)
**Tipo**: Refactor (UI)
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: il tab Profilo ora mostra di default solo l'essenziale (profilo attivo, anagrafica, fase alimentare). La gestione (Nuovo profilo, Backup, Ripristina, Pacchetto condivisione, tabella profili con attiva/rinomina/elimina) è collassata dietro il toggle "▸ Gestione profili" (stato `profMgmt`, default chiuso). Rimosso un callout ridondante. Bugfix: aggiunto il null-guard mancante al handler `prof-new` (andava in errore quando il blocco è collassato, bloccando il toggle).
**Test**: jsdom — default collassato (gestione nascosta, anagrafica+fase visibili); toggle apre/chiude Nuovo/Backup/Pacchetto/tabella; nessun errore.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.22: alimentazione a 3 fasi (Bulk/Mantenimento/Cut) con fase attiva dal Profilo
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: l'alimentazione passa da Bulk/Cut a **tre fasi: Bulk, Mantenimento, Cut**. La fase attiva si sceglie nel **Profilo** (3 pulsanti) e in Alimentazione si vede **solo quella** (le altre restano salvate ma nascoste). Modifiche: modello dati `{bulk,mant,cut}` (default + normalizeAlim + applyProfileData/seed/share); helper `faseAlimActive()` e `FASE_LAB`; `dati_utente.faseAlim` (default bulk, persistito in corpo.json); renderAlimentazione mostra una sola tabella + indice OMS della fase attiva (rimosso il confronto Bulk vs Cut e il toggle OMS); selettore fase nel Profilo; Report "Quadro alimentare" ora riporta la fase attiva. Guida §8 e tabella sezioni aggiornate.
**Test**: jsdom — fase default Bulk mostrata da sola; click su Mantenimento nel Profilo → faseAlim='mant' e Alimentazione mostra solo Mantenimento (OMS incluso); confronto rimosso; applyProfileData crea l'array mant; Report riflette la fase attiva. node --check OK.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.21: banca dati alimenti rigenerata (svizzera ufficiale) + valori OMS
**Tipo**: Bugfix + Feature (dati)
**File coinvolti**: Io/TMS/Training Monitor System.html · (fonte: Io/TMS/Doc/Banca_dati_svizzera_dei_valori_nutritivi.xlsx)
**Descrizione**:
- Banca dati alimenti **rigenerata dal file svizzero ufficiale** (USAV/FSVO) in `Doc/` → 1190 alimenti generici, valori per 100 g. Sostituisce l'array embedded.
- Corretti due **bug di estrazione** della versione precedente: il campo "Carboidrati" conteneva gli zuccheri (col44) invece dei glucidi disponibili (col41) — falsava pane/pasta (es. Pane alle noci 1,6 → 30,2 g); e il colesterolo era disallineato (es. Aceto balsamico 25,8 → 0; Acciuga 0,2 → 76 mg).
- Aggiunto campo **"di cui zuccheri"** (zuccheri totali, col44) ai nutrienti.
- **Indice OMS**: aggiunta riga **Zuccheri ≤10% E** (≈50 g/2000 kcal). Già presenti e coerenti con OMS: grassi ≤30% E, saturi ≤10% E, sale &lt;5 g (sodio &lt;2000 mg), carboidrati ~55% E, proteine 0,83 g/kg.
- **Guida §8**: credito fonte dati svizzera (richiesto dalla licenza, con link naehrwertdaten.ch), riepilogo valori OMS/FAO, nota su zuccheri totali come proxy e trans non calcolati, link OMS/FAO. Trans &lt;1% E indicato come soglia (non nel dataset). Aggiornato conteggio 1193→1190.
- Scelta utente: solo banca dati svizzera (la francese CIQUAL non inclusa).
- OMS: PDF non scaricabili con gli strumenti disponibili → inseriti i valori citati nel controllo + link alle pagine ufficiali nella guida.
**Test**: jsdom — FOOD 1190 con campi zuccheri(carbo)+zucch; Pane alle noci carbs 30,2; indice OMS mostra riga "Zuccheri (OMS)"; guida con link OMS/FAO e credito fonte; node --check OK.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.20: §12 con DOI + Google Scholar per ogni paper
**Tipo**: Documentazione
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: la Guida §12 ora elenca, per ogni paper, un link **DOI** (doi.org) e un link **Google Scholar** (ricerca per titolo), oltre al PDF locale. DOI verificati via ricerca web. Scopo: rendere le fonti reperibili legalmente (open-access/preprint/accesso istituzionale) senza redistribuire i paper soggetti a copyright (che restano in `Documentazione/`, non condivisa). Aggiunta nota esplicativa e voce nel diario Dev (d8) che documenta la policy. NB: richiesta iniziale di un rimando a Sci-Hub declinata (facilita accesso non autorizzato a materiale protetto) e sostituita con questa soluzione legittima.
**Test**: jsdom — 12 link DOI + 12 Scholar + 13 PDF in §12; voce Dev d8 presente; nessun errore.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.19: cartella Doc/ inclusa nel pacchetto di condivisione
**Tipo**: Feature
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: il pacchetto di condivisione (ZIP, solo master) ora include la cartella <span>Doc/</span> — documentazione liberamente condivisibile (es. linee guida OMS/FAO) — letta ricorsivamente dalla cartella connessa e zippata in binario (lo `zipStore` già supportava `Uint8Array`). La cartella `Documentazione/` (paper accademici con copyright) resta esclusa. Nuovo helper `addDirToZip()`. Aggiornati LEGGIMI.txt (voce cartella Doc/) e la Guida §12 (spiegazione delle due cartelle: Doc condivisa, Documentazione no).
**Test**: jsdom — stub di `dirHandle` con `Doc/` (file + sottocartella): il pacchetto include `Doc/OMS_linee_guida.pdf` e `Doc/sub/nota.txt` (ricorsione ok); le altre voci invariate.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.18: audit completo compatibilità modalità notte
**Tipo**: Bugfix (tema scuro)
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: revisione di OGNI elemento per il tema notte. Corretti i casi di testo scuro su sfondo scuro:
- `--ember-2` era usato come colore-testo di titoli e valori (`.hero h1`, `.sec`, `.card__v`, `.pr-val`, `.cell-out`, `.chart-box h4`, titoli modali/overlay, e inline in Report/Guida/Profilo): restava scurissimo in notte → titoli/valori quasi invisibili. Reso chiaro in notte (`--ember-2:#efe6d4`); l'unico uso come sfondo (riga separatore-giorno) è stato fissato a dark esplicito.
- `.topbar` e `.btn--ghost`: testo `var(--paper)` → scuro su barra scura in notte. Override notte a colore chiaro.
- `thead th`: testo `var(--gold-t)` → scuro su header sempre-dark in notte. Override a oro chiaro.
- `.dir-warn`: rosso scuro hardcoded su sfondo danger scuro in notte → ora `var(--danger)`.
- Badge fascia (`.f-forza/.f-ipf/.f-iper/.f-res/.f-met`): in notte restavano chiari; aggiunti stili dedicati (fondo traslucido + testo chiaro), contrasto reale 6–8:1.
- 2 colori serie grafico (massa magra/musc.) da hex hardcoded a `var(--ok)`/`var(--orange)`.
**Test**: audit contrasto automatico (risolte le regole color+background reali; restanti = falsi positivi su alpha/override verificati a mano); jsdom: toggle notte + render di tutti i tab senza errori.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.17: RIR ora effettivamente nei calcoli live
**Tipo**: Bugfix
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**: il gestore `input` della scheda escludeva il campo `rir` sia dalla coercizione a numero sia dal `refreshSchedaCalc()`. Risultato: modificare il RIR non aggiornava 1RM/%1RM/TL (le funzioni `effRip`/`sRM`/`sPct`/`sTL` erano corrette ma non venivano richiamate, e il valore restava stringa). Aggiunto `'rir'` a entrambe le liste.
**Test**: jsdom — con toggle RIR attivo: RIR 0 → 1RM 126,7 / 78,9% ; RIR 3 → 1RM 136,7 / 73,2% ; valore salvato come number.
**Approvato da**: Marco

### 2026-06-07 — TMS v1.0.16: fix persistenza profilo + colonna RIR condizionale + guida "Logica dei calcoli"
**Tipo**: Bugfix + Feature + Documentazione
**File coinvolti**: Io/TMS/Training Monitor System.html
**Descrizione**:
- **Bugfix persistenza**: `persist()` ora accumula le chiavi in sospeso (`pendingSaves` Set + `flushSaves()`) invece di sovrascrivere il `saveTimer` con debounce condiviso. Prima, due `persist()` consecutivi (es. anagrafica: `corpo`+`profili`) facevano scrivere solo l'ultimo file → su cartella connessa il toggle RIR (e e1rm/sesso/altezza/nascita) non venivano mai salvati su disco e tornavano indietro al reload.
- **Colonna RIR condizionale**: se «RIR nei calcoli» è disattivo, la colonna RIR sparisce dalla tabella scheda (classe `hide-rir`/`rir-col` via CSS — celle mantenute in DOM per non rompere gli indici di `refreshSchedaCalc`).
- **Guida**: nuova sezione "▌ 6 · Logica dei calcoli (in dettaglio)" (1RM multi-formula, %1RM, RIR effort-aware, TL, ΔTL/seduta S2, stallo, ACWR, fasce, BMI/fabbisogno con esempi numerici) + nuova sezione "▌ 12 · Documentazione di riferimento (PDF)" con link relativi ai paper in `Documentazione/`. Rinumerate le sezioni (ora 13).
**Test**: node --check OK; jsdom OK (toggle salva in cache; tabella `hide-rir` on/off; guida 13 sezioni, link PDF e formule presenti).
**Approvato da**: Marco

---

## 2026-06-05 — Feature: TMS Erdtree — app HTML che sostituisce il Training Monitor System (Excel/VBA)

### 2026-06-07 — TMS: Fase 1.4 — e1RM multi-formula (v1.0.15)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: `rm1` ora supporta **Epley (default), Brzycki, Lombardi, Media** delle tre, selezionabile per profilo (`dati_utente.e1rm`) dall'anagrafica; guard su Brzycki per rip≥37 (fallback Epley). La formula si propaga a 1RM/%1RM/TL (i record restano sul carico reale). Card "Formula 1RM" nel Profilo, nota in Guida. Report allineato (`sTL`/`sPct`). Verificato: Panca 8×100 → Epley 126,7/78,9% vs Brzycki 124,1/80,6%. Fase 1: fatte RIR (1.2) ed e1RM (1.4); saltate session-RPE (1.1, ridondante) e volume landmarks (1.3) su scelta di Marco. Versione → **1.0.15**.

### 2026-06-07 — TMS: Fase 1.2 — RIR nei calcoli con toggle profilo (v1.0.14)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: integrazione **effort-aware del RIR** opzionale via toggle nelle impostazioni del profilo (anagrafica, accanto a sesso/nascita/altezza). Se attivo (`dati_utente.useRir`), le reps efficaci = rip + RIR → 1RM/%1RM/TL ricalcolati (`effRip`, `sRM`/`sPct`/`sTL` aggiornati; editor allenamento usa le funzioni per-riga). Retrocompatibile: RIR mancante = comportamento attuale. Esempio verificato: Panca 1×8×100 RIR2 → TL 600→570, %1RM 75%. Card "RIR nei calcoli" nel Profilo + nota in Guida. Versione → **1.0.14**.

### 2026-06-07 — TMS: stallo su TL, Wander nel pacchetto, sezione Dev, guida + analisi paper (v1.0.13)
**Tipo**: Feature/Documentazione
**File coinvolti**: `Io/TMS/Training Monitor System.html` · `Io/TMS/Documentazione/ANALISI_E_PIANO.md` (NUOVO)
**Descrizione**:
- **Stallo basato su TL**: `plateauList` ora usa il TL per scheda (carico+ripetizioni), non più solo il peso massimo (esclude i test). Testo segnale aggiornato.
- **Pacchetto con profilo d'esempio**: lo ZIP di condivisione include ora `TMS_Dati/profili.json`, `esercizi.json` e la cartella **`TMS_Dati/wander/`** (dati dimostrativi del profilo Wander) con nota nel LEGGIMI che è un esempio eliminabile; installazione README aggiornata (estrai lo ZIP nella cartella TMS).
- **Sezione Dev nascosta** (solo master, gated `SHARE_ENABLED`): tab 🛠 Dev con diario/TODO per priorità (aggiungi/priorità/fatto/elimina), salvato in localStorage, pre-popolato con la roadmap delle fasi. Nascosto e non incluso nei pacchetti condivisi (`cleanSource` forza il tab off).
- **Guida aggiornata**: RIR/RPE (riga indicatori), «ult:»/↧ Dalla scorsa, Backup/Ripristino, riga Segnali (record/stallo/deload), nelle viste Rapida e Completa.
- **Analisi scientifica**: nuovo `Documentazione/ANALISI_E_PIANO.md` — analisi dei 12 paper (validità, date, correzioni: ACWR contestato post-2016, Schoenfeld2016 aggiorna 2010, VBT hardware-dipendente) e piano a 3 fasi.
Versione → **1.0.13**. Test jsdom OK (Dev master/condivisa, ZIP con Wander, plateau TL, guida), 0 errori.

### 2026-06-07 — TMS: 5 migliorie prioritarie (v1.0.10)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html` · rif. `Io/TMS/Documentazione/zourdos2016.pdf`
**Descrizione**: implementati i 5 punti prioritari concordati.
1. **Ultima volta + precompila**: sotto ogni esercizio in scheda compare l'ultima registrazione (es. «ult: 80×8»); pulsante «↧ Dalla scorsa» precompila peso/rip/RIR dall'ultima volta (`lastPerf`, `prefillFromLast`).
2. **RIR per serie** (Zourdos 2016, RPE=10−RIR): nuova colonna RIR in scheda e Storico, salvata nei record.
3. **Backup / Ripristino**: in Profilo, esporta tutti i dati (profili+esercizi+per-profilo) in un JSON e reimporta (`backupData`/`restoreData`), folder o locale.
4. **Feedback azionabile**: notifica «🎉 Nuovo record» al salvataggio; sezione **Segnali** in Progressi con avviso **deload** (ACWR>1.5 / scarico <0.8) e **stalli** (`plateauList`, nessun nuovo carico max da ≥3 schede).
5. **Vista mobile**: CSS responsive — topbar/tabs adattivi, colonne secondarie nascoste su telefono nella scheda e nello storico.
Versione → **1.0.10**. Test jsdom OK (RIR, precompila+focus, backup/restore round-trip, record 999kg, Segnali, tutti i pannelli), 0 errori.

### 2026-06-06 — TMS: pacchetto senza "Erdtree" + nuovo schema versioni (v1.0.6)
**Tipo**: UX/Convenzione
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: rimossa la dicitura «Erdtree» dal pacchetto di condivisione (ZIP «TMS v… - condivisione.zip» e titolo LEGGIMI «TRAINING MONITOR SYSTEM»). **Nuovo schema versioni**: ora `1.0.6`; d'ora in poi gli aggiornamenti di routine bumpano l'ultima cifra (1.0.7, 1.0.8…); la cifra decimale (1.1, 1.2…) solo su richiesta esplicita di Marco.

### 2026-06-06 — TMS Erdtree: il pacchetto condiviso non può ri-condividere (v1.6)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: aggiunto flag `SHARE_ENABLED` (true solo nel master): il pulsante 📦 Pacchetto condivisione è visibile solo se true. In fase di generazione, `cleanSource` mette `SHARE_ENABLED=false` nella copia template → gli amici non vedono il pulsante (solo Marco può creare pacchetti). Versione → **1.6**. Test jsdom OK (master sì, copia condivisa no).

### 2026-06-06 — TMS Erdtree: pacchetto di condivisione ZIP (v1.5)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: nel tab Profilo, pulsante **📦 Pacchetto condivisione** che genera in JS (senza librerie) uno **ZIP** (`zipStore`, store + `_crc32`) contenente **LEGGIMI.txt** (installazione + guida «cosa sostituire») e una **copia pulita dell'HTML** (`cleanSource`+`_replaceBlob`: rigenera il file con dati embeddati = template). Template (`shareTemplate`): scheda d'esempio + catalogo esercizi + alimentazione d'esempio; storico/misure/dati personali **azzerati** (privacy); profilo «Wander»; disclaimer che ricompare al nuovo utente. ZIP validato con python zipfile; template verificato (storico vuoto, scheda 40 righe, catalogo 66). Versione → **1.5**.

### 2026-06-06 — TMS Erdtree: TL formato k, modalità notte, testo disclaimer (v1.4)
**Tipo**: Feature/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **TL in formato "k"**: nuovo `nfk()` (≥1000 → es. 29,8k) applicato a TL di scheda/storico/report e agli assi/valori dei grafici TL/tonnellaggio/andamento-gruppo (opzione `fmt` aggiunta a `lineChart`/`barChart`).
- **Modalità notte**: toggle 🌙/☀ nel topbar accanto a Disconnetti; tema `[data-theme="notte"]` (palette Elden Ring scura, oro su fondo notte) salvato in `localStorage` e riapplicato all'avvio.
- **Disclaimer "Prima di iniziare"**: testo aggiornato (centrato) con la nuova formulazione (scopo monitoraggio, fase sperimentale).
- Versione → **1.4**. Test jsdom OK (k, toggle tema, disclaimer), 0 errori.

### 2026-06-06 — TMS Erdtree: Guida con toggle Rapida/Completa (v1.3)
**Tipo**: Documentazione/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: Guida riorganizzata e divisa in due viste con toggle: **⚡ Rapida** (check d'uso veloce: 4 passi, sezioni in breve, indicatori in breve) e **📖 Completa** (manuale tecnico in 11 capitoli numerati con indice ad ancore: Avvio, Profili, Flusso, Sezioni, Indicatori & formule, Lettura grafici, Alimentazione & OMS, Dati & backup, FAQ & problemi, Basi scientifiche, Licenza). Default Rapida. Versione → **1.3**. Test jsdom OK (toggle, contenuti, jump-nav), 0 errori.

### 2026-06-06 — TMS Erdtree: anagrafica a menù, record reali big-number, disclaimer (v1.2)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Anagrafica via menù**: in Profilo sesso/data di nascita/altezza non sono più sempre a vista — riepilogo in card + pulsante ✎ che apre un modale di modifica (`anagraficaModal`).
- **Record personali reali**: in cima a Progressi, al posto delle 5 card KPI (TL/ΔTL/%1RM/tonnellaggio/ACWR) ci sono **5 card big-number** col **carico massimo reale** (non più 1RM stimato) dei grandi esercizi: Squat, Stacco, Panca, Military, Trazioni (`MAINLIFTS`, `realMax`). Rimossa la vecchia tabella record stimata; `prList` e il report ora usano il carico reale.
- **Disclaimer all'apertura**: overlay con il testo «Progetto amatoriale…» + checkbox «Segna come letto» che, se spuntata, salva un flag (`tms-disc-read`) e non lo ripropone.
- Versione → **1.2**. Test jsdom OK (disclaimer+flag, PR Squat 130/Panca 100…, anagrafica modale), 0 errori.

### 2026-06-06 — TMS Erdtree: stampa più sicura + v1.1
**Tipo**: Bugfix
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: rafforzata l'impaginazione di stampa per non tagliare grafici: soglia di pagina con **margine di sicurezza** (95% dell'A4, ~12mm di slack), tolto `overflow:hidden` dalle pagine (niente clipping accidentale), **tetto massimo all'altezza di grafici/immagini** (`.u svg{max-height:235mm}`). Versione app → **1.1**.

### 2026-06-06 — TMS Erdtree: stampa con impaginazione manuale (finestra dedicata)
**Tipo**: Bugfix/Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: poiché la stampa CSS nativa tagliava comunque grafici/tabelle (frammentazione SVG/grid inaffidabile in Chrome, specie da file://), aggiunto `printReport()` che apre una **finestra di stampa dedicata** e impagina manualmente in **pagine A4 fisse**: misura l'altezza di ogni blocco (card/grafico/tabella) e va a pagina nuova quando non ci sta; le **tabelle lunghe vengono spezzate per righe** (24/pagina) con intestazione ripetuta (`splitTable`). Copia il CSS del tema nella finestra + CSS `@page size:A4;margin:0` con `.pg` padding 13mm. Pulsante report → `printReport()`. Test (jsdom, finestra stub): 18 unità, tabella scheda spezzata, `print()` invocato, 0 errori.

### 2026-06-06 — TMS Erdtree: fix stampa A4 (grafici/pagine tagliate)
**Tipo**: Bugfix
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: riscritte le regole `@media print`. Cause del taglio: i grafici erano in una CSS grid (`chart-grid`) che si frammenta male, `overflow:auto` su `.tbl-wrap`, `thead th` sticky, sezioni "avoid" troppo grandi. Fix: in stampa `chart-grid`→block (grafici impilati e `break-inside:avoid` per box), `tr`/`.day-sep` indivisibili, `thead` ripetuto e non-sticky, `overflow:visible`, sfondi/gradienti disattivati, `color-adjust:exact`. Margini @page 12mm.

### 2026-06-06 — TMS Erdtree: numero di versione (v1.0)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: aggiunto `APP_VERSION`/`APP_DATE` mostrati nel footer (`v1.0`) e nella Guida (`v1.0 · 2026-06-06`), così chi condivide il file capisce chi ha l'ultima versione. Per gli aggiornamenti basta sostituire l'HTML: i dati restano in `TMS_Dati/` (separati dal programma) e vengono migrati automaticamente.

### 2026-06-05 — TMS Erdtree: anagrafica nel Profilo + equilibrio a serie + QR «By Wander»
**Tipo**: Feature/Fix
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Anagrafica spostata nel Profilo**: nome, sesso, **data di nascita** e **altezza** (dati invariati) ora si modificano nel tab Profilo; l'**età è calcolata** dalla data di nascita (`etaOf`). Rimossi i campi altezza/età dal tab Corpo (che resta per le sole misure variabili) con rimando al Profilo. BMI/età nel resto dell'app usano i nuovi dati.
- **Equilibrio per gruppo a SERIE, non TL**: il radar (Progressi + Report) ora usa le **serie per gruppo** invece del TL, perché il TL è falsato dai grandi esercizi (gambe/schiena muovono molti più kg) → falso sbilanciamento. Etichette aggiornate («Equilibrio volume»). Guida aggiornata con la spiegazione.
- **QR**: titolo del popup «By Wander», rimossa la frase descrittiva; resta il pulsante «Apri Instagram ↗».
- Test jsdom OK (età 25 da 18/11/2000, Corpo senza altezza/età, radar a serie, QR), 0 errori.

### 2026-06-05 — TMS Erdtree: guida grafici + report a sezioni (cliente) + stampa A4
**Tipo**: Feature/Documentazione
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Guida**: sezione «I grafici di Progressi» riscritta come tabella che spiega ogni grafico (TL+media mobile, ACWR, tonnellaggio, ΔTL%, radar, serie/gruppo, andamento per gruppo, distribuzione intensità, progressione esercizio, PR, composizione) — cosa mostra e come si legge.
- **Report ripensato per il cliente**: struttura a **sezioni con flag** (checkbox: profilo&corpo, riepilogo, scheda, grafici andamento, progressione esercizi, record, alimentazione, note coach) salvati per-profilo in `dati_utente.report`. Linguaggio divulgativo con didascalie sotto metriche/grafici, campo **Obiettivo** e **Note del coach** (textarea → testo stampato).
- **Stampa A4 multipagina**: `@page size:A4 margin:13mm`, `print-color-adjust:exact` (colori/sfondi), `break-inside:avoid` su card/grafici, tabelle lunghe con `thead` ripetuto su ogni pagina (classe `.big`), nasconde topbar/QR/fab in stampa.
- Test jsdom OK (toggle sezioni 9↔7, nota, guida), 0 errori.

### 2026-06-05 — TMS Erdtree: Progressi potenziato (ACWR, radar, progressione esercizio, intensità)
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: dashboard Progressi ampliata. Nuovi: **ACWR** (acuto:cronico con banda 0.8–1.3 + card), **progressione per esercizio** (selettore → 1RM stimato e peso max nel tempo), **serie settimanali per gruppo** (barre con riferimenti zona ipertrofia 10–20), **distribuzione intensità** per fasce %1RM, **tonnellaggio** per scheda + card, **record personali** (top 15 per 1RM stimato). Migliorati gli esistenti: **media mobile 4** sulla curva TL, **radar** per l'equilibrio del carico tra gruppi. Aggregati estesi in `schedeAggr` (sets/band/tonn). Nuovi helper `radarChart`, `exProgression`, `prList`; `lineChart` con banda orizzontale, `barChart` con linee di riferimento. Test jsdom OK (9 grafici, selettore 33 esercizi, PR 15 righe), 0 errori.

### 2026-06-05 — TMS Erdtree: sistema Profili (multi-atleta) + fix grafici su dati reali
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html` · `Io/TMS/TMS_Dati/` (ristrutturata)
**Descrizione**:
- **Profili** (come concetto per-utente del todo): nuovo tab **👤 Profilo** per gestire più atleti/clienti (crea, attiva, rinomina, elimina). Ogni profilo ha scheda/storico/misure/alimentazione propri; il **catalogo Esercizi è condiviso**. Persistenza per-profilo in `TMS_Dati/<slug>/` (+ `profili.json` e `esercizi.json` condivisi alla root). Cache localStorage multi-profilo. Migrazione automatica dei vecchi file flat sotto il profilo **«Wander»** + cleanup dei file flat residui alla connessione.
- **Dati reali**: ristrutturata `TMS_Dati/` → `TMS_Dati/wander/` con i dati attuali; rimossi i 2 placeholder (storico 898→896) che falsavano i grafici anche sul file reale (i grafici prima leggevano dalla cartella, non dal seed).
- Test jsdom OK (default Wander, nuovo profilo vuoto, switch ripristina i dati, tutti i pannelli, 896 record), 0 errori.

### 2026-06-05 — TMS Erdtree: fix grafici (rimosse settimane-placeholder)
**Tipo**: Bugfix/Dati
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: dopo il passaggio allo storico calcolato, le schede **202609** e **202610** (contenenti solo l'esercizio-segnaposto «Crunch Cavo Alto» con TL salvato = 0, retaggio del placeholder richiesto dal vecchio Excel) venivano ricalcolate a ~374 invece di 0, creando due tuffi anomali nei grafici (prima erano saltate perché 0→null). Rimosse le 2 righe-placeholder dal seed (storico 898→896). Causa diagnosticata confrontando i totali per scheda salvati vs ricalcolati (tutte le altre schede combaciano entro ~1%).

### 2026-06-05 — TMS Erdtree: pulizia vecchi record storico
**Tipo**: Refactor/Dati
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: `migrateStorico()` ora rimuove dai record esistenti i campi calcolati salvati (`rm1`/`pct1rm`/`tl`/`fascia`) e completa `macro` se mancante, allineando i vecchi dati alla nuova logica (solo dati grezzi). Idempotente, con backup `storico.backup.json` alla connessione. Verificato: 898/898 record ripuliti.

### 2026-06-05 — TMS Erdtree: QR nero pulito + Storico con valori calcolati
**Tipo**: Feature/Refactor
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- QR Instagram rigenerato in **nero, moduli quadrati classici** (più pulito/scansionabile), 420px inline (~2 KB), link cliccabile invariato.
- **Storico calcolato, non salvato**: 1RM/%1RM/TL (e fascia) non sono più numeri fissi nei record ma vengono **ricalcolati al volo** dalle formule correnti via `sRM`/`sPct`/`sTL` (usano `rm1`/`pct1rm`/`tl` + fattore del catalogo). Aggiornati tutti i consumatori (renderStorico, schedeAggr, lastBlockTL, prevTotal scheda/refresh, report topEx). I nuovi salvataggi memorizzano solo i dati grezzi (scheda, esercizio, seduta, test, macro, serie, rip, peso, rest). Effetto: cambiando una formula o il fattore di un esercizio, **tutto lo storico si aggiorna** (verificato: TL Panca 1211→2550 con fattore 2.0).
- Test jsdom OK, 0 errori.

### 2026-06-05 — TMS Erdtree: QR Instagram rigenerato + link cliccabile
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: QR nell'hero rigenerato da URL `https://instagram.com/marco_the_wander` (libreria qrcode, moduli arrotondati, gradiente arancio→viola stile Instagram, 300px inline base64). Clic sul QR → modale con QR ingrandito scansionabile + pulsante **«Apri Instagram ↗»** (link diretto). Sostituito il vecchio QR brandizzato (non leggibile via filesystem).

### 2026-06-05 — TMS Erdtree: Guida spostata in pulsante separato (basso a destra)
**Tipo**: UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: tab Guida rimosso dalla barra principale (`display:none`) e sostituito da un **pulsante flottante «📕 Guida» fisso in basso a destra**, così è chiaro che è una sezione separata; in cima alla guida aggiunto «← Torna all'app». In sospeso: sostituzione del QR con la nuova immagine Instagram (in attesa del file da Marco — l'immagine incollata non è arrivata come file leggibile).

### 2026-06-05 — TMS Erdtree: Guida integrata + QR Instagram nell'hero
**Tipo**: Feature/Documentazione
**File coinvolti**: `Io/TMS/Training Monitor System.html` (fonte contenuti: `Guida_Training_Monitor_System.docx`)
**Descrizione**:
- Nuovo tab **📕 Guida** (`renderGuida`), struttura ispirata alle guide SustEner (indice ad ancore + sezioni ▌) ma col tema Elden Ring: premessa, come iniziare/connessione cartella, le sezioni, uso passo-passo, **indicatori & teoria** (Epley 1RM, %1RM, TL, ΔTL, fattore, tabella fasce %1RM, principio ACWR), lettura grafici, alimentazione & indice OMS, dati/backup, FAQ, risoluzione problemi, basi scientifiche (Scott/Gabbett/Schoenfeld/Epley/OMS-FAO), licenza. Contenuti riadattati dalla vecchia guida Word dell'Excel al funzionamento dell'app HTML.
- **QR Instagram** in alto a destra nell'hero (immagine stilizzata Elden Ring estratta dal docx, ridimensionata 300px e inline base64); clic → modale con QR ingrandito scansionabile. (URL diretto non ancora cablato: serve l'handle IG di Marco per il link cliccabile.)
- Test jsdom OK (tab Guida, sezioni, QR + modale, altri pannelli), 0 errori.

### 2026-06-05 — TMS Erdtree: calcoli scheda dal vivo + notifica storico non aggiornato
**Tipo**: Feature/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Aggiornamento dal vivo** (`refreshSchedaCalc`): digitando serie/rip/peso, 1RM/%1RM/TL/fascia/ΔTL-blocco e i totali di testata si aggiornano in tempo reale senza ridisegnare la tabella → niente più perdita del focus. (Nota: il %1RM dipende solo dalle ripetizioni, non dal peso — è corretto che non cambi cambiando il peso.)
- **Notifica storico non aggiornato** (`aggStatus`/`statusBanner`/`updateStatusDots`): banner verde/rosso in cima alle sezioni Allenamento e Corpo + pallino colorato accanto ai link Storico/Misure nel footer. Criterio: l'ultima registrazione deve coprire almeno la **settimana precedente** (codice ≥ settimana-1); altrimenti avviso «da aggiornare».
- Test jsdom OK (focus mantenuto, TL live, banner, pallini), 0 errori.

### 2026-06-05 — TMS Erdtree: sezione «Misure» nascosta (storico corpo & peso)
**Tipo**: Feature/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: come per lo Storico allenamento, la tabella dello storico misure è stata spostata dal tab Corpo a una **sezione nascosta «Misure»** (`renderStoricoCorpo`, panel `storicocorpo`, tab `display:none`) raggiungibile dal link «📜 Misure» nel footer. In Corpo restano dati, card e grafici + rimando alla sezione. Colonna Fabbisogno aggiunta. Test jsdom OK.

### 2026-06-05 — TMS Erdtree: indice nutrienti OMS + report professionale
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Alimentazione — indice settimanale OMS/FAO** (`omsRef`/`omsRenderSection`): per ogni macro e micro mostra valore settimanale (piano giornaliero ×7), riferimento OMS/FAO adulto, % e barra. Energia e proteine personalizzate su fabbisogno e peso; nutrienti «(max)» trattati come limiti (sodio, saturi, grassi, colesterolo). Toggle fase Bulk/Cut. Disclaimer non-medico.
- **Report professionale** (riscritto `renderReport`): intestazione atleta + obiettivo (campo editabile salvato in `dati_utente.obiettivo`), profilo (età/altezza/peso/BMI/fabbisogno), **scheda di allenamento settimanale completa** con target muscolare per esercizio + serie/rip/peso/rest/%1RM/fascia e TL del piano, volume per gruppo, andamento carico storico + esercizi a maggior carico, composizione corporea + trend peso, quadro alimentare Bulk/Cut. Stampabile in PDF.
- Test jsdom OK (indice OMS, toggle, tutte le sezioni report, programma popolato), 0 errori.

### 2026-06-05 — TMS Erdtree: Alimentazione — selettore alimenti da tabella + dettaglio micro/macro
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- L'alimento non si digita più: si sceglie da un **selettore-tabella ricercabile** (modale, `openFoodPicker`) con tutti i 1193 cibi e i loro macro per 100 g (cap 400 risultati + ricerca per nome/categoria). Bottone «＋ scegli alimento…» per riga.
- Aggiunto **dettaglio espandibile** per alimento (▸/▾, `foodDetail`): mostra tutti i micro e macro scalati sui grammi — Macronutrienti (energia, proteine, grassi/saturi/mono/poli, carboidrati, fibre, colesterolo), Vitamine (A, B1, B2, B6, B12, C, D, E, folati), Minerali (Ca, Fe, Mg, K, Zn, Na, I, P), con valore per la porzione e per 100 g.
- Indicatore «?» se un alimento non è in banca dati. Test jsdom OK (picker, ricerca, selezione, dettaglio Vitamine/Minerali), 0 errori.

### 2026-06-05 — TMS Erdtree: Alimentazione ristrutturata (pasti raggruppati, no dati ripetuti)
**Tipo**: Refactor/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- Rimossa la colonna "Pasto" ripetuta su ogni riga. Ora gli alimenti sono **raggruppati per pasto** con riga-header (stile `.day-sep` come i giorni della scheda) che mostra nome pasto + **subtotale kcal**, e per ogni pasto i pulsanti ✎ rinomina · ＋ aggiungi alimento · 🗑 elimina pasto. Pulsante ＋ Pasto per crearne di nuovi. Funzionalità e palette invariate.
- Corretto il **seed alimentazione**: nel vecchio Excel il nome pasto era solo sulla 1ª riga del blocco → forward-fill del pasto su tutti gli alimenti (0 orfani). Aggiunta `normalizeAlim()` one-shot (flag localStorage) per sistemare anche la cache dei test.
- Test jsdom OK: nessun gruppo "Senza pasto", pasti Colazione/Pranzo/Spuntino/Cena, 0 errori.

### 2026-06-05 — TMS Erdtree: grafici senza buchi, Storico nascosto, riassunto ΔTL in scheda
**Tipo**: Feature/UX
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- **Grafici**: le settimane/gruppi senza dati non vengono più disegnati a 0 — i valori vuoti diventano `null` (la linea salta il punto e si raccorda) e le barre a 0 sono filtrate (Progressi + Report).
- **Storico nascosto**: il tab Storico è rimosso dalla barra principale (`display:none`) ma resta accessibile da un link discreto «📜 Storico» nel footer. Pannello e logica invariati (alimentano Progressi/Report).
- **Riassunto in scheda**: accanto a «▌ Scheda … / TL totale» ora compare un pill con il **ΔTL settimana/mese** (TL editor vs ultima scheda salvata, esclusi i test 1RM) + il TL dell'ultima scheda.
- Test jsdom OK, 0 errori.

### 2026-06-05 — TMS Erdtree: catalogo esercizi modificabile + scelta da tendina + pulizia UI
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**:
- Rimosse le diciture "ERDTREE EDITION" (topbar) e la tagline descrittiva sotto il titolo (hero).
- **Catalogo esercizi editabile**: il tab Esercizi ora permette di aggiungere (＋ Nuovo esercizio), modificare (✎) ed eliminare esercizi (nome, gruppo, target, tipo, fattore TL). Persistito nel nuovo file `TMS_Dati/esercizi.json`; default seed = 66 esercizi base. Lookup (`ESBYNAME`/`EX_BASE`) ora ricostruiti da `DOC.esercizi` via `rebuildEs()`.
- **Scelta esercizio nella scheda da menu a tendina** (`<select>` con optgroup per gruppo muscolare) che pesca dal catalogo invece del testo libero: scheda completamente customizzabile e sempre coerente coi fattori. Il valore eventualmente fuori catalogo viene comunque mantenuto.
- Test jsdom OK: select 66 voci, add esercizio 66→67 e comparsa immediata nei menu scheda, 0 errori.

### 2026-06-05 — TMS Erdtree: modello "set multipli" + seduta automatica (addio suffissi +1/+2/-N2/-MAX)
**Tipo**: Feature/Refactor
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: rimosso il vecchio workaround Excel (esercizi-variante "+1/+2/-N2/-MAX" creati per far funzionare i riferimenti delle formule). Ora:
- **Set multipli**: l'esercizio ha solo il nome base; i set incrementali sono righe ripetute dello stesso esercizio (pulsante **＋set**). Il **ΔTL è a livello blocco** (somma dei set della seduta) vs ultima scheda, non più per riga.
- **Seduta automatica**: se lo stesso esercizio compare in un 2º giorno della settimana, l'app lo marca **S2** automaticamente dall'ordine dei giorni (niente più "- N2"). Salvata nel campo `seduta` dello Storico.
- **Test 1RM**: il "- MAX" diventa un flag `test` (pulsante ★), escluso dalla progressione TL.
- **Migrazione con backup**: alla connessione `migrateStorico()/migrateScheda()` normalizzano i dati esistenti (verificato: 88 righe → seduta 2 = vecchi "- N2", 1 → test, nomi base 33), salvando prima `TMS_Dati/storico.backup.json`. Migrazione idempotente, gira anche sui dati embedded/cache.
- DB esercizi datalist/tab ridotto a 66 voci base (rimosse le 14 varianti). Aggiunta colonna **Sed.** nello Storico.
- Test jsdom OK: nessun suffisso residuo, ＋set/★ presenti, 0 errori.

### 2026-06-05 — TMS Erdtree: gate connessione a tutto schermo + check percorso
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html`
**Descrizione**: aggiunto, sul modello di `Elden Ring - Mappa Lore.html`, un **gate a tutto schermo** mostrato all'avvio se non connesso, con 3 stati (primo accesso / riconnessione handle salvato / browser non supportato) + skip "Continua in locale". Aggiunto **check del percorso**: `EXPECTED_DIR='TMS'`, se il nome della cartella collegata è diverso compare un banner di avviso (`#dir-warn`) con pulsante Ricollega. Test jsdom OK (gate visibile, pannelli renderizzano, 0 errori).

### 2026-06-05 — Nuovo `Io/TMS/Training Monitor System.html`
**Tipo**: Feature
**File coinvolti**: `Io/TMS/Training Monitor System.html` (NUOVO) · sorgente dati: `Io/TMS/Training Monitor System.xlsm` (NON modificato)
**Descrizione**:

- Riscritto in **HTML standalone** l'intero TMS Excel/VBA, su richiesta di Marco. Stile strutturale SustEner (sezioni `▌`, zebratura, input evidenziati, callout) con **tema colori Elden Ring pergamena/ember** (palette di `Elden Ring - Mappa Lore.html`: crema `#fdfaf5`, inchiostro bruno, brace `#c2500a/#ea580c`, oro `#d4a017`).
- **Persistenza modello todo.html**: File System Access API + handle in IndexedDB (auto-reconnect), dati funzionali salvati come JSON nella **sottocartella `TMS_Dati/`** della cartella connessa (`scheda.json`, `storico.json`, `corpo.json`, `alimentazione.json`). Cache localStorage + flush su visibilitychange. Funziona anche offline (in memoria) senza connettere.
- **7 moduli (tab)**: Allenamento (editor scheda settimanale/mensile con calcoli live 1RM Epley, %1RM, TL, ΔTL vs ultima scheda; salva/annulla nello Storico), Storico (filtri esercizio/gruppo/scheda), Progressi (dashboard SVG: TL totale, ΔTL%, TL per gruppo muscolare), Corpo (dati utente + BMI/metabolismo/masse, salva misure in Storico Io, grafici peso/BMI/massa), Alimentazione (banca dati 1193 alimenti per-100g scalati sui grammi, Bulk/Cut + confronto), Esercizi (DB 80 esercizi sola lettura), Report (vista stampabile → PDF, sostituisce i report Word VBA).
- **Dati seed** importati dall'.xlsm: 80 esercizi (con Fattore TL), 1193 alimenti, scheda settimanale corrente, 898 righe Storico, 15 rilevazioni Storico Io, dati utente, pasti Bulk/Cut.
- **Verifica**: formule 1RM/%1RM/TL validate contro i valori calcolati da Excel (match esatto; 30/898 scarti = drift storico dei Fattori, valori storici preservati invariati). Test jsdom: tutti i 7 pannelli renderizzano senza errori, datalist 80/1193, `node --check` OK.
- Build assemblata via Python (iniezione JSON nel template) per evitare il quirk mount-stale dei file-tools; deploy verificato (file termina con `</html>`, 850 KB).
**Approvato da**: Marco (richiesta esplicita + scelte via domande: HTML, ambito completo, persistenza todo, tema pergamena/ember)

---

