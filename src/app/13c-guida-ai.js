/* ════ GUIDA PER AI ════
   Documentazione testuale dell'app pensata per essere data in pasto a un assistente
   AI (ChatGPT, Claude, Gemini…): l'utente la scarica dal tab Guida e la carica in
   chat per farsi aiutare a usare il TMS. UNICA FONTE DI VERITÀ: questo file.
   La copia pubblica docs/guida-ai.md è GENERATA da tools/genera-guida-ai.js (col build).
   Da AGGIORNARE ad ogni release che cambia funzioni visibili all'utente.
   Vincoli del blob: niente backtick e niente sequenza dollaro+graffa nel testo. */
const GUIDA_AI_CORPO=`
## Istruzioni per te, assistente AI

Stai aiutando un utente del **Training Monitor System (TMS)**, un'app desktop italiana
per gestire allenamento coi pesi e nutrizione. Questo documento è la descrizione
ufficiale e completa dell'app: basa le risposte su quanto scritto qui.

- Rispondi **in italiano**, con passi concreti («apri il tab X, premi il bottone Y»).
- L'interfaccia è **bilingue IT/EN**: predefinita in italiano, con un interruttore IT/EN
  in alto (accanto alla luna) che traduce tutta l'app, guide comprese. In questo documento
  i nomi di tab e bottoni sono in italiano; se l'utente ha scelto l'inglese, cita l'equivalente.
- Se la domanda non trova risposta in questo documento, dillo chiaramente e suggerisci
  la Guida interna dell'app (tab «Guida», versioni Rapida e Completa) o una
  segnalazione col pulsante in Impostazioni (vedi sotto).
- **Barra della finestra** (app per PC su Windows): la barra di sistema è nascosta e la barra scura in alto
  dell'app ne fa le veci (si trascina, doppio clic = ingrandisci); i pulsanti di Windows restano veri ma
  prendono il colore della barra in ogni tema (titleBarOverlay di Electron; colori dalla pagina con
  window.tmsFinestra, ultimi colori in userData/barra.json). Le finestre si aprono sotto la barra. La
  percentuale del download di un aggiornamento compare nella barra.
- **Impostazioni** (ingranaggio in alto a destra, in un blocco di tre comandi uguali con la
  lingua EN/IT e il pulsante luna/sole): impostazioni generali dell'app, valide su quel computer per
  tutti i profili (stanno nel localStorage, non nei dati del profilo). Dentro ci sono anche
  **Guida** e **Segnala** (sezione «Aiuto»). Oggi le impostazioni contengono l'aspetto: tema giorno o notte e lo stile della notte fra Notte calda
  (pergamena e brace, predefinito), Grafite (grigio neutro) e Blu notte (blu ardesia), ognuno con
  la sua anteprima; la scelta si applica subito. Il pulsante/della barra passa da giorno a
  notte e di notte usa lo stile scelto.
- **Pulsante Segnala** (in Impostazioni, sezione «Aiuto», accanto a Guida): apre un modulo per
  bug e idee. Si sceglie il tipo (qualcosa non funziona / proposta), si racconta cosa
  succede e come rifarlo accadere, e per i bug quanto pesa (blocca / dà fastidio /
  dettaglio). L app allega DA SOLA una scheda tecnica: versione, modalità dati, sistema,
  tab aperto, numero profili e gli ULTIMI ERRORI interni registrati — sono questi a
  rendere una segnalazione diagnosticabile invece di un "non funziona".
  Il testo completo si vede e si può modificare PRIMA di mandarlo: nessuna informazione
  parte da sola, l app non fa chiamate di rete per segnalare. Tre strade: aprire una
  issue GitHub già compilata (serve un account gratuito; se il testo è lungo l indirizzo
  viene accorciato e lo dice), copiare negli appunti, o salvare un file .md da mandare
  su Instagram (@marco_the_wander). Se l utente segnala un problema, suggerisci di usare
  questo pulsante: senza la scheda tecnica la diagnosi è molto più difficile.
  Il modulo offre DUE canali paritari: GitHub (issue già compilata) e Instagram (apre il
  profilo dopo aver copiato il testo negli appunti, perché Instagram non accetta un
  messaggio nell indirizzo). In più: copia negli appunti e salvataggio su file .md.
- **Taccuino dell autore** (non è una funzione per l utente: NON proporla): 5 click
  ravvicinati sul simbolo accanto al titolo aprono il quaderno di lavoro di Marco.
  Due elenchi separati: le sue note scritte a mano (salvate in TMS_Dati/taccuino.json,
  quindi funzionano offline) e le issue aperte del repo, lette da GitHub SOLO su
  richiesta e in sola lettura. Lo stato delle issue si cambia su GitHub, non nell app:
  un elenco che rispecchia e basta non può divergere dalla realtà. L ultima lettura
  resta salvata, così la lista si vede anche senza rete. Da ogni nota si può aprire la
  issue GitHub già compilata. Se un utente qualunque chiede del taccuino, spiega che è
  uno strumento dell autore e indirizzalo al pulsante Segnala.
- L'app NON fornisce consigli medici: i suoi calcoli sono strumenti di monitoraggio.
  Se l'utente chiede indicazioni mediche o nutrizionali personalizzate, ricordagli di
  rivolgersi a un professionista.
- Lo storico dei dati sta SOLO sul PC del personal: non esiste un account del TMS. Fra il PC e i telefoni dei
  clienti i dati passano dall'HUB DEL TMS, cifrati col codice di ogni cliente e senza storico (vedi COLLEGAMENTO).
  Per i dati dei clienti il titolare del trattamento è il personal (lo accetta nelle condizioni d'uso); chi gestisce
  l'hub è responsabile del trattamento per suo conto. Domande legali sulla privacy: rimanda a un consulente.

## 1 · Cos'è il TMS

App desktop Windows **gratuita** (progetto aperto: si chiede di mantenere i crediti e
di non venderla) per atleti e coach. In un'unica finestra: scheda di allenamento,
storico, progressi (1RM, Training Load, ACWR…), misure corporee, piani alimentari su
banca dati USAV, catalogo di 883 esercizi con video, report PDF e mobile, scambio
scheda coach-cliente. Tema «pergamena»; modalità notte col bottone luna/sole in alto, in tre
stili (Notte calda, Grafite, Blu notte) da scegliere in Impostazioni.
Sito: https://marcomartinellione-create.github.io/TMS/ · Tutorial: canale YouTube
@TrainingMonitorSystem.

## 2 · Installazione, aggiornamenti, dove stanno i dati

- Si scarica «TMS-Setup-versione.exe» dalle Release GitHub (~90 MB, catalogo e video
  inclusi). L'eseguibile non è firmato: al primo avvio Windows SmartScreen può
  avvisare — «Ulteriori informazioni → Esegui comunque». È normale e atteso.
- **Aggiornamenti**: all'avvio l'app controlla le Release GitHub; se c'è una versione più nuova
  CHIEDE, mostrando le novità. Confermando scarica in background (percentuale nel titolo della
  finestra), controlla che l'installatore sia integro e propone di riavviare per installarla
  (altrimenti si installa da sola alla chiusura). Senza internet il controllo tace.
- **Dati**: in locale, nella cartella utente di Windows (percorso tipico
  «%APPDATA%\\Training Monitor System\\TMS»). Sopravvivono ad aggiornamenti e
  reinstallazioni. Niente account, niente telemetria.
- L'app esiste anche come singolo file HTML apribile in Chrome/Edge collegando una
  cartella dati (File System Access). Firefox e Safari NON sono supportati. Gli
  archivi della modalità browser e di quella desktop sono separati.

## 3 · Profili (tab Profilo)

- **Multi-profilo**: ogni atleta/cliente ha scheda, storico, misure e alimentazione
  propri; il catalogo esercizi è condiviso. Il tab mostra il nome del profilo attivo.
- **Semaforo clienti** (integrato in ogni riga della lista profili, sola lettura): accanto
  al nome di ogni profilo c'è un pallino — verde = ok, giallo = attenzione, rosso = a rischio,
  grigio = senza dati — e sotto al nome una riga di sintesi: ACWR dell'ultima settimana, da
  quante settimane non aggiorna la scheda, monotonia (se ha gli RPE attivi) e i PR recenti.
  Soglie: rosso se ACWR > 1.5 oppure scheda ferma da 3+ settimane oppure monotonia > 2 con
  carico acuto alto; giallo se ACWR 1.3–1.5 (o < 0.8), scheda ferma da 2 settimane, o
  monotonia > 2. Serve al coach per vedere a colpo d'occhio chi richiede attenzione senza
  aprire i profili uno per uno. Per un profilo col telefono collegato senza il giorno del consenso privacy la riga
  aggiunge «consenso privacy mancante» (il colore non cambia); finché manca, anche l'app del cliente lo ricorda (vedi
  Privacy in Modifica parametri). NON modifica alcun dato.
- «＋ Nuovo profilo» crea un profilo. Cliccando una riga della lista si apre la
  tendina con i parametri: sesso, data di nascita, altezza, «RIR nei calcoli» (sì/no),
  «Session-RPE» (sì/no), formula 1RM preferita, consenso privacy (il giorno della firma con la versione; «apri il
  foglio» apre quello firmato, se c'è). Le tessere hanno il pallino rosso solo se manca qualcosa: un dato che
  serve ai calcoli (sesso, data di nascita, altezza, esperienza) o il consenso di un cliente col telefono collegato;
  quando è tutto a posto nessun pallino. (La fase del piano alimentare NON è più qui: si sceglie direttamente nel tab
  Alimentazione.) «Modifica parametri» apre una finestra a gruppi, su due colonne quando c'è posto: Anagrafica (nome,
  sesso, altezza, data di nascita, esperienza), Pesi e calcoli (formula 1RM, RIR, Session-RPE), Cardio (FC a riposo e
  massima), Obiettivi e recupero (peso obiettivo, bisogno di sonno, kcal della dieta nel telefono), Palestra, Report del
  cliente e Privacy (solo se il TMS segue dei clienti, vedi IL TUO PROFILO). Nella
  Privacy: il giorno in cui il cliente ha firmato il consenso (dati_utente.consenso = {data, versione}; oppure «Non serve:
  è il mio profilo», {mio:true}). Al telefono va solo lo stato, nella scheda (corpo.consenso = {data, versione}, {mio:true}
  o null se manca): con null l'app del cliente mostra in cima al menu una riga, col pallino blu «Da fare», che gli
  ricorda di firmare l'informativa e il consenso del personal e di riportarglieli; si spegne da sola quando il personal
  scrive il giorno o carica il foglio firmato (la stessa condizione di «consenso privacy mancante» nel semaforo).
  «Scarica il PDF» fa il foglio da firmare (informativa e consenso
  del kit, 2 pagine A4, italiano o inglese, col nome del cliente scritto nella finestra e i dati del titolare, che si
  scrivono lì sotto una volta per tutti i clienti e sono quelli del tuo profilo, coach.json › titolare); «Carica il foglio firmato» conserva
  quello firmato (PDF, JPG o PNG fino a 15 MB) nella cartella del profilo, documenti/consenso_<giorno del
  caricamento>.<pdf|jpg|png>, così com'è; nel profilo resta solo il nome del file (dati_utente.consenso.file). Si carica
  subito, senza «Salva»; se il giorno della firma era vuoto diventa quello di oggi (si corregge). «Apri» lo apre col
  programma del PC (lettore PDF o foto; nel browser in una scheda nuova), «Sostituisci» lo cambia, il cestino lo toglie
  (resta nei backup già fatti). Il foglio firmato va nei backup e nel cliente esportato (.tms), mai al telefono né
  all'hub. Bottoni:
  «Attiva», «Modifica parametri», «Rinomina», «Elimina» (quest'ultimo solo se
  esiste più di un profilo).
- In fondo alla pagina: «Backup (tutti i profili insieme)» con «Backup» e «Ripristina».
  **Backup** = un solo file TMS-backup-AAAA-MM-GG.tmsb con TUTTO quello che c'è nella cartella dei dati,
  copiato così com'è (anche un file che il TMS non conosce): ogni file di ogni profilo (scheda, storico,
  corpo, alimentazione, copie delle migrazioni) con le foto, profili.json, esercizi.json (catalogo),
  ricette.json, palestre.json, modelli.json, coach.json (il tuo profilo), taccuino.json, i video personali (TMS_Dati/video), le cartelle rimaste fuori dall'elenco,
  le impostazioni (tema, stile della notte, lingua, video personali sì/no). È un archivio ZIP senza
  compressione come il .tms: tms.json (formato «tms-backup», versione, app, data, profili, conteggi),
  libreria/, profili/<slug>/, profili/<slug>/foto/, profili/<slug>/documenti/ (il consenso privacy firmato), video/,
  orfani/<slug>/, impostazioni.json. Dopo averlo
  costruito il TMS lo rilegge (controllo CRC di ogni file). Password facoltativa (almeno 6 caratteri):
  tutto cifrato AES-GCM 256 con chiave PBKDF2-SHA256 (310.000 iterazioni), e SOLO in quel caso dentro c'è
  anche telefono.json (collegamenti dei telefoni e codice di recupero): ripristinato su un PC nuovo, i
  telefoni restano collegati. Senza password i collegamenti non entrano (servirà il codice di recupero).
  **Ripristina** apre un .tmsb (o un vecchio backup .json) e mostra data, profili, foto, video personali,
  profili fuori elenco, collegamenti sì/no e versione; poi «Ripristina tutto» (prima una copia di
  sicurezza completa fra i backup ripristinabili, poi i profili di adesso vanno nel cestino dei profili
  _eliminati/, poi si riscrivono file, foto, video, catalogo, ricette, taccuino e impostazioni; se la
  lingua del backup è diversa va riaperto il TMS) oppure «Riprendi solo un cliente…» (si sceglie quale;
  entra come un file .tms: gli altri profili non si toccano, se c'è già si sceglie nuovo o sostituisci).
  Nell'app per PC un .tmsb si apre anche col doppio clic e porta alla stessa scelta (l'installer registra
  l'estensione con la sua icona, electron/build/tmsb.ico: il foglio del .tms con altri due fogli dietro).
  Sotto, il pulsante **Backup automatici** (si apre e mostra le copie): l'app fa da sola un backup
  completo .tmsb a settimana (cartella «backup_automatici» dentro i dati) con link «ripristina» accanto
  a ciascuno. Si tengono le ultime 5 copie settimanali più la più vecchia di ogni mese (la prima copia di
  quel mese fra quelle presenti) per gli ultimi 12 mesi, quello in corso compreso; quelle tenute solo come
  copia del mese hanno l'etichetta «mensile». Non si fanno copie in più: si sceglie solo quali tenere. Le
  copie di sicurezza «prima del ripristino» hanno la loro regola (le ultime 3). BACKUP A DEPOSITO: queste
  copie (e la copia fuori dal PC) non ripetono i file grandi: un file da 32 KB in su (foto, video, catalogo,
  campioni del bracciale, sedute) sta UNA volta sola in backup_automatici/deposito/<impronta SHA-256>.bin e
  il .tmsb (versione 2) porta i file piccoli più l'elenco deposito.json; deposito/indice.json dice quali
  impronte usa ogni copia tenuta e quelle che nessuna usa più si cancellano (se l'indice non si legge non si
  cancella niente). Il ripristino prende i file dal deposito controllando l'impronta di ognuno; se ne manca
  uno non ripristina niente. Il backup scaricato a mano è sempre completo (versione 1). Oltre 65.535 file o
  4 GB l'archivio passa al formato ZIP64.
- **Profili fuori elenco**: se nella cartella dei dati c'è una cartella con i file di un profilo
  (scheda/storico/corpo/alimentazione.json) che profili.json non elenca, il tab Profilo lo segnala col
  nome del cliente: «Rimettili in elenco» oppure «Mettili nel cestino» (cestino dei profili).
- **Cestino dei profili** (tab Profilo, sotto i backup; solo nell'app per PC e solo se non è vuoto): Elimina,
  Archivia, «sostituisci» e «Ripristina tutto» spostano la cartella del profilo (dati, foto, documenti) in
  TMS_Dati/_eliminati/. La finestra elenca chi c'è e da quando: «Elimina per sempre» per uno, «Svuota il cestino»
  per tutti, sempre con conferma; da lì non si torna indietro. È la risposta a un cliente che chiede la
  cancellazione dei dati. Restano le copie nei backup già fatti: gli automatici si rinnovano in un anno al
  massimo, i file .tms/.tmsb salvati altrove li toglie il personal.
- **Copia dei backup fuori dal PC** (⚙ Impostazioni › Copia dei backup, solo nell'app per PC): si sceglie
  una cartella col selettore di Windows (dentro OneDrive, Google Drive, MEGA o una chiavetta; non la
  cartella dei dati né un disco intero) e ogni settimana ci va il backup completo
  (TMS-backup-AAAA-MM-GG.tmsb; si tengono con la stessa regola dei backup automatici, le ultime 5 più la
  prima di ogni mese per 12 mesi, e i vecchi TMS-backup-AAAA-MM-GG.json contano come le altre; gli altri
  file della cartella non si toccano); «Copia adesso» la fa subito. I file grandi stanno una volta sola nella
  sottocartella «deposito» (<impronta>.json, in base64, perché quel ponte scrive solo .json e .tmsb), che
  serve a tutte le copie. La copia non è cifrata. Se la cartella non si raggiunge lo dice e riprova al
  prossimo avvio. Si riprende con Ripristina scegliendo il file (su un PC nuovo prima si sceglie la stessa
  cartella in Copia dei backup, così i file grandi si prendono dal suo deposito). Finché non è scelta una cartella, nel tab Profilo una riga lo ricorda con «Scegli una cartella…».
  Se l'ultima copia riuscita ha più di 14 giorni (o, se non ne è mai riuscita una, sono passati 14 giorni
  da quando è stata scelta la cartella), nel tab Profilo una riga dice da quando non riesce, con la data
  e il motivo se è noto (per esempio «il TMS non trova più la cartella scelta»), e ha i pulsanti
  «Copia adesso» e «Scegli un'altra cartella…»; sparisce appena una copia riesce. Il percorso lo tiene il processo principale
  (ponte tmsScambio di electron/main.js, scritture chiuse in quella cartella, solo .json e .tmsb).
- **Versione dell'app**: ⚙ Impostazioni › Informazioni.
- **File .tms (un cliente in un file)**, tab Profilo: su ogni profilo «Esporta» (file «Nome.tms») e
  «Archivia» (esporta e poi, chiesto se il file è salvato, toglie il profilo dalla lista: la cartella va nel
  cestino dei profili); accanto a «Nuovo profilo» c'è «Importa cliente»; nell'app per PC si apre anche col
  doppio clic (l'installer registra l'estensione con la sua icona, electron/build/tms.ico: un foglio pergamena con la
  stella del TMS; una sola istanza del TMS: col TMS aperto il file va a quello).
  Il file è un archivio ZIP senza compressione: tms.json (formato «tms-cliente», versione, profilo, nomi degli
  esercizi personalizzati), dati/scheda.json, storico.json, corpo.json, alimentazione.json, le foto come
  immagini in foto/, catalogo/ricette.json con le ricette che usa, catalogo/palestre.json con le palestre del
  coach che usa (la sua e quelle dei gruppi; all'arrivo si aggiungono quelle che mancano), catalogo/esercizi.json con i suoi
  ESERCIZI PERSONALIZZATI (quelli che usa e che non ci sono nel catalogo dell'installazione o sono diversi:
  creati o cambiati dal personal; quelli dell'installazione chi riceve li ha già) e i loro video personali in
  video/. All'arrivo gli esercizi che mancano si aggiungono; se uno ha lo stesso nome ma è diverso si sceglie
  «Tieni i miei» o «Usa quelli del file» (il catalogo è unico per tutti i clienti); un video che c'è già non si
  sovrascrive, salvo «Usa quelli del file». Password facoltativa (almeno 6 caratteri): tutto il contenuto
  cifrato AES-GCM 256 con chiave PBKDF2-SHA256 (310.000 iterazioni); senza la password non si apre e non si
  recupera. All'importazione, se il profilo esiste già si sceglie «Aggiungilo come nuovo» (nome con
  «(importato)») o «Sostituisci» (prima una copia di sicurezza fra i backup ripristinabili, il vecchio nel
  cestino). I codici del telefono
  collegato non viaggiano: sul PC che riceve il cliente si ricollega col QR.
- **Correggere una riga già salvata**: nello **Storico** (tab Profilo, in cima alla pagina) ogni riga
  ha a destra una **matita**: apre un riquadro dove si cambiano serie, ripetizioni, peso,
  RIR e il segno di test, oppure si elimina quella riga soltanto. Esercizio e settimana non
  si cambiano da lì. 1RM, %1RM e TL si ricalcolano da soli.
- **Annulla / rifai**: Ctrl+Z annulla l'ultima modifica ai dati del profilo aperto (scheda, Storico,
  misure, cardio, alimentazione, catalogo esercizi) e Ctrl+Y (o Ctrl+Maiusc+Z) la rifà; un avviso in
  basso dice cosa è tornato indietro. Vale finché non si cambia profilo; le foto ne restano fuori.
  Dentro una finestra aperta o in un campo di ricerca Ctrl+Z annulla solo il testo scritto.
- **Eliminare una settimana già salvata**: nello **Storico** (tab Profilo, in cima alla pagina) ogni
  settimana ha la sua barra scura con, a destra, un pulsante **cestino rosso** che toglie tutte
  le righe di QUELLA settimana. Stesso pulsante su ogni rilevazione dello storico **Misure**.
  In entrambi i casi viene chiesta conferma con un riquadro dell'app (non la finestra di
  sistema) e l'operazione è definitiva. Si può togliere qualunque settimana, anche una in
  mezzo allo storico: non solo l'ultima.

- Per ogni profilo i file sono: scheda.json, storico.json, corpo.json (anagrafica, misure,
  cardio, foto, pesate della bilancia, recupero dal bracciale), alimentazione.json. I valori derivati (1RM, TL, ACWR…) NON vengono mai salvati:
  si ricalcolano al volo dai dati grezzi.

## 4 · Pesi (tab Pesi)

NB: questo tab si chiamava «Allenamento» fino alla v1.0.77; ora è «Pesi» e affianca il
nuovo tab «Cardio». Le attività cardio NON sono selezionabili qui (restano nel tab Cardio).

- Scheda **settimanale** (e vista mensile). Si aggiungono Giorni, NUMERATI («Giorno 1»,
  «Giorno 2»…, salvati cosi' e tradotti a schermo da giornoNome; dal 14/11/2026 non piu' i nomi
  della settimana, che migrateGiorniScheda rinumera nell'ordine della settimana in scheda,
  riscaldamenti, RPE del giorno e Training Set; lo Storico vecchio resta com'e'). La monotonia
  (fosterWeek) conta 7 valori con zero nei giorni senza seduta, qualunque sia il nome. In ogni giorno righe
  esercizio. Per scegliere l'esercizio si tocca la cella «＋ scegli esercizio»: si apre
  un **selettore in sovraimpressione con barra di ricerca e lista per categoria** (si
  digita il nome o si scorre per gruppo muscolare; Invio sceglie il primo risultato). A
  ricerca vuota, in cima ci sono i **Preferiti** e i **Recenti** (gli esercizi usati di
  recente); la stellina accanto a ogni esercizio lo aggiunge/toglie dai preferiti.
  Anche CERCANDO, i preferiti che corrispondono compaiono in cima: premendo Invio si sceglie
  quindi quello che si usa davvero.
  La ricerca (exMatch in 12-esercizi.js, condivisa col tab Esercizi) e' **a parole**: servono
  tutte le parole digitate, in qualunque ordine, cercate in nome + target + gruppo +
  sottocategoria + **nome inglese originale** del catalogo (mappa ESEN). Quindi «bench press»
  o «romanian deadlift» trovano la panca piana e lo stacco rumeno; i risultati restano
  scritti nella lingua dell'interfaccia, l'inglese serve solo a trovarli. C'e' anche una
  piccola tabella di sinonimi (SIN_RICERCA) per gli aggettivi in cui le due lingue divergono:
  ogni parola vale se trova se' stessa OPPURE il suo equivalente, cosi' «flat bench» arriva
  alla panca piana anche se il catalogo inglese la chiama «Barbell Bench Press - Medium
  Grip», dove «flat» non compare. Non allarga le ricerche italiane: il sinonimo si prova
  solo quando la parola digitata non si trova cosi' com'e'.
  Campi per riga: Serie, Ripetizioni, Peso, RIR (opzionale), Note, recupero. Obbligatori
  solo esercizio/serie/ripetizioni/peso.
  **▦ Colonne** (bottone a destra del titolo della scheda, dal 2026-08-19): apre la scelta
  delle colonne facoltative da mostrare — Note, Rest, 1RM e %1RM, TL, Delta TL set. Serve
  quando la tabella (12 colonne) è troppo larga per lo schermo. È solo VISIVO: i valori
  restano calcolati, salvati e presenti nei report; la scelta si salva nel profilo attivo
  (dati_utente.colonnePesi), quindi ogni atleta ha la sua. Esercizio, Serie, Ripetizioni,
  Peso e le azioni non si possono nascondere; il RIR ha il suo interruttore nel Profilo.

- **? sui grafici** (05b-spiegazioni.js): ogni grafico ha in alto a destra un piccolo «?»
  cerchiato che apre la sua nota metodologica in forma di articolo (sommario, dati, metodo e
  formule, esempio svolto, lettura, limiti, bibliografia). Le note stanno in SPIEG (italiano)
  e SPIEG_EN (inglese), una per grafico; le formule sono quelle del codice e vanno
  aggiornate quando un calcolo cambia.
- **Come sta venendo la scheda** (pannello accanto alla scheda dei Pesi; il vecchio pulsante
  «Bilanciamento» non c'è più): radar delle SERIE per gruppo muscolare della scheda che si sta scrivendo — non dell'ultima settimana
  salvata: serve mentre si costruisce. Accanto al disegno c'è l'elenco in chiaro, gruppo per
  gruppo. Il **cardio è escluso** di proposito: qui si guarda come è distribuito
  il lavoro coi pesi, e i minuti di cardio convertiti in serie equivalenti gonfierebbero un
  asse che non c'entra. Diverso dal radar di Progressi, che invece il cardio lo include.
  Il conteggio **spalma ogni serie sui gruppi coinvolti** (quoteGruppi in 01-costanti.js):
  serie DIRETTA ai gruppi dei muscoli_primari dell'esercizio, INDIRETTA a quelli dei soli
  muscoli_secondari (un gruppo con un muscolo primario e' diretto). I pesi predefiniti sono
  1 alla diretta e 0,5 all'indiretta: sono PROVVISORI (convenzione delle serie frazionarie,
  Schoenfeld e coll. 2019, non ancora convalidata sul catalogo TMS) e il profilo puo'
  cambiarli (pesiSerie, gruppiDI e accumulaSerie in 01b-riferimenti.js). Dirette e indirette
  restano distinte: nell'elenco la barra e' piena per la parte diretta e chiara per
  l'indiretta, e il suggerimento dice «8 dirette ×1 + 6 indirette ×0,5».
  In alternativa al catalogo si puo' contare con la MAPPA ESTERNA (Exercises Dataset with
  Muscle Volume di smyrdev, MIT: 1,0 diretto / 0,5 indiretto per profilo di movimento, 22
  muscoli ricondotti ai 6 gruppi): e' agganciata al catalogo per somiglianza dei nomi
  inglesi, quindi e' una PROPOSTA da convalidare (tools/riferimenti/mappa-esterna-convalida.csv,
  colonna stato); un esercizio senza aggancio si conta col catalogo. Attenzione: la mappa
  esterna marca diretti tutti i motori primi (la panca e' diretta su petto, spalle e
  tricipiti), il catalogo solo i primari: per questo il riferimento si conta SEMPRE con lo
  stesso metodo e gli stessi pesi dell'atleta.
  I 17 nomi di muscolo del catalogo sono mappati sui 6 gruppi dei pesi da MUSCOLO_GRUPPO;
  se l'esercizio non porta le liste dei muscoli si ricade sul solo campo macro, quota 1.
  Quindi 3 serie di panca danno 3 a Pettorali e 1,5 a Spalle e a Braccia, e i totali di
  gruppo NON sommano al numero di serie della scheda (la riga «serie in scheda» dà quello).
  **Due letture diverse** (dal 2026-09-29, richiesta di Marco: «e' un discorso di forma e
  proporzione, non di valore totale»):
  · la RAGNATELA dice la DISTRIBUZIONE: ogni asse e' la QUOTA % del gruppo sul totale delle
    serie coi pesi (distribuzione() e vociDistribuzione() in 01-costanti.js), etichettata
    «Gambe 13%». Una settimana leggera e una pesante distribuite allo stesso modo danno lo
    STESSO disegno. La fascia verde e' la forma del RIFERIMENTO SCELTO (rifCalcola in
    01b-riferimenti.js): dal 10° al 90° percentile della quota di ogni gruppo sulle voci
    scelte, simmetrica perche' le quote fanno cento (se un gruppo sale gli altri scendono:
    troppo e troppo poco sono lo stesso squilibrio). Il rosso scatta sotto 3/4 del 10° o
    sopra 5/4 del 90° percentile. Il Cardio NON e' sulla ragnatela: non compare nelle schede
    di riferimento e, entrando nel totale, cambierebbe la quota di tutti gli altri.
    Il riferimento ha DUE ASSI: l'ESPERIENZA (principiante, intermedio, avanzato), che e'
    dell'atleta e sta nell'anagrafica (dati_utente.esperienza), e il TIPO DI ALLENAMENTO
    (forza, ipertrofia, powerlifting, resistenza muscolare, potenza, allenamento generale),
    che e' della scheda e sta nel Training Set (scheda.tipoAllenamento, selettore nella barra
    Pesi; ogni set salvato tiene il suo). In Progressi, filtrando un Training Set, vale il
    tipo di quel set. Sesso, eta', agonismo, attrezzatura e qualita' della fonte sono solo
    FILTRI di contesto. Tutto si regola dal pulsante «Riferimento» sotto la ragnatela
    (Pesi, Bilanciamento, Progressi): raccolta, tabella esperienza × tipo con il numero di
    voci in ogni casella, filtri, pesi delle serie, elenco di fonti (con licenza) e voci
    (con indirizzo), e cio' che resta fuori col motivo. Le scelte stanno nel profilo
    (dati_utente.rifDistr, solo le differenze dal predefinito).
    Due RACCOLTE che non si mescolano mai: «Schede pubblicate» (una voce = una settimana di
    allenamento; StrengthLog, Muscle & Strength, depot.fitness, Liftosaur e altre schede
    pubbliche di 30 siti trascritte e riviste una per una; il livello e'
    quello DICHIARATO dalla scheda; per i programmi di piu' settimane conta la settimana
    media del ciclo) e «Protocolli di studio» (una voce = un protocollo con l'elenco completo
    degli esercizi; l'esperienza e' dei partecipanti). Dei 359 record del corpus di evidenza
    solo 20 (13 protocolli) hanno l'elenco completo: gli altri restano nella base dati ma non
    reggono una distribuzione (250 senza elenco esercizi, bracci su un solo distretto,
    survey senza core, sintesi) e il riquadro lo dice. Altri 26 protocolli vengono da 25
    articoli ad accesso aperto aggiunti dal TMS (soggetti allenati, powerlifter, atleti,
    donne e persone dai 40 anni in su), ognuno con DOI o indirizzo PMC e stato «trascrizione
    TMS da verificare». Sotto la ragnatela
    la didascalia scrive il riferimento e su quante voci, record e fonti si regge: con meno
    di 5 voci «Dati insufficienti» e nessuna fascia, da 5 a 9 fascia tratteggiata
    (indicativa). Interruttore «Schede Fable» (spento di serie, dati_utente.rifDistr.fable): dove
    le schede reali della casella sono meno di 5 la fascia viene da schede GENERATE alla cieca dal
    modello Fable (5 per esperienza x tipo x sesso, voci con generata:true), mai mescolate alle
    reali e con gli stessi filtri di contesto, compreso «solo equilibrate»; la fascia diventa viola e tratteggiata e la
    didascalia avverte sempre che non sono schede reali. Nel confronto coi dati noti Fable segue
    bene i tipi di allenamento ma sbaglia fino a 15 punti in qualche casella (avanzato x
    ipertrofia), per questo vale solo come ripiego. Il predefinito (schede equilibrate, tutte le esperienze, tutti i tipi: 127
    schede da 17 fonti) sta entro 4 punti dalle fasce storiche RIF_QUOTA: Gambe 16-37 %,
    Pettorali 6-15, Schiena 15-27, Spalle 13-24, Braccia 16-27, Core 0-10. Restano con
    pochi dati la resistenza muscolare (2 schede, nessuna equilibrata) e la potenza (20
    schede, 4 equilibrate, quasi tutte senza livello dichiarato); il powerlifting ha 22
    schede, 8 equilibrate.
    I dati stanno in RIF_DISTR (src/dati/05-riferimenti-distribuzione.js), generato da
    tools/genera-riferimenti.py a partire dagli originali (ZIP del corpus v0.7 in
    Documentazione, pagine e programmi Liftosaur in Doc/meta-analisi, trascrizioni degli
    studi in tools/riferimenti/protocolli-studi.json, catalogo): per ogni voce solo le serie
    dirette e indirette per gruppo nei due conteggi, piu' fonte, licenza, etichette
    originali e stato; quote e fasce si calcolano nell'app.
  · l'ELENCO accanto (e le barre «Serie per gruppo» in Progressi) dice la QUANTITA': serie
    per gruppo con le fasce ASSOLUTE (RIF_GRUPPO: min/max = zona utile, sotto/sopra = rosso).
    Sono diverse fra gruppi perche' ogni asse somma lavoro diretto e indiretto e i gruppi
    raccolgono un numero diverso di muscoli.
  Entrambe le serie di fasce vengono dalla stessa meta-analisi: circa 930 schede pubblicate
  (strengthlog.com, muscleandstrength.com), tenute le settimane intere con almeno l'85% degli
  esercizi riconosciuti (110) e di quelle le equilibrate secondo un criterio esterno (linee
  guida sulla spalla: spinta/trazione fra 1:1 e 1:2) — 61 schede. Il filtro conta: sulle
  scartate la mediana spinta/trazione e' 1,50 (90° percentile 3,50), cioe' si tarerebbe l'app
  sulla scheda media di internet; sulle tenute e' 1,00. Materiale e script in
  Doc/meta-analisi (fuori dal repo). Fasce assolute: min = 25° percentile, max = 90°; Core ha
  sotto = 0 e non viene mai segnalato come scarso (quelle schede quasi non prevedono
  addominali diretti); Cardio (solo nelle barre) segue le linee guida OMS, 150-300 min a
  settimana = 15-30 (10 min = 1 serie equivalente, riscaldamento compreso).
  **Stesso conteggio in Progressi e nel Report**: schedeAggr riempie map[s].sets (e
  map[s].setsD / setsI, dirette e indirette) con accumulaSerie sull'esercizio della riga, e
  ricade sul macro salvato se l'esercizio non e' piu' a catalogo. Le fasce assolute
  RIF_GRUPPO restano tarate su 1 / 0,5 col catalogo: con pesi diversi l'elenco lo avverte. La ragnatela «Equilibrio · distribuzione» usa le quote; le barre «Serie
  per gruppo» le quantita', cardio compreso, e diventano rosse quando un gruppo esce dalla
  propria fascia. Il TL per gruppo (map[s].grp) resta attribuito al solo macro dello
  storico: e' un'altra metrica.
- **Spinta · Trazione**: riga sotto l'elenco del Bilanciamento, somma le serie della parte
  alta per direzione contando SOLO i multiarticolari (direzioneOf in 01-costanti.js scarta
  gli isolamenti: qui si misura l'equilibrio fra schemi di movimento, e un curl o delle
  alzate laterali non dicono nulla su come si tira o si spinge). La direzione si deduce dal
  muscolo primario: pettorali/tricipiti = spinta, gran dorsale/dorsali centrali/trapezi/
  bicipiti/avambracci = trazione; per le spalle decidono i secondari, con trapezi o dorsali
  è trazione. Gambe e core non hanno direzione e non entrano. Soglie asimmetriche: «poca
  trazione» se trazione minore di spinta per 0,8, «poca spinta» solo se spinta minore di
  trazione per 0,6, altrimenti «in equilibrio». L'asimmetria è voluta: sulle 60 schede
  equilibrate di riferimento la mediana di spinta su trazione e' 1,00 (dal 10 al 90
  percentile: 0,80-1,32), e le linee guida per la spalla consigliano semmai di tirare più
  di quanto si spinge.

- **Training Set** (dal v1.1.2): selettore accanto a «Scheda» per tenere più versioni
  alternative dell'intera scheda Pesi (settimanale + mensile) — es. «Palestra» e «Casa» —
  e passare dall'una all'altra. Il set su cui si stava lavorando si salva da solo al
  cambio. Il selettore è un menù a tendina disegnato dall'app (pulsante + riquadro; tutti i menù a
  tendina dell'app si aprono così, con la ricerca quando le voci sono più di 12): casella di ricerca
  per nome, i set con la spunta su quello aperto e il tipo di allenamento accanto, e in fondo,
  separate, le azioni: «Nuovo Training Set…» (chiede il nome, se partire da zero o copiare un set
  esistente e il gruppo, facoltativo), «Gestisci i gruppi…», «Rinomina», «Elimina» (solo se resta
  almeno un altro set). Da tastiera: freccia giù sul pulsante apre, frecce su/giù scorrono, Invio
  sceglie (con una ricerca scritta, il primo set trovato), Esc chiude; si chiude anche cliccando
  fuori. Dati: campo 'setAttivo' (nome attivo),
  'setsSalvati' (mappa nome→scheda dei set inattivi), 'setsOrdine' in scheda.json; le
  schede preesistenti diventano da sole il set «Base» al primo avvio dopo l'aggiornamento.
  Ogni Training Set ha anche il suo **tipo di allenamento** ('tipoAllenamento': forza,
  ipertrofia, powerlifting, resistenza, potenza, generale), scelto dal menù «Tipo di
  allenamento» accanto: viaggia col set nei cambi e nelle copie, e sceglie il riferimento
  della ragnatela insieme all'esperienza dell'anagrafica.
  **Gruppi di Training Set** (novembre 2026): etichette scelte dall'utente (es. «Palestra»,
  «Corpo libero») per ordinare, filtrare e cercare i set: nessun calcolo le legge (1RM, TL,
  volumi, riferimenti della ragnatela, Progressi, Analisi danno gli stessi numeri con e senza).
  Un gruppo puo' avere la sua palestra del coach ('palestreGruppi' = {gruppo: id} in scheda.json,
  menu' accanto al nome del gruppo in «Gestisci i gruppi…»; vedi «Le palestre del coach»).
  Dati in scheda.json: campo facoltativo 'gruppo' dentro ogni set (nella radice per il set aperto,
  in setsSalvati[nome] per gli altri; viaggia col set nei cambi e nelle copie) e 'setsGruppi'
  (elenco ordinato dei gruppi, anche vuoti; c'è solo se esiste almeno un gruppo, quindi una scheda
  che non li usa resta identica). Un set senza gruppo sta in «Senza gruppo». Il menù Training Set ›
  «Gestisci i gruppi…» apre il riquadro «Training Set e gruppi»: ricerca per nome (parole, senza
  badare a maiuscole e accenti, in tutti i gruppi o in quello scelto), filtro per gruppo, set divisi
  per gruppo col loro tipo di allenamento, un menù su ogni riga per mettere il set in un gruppo
  (anche nuovo), «Nuovo gruppo», «Rinomina», «Togli il gruppo» (con conferma: i set restano e
  passano a «Senza gruppo»); un clic sul nome apre il set. Il riquadro «Nuovo Training Set» ha il
  campo Gruppo (propone quello scelto nel menù o quello del set copiato). Con almeno un gruppo il
  menù Training Set divide i set per gruppo e ha in cima i bottoni dei gruppi (Tutti, i gruppi col
  numero di set, Senza gruppo; un gruppo vuoto non compare): uno acceso mostra solo i suoi set e la
  ricerca cerca lì dentro; sul pulsante, accanto al set aperto, c'è il suo gruppo. Il filtro non si
  salva: riparte da «Tutti» all'avvio e per ogni profilo. Al telefono non va nulla dei gruppi (riceve solo la scheda del set aperto).

- **Riscaldamento** (dal v1.1.3, video+cardio dal v1.1.6): pulsante arancione accanto a
  Training Set, cambia vista e mostra i riscaldamenti **giorno per giorno del Training Set
  attivo** (i giorni sono ripresi dalla scheda Pesi). Il selettore esercizio mostra **stretching
  E cardio di base** dal catalogo (corsa/camminata su tapis roulant, cyclette, ellittica,
  vogatore, salto della corda… — 137 voci in tutto; il selettore della scheda Pesi invece li
  esclude entrambi, mostra solo esercizi di allenamento). Campi per riga: Esercizio, Serie,
  Ripetizioni (vuoti per il cardio: usa solo i Minuti), Min (durata: obbligatorio per il cardio,
  facoltativo per lo stretching), Note; un ▶ apre il video se il catalogo ce l'ha. **Non entra in
  TL, Storico principale, ACWR o monotonia**: vive in due array separati che i calcoli di carico
  NON leggono — 'riscaldamento' per modalità dentro ogni Training Set (righe) e, dal v1.1.6,
  'storico_risc' (minuti di cardio salvati per settimana, campo 'set'): quest'ultimo alimenta
  SOLO il radar Volume/Equilibrio (vedi §5), nessun'altra metrica. Il pulsante diventa
  «◂ Scheda» per tornare.

## 4-bis · Cardio (tab Cardio)

Le attività cardio (corsa, bici, nuoto, ellittica, vogatore, salto della corda…) non hanno
serie/ripetizioni/peso: si misurano col **carico interno**. Ogni seduta si registra con
«＋ Aggiungi attività»: data, **sport** (scelto da un elenco; con «Altro…» se ne aggiungono),
durata (min), fatica RPE (0–10) e, secondo lo sport, distanza, dislivello D+ e FC media.
**Lo sport scelto decide quali dati hanno senso**: per la corsa appaiono distanza, passo e
dislivello; per la bici distanza e velocità; per HIIT/salto corda niente distanza. L'app calcola:
- **sRPE (Foster)** = RPE × durata in minuti → unità arbitrarie (AU). Sempre disponibile.
- **TRIMP (Banister)** dalla **frequenza cardiaca** media: compare solo se inserisci la FC
  media. Per renderlo più preciso, in **Profilo → Modifica parametri** puoi impostare la
  **FC a riposo** e la **FC max** (se non le imposti, FC riposo = 60 bpm e FC max stimata
  dall'età con Tanaka 208 − 0,7×età). La tabella mostra anche il totale sRPE della settimana.

Due modi per registrare una seduta:
- **Semplice** (manuale): «＋ Aggiungi attività» — scrivi durata e RPE (FC media/max e distanza
  facoltative). Sempre possibile, senza attrezzatura.
- **Avanzato** (da dispositivo): «Importa attività» — carichi un file **.FIT, .TCX o .GPX**
  esportato da orologio/fascia (Garmin Connect, Polar Flow, Coros, Strava, app per Apple Watch…):
  l'app legge durata, FC media, FC max, distanza e **dislivello D+** e apre il modulo già
  compilato (resta solo da aggiungere la fatica RPE). Il **.FIT** è il formato binario nativo
  Garmin (dal messaggio «session»); .TCX/.GPX sono XML. Tutto in locale, offline, nessun account.
- **Dalla sezione Cardio del telefono** (automatico): nell'app del cliente, Allenamento › Cardio, si sceglie
  la disciplina e la sua sottocategoria (per esempio Bici › Strada o Bici › Cyclette), «Avvia», poi «Fine» (chiede solo la
  fatica) e si salva una seduta (sport del TMS, sottocategoria in «variante», minuti, RPE, FC media, picco e la traccia
  del battito ogni 5 s; nelle attività all'aperto anche distanza in km, dislivello D+ in m, tempo in movimento, parziali
  al km e il percorso GPS semplificato) che arriva da sola attraverso l'hub e diventa una voce del tab Cardio con
  la nota «registrata col telefono»: il TRIMP si calcola dalla FC media, il picco va in «picco in
  questa seduta», km, ritmo e D+ riempiono le loro colonne. Accanto alla FC media c'è un pulsante che apre il modulo della
  seduta col **grafico del battito** (minuti in basso, la FC media tratteggiata); accanto allo sport, se c'è il percorso, un
  pulsante che apre il **percorso sulla mappa** di OpenStreetMap (tessere scaricate da internet), il profilo della quota e i parziali. La stessa
  seduta arrivata due volte non si duplica; una seduta tolta a mano non torna. Modificando a mano una seduta arrivata col
  grezzo (grezzo:1) distanza, dislivello e FC media si vedono ma non si scrivono (vengono dalla registrazione) e restano
  grezzo, inizio, variante e disciplina; nelle sedute senza grezzo restano anche traccia del battito, parziali e percorso.
  SECONDI E DISTANZA DEL DISPLAY: la seduta del telefono porta anche durataSec (i secondi del cronometro, una misura;
  pulisciCardioTel li tiene se Math.max(1, round(durataSec/60)) è uguale a durata, e il modulo li tiene finché la durata
  non cambia) e, senza GPS, distanzaScritta (km letti sul display della macchina, scritti a fine seduta nel campo
  «Distanza dal display»; per vogatore, piscina e skierg un numero da 100 in su vale in metri). Col grezzo resta
  distanzaScritta e la distanza la riattacca sgDaGrezzo (sul telefono fcDaGrezzo) quando il GPS non ne dà; nel modulo del
  PC, col grezzo ma senza distanza dal GPS, la distanza si scrive e va in distanzaScritta. Senza grezzo diventa la distanza.
  cardioMinuti(s) (fcMinuti sul telefono) dà i minuti precisi dai secondi, cardioKm(s) (fcKm) la distanza GPS o
  scritta o del display: li usano passo, velocità, leghe della corsa e del vogatore e «Da un'attività registrata».
- **Forma e andature** (pannello laterale, 06i-forma-cardio.js, C20): il coach scrive con «Test e gare» una gara o una
  prova a tempo corsa a tutta (da 1,5 km alla maratona) o il test di Cooper (metri in 12 minuti); si salvano SOLO in
  dati_utente.cardio_test = [{id, data, tipo gara|cooper, m metri, sec secondi, nota}] e conta la più recente (oltre 120
  giorni il riquadro lo dice). Si ricalcolano ogni volta: VDOT di Daniels e Gilbert (costo d'ossigeno della velocità e
  frazione del massimo che si regge per quel tempo; valido fra 3,5 e 300 minuti), usato come VO2max stimato; col Cooper il
  VO2max di Cooper (metri − 504,9) ÷ 44,73 e il VDOT degli stessi 12 minuti, tutti e due; le andature al km: facile 59–74 %
  del VDOT, maratona = passo della maratona prevista, soglia 88 %, intervalli 97,5 %, ripetute 105 % (riproducono le
  tabelle di Daniels: VDOT 50 → soglia 4:15, intervalli 3:55); in un riquadro che si apre le previsioni di gara (5 km,
  10 km, mezza, maratona) per bisezione. Valori scelti in autonomia, da confermare con Marco. La prova più recente va
  sempre al telefono con la scheda (corpo.andature = {data, tipo, m, sec}, null senza prove) e il cliente vede il
  riquadro «Le tue andature» nella pagina Cardio quando la disciplina è la corsa, con gli stessi calcoli del PC
  (andProva, andAndature) e la «i» della stessa nota; le spegne lui in Impostazioni › Cosa vedi del telefono.
- **Tempo nelle zone** (pannello laterale): per le ultime 8 settimane con attività col battito (traccia ogni 5 s, dalla
  fascia o da un file) i minuti nelle 5 zone (50/60/70/80/90 % della FC max, come il telefono; FC max dal Profilo, dall'età
  o dal picco della seduta) in una barra divisa per zona, col TRIMP di Edwards = Σ minuti in zona × numero della zona.
  Niente si salva.
- **Progressione per sport** (tab Progressi): in fondo c'è «Cardio · progressione per sport»
  con un selettore; per lo sport scelto mostra l'andamento nel tempo di sRPE, FC media e — dove
  ha senso — distanza, passo (min/km, più basso = meglio) o velocità, dislivello. Così vedi se
  in una specifica attività (es. la corsa) stai migliorando passo/distanza o calando di FC.
- Il cardio compare anche nelle barre **«Serie per gruppo»** (Progressi) come barra
  dedicata: i minuti diventano «serie-equivalenti» (min÷10), così ~2 h/settimana ≈ 12, in
  piena zona di volume equilibrato, per vedere a colpo d'occhio se il cardio è bilanciato
  rispetto al lavoro coi pesi.
- «＋ Esercizio» chiede in quale giorno aggiungerlo (lo inserisce in quel giorno);
  «＋ Giorno» crea un nuovo giorno (il primo numero libero dopo l'ultimo). Se i giorni non
  partono da 1 o hanno buchi, un avviso propone «Rinumera da 1»: 1, 2, 3… nello stesso ordine,
  col riscaldamento e la fatica delle sedute (legati al nome del giorno); il telefono collegato
  riceve i nomi nuovi da solo. Contano solo i giorni della scheda: il riscaldamento di giorni che non ci sono
  piu' (set copiato, giorni vecchi tolti) non nasconde l'avviso e, rinumerando, si toglie (l'avviso lo dice). Per riordinare si **trascina la riga dal manico ⠿**
  a sinistra del nome (solo dal manico: trascinando da tutta la riga non si potrebbe piu'
  selezionare il testo di una nota). Vale anche per il riscaldamento. Trascinare una riga
  sotto l'intestazione di un altro giorno le cambia anche il giorno: e' voluto, altrimenti
  al ridisegno riapparirebbe sotto la vecchia intestazione. La matematica degli indici sta
  in spostaRiga() in 06-allenamento.js, funzione pura e coperta dai test.
- «＋set» aggiunge set extra alla riga; il «▶» accanto all'esercizio apre il video dimostrativo.
- **Progressioni (progressione suggerita, 06d-progressione.js)**: il pulsante «Progressioni» apre una
  finestra in due passi. Primo passo, solo la scelta (nessun dato letto, nulla scritto): Ognuno con la
  sua regola (quella salvata per ogni esercizio), Doppia progressione, Dal RIR, Come l'ultima volta.
  Con «Avanti» il secondo passo mostra, per ogni esercizio (diviso per giorno), quello che il cliente ha fatto
  l'ultima volta (righe dello Storico dell'ultima settimana in cui l'esercizio e' stato fatto in quella
  seduta, accoppiate per posizione; i test esclusi), una regola, la proposta (kg e ripetizioni
  modificabili, col pallino del carico) e il perche'. Regole: doppia progressione (fascia min–max e
  aumento in kg: se tutte le righe arrivano a max, + aumento e si riparte da min, altrimenti una
  ripetizione in piu' in ogni riga sotto max, senza saltare al minimo), dal RIR (stesse ripetizioni; carico = carico × f(rip + RIR fatto) / f(rip + RIR
  obiettivo) con la formula 1RM del profilo, variazione al massimo ±10 % e arrotondata all'aumento),
  come l'ultima volta, lascia com'e'. Aumento di serie dall'attrezzatura del catalogo (bilanciere 2,5,
  manubri 2, kettlebell 4, corpo libero con zavorra 2,5, elastici 0). Cambia solo cio' che e' spuntato
  quando si preme Applica; dati vecchi di 4 settimane o piu' non sono spuntati. Si salvano solo le scelte
  del personal (DOC.scheda.progressione, per esercizio, viaggia col Training Set) e i valori applicati:
  le proposte no; nulla si scrive prima di «Applica» («Indietro» torna alla scelta). Nota metodologica
  «progressione-proposta».
- **Stato del carico e settimana di scarico (06e-scarico.js)**: riquadro «Stato del carico» in cima al
  pannello laterale dei Pesi, calcolato a ogni vista sull'ultima settimana salvata. Segnale forte: ACWR
  sopra 1,5; segnali medi: ACWR fra 1,3 e 1,5, monotonia sopra 2 (solo col Session-RPE), 6 o piu' settimane
  di fila senza scarico (si contano all'indietro fino a una settimana segnata di scarico o a una settimana
  di calendario senza allenamento; con ritmo di registrazione non settimanale si contano le settimane dall'ultimo
  scarico segnato). Verdetto: «scarico consigliato» con un segnale forte o due medi, «valuta uno scarico»
  con uno medio, altrimenti «nessuno scarico necessario»; ACWR sotto 0,8 e' scritto ma non conta. Con
  «consigliato» su dati recenti (ultima settimana salvata questa o la scorsa) c'e' un avviso in cima ai Pesi
  (al massimo due avvisi in vista, gli altri in «altri N») e il motivo entra nel semaforo del Profilo.
  «Prepara la settimana di scarico» apre la finestra di Progressioni con la regola «Scarico» per tutti
  (c'e' anche fra le scelte del primo passo): dalla scheda di adesso, serie dell'esercizio T' = max(1,
  round(T × 0,5)) assegnate dalla prima riga (le righe senza serie si tolgono per la settimana), carico
  × 0,9 arrotondato all'aumento e mai sopra quello di prima; ripetizioni uguali e RIR obiettivo tolto; percentuali
  modificabili per esercizio. Applicando, la scheda di prima si mette da parte (DOC.scheda.scarico, viaggia
  col Training Set) e «Togli lo scarico» la rimette subito. «Scarico» non diventa la regola salvata
  dell'esercizio. Nota metodologica «stato-carico».
- **Carichi in % del massimale (06f-percentuale.js)**: un clic sulla cella %1RM di una riga dei Pesi la rende
  scrivibile; il personal scrive la percentuale (campo pct della riga, l'unico dato salvato) e il TMS scrive i kg:
  massimale di riferimento M = l'ultimo test ★ se fatto nelle ultime 8 settimane (massimale stimato della sua serie
  migliore), altrimenti il massimale stimato piu' alto delle ultime 4 settimane in cui l'esercizio e' stato fatto
  (formula del profilo su ripetizioni + RIR); kg = M × % − corpo × quota, arrotondato all'aumento
  dell'attrezzatura, mai sotto zero (per trazioni, dip e leg raise i kg sono la zavorra). Righe in %: percentuale in
  grassetto, kg in corsivo, al passaggio del mouse da quale massimale vengono. I kg si ricalcolano quando il
  personal scrive la %, dopo «Salva nello Storico» (dal massimale aggiornato) e in Progressioni con la regola «Dal
  massimale (%)» (per gli esercizi in % ci sono solo questa, Scarico e Lascia com'e'); scrivendo i kg a mano o
  cancellando la % la riga torna in kg. Scarico di una riga in %: la % scende della stessa quota dei kg. Il
  telefono mostra «4 × 5 × 80 kg (75 %)» (scheda collegata: la % arriva fra gli extra, per riga). Nota
  metodologica «carico-percentuale».
- **Le palestre del coach (06g-palestra.js, B6 e P1)**: Marco, 01/12/2026: «le palestre vivono all'interno dell'app
  del coach e non del cliente». Elenco unico del coach in TMS_Dati/palestre.json (accanto a esercizi e ricette; lettura
  rigorosa come gli altri file condivisi, nei backup .tmsb, in Ctrl+Z, nel file .tms del cliente quelle che usa),
  scritto in Impostazioni › «Palestre» (Nuova palestra, Modifica, ×). Ogni palestra: {id, nome, attrezzi:[categorie
  dell'attrezzatura del catalogo: bilanciere, bilanciere ez, manubri, kettlebell, cavi, macchina, bande elastiche,
  fitball, palla medica, foam roller], bil, ez, dischi, man}; man = a set ({tipo:'set', p1, fino, p2, max}: di serie
  ogni 1 kg fino a 10, poi ogni 2 fino a 50) o modulari ({tipo:'mod', manico}: manubrio scarico + coppie di dischi).
  Le macchine sono per tipo (il catalogo non dice quale macchina usa ogni esercizio; deciso da Marco l'1/12). In cima
  all'elenco c'e' sempre «Tutto incluso» (id pal-tutto, palestraTutto): tutti gli attrezzi, quindi nessun filtro sugli
  esercizi; non si toglie, bilancieri, dischi e manubri si cambiano (allora va in palestre.json col suo id). La palestra del cliente si
  sceglie in Profilo › Modifica anagrafica › Palestra (dati_utente.palestraId, corpo.json); un gruppo di Training Set
  puo' averne una diversa (scheda.json › palestreGruppi). Per il set aperto vale (palestraAttiva): quella del gruppo
  → quella del cliente → quella scritta dal cliente sul telefono fino alla 1.13.0 (evento cifrato tms-palestra,
  dati_utente.palestra, vince la piu' recente; il vecchio passo dei manubri si legge come un set) → i valori di serie.
  Decide i kg caricabili (sotto) e, se e' una palestra del coach, gli esercizi che si vedono quando se ne sceglie uno
  nei Pesi e nel riscaldamento (palestraHa: attrezzatura della palestra, piu' peso corporeo, altro e vuoto; la spunta
  in cima alla lista, tolta, li mostra tutti). Al telefono va con la scheda (extra.palestra: nome, bil, ez, dischi,
  man, attrezzi): Impostazioni › «La mia palestra» la mostra in sola lettura; sotto i campi degli esercizi con
  bilanciere, EZ o manubri (mappa attrezzi nome→attrezzo che arriva con la scheda) una riga dice cosa caricare o il
  peso caricabile piu' vicino. VINCOLO (Marco, 01/12/2026): sul PC i kg di bilanciere, EZ e manubri sono sempre
  caricabili con quell'attrezzatura (senza palestra i valori di serie del telefono): kgCaricabile(nome, kg, verso) da' il piu'
  vicino (a pari distanza il piu' leggero), con verso +1 il primo uguale o sopra, con -1 il primo uguale o sotto.
  Si applica ai kg scritti a mano nei Pesi (uscendo dal campo), alle correzioni in Progressioni, alle proposte di
  Progressioni e scarico (un aumento va al primo caricabile sopra, un calo al primo sotto) e ai carichi in %;
  progPassoDi e l'aumento minimo = saltoMinimo (2 × il disco piu' piccolo; per un set il salto piu' piccolo). I kg
  registrati dal cliente sul telefono restano come li ha scritti; nei Pesi un peso non caricabile ha il bordo
  tratteggiato.
- **Modelli di programma (06k-modelli.js, decisione 8 B di OPINIONI, 07/12/2026)**: Marco: «facciamo la B con dei
  modelli inclusi nell'app, usiamo tutti i dati degli esercizi finora raccolti per costruirli e dividiamoli in categorie».
  Menu' dei Training Set: «Nuovo da un modello…» e «Salva come modello…»; in «Nuovo Training Set…» la voce «Da un modello
  o da un altro cliente…» apre la stessa finestra col nome e il gruppo gia' scritti. Finestra a tre schede:
  · Inclusi = MODELLI_INCLUSI (src/dati/08-modelli.js, GENERATO da tools/modelli/genera-modelli.py, leggi
    tools/modelli/LEGGIMI.md): {categorie, minimo:5, modelli:[{id, categoria, tipo, giorni, livello, nome, nomeEn,
    divisione, divisioneEn, settimanale:[{giorno, esercizio, serie, rip, peso:0, rest, note}], progressione:{esercizio:
    {regola:'doppia', min, max}}, schede:[{titolo, url}]}]}. Categorie: corpo-libero, manubri (a casa), powerlifting,
    forza, ipertrofia, potenza, generale; filtri a pillole per categoria e sedute a settimana. Ogni modello nasce da
    almeno 5 schede pubblicate (le stesse fonti della ragnatela) con quella categoria, quelle sedute e quel livello (o
    tutti i livelli insieme; per corpo libero e manubri, se quelle con quelle sedute non bastano, tutte le schede della
    categoria, con la settimana di partenza fra quelle con quelle sedute): settimana medoide, giorni allineati per somiglianza dei gruppi allenati, per ogni giorno
    gli esercizi usati da almeno due schede (uno di una scheda sola solo per arrivare a tre), serie e ripetizioni piu'
    comuni, fascia per la doppia progressione. Nessuna scheda copiata, niente kg.
  · I miei = DOC.modelli, in TMS_Dati/modelli.json (del coach come esercizi, ricette e palestre: lettura rigorosa,
    persistAll, persist('modelli'), Ctrl+Z, backup .tmsb in libreria/, backup JSON; NON nel file .tms del cliente
    ne' al telefono). Ogni modello: {id, nome, categoria (anche resistenza o altro), descrizione, creato, kg ('pct',
    'no', 'uguali'), settimanale, mensile?, riscaldamento?, progressione?, tipoAllenamento?} (pulisciModello).
    Impostazioni › «I tuoi modelli»: Guarda, Modifica (nome, categoria, descrizione), × per togliere; salvando un
    modello con lo stesso nome lo si sostituisce (stesso id).
  · Altri clienti = i Training Set degli altri profili, letti con readProfileFull (sola lettura).
  Anteprima giorno per giorno (serie × ripetizioni o fascia, %, kg, RIR, recupero, test ★), esercizi che non sono nel
  catalogo segnati (la riga resta col nome), poi nome e gruppo e «Crea il Training Set» (creaTrainingSetDa in
  06-allenamento.js, poi pctRicalcola: i kg delle righe in % dal massimale di chi riceve). Passa solo quello che ha
  scritto il personal (modRigaPulita): giorno, esercizio, note, serie, rip, rir, rest, test, pct, alt; per una riga
  sostituita i valori del piano, per una riga cambiata dal cliente il previsto (prev); niente fatto, noteCli, sost,
  uid; in una settimana di scarico la scheda messa da parte (scarico.righe). Riscaldamento, regole di Progressioni
  degli esercizi presenti e tipo di allenamento passano anche loro. Kg del cliente di partenza (modDaSet, coi suoi
  storico, storico_io e dati_utente scambiati in memoria e rimessi subito): 'pct' di serie = dove c'e'
  massimaleRif la riga diventa pct = (kg + corpo × quota) / massimale × 100, arrotondata a 0,5 (i test ★ no), dove non
  c'e' restano serie, ripetizioni e RIR; 'no' = senza kg (le righe gia' in % restano); 'uguali' = kg come sono. Ai
  kg delle alternative si applica lo stesso (via i kg salvo 'uguali'). La riga sotto la scelta dice quante righe
  diventano in % e quante restano senza kg. Regola dei dati grezzi: la % scritta e' la scheda del personal, come i kg
  applicati da Progressioni. Il modello non resta legato ai Training Set creati.
- **Sostituzione dell'esercizio (06h-sostituzione.js, B8)**: Marco: «lo decide il coach se dare un esercizio
  sostitutivo o meno». Nei Pesi, sotto il nome dell'esercizio, il pulsantino «⇄» (sulla prima riga dell'esercizio nel
  giorno) apre una finestra con le ALTERNATIVE: in cima le suggerite (altSuggerite: stesso muscolo principale, niente
  cardio ne' stretching; prima lo stesso tipo multiarticolare/isolamento, poi lo stesso attrezzo o della stessa famiglia
  pesi liberi / macchine e cavi / corpo libero, poi i secondari in comune e i preferiti; ognuna dice muscolo e attrezzo),
  sotto tutto il catalogo con la ricerca, filtrati dalla palestra del set come la scelta dell'esercizio (spunta per
  vederli tutti). Il coach ne spunta fino a 12; si salvano in ogni riga dello stesso esercizio nello stesso giorno
  (campo alt, scheda.json) e la cella mostra «⇄ 2». Ogni alternativa scelta si scrive come una riga dei Pesi (Marco,
  02/12/2026: «esercizi diversi hanno carichi diversi», poi «proprio un esercizio alternativo … completamente
  customizzabile come il principale»): serie (1-50), ripetizioni (1-200), kg (0-1000), RIR (0-10, a mezzi), recupero
  (rest, come la colonna: «1:30», «90», «1m30s») e note (fino a 200 caratteri), tutti facoltativi; nei campi vuoti il
  segnaposto e' il valore della riga. La voce di alt e' il nome (stringa, come le schede di prima) oppure
  {n, serie, rip, kg, rir, rest, note} coi soli campi scritti (altVoce, altPulisci); i valori stanno nella riga, quindi
  uno per set (con ＋set ogni set ha i suoi); i kg vanno al caricabile piu' vicino come nei Pesi. ＋set copia le
  alternative coi valori; cambiando l'esercizio di una riga si tolgono. Senza alternative il cliente non puo' cambiare
  esercizio. Al telefono vanno per riga i nomi (extra.alt per uid, sempre stringhe, che il telefono 1.15.0 legge) e a
  parte i valori (extra.altv = {uid: {nome: {serie, rip, kg, rir, rest, note}}} coi soli campi scritti; scheda da
  file: alt e altv nella riga), coi loro video,
  «l'ultima volta» e l'attrezzo. Sul telefono
  la riga ha la pill «⇄ Cambia» nel sommario, accanto al nome (decisione di Marco del 02/12/2026: la fila dei
  pulsanti piccoli resta di cinque); un tocco apre il pannello generico #fogliov con l'esercizio della scheda e le
  alternative (i valori del coach in una riga, «3 × 10 × 24 kg · RIR 2 · rest 1:30 · note», l'ultima volta, video dentro
  il pannello). La scelta vale per tutte le righe di quell'esercizio nel giorno: la riga mostra l'esercizio fatto «al
  posto di» quello della scheda, coi valori del coach per quel set (serie, ripetizioni, kg, RIR, recupero, che regola
  anche il timer, e note: nella scheda collegata nel campo Note, nella scheda da file come nota del coach); dove il coach
  non ha scritto niente il peso parte dall'ultima volta di quello scelto, serie, ripetizioni, recupero e note restano
  quelli della riga e il RIR si svuota; tornando all'originale i campi, il recupero e le note tornano com'erano. Al PC arriva nel campo sost della riga della
  scheda collegata (TEL_CAMPI); il PC tiene in piano i valori della riga di prima (serie, rip, peso, rir, rest, note). Nei Pesi la riga resta l'esercizio
  della scheda con la pill «⇄ sostituito con …», ma 1RM, %1RM, TL, Δ TL set e pallino del carico seguono l'esercizio
  fatto (rigaFatta). «Salva nello Storico» salva la riga come l'esercizio FATTO con alPosto = quello della scheda
  (la seduta S1/S2 dell'esercizio della scheda resta quella dei suoi giorni: sedutaMapFatta), poi rimette i valori di
  piano e toglie sost, anche sul telefono. Storico: pill «⇄ al posto di …» (e cercando l'esercizio della scheda si
  trovano anche le righe fatte al suo posto); Progressi: nella progressione dell'esercizio i punti delle settimane fatte
  al posto di un altro lo dicono al passaggio del mouse, con una riga sotto il grafico. Calcoli (scelta da confermare
  con Marco): niente di nuovo; l'esercizio fatto conta per se' (1RM, record, Progressioni, massimale della %), quello
  della scheda riparte dall'ultima volta in cui e' stato fatto davvero. Dati grezzi: alt (coach), sost (cliente),
  piano (valori scritti prima), alPosto nello Storico; le suggerite si calcolano ogni volta.
- Per ogni riga l'app mostra al volo: 1RM stimato, %1RM, TL (carico della riga) e il
  «Δ TL set» (questo set vs il set di pari posizione della scorsa scheda).
- **Co-pilota LED passivo**: un pallino verde/giallo/rosso nella riga di servizio sotto il nome
  dell'esercizio valuta se il peso digitato è una progressione sensata, confrontandolo col set di pari posizione
  della scorsa scheda e coi segnali di affaticamento (ACWR, monotonia, RIR ultima volta).
  Soglie: verde da −5% a +10%; giallo +10%…+20%, oppure calo oltre −5%, oppure aumento con RIR≤1
  alla scorsa, oppure monotonia alta; rosso oltre +20% (probabile errore/troppo) oppure aumento
  con ACWR>1.5 (meglio scaricare). Niente pallino se manca lo storico del set o per i test.
  È SOLO un suggerimento visivo (tooltip col motivo): non modifica né scrive nulla.
- «Salva nello Storico» registra la settimana (anno + numero settimana ISO,
  proposti in automatico: settimanaDaSalvare sceglie la settimana dove cadono piu' giorni fatti, con le date del
  battito delle sedute coi pesi e dell'ora in cui il cliente ha segnato fatto, fatica o durata sul telefono collegato;
  senza date, se manca solo la settimana prima di oggi, quella; altrimenti quella di oggi; mai una gia' salvata o
  futura; una riga nella finestra dice perche' quando non e' quella di oggi); se il Session-RPE è abilitato si registrano anche fatica
  (RPE 0-10) e durata in minuti per seduta. La casella «Settimana di scarico» (gia' spuntata se la scheda
  e' la settimana di scarico) mette il campo scarico sulle righe della settimana: la scheda torna com'era
  prima dello scarico, i grafici TL e ACWR dei Progressi mostrano quella settimana con una fascia chiara,
  e Progressioni e pallino del carico ripartono dalla settimana prima. Se manca la settimana precedente compare un avviso rosso (qui e in Corpo);
  quando lo storico è in regola non compare nulla. In cima al tab Profilo un pallino verde o rosso dà lo stesso stato.

## 5 · Progressi, Storico, Corpo (tab Progressi · Corpo; archivi dal tab Profilo)

- **Progressi**: grafici piccoli e affiancati in una griglia compatta (fino a quattro per
  riga su schermo largo, uno per riga in una finestra stretta), divisi per argomento in
  quest'ordine: «Segnali» automatici (record al salvataggio, esercizi in stallo con TL
  fermo da 3+ schede, carico molto alto con ACWR sopra 1,5 e rimando allo Stato del carico dei Pesi,
  monotonia alta) · «Carico e
  volume» (TL totale con media mobile, ACWR con la zona sicura evidenziata, tonnellaggio,
  variazione % del TL) · «Carico interno · session-RPE» (se abilitato: carico interno sRPE,
  monotonia, strain, interno contro esterno) · «Forza e record»: a sinistra, grande, il
  «Progresso reale · a parità di esercizi» (tre linee a base 100 con i loro numeri sopra: TL
  totale grezzo coi salti, TL per serie a parità di esercizi, forza = 1RM stimato a parità di
  esercizi, la principale; la % al mese è la pendenza degli ultimi 3 mesi), a destra il riquadro
  «Fondamentali · record e lega» (recFondamentali in 08b-leghe.js: una riga per alzata di MAINLIFTS
  con la coppa della lega, il record nel modo scelto in cima al riquadro (recModo, localStorage tms-rec-modo:
  «1RM stimato», di serie, = il massimale stimato più alto, in zavorra per trazioni e dip con rmMostrato, e la serie
  da cui viene; «Massimale effettivo» = il carico più alto in zavorra con le ripetizioni e il massimale stimato),
  la lega col punteggio, la barra dentro la lega e i kg per la lega dopo; su tutto il percorso, non
  segue il filtro) e sotto la progressione del singolo esercizio (1RM e peso max nel tempo; cliccando
  la riga di un record il grafico passa a quell'esercizio) ·
  «Equilibrio e distribuzione» (ragnatela della distribuzione fra i gruppi con
  sotto la didascalia del riferimento e il pulsante Riferimento, serie per gruppo,
  distribuzione delle intensità %1RM, TL per gruppo muscolare) · «Cardio · progressione per
  sport». Ogni grafico ha il suo «?» con la spiegazione. Sui grafici a linee (anche la Timeline
  dell'Analisi, il Corpo, il Cardio e gli Esercizi) passando col mouse in un punto qualsiasi del
  disegno una linea verticale segna la settimana più vicina e un riquadro dice data e valore di ogni
  linea; all'apertura, o quando i dati cambiano, le linee si disegnano da sinistra a destra (non nel
  Report né in stampa). Sulle barre il valore si legge passando sulla barra. I grafici hanno senso da 2-3 settimane salvate in poi. Accanto al Training Set
  ci sono i filtri **Periodo** (tutto, ultime 4 settimane, ultimi 3 o 6 mesi, ultimo anno, «Da… a…»)
  e **Alimentazione** (tutte le fasi, una fase con tutti i suoi periodi, un solo periodo), salvati
  nel profilo (dati_utente.progPer, progPerDa, progPerA, progAlim). Se le settimane scelte non sono
  di seguito (due Bulk separati da un Cut) i grafici nel tempo mostrano uno stacco fra due linee
  tratteggiate con scritto cosa manca, e le linee riprendono; ACWR e media mobile restano su tutta
  la storia, Segnali e Record pure; alla ripresa Δ TL e Progresso reale non confrontano con la
  settimana prima dello stacco. Dal v1.1.4 in cima c'è il
  selettore **«Dati da analizzare»**: «Tutto il percorso» oppure un singolo **Training Set**
  (patch al limite noto della confrontabilità del TL tra schede molto diverse — es. Palestra
  vs Casa). La scelta **si ricorda**: vive nel profilo (dati_utente.progSet, quindi in
  corpo.json) e viene riproposta al rientro; ogni profilo ha la SUA (cambiando profilo non
  si trascina quella del precedente); se il Training Set salvato non esiste piu' si torna
  da soli a «Tutto il percorso». Ogni settimana salvata porta il campo 'set' col Training Set attivo; le settimane
  salvate prima del v1.1.4 non ce l'hanno e compaiono solo in «Tutto il percorso». Il menù di
  «Dati da analizzare» ha in cima «Tutto il percorso», poi i set con le settimane salvate di ognuno e
  la ricerca; con i gruppi di Training Set i set sono divisi per gruppo e i bottoni dei gruppi
  restringono l'elenco (un set che c'è solo nello Storico sta in «Senza gruppo»), non i dati. **Eccezione
  (dal v1.1.6)**: i «Record personali · carico massimo» NON seguono questo filtro — un record
  è un record, sempre calcolato su TUTTO lo storico indipendentemente dal Training Set attivo;
  quando un filtro è impostato compare la pill «su tutto il percorso» accanto al titolo per
  spiegarlo. Le barre «Serie per gruppo» sommano sulla barra Cardio anche i
  minuti di cardio registrati nel Riscaldamento (oltre a quelli del tab Cardio), min÷10 —
  vedi §4 per i dettagli su cosa NON tocca (TL/ACWR/monotonia restano intatti).
- **Storico** (pulsante «Storico» in cima al tab Profilo): archivio completo delle registrazioni, in codici
  settimana ISO formato AAAASS (es. 202624 = settimana 24 del 2026).
- **Corpo**: peso e misure corporee con BMI e stime masse (anche Acqua %); lo storico misure
  è in un archivio dedicato (pulsante «Misure» in cima al tab Profilo), con le colonne
  «Acqua %» e «N. pesate».
- **Tendenza del peso, ritmo e data prevista** (grafico Peso del tab Corpo, vista Misure; file
  09h-peso-tendenza.js): la linea tratteggiata «Tendenza» è una media mobile esponenziale col tempo vero
  fra le pesate (ogni giorno il 10 % della strada verso il peso, Walker «The Hacker's Diet»; fra due
  pesate distanti g giorni la quota è 1 − 0,9^g), disegnata al valore di fine settimana. I punti: una
  pesata al giorno (quella che conta nella media) e, nelle settimane senza pesate, la misura scritta a mano
  dello Storico misure al giovedì. Sotto il grafico la riga «tendenza −0,4 kg a settimana · obiettivo
  78 kg verso il 15/03»: il RITMO è la pendenza (minimi quadrati) della tendenza negli ultimi 28 giorni
  (servono 3 pesate distese su 14 giorni e l'ultima non più vecchia di 28; sotto 0,05 kg a settimana
  «stabile»); la DATA va dall'ultimo valore della tendenza al PESO OBIETTIVO al ritmo di adesso, solo se
  il ritmo va verso l'obiettivo ed entro un anno («raggiunto» entro 0,3 kg). Il peso obiettivo lo scrive il
  coach in Profilo › Modifica parametri (dati_utente.peso_obiettivo): è l'UNICO dato salvato; va al
  telefono con la scheda (corpo.peso_obiettivo) insieme ai punti degli ultimi 120 giorni (corpo.pesi),
  e il telefono fa gli stessi calcoli nella Bilancia (Andamento del peso). Valori scelti il 02/12/2026 in
  autonomia, da confermare con Marco. Nota «?» peso-tendenza.
- **Pesate della bilancia** (riquadro «Pesate della bilancia» nel tab Corpo, visibile solo
  se ce ne sono): pesate di una bilancia Bluetooth arrivate da sole dall'app del telefono
  collegata, salvate in corpo.json (DOC.pesate; gli id tolti a mano in DOC.pesate_scartate,
  così se arrivano di nuovo non tornano). Ogni pesata porta data, ora, peso, le 10 impedenze
  della bilancia e il contesto della misura (altezza, età, sesso): REGOLA DEI DATI GREZZI, si
  salvano solo le misure; la composizione (grasso %, acqua %, muscolo kg, ossa kg, proteine %,
  viscerale, metabolismo basale, età metabolica, BMI) il TMS la CALCOLA ogni volta dalle
  impedenze con la formula WLA25 (pesateAttacca; la stessa del telefono) e non la salva. Per
  ogni settimana ISO con le pesate lo Storico misure ha una riga {scheda, pesate:1} e i suoi
  valori sono la MEDIA della settimana calcolata quando si mostra: una pesata al giorno, la
  prima (la prima completa, se quel giorno ce n'è una con la composizione). In ogni riga BMI
  (altezza del profilo), massa magra e fabbisogno (basale × livello di attività; nella tabella il
  fabbisogno è a 50 kcal, senza forbice) si calcolano, non si salvano. Se la settimana ha già una misura scritta a mano il TMS chiede una volta
  sola («Sostituisci» / «Tienili»). I campi
  del tab Corpo prendono i valori dell'ultima pesata, se è la più recente. Con una pesata negli
  ultimi 60 giorni i campi che la bilancia misura (peso, grasso, muscolo, ossa, basale,
  viscerale, acqua) sono in sola lettura e «Salva misure nello Storico» e «Annulla ultimo»
  (nel riquadro «Dati corporei») spenti; il livello di attività resta libero. «Modifica a
  mano» li apre per quel profilo finché l'app resta aperta (corpoSblocco), «Usa i dati
  della bilancia» li richiude e rimette i valori dell'ultima pesata. Le pesate già
  arrivate (stesso id) non si doppiano. Il su una pesata la toglie e ricalcola la media
  della sua settimana (una misura scritta a mano non viene mai toccata); Ctrl+Z la rimette.
  Il su ogni pesata (e «Rapporto dell'ultima» nel titolo del riquadro) apre il RAPPORTO DI
  COMPOSIZIONE CORPOREA: una pagina A4 (anteprima + «Scarica PDF», file
  Composizione_<nome>_<data>.pdf, fatto come il PDF del Report). Contiene: figura del corpo
  (disegno del TMS: sagoma maschile o femminile secondo il sesso del profilo, sfumata, con pochi
  dettagli leggeri e gli 8 elettrodi, e otto valori collegati da linee: peso,
  BMI, grasso, viscerale, acqua, massa muscolare, muscolo scheletrico, ossa), tabella della
  composizione in kg e % del peso con la differenza dalla pesata precedente, BMI e grasso su
  fasce (BMI dell'OMS; grasso di Gallagher e coll. 2000 per sesso ed età), tipo di corpo (BMI ×
  grasso), altri indicatori (viscerale, metabolismo basale e fabbisogno = basale × livello di
  attività, entrambi a 50 kcal, sottocutaneo, età metabolica, battito), andamento di peso e grasso, misure grezze
  della bilancia (tronco + 4 arti a 20 e 100 kHz) e le ultime medie settimanali dello Storico
  misure. Massa magra, acqua, proteine, muscolo scheletrico e sottocutaneo si ricavano dal
  grasso come fa FitDays. NON ci sono (calcoli interni di FitDays non pubblici): punteggio,
  intervalli «standard» con valutazioni, peso obiettivo, valori per singolo braccio o gamba, WHR.
- **Recupero** (tab Corpo, interruttore «Misure | Recupero» in cima alla colonna di destra; la
  scelta si ricorda per profilo, e il titolo della colonna diventa «Sonno e recupero»): sonno e
  dati del giorno che il bracciale del cliente calcola da sé e manda attraverso l'app del telefono
  collegata. Salvati in corpo.json come DOC.recupero = {notti, giorni, pisolini}: una notte per giorno del
  risveglio (inizio, fine, fasi in minuti dall'inizio: leggero, profondo, REM, sveglio; punteggio
  0-100 del bracciale; facoltativi sonnellini, SpO2, respirazione, HRV della notte) e un riassunto
  per giorno (passi, battito a riposo, HRV RMSSD e SDNN, SpO2 media e minima, stress medio e
  massimo 0-100 di Zepp, temperatura della pelle in gradi, respirazione, PAI, batteria); se arriva
  di nuovo lo stesso giorno, la voce nuova prende il posto della vecchia. PISOLINI (S1, 06/12/2026, 09m-pisolini.js,
  nota br-pisolini; decisioni di Marco in Doc/coordinamento/PISOLINI.md): i sonnellini delle notti, le «notti» che
  cominciano e finiscono lo stesso giorno fra le 9 e le 20 e durano meno di 3 ore (notteEPisolino: per ogni fonte, nei
  calcoli; la notte salvata resta com'è) e quelli SCRITTI dal cliente sul telefono (evento tms-pisolini = {id, data,
  pisolini:[{inizio, fine}], ora}, la lista intera del giorno; in DOC.recupero.pisolini = {data: {l, t}}, vince il cambio
  più recente). Uno scritto e uno del dispositivo che si toccano: in elenco quello scritto, nei minuti l'unione. Si
  salvano solo inizio e fine. Senza dati c'è una riga
  sola. AVVISO DI POSSIBILE MALATTIA (C14, 09j-malattia.js, nota br-malattia; valori del 02/12/2026 da
  confermare con Marco): nella striscia degli avvisi in cima (sopra i riquadri, priorità 1 della regola
  degli avvisi) quando battito a riposo, temperatura della pelle e respirazione sono SOPRA il suo solito
  e l'HRV SOTTO (fuori dalla fascia media ± 1,5 DS dei 30 giorni prima), ognuno sull'ultimo giorno con
  dati o su quello prima; un valore che manca (non mandato o meno di 7 giorni di storia) non conta e
  l'avviso lo dice; con meno di due valori niente; solo se l'ultimo dato è di oggi, ieri o l'altro ieri.
  Mai una diagnosi («possibile», con le ragioni: «battito a riposo +7 bpm sul suo solito, …»); niente
  notifiche. Sotto l'avviso c'è sempre scritto che non è una diagnosi e che il TMS non è un
  dispositivo medico: meglio sentire il cliente prima di un allenamento duro, e se sta male il
  medico. La ragione entra nel semaforo del Profilo (anche per i clienti non aperti, leggendo recupero e
  campioni del bracciale dell'ultimo mese) senza cambiarne il colore; sul telefono stesso avviso in cima
  a Salute, una riga nel menu e il pallino rosso accanto a «Salute». PALLINI DELLE NOTIFICHE del telefono (N1): accanto
  alle voci del menu e dentro le pagine sul punto che li causa; rosso importante (possibile malattia), blu da fare
  (seduta o giorno da chiudere, cardio da salvare, dieta da segnare, pesata solo coi promemoria accesi, foto dei progressi che mancano nella settimana da lunedì a domenica anche coi promemoria spenti, collegamenti
  da sistemare nelle Impostazioni, informativa privacy da firmare sulla riga in cima al menu), giallo da sapere (ultima notte più corta del bisogno di sonno, contati i pisolini dello
  stesso giorno; per 30 minuti dopo la fine di un pisolino di più di 30 minuti, sulle voci dell'allenamento: aspettare prima
  di allenarsi, Lastella 2021); su una voce solo il più importante; si spengono quando la cosa è fatta, il giallo anche dopo
  aver visto la pagina che lo mostra (stato «visto» solo sul telefono); niente notifiche di Android. Niente si salva. Con i dati: sette riquadri dell'ultimo giorno (HRV, battito a riposo, SpO2 della notte,
  temperatura della pelle come scarto dal solito (SOLO dalla finestra della notte che finisce quel giorno: un giorno senza notte non ha la pelle; una media vecchia di un telefono ≤ 1.9.0 conta solo se c'è quella notte e mai in un giorno coi campioni), respirazione, stress, passi con la media di 7
  giorni), l'ultima notte (orari, ore dormite = profondo + leggero + REM, punteggio, ipnogramma
  con le quattro fasi nel tempo, minuti e % per fase, i pisolini del giorno col sonno delle 24 ore = notte + pisolini, e la
  riga «bisogno 8 h (per l'età) ·
  debito degli ultimi 7 giorni 3 h 20»: BISOGNO DI SONNO di serie al centro della fascia NSF per età
  (Hirshkowitz 2015: 10 h sotto i 14 anni, 9 h 14-17, 8 h 18-64, 7 h 30 dai 65; senza età 8 h) o
  quello scritto dal coach in Profilo › Modifica parametri (dati_utente.sonno_bisogno, 4-12 ore,
  l'unico dato salvato, va al telefono come corpo.sonno_bisogno); DEBITO = somma di (bisogno −
  dormito) delle notti dei 7 giorni fino all'ultima, mai sotto zero, notti senza dati escluse; i pisolini dello stesso
  giorno contano per intero (scelta A di Marco; la riga aggiunge «, pisolini compresi (1 h 05)»), un giorno coi soli
  pisolini no (09i-sonno-bisogno.js; nota br-sonno-bisogno; valori del 02/12/2026 da confermare con
  Marco)), il sonno per fase a barre (con la linea verde fitta del bisogno e i pisolini in arancio in cima),
  l'andamento di HRV e battito a riposo con la fascia «il suo solito» (nell'HRV anche la linea scura della MEDIA DI 7 GIORNI,
  C13, 09l-hrv-settimana.js: media dei logaritmi dell'RMSSD DELLA NOTTE (recHrvNotte: i campioni dentro la notte che finisce
  quel giorno; la media del giorno solo se la notte manca) dei 7 giorni fino a quel giorno, riportata in ms = media
  geometrica, almeno 3 notti; nella tessera HRV la riga «media 7 giorni 52 ms, nel suo solito (48-56) · variabilità 6,1 %»:
  solito = media ± 0,5 DS dei logaritmi dei 30 giorni PRIMA della settimana, almeno 14, fuori fascia in arancio; variabilità =
  CV dei logaritmi dei 7 giorni, senza colore; Plews 2013, Buchheit 2014: SWC 0,5 o 1 volta la variabilità individuale,
  scelto 0,5, da confermare con Marco; niente si salva) e la media della settimana
  (ISO, con la colonna Pisolini: quanti e quanto in tutto) accanto a peso e massa grassa dello Storico misure. Periodo dei grafici: ultimi 30 giorni
  (predefinito) o 7. «Il suo solito» = media ± 1,5 deviazioni standard dei valori dei 30 giorni
  PRIMA dell'ultimo dato (quel giorno escluso; almeno 7 valori, altrimenti non si dice); un valore
  fuori fascia si scrive in arancio con lo scarto. Ore dormite, medie, fasce e scarti si
  ricalcolano al volo e NON si salvano. Il TMS NON calcola un punteggio di prontezza o di recupero
  suo: mostra i valori del bracciale e gli scarti dal solito di quel cliente. I dati arrivano da
  soli dall'app del telefono (Impostazioni › Bracciale, «Sincronizza», o all'apertura dell'app):
  eventi cifrati tms-sonno (la notte del bracciale) e tms-bracciale (i CAMPIONI di un giorno:
  passi e battito al minuto, stress, pelle, HRV, SpO2, respirazione, battito a riposo) sull'hub,
  importati anche per i clienti non aperti e poi tolti dall'hub. Le notti stanno in corpo.json,
  i campioni in TMS_Dati/<profilo>/bracciale/AAAA-MM.json (un file al mese, 09f-bracciale.js);
  le medie del giorno e SpO2, respirazione e HRV della notte si calcolano dai campioni quando
  si mostrano. I giorni arrivati da telefoni vecchi (evento tms-giorno, solo medie) restano.
  Sotto i grafici il riquadro CALORIE BRUCIATE (09g-calorie.js): per ogni giorno una stima
  calcolata dai campioni, dal sonno, dalle sedute e dalle misure di quel giorno (metabolismo a
  riposo con Cunningham 1980 sulla massa magra o Mifflin-St Jeor 1990; vita quotidiana coi
  fattori FAO/WHO/UNU 2004, 1,0 dormendo e 1,4 da svegli; passi al minuto a MET secondo
  CADENCE-Adults 2019; battito oltre il 40 % della riserva cardiaca con Keytel 2005; sedute
  cardio col battito o coi MET del Compendium 2024, pesi coi MET del Compendium 3,5 / 5 / 6
  secondo la fatica RPE ≤ 5 / 6–7 / ≥ 8; digestione dalla dieta o 10 %, vedi sotto), la media, il LIVELLO DI
  ATTIVITÀ STIMATO (totale / metabolismo a riposo sui giorni interi col bracciale portato,
  con un decimale; il pulsante «Usa» mette nel profilo lo stesso numero che si vede; il valore
  del profilo si mostra come è stato scritto, per esempio 1,55) e il bilancio con la dieta del
  periodo. Media e ultimo giorno a 50 kcal, con sotto la media la forbice ±15 %; nel
  suggerimento al passaggio sulle barre il totale è a 50 e le parti a 10. È una
  stima, non salvata.
  NUMERI ONESTI (06/12/2026): le stime si mostrano come stime, con la precisione che hanno. Tessere
  del Corpo e del Report: massa magra e massa grassa in kg interi con sotto «stima della bilancia»;
  sotto la massa grassa «16 % · stima 12–20 %» (forbice ±4 punti di grasso); fabbisogno a 50 kcal
  con sotto «stima» e la forbice ±15 % (per esempio «stima 2.350–3.200»). Alimentazione › Energia:
  fabbisogno a 50 kcal, forbice ±15 % passando sopra col mouse, surplus e deficit a 50 kcal («±0»
  sotto le 25); suggerimento per la fase e riga «consumo dal peso» a 50 kcal. Rapporto della
  composizione: metabolismo basale e fabbisogno a 50 kcal, nota in fondo (stima per bioimpedenza,
  non un esame clinico, grasso fino a circa 4 punti dal vero); la tabella della composizione non
  cambia. Telefono: calorie di oggi a 50 kcal (le quattro parti a 10), anche nel widget e nel
  suggerimento della dieta; a fine pesata e in «Ultima pesata» il grasso in punti interi con «stima
  della bilancia, non un esame clinico»; metabolismo basale a 50 kcal. MARGINI: metabolismo a
  riposo ±10 % (Frankenfield 2005: Mifflin-St Jeor entro il 10 % del misurato nell'82 % degli
  adulti); calorie bruciate e fabbisogno ±15 % (scelta prudente del TMS: metabolismo ±10 % più
  l'attività, dove anche i dispositivi sbagliano di più, O'Driscoll 2020); grasso dalle impedenze
  ±4 punti (Sun 2003, Kyle 2001). Si arrotonda solo quando si mostra: i calcoli restano a piena
  precisione e non si salva niente. Grafici e tabelle restano puliti, senza forbici. SPIEGAZIONI: ogni riquadro e grafico del Recupero ha il «?» (note
  br-battito, br-fc-riposo, br-hrv, br-spo2, br-pelle, br-resp, br-stress, br-passi, br-sonno,
  br-calorie in 05d-spiegazioni-bracciale.js, inglese in 05e): cosa misura il bracciale, come
  si confronta col solito (le soglie del codice), come leggerlo, limiti e fonti verificate. Gli
  stessi testi sono nel telefono (SAL_INFO), copiati da tools/copia-spiegazioni-telefono.js e
  controllati da npm run verifica. DIGESTIONE (Marco, 28/11/2026: «sì, dalla dieta»): nei
  giorni in cui la dieta è NOTA (un periodo alimentare copre quel giorno e il cliente non l'ha
  segnato «dieta non seguita»; il PC manda al telefono i periodi degli ultimi 60 giorni coi
  totali del piano, così il telefono usa gli stessi) si calcola dai macronutrienti del piano: proteine 25 %, carboidrati 7,5 %, grassi
  1,5 % della loro energia, i centri degli intervalli di Westerterp 2004 (20-30, 5-10, 0-3 %);
  per oggi la parte del giorno passata (kcDietaDi, KC_TEF). Negli altri giorni il 10 % del
  totale (a peso stabile è il 10 % del consumo). Nel grafico la voce dice «dalla dieta» o «10 %».
- **Foto progressi** (in fondo al tab Corpo): foto datate del cliente (es. fronte/lato),
  salvate IN LOCALE in TMS_Dati/<profilo>/foto/ (mai caricate online), metadati (file/data/
  tag) in corpo.json. Due modalità: «▶ Riproduzione» (timelapse con cursore tipo lettore
  video, play/pausa; con la vista «tutti» ogni passo è una data con le viste affiancate, con
  una vista specifica una foto per volta) e «Confronto» (due date scelte da un calendario,
  vecchia sopra/recente sotto, con data e peso; «tutti» = viste affiancate). Filtro per vista
  (tag), gestione raggruppata per data. Le immagini entrano nel Backup (.tmsb) e nel file .tms del cliente. Si può inserire un confronto prima/dopo anche nel Report.

## 6 · Alimentazione (tab Alimentazione)

- Tre **fasi**: Bulk, Mantenimento, Cut. La fase attiva si sceglie con i **bottoni in
  cima al tab** (Bulk / Mantenimento / Cut): si vede SOLO quella, le altre restano
  salvate ma nascoste. (Prima la fase stava nel Profilo: ora è qui.)
- **Suggerimento per la fase** (11d-dieta-suggerita.js, riquadro del pannello laterale sotto
  «Energia»): quante calorie mangiare per la fase del piano mostrato. Consumo di partenza:
  media delle calorie bruciate (kcGiorno) nei giorni interi col bracciale portato almeno
  l'80 % del tempo fra gli ultimi 14 (almeno 4), se no il fabbisogno del profilo (metabolismo
  basale × livello di attività); consumo («Consumo stima») e calorie da mangiare si mostrano a 50 kcal. CUT: −0,7 % del peso a settimana (intervallo 0,5-1 %, Helms
  2014; 0,7 % conserva la massa magra meglio dell'1,4 %, Garthe 2011), deficit = peso × ritmo ×
  energia per kg / 7, con l'energia di un kg perso dal modello di Hall (la stessa del consumo dal
  peso, qui sotto: massa grassa di adesso, calo di una settimana; Marco 02/12: «Sì, anche lì»),
  senza massa grassa 7700; accanto al ritmo «(5.880 kcal per kg)» o «(7.700 kcal per kg, senza la
  massa grassa)»; proteine 2,3-3,1 g/kg di massa magra (senza la massa grassa 1,6-2,2 g/kg di peso),
  grassi 15-30 % delle calorie. MASSA: +15 % (10-20 %) per principiante e intermedio, +7,5 %
  (5-10 %) per l'avanzato (esperienza del profilo), cioè +0,25-0,5 % e ~+0,25 % del peso a
  settimana (Iraki 2019); proteine 1,6-2,2 g/kg, grassi 0,5-1,5 g/kg. MANTENIMENTO: il consumo;
  proteine 1,6-2,2 g/kg (Morton 2018). Mostra anche il ritmo previsto, quanto il piano se ne
  scosta e un avviso se si scende sotto il metabolismo a riposo. Calcolato, mai salvato; nota
  «dieta-suggerita» col «?». Lo stesso calcolo è sul telefono, nella Salute.
  CONSUMO DAL PESO (E21, 09k-consumo-peso.js, nota consumo-dal-peso; valori del 02/12/2026 da confermare
  con Marco): una riga sotto il consumo, «consumo dal peso: 2.570 kcal (25 giorni segnati su 28;
  6.490 kcal per kg)» = media delle kcal del piano del periodo nei giorni segnati «seguita» − ritmo
  del peso (E23, kg a settimana) ÷ 7 × energia per kg, sui 28 giorni fino all'ultima pesata.
  Energia per kg dal modello di Hall (Int J Obes 2008; Marco 02/12: «Sì, applicalo»): grasso
  39,5 MJ/kg, massa magra 7,6 MJ/kg, quota di magra dall'equazione di Forbes rivista da Hall (Br J
  Nutr 2007: Gf = 10,4 × W(Gi ÷ 10,4 × exp((Gi + Δpeso) ÷ 10,4)), W di Lambert) con la massa grassa
  dell'ultima pesata (peso × grasso %, se no il grasso del profilo) e il cambio di peso dei 28 giorni;
  senza massa grassa 7700 kcal/kg e la riga aggiunge «senza la massa grassa». Servono i giorni «seguita» (con un
  periodo che li copre) in almeno l'80 % della finestra e il ritmo del peso, se no la riga dice cosa
  manca. Si presume che nei giorni «seguita» si sia mangiato il piano (E25, segnare cosa si mangia, per
  ora no). Il coach sceglie col tasto «stimato / dal peso» da quale consumo parte il suggerimento (per
  profilo, finché l'app è aperta, non salvato). Stessa riga, stessi calcoli nel suggerimento della dieta
  del telefono (periodi degli ultimi 60 giorni mandati dal PC, giorni segnati del telefono).
- Pasti personalizzabili e **riordinabili per trascinamento**: si prende il manico «⠿»
  accanto al nome del pasto e lo si rilascia su un altro pasto (si porta dietro tutti i
  suoi alimenti); allo stesso modo si trascina un singolo alimento, anche in un altro
  pasto. «matita» rinomina, «cestino» elimina. In ogni pasto «＋ scegli alimento…» apre la banca
  dati: oltre 4500 alimenti dalla banca svizzera USAV e dalla tabella francese Ciqual
  2025 (ANSES), coi nomi in italiano, divisi in tre categorie selezionabili in cima al
  riquadro — **alimenti semplici** (come si comprano o crudi), **ricette** (cucinati,
  conditi o composti: anche il semplice «pollo cotto») e **integratori** (proteine in
  polvere, coi valori dell'etichetta del prodotto). Valori per 100 g scalati sui
  grammi inseriti. Col «▸» si vedono tutti i micro e macro nutrienti.
- **Le mie ricette** (11c-ricette.js): quarta categoria del selettore (pulsante «Ricette»
  nella barra). Una ricetta ha nome, porzioni, tempi di preparazione e cottura, descrizione,
  procedimento, note e ingredienti (solo alimenti della banca dati, niente ricette dentro
  ricette). E' CONDIVISA fra i profili come il catalogo esercizi: DOC.ricette <-> TMS_Dati/ricette.json
  (lettura rigorosa, cache, Annulla, backup, scrittura in chiusura). Rinominata ricorda i
  vecchi nomi (alias): le righe degli altri profili passano al nome nuovo quando si aprono
  (migraRicetteProfilo, che porta nel catalogo anche ricette rimaste in alimentazione.json). I valori NON
  sono salvati: foodLookup li ricalcola a ogni lettura, per100 = somma(ingrediente per100 x
  grammi / 100) / peso finale x 100, col peso finale da cotto se indicato, altrimenti la somma
  dei grammi; un nutriente che nessun ingrediente riporta resta vuoto. Nel piano si usa per
  nome come un alimento; rinominandola, righe del piano e preferiti seguono; i periodi
  registrati ne tengono una copia (p.ricette) e restano una fotografia.
- **Suggerimenti**: accanto ai nutrienti «obiettivo» sotto il riferimento (non ai limiti
  ne' all'energia), nel pannello «Fuori dai riferimenti» e nell'indice OMS/FAO. Apre i 20
  alimenti piu' ricchi per 100 g o per 100 kcal (con almeno 20 kcal); esclusi spezie, erbe e
  alghe secche, condimenti, lievito, te' in foglie, gomme, alimenti per l'infanzia; piatti e
  integratori su richiesta. «＋» aggiunge 100 g al pasto scelto della fase attiva.
- **Qualità** (11e-qualita.js, nota «?» 'qualita'): nulla si salva, tutto si ricalcola dalla banca
  dati. (1) Punteggio nutrizionale A-E = algoritmo pubblico del Nutri-Score, aggiornamento 2022
  (alimenti; grassi, oli, frutta a guscio e semi) e 2023 (bevande, per 100 mL con la densita'):
  punti sfavorevoli A (energia kJ, zuccheri, saturi, sale = sodio x 2,5) e favorevoli C (proteine,
  fibre, % frutta-verdura-legumi); alimenti: A >= 11 e non formaggio -> A - (fibre + FVL), se no
  A - C; lettere <=0 A, 1-2 B, 3-10 C, 11-18 D, >=19 E; carne rossa: proteine al massimo 2;
  grassi: energia dai saturi (saturi x 37) e saturi/grassi, A >= 7 senza proteine, lettere
  <=-6 A, -5..2 B; bevande: scale strette, +4 con edulcoranti, solo l'acqua e' A, poi <=2 B,
  3-6 C, 7-9 D, >=10 E. Esclusi: alcolici, infanzia, integratori, sostituti del pasto,
  dolcificanti, erbe/spezie/sale/aceto/lievito. FVL: 100 % per frutta, verdura, legumi, funghi
  e alghe semplici, 60 % se sciroppati o zuccherati, 0 nei piatti composti, succhi dal nome, oli
  d'oliva e avocado 100; nelle ricette personali la media pesata sui grammi. Zuccheri o saturi
  mancanti contano 0 se carboidrati o grassi danno gia' 0 punti; sale mancante 0 per frutta,
  verdura e frutta a guscio semplici non salate; altrimenti niente lettera (circa 1 su 10).
  (2) NOVA 1-4 stimato da categoria e nome (qnNovaBase); fiocchi da colazione semplici (corn flakes,
  fiocchi d'avena, di mais, di cereali) dallo zucchero e dal sodio per 100 g: fino a 2 g e 50 mg gruppo 1,
  se no 3 (Monteiro 2019); muesli senza zucchero 3; ricetta personale = il gruppo piu'
  alto fra gli ingredienti, ma nel piano la sua energia si divide fra gli ingredienti.
  (3) Allergeni: i 14 del Reg. UE 1169/2011 riconosciuti da nome e categoria; «incerto» (?) per
  i piatti composti della banca dati. Dove: pill nel selettore (lettera, «NOVA 4», allergeni fino
  a 3 + «+N»), dettaglio della riga (.qn-det: punti voce per voce), pannello laterale «Qualita'
  del piano» (#alim-qualita: barre dell'energia per lettera e per NOVA, ultra-processati in
  rosso dal 20 %, allergeni con gli alimenti, «da controllare» per i composti). Limiti: valori
  medi della banca dati, non l'etichetta del prodotto; per un allergico vale l'etichetta.
- Nel selettore alimenti: la **ricerca è «a parole»** (digitando più parole le trova
  anche non contigue, in qualsiasi ordine). A ricerca vuota, in cima ci sono i
  **Preferiti** e i **Recenti** (alimenti già usati nel piano); la stellina
  accanto a ogni alimento lo aggiunge/toglie dai preferiti.
- **Indice settimanale OMS/FAO**: confronta l'intake (piano × 7) coi riferimenti per
  adulto — grassi ≤30% dell'energia, saturi ≤10%, zuccheri ≤10% (ideale <5%), sale
  <5 g/giorno, carboidrati ~55%, proteine 0,83 g/kg, micronutrienti sui valori
  OMS/FAO. I nutrienti marcati «(max)» sono limiti da non superare. Limiti noti:
  usa gli zuccheri TOTALI come proxy degli zuccheri liberi; i grassi trans non sono
  nel dataset (soglia indicata ma non calcolata).
- **Stampa dieta**: bottone «Stampa dieta» in cima al tab — apre a schermo intero lo
  **stesso motore a blocchi** del Report (13-report.js: repCtx, repImpagina, buildReportUnits),
  applicato al piano della fase attiva: un blocco fisso «Intestazione» (titolo, fase, data), un
  blocco per ogni **pasto** presente (trascinabile, nascondibile, con le stesse impostazioni dei
  blocchi del Report — titolo, nuova pagina, testo, colore — e modificabile sul posto con
  doppio clic), un blocco fisso «Totale giornaliero» con le schede dei valori del giorno.
  L'ordine e le impostazioni si salvano per profilo **e per fase** (DOC.alimentazione.stampa);
  i ritocchi a mano solo per il documento aperto. «Scarica PDF (A4 orizzontale)» genera il
  PDF **A4 orizzontale** (297×210mm) con la stessa impaginazione dell'anteprima; «← Chiudi»
  torna al tab Alimentazione. Lo fa l'app, senza la stampa del browser.
- **Dieta seguita** (pannello laterale, col telefono collegato o se ci sono giorni): calendario del mese,
  in sola lettura, dei giorni che il cliente segna ogni sera su TMS Scheda (verde sì, rosso no), con
  i conteggi e la percentuale rispettata; arriva dall'hub (telDietaApplica).
- **Periodi**: il piano di una fase seguito per un certo tempo, che alimenta il tab Analisi (dove
  c'è anche «Dieta seguita e peso», che non ha bisogno dei periodi: vedi il tab Analisi).
  «▶ Avvia un periodo…» lo fa partire (oggi o da una data passata) e resta IN CORSO, senza
  data di fine, finché non si preme «Termina» nella sua riga; nei grafici arriva fino a
  oggi. Uno solo in corso alla volta (avviandone un altro, il precedente si chiude il giorno
  prima). La fotografia del piano si prende all'avvio e terminando si può aggiornare.
  «Registra il piano attuale come periodo…» registra invece un periodo con inizio e fine.

## 7 · Analisi (tab Analisi)

«DIETA SEGUITA E PESO» (non servono i periodi; compare se ci sono giorni di dieta segnati dal cliente sul
telefono): ultime 12 settimane, il peso (una pesata al giorno, o la misura settimanale dello Storico misure)
con sotto un quadratino per giorno (verde dieta seguita, rosso no, chiaro non segnato), la percentuale di
ogni settimana e il confronto: variazione media del peso nella settimana dopo, per le settimane con la
dieta seguita (almeno l'80 % dei giorni segnati) e per le altre.
Il resto incrocia dieta e allenamento nel tempo (servono periodi alimentari registrati). I grafici
stanno in tre sezioni, su una griglia compatta, con accanto il pannello dei periodi:
«Quadro nel tempo» (timeline dei periodi con carico allenante e peso sovrapposti, a tutta
riga) · «Dieta e peso» (variazione di peso contro bilancio calorico stimato; confronto tra
fasi del peso, boxplot) · «Carico e correlazioni» (confronto tra fasi del TL, boxplot;
correlazione con ritardo temporale, lag). Tutto ricalcolato al volo dai dati, niente da
configurare.

## 8 · Le due app: TMS (principale) e TMS Scheda (taccuino) — la scheda collegata

CONCETTO CHIAVE da spiegare all'utente: il TMS desktop è l'**app principale** — il
centro di comando dove si CREA (scheda pesi, piano alimentare) e si ANALIZZA (storico,
grafici 1RM/TL/ACWR, misure, foto, report). **«TMS Scheda»** è l'app Android (APK) per il
telefono: un **taccuino digitale da palestra** che mostra scheda e dieta DURANTE l'allenamento
(esercizi coi video, grammi della dieta), raccoglie le annotazioni sul momento (serie, peso,
RIR, note, fatica), pesa con una bilancia Bluetooth e scatta le foto dei progressi. Il flusso
è un cerchio: il PC progetta → il telefono annota → tutto torna al PC DA SOLO e diventa
storico e grafici. Dal 17/11/2026 (richiesta dell'utente: «togliamo importa esporta scheda /
rientro») NON ci sono più file Scheda_….json / Rientro_….json da passare a mano: niente
«Esporta scheda», «Importa rientro», «Carica la scheda», «Crea il file per il coach» né
«Manda solo le pesate». Un telefono per profilo.
TMS Scheda si installa la prima volta toccando il file APK, scaricato dalle Release GitHub
(https://github.com/marcomartinellione-create/TMS/releases, allegato TMS-Scheda-x.y.z.apk)
oppure passato dal coach via WhatsApp, email o cavo; fuori dal Play Store va consentita
l'installazione da quella fonte. Dopo, gli aggiornamenti li trova da solo su GitHub, anche
senza collegamento (vedi sotto). Solo Android; per l'iPhone c'è la WEB APP (vedi «IPHONE» più sotto).

**COLLEGAMENTO** (TMS sul PC: modulo 15c-telefono.js; telefono: blocco «SCHEDA COLLEGATA» della
PWA): ci sono due ruoli, il PERSONAL (usa il TMS sul PC) e il CLIENTE (usa l'APK). Ogni personal ha
uno o più clienti (un profilo per cliente nel TMS), ogni cliente ha un solo personal; il personal
può essere anche cliente di se stesso (un suo profilo collegato al suo telefono). PC e app si
parlano attraverso l'HUB DEL TMS, un piccolo servizio su internet (Cloudflare): è uno smistamento,
non un archivio. Lo storico vero resta sul PC del personal (si salva ogni settimana con «💾 Salva
nello Storico»); sull'hub resta solo l'ultima versione di ogni file di scambio; pesate e foto sono
scaricate dal PC e cancellate dall'hub subito dopo il salvataggio, quelle mai ritirate scadono dopo
30 giorni (il telefono le tiene e le rimanda finché il PC non conferma).
Dal 06/12/2026 OGNI PERSONAL HA IL SUO HUB, sul SUO account Cloudflare gratuito, creato e aggiornato dal TMS
stesso.
Sul PC, in Impostazioni › Telefono collegato, quando questo TMS non è ancora personal: (1) una volta sola «Crea il
tuo hub», in quattro passi, solo nell'app installata sul PC (nella versione nel browser c'è scritto che l'hub lo crea
l'app del PC, e c'è solo «Ho già un hub»): 1) si crea l'account Cloudflare gratuito; 2) «Crea la chiave su Cloudflare» apre la pagina delle chiavi
di Cloudflare GIÀ COMPILATA (nome «TMS» e i tre permessi: Workers Scripts · Modifica/Edit, D1 · Modifica/Edit,
Account Settings · Lettura/Read; tutti gli account): non si cambia niente, si preme «Continua al riepilogo» ›
«Crea token» («Continue to summary» › «Create Token») e si copia la chiave; se la pagina non è compilata, la
sezione chiudibile «La pagina di Cloudflare non è compilata?» spiega come farla a mano («Crea token» › «Inizia da
zero», i tre permessi di tipo Account, il proprio account fra le risorse); 3) si incolla la chiave: il TMS la
controlla subito (e col pulsante «Controlla») e dice se va bene («apre l'account … e ha i tre permessi») o cosa non
va (chiave che Cloudflare non riconosce, disattivata o scaduta, account mancante, quale permesso manca); finché
non va bene l'hub non si crea; 4) si sceglie il nome dell'hub (diventa l'indirizzo tms-hub.<nome>.workers.dev; se l'account Cloudflare ha
già un sottodominio …workers.dev, si usa quello), si preme «Crea l'hub» e si leggono e accettano le condizioni
d'uso. Il TMS crea da solo indirizzo, database (in Europa: giurisdizione EU, o Europa occidentale), tabelle,
programma dell'hub e pulizia notturna, aspetta che l'hub risponda, si attiva (scrive un invito nel proprio
database) e mostra il CODICE DI RECUPERO (24 caratteri) da conservare. Ci vuole un minuto o due; se si ferma a
metà (per esempio l'hub appena nato non risponde ancora), premere di nuovo «Crea l'hub» riparte da lì, senza
riscrivere la chiave. «Ho già un hub» (sezione chiudibile, stesse Impostazioni): nome o indirizzo dell'hub + codice
di recupero (su un PC nuovo: tornano i collegamenti dei profili che sono anche su questo PC) oppure codice d'invito
(un hub fatto a mano con hub/pubblica-hub.cjs, o l'hub di un'altra persona) → «Collega». Quando il TMS è personal c'è
la riga «Il tuo hub» con indirizzo e versione e il pulsante «Aggiorna l'hub»: a ogni avvio il TMS chiede la
versione all'hub e, se è più vecchia di quella dentro il TMS, lo ripubblica da solo con la chiave salvata (i dati
dei clienti restano); senza chiave salvata «Aggiorna l'hub» la chiede; non torna mai indietro (un hub aggiornato
da un TMS più nuovo su un altro PC resta com'è). La chiave si salva con le impostazioni del collegamento di questo
PC e finisce nei backup solo se il backup ha la password (come il codice di recupero). Piano gratuito di Cloudflare:
100.000 richieste al giorno; oltre, l'hub si ferma fino al giorno dopo, senza costi. MIGRAZIONE: chi era già
personal prima del 06/12/2026 senza un indirizzo salvato tiene il vecchio hub di Marco
(tms-hub.marco-martinellione.workers.dev), e così i telefoni collegati prima (il vecchio QR «TMS:<codice>» vale
ancora). Il codice di recupero, su un PC nuovo, si scrive nel campo «Codice di recupero» (in «Ho già un hub») con
il nome dell'hub: i collegamenti dei profili tornano senza ricollegare i clienti, con la settimana e
l'ultima scheda unita riprese dall'hub (i dati vanno portati prima con Backup e Ripristina; se il backup ha la password, i collegamenti tornano già con quello); (2) per ogni profilo
cliente «Collega un telefono» crea il CODICE DI QUEL CLIENTE (20 caratteri, a gruppi di 4) da
scrivere una volta sul suo telefono insieme all'hub (accanto a «Codice del telefono di …» c'è la riga «Hub da
scrivere sul telefono» col nome breve dell'hub). Pulsanti: Copia; «Nuovo codice» (per un telefono perso o
rubato: il vecchio smette di funzionare, settimana e dati restano; prima di cambiarlo il TMS fa un giro, così arriva
quello che il telefono vecchio aveva già lasciato sull'hub; per un telefono nuovo basta lo stesso codice); «Stacca» (scollega: l'hub
cancella i file di quel cliente); «QR» mostra hub e codice come QR. Sul
telefono: «Impostazioni» › «TMS sul PC», campi «Hub del tuo personal» e «Codice di collegamento» → «Collega»;
«Inquadra il QR» (lettore di codici di Android, BarcodeDetector) li riempie tutti e due e il collegamento parte da
solo. Il nome breve (senza punti) vale tms-hub.<nome>.workers.dev; va bene anche un indirizzo intero. A collegamento
fatto lo stato dice «Hub: <nome>».
CAMBIO DI TELEFONO (07/12/2026, src/app/15h-cambio-telefono.js): lo stesso codice vale su più telefoni. Sul telefono,
«Impostazioni» › «TMS sul PC» › «Cambio di telefono»: cosa non è ancora partito e cosa aspetta sull'hub il PC
(«Manda adesso» fa un giro), la chiave del bracciale da ricopiare a mano («Mostra la chiave del bracciale»: sta solo
su quel telefono; ricollegando il bracciale all'app Zepp o azzerandolo cambia), i passi per il telefono nuovo
(installare l'app, inquadrare lo stesso QR, rifare le scelte) e «Riprendi i miei dati dal personal». Quel pulsante
lascia sull'hub l'evento tms-ripristino; al giro di quel cliente (anche col profilo chiuso) il PC scrive in
dal-pc/rip/ la storia cifrata, a pezzi da 1 MB: sedute cardio registrate col telefono (id «data T ora|fc») col grezzo
dal file del profilo (battito e GPS: record e leghe), notti e pisolini degli ultimi 70 giorni, campioni del bracciale
degli ultimi 32 giorni (dai file dei mesi), pesate, l'ultima foto di fronte, lato e retro, gli ultimi 12 report. Il
telefono la legge un pezzo alla volta, la unisce senza doppioni (tutto segnato «arrivato al PC», non riparte) e manda
tms-ripristino-letto: il PC toglie i file (dopo un giorno li toglie comunque). Dalla versione 4 l'hub non mette
dal-pc/rip/ nell'elenco col contenuto; con un hub più vecchio la storia è ridotta a circa 2 MB. L'APK ha il backup di
Android spento (allowBackup false): la chiave del bracciale non va nel backup Google.
CONDIZIONI D'USO (06/12/2026, versione 2): «Crea l'hub» apre prima le condizioni d'uso del TMS e dell'hub; «Accetto» si
accende solo spuntando «Ho letto e accetto». Dicono che per i dati dei suoi clienti il
TITOLARE del trattamento è il personal (dà l'informativa, raccoglie il consenso scritto, anche di un genitore per i
minorenni, lo conserva, risponde alle richieste, avvisa clienti e Garante se succede qualcosa ai dati), che Cloudflare è un
fornitore del personal stesso e tratta i dati per suo conto (vede solo file cifrati; niente storico, pesate e foto
cancellate appena ricevute o dopo 30 giorni, database in Europa) e che l'autore del TMS scrive il programma ma non
gestisce gli hub dei personal e non vede né riceve i dati dei clienti. Chi usa l'hub di un'altra persona (col suo
codice d'invito) la ha come responsabile del trattamento per suo conto e serve un accordo scritto (art. 28 GDPR). Si salvano sul PC il giorno e la versione accettati (stato del
collegamento, personal.condizioni); tornando indietro non si attiva niente. Chi era già personal le trova in
Impostazioni › Telefono collegato con «Leggi e accetta»; accettate, la riga dice il giorno e la
versione e «Leggi» le riapre.
CONDIZIONI ALL'AVVIO (solo TMS per PC, 06/12/2026, 15e-kit.js): al primo avvio, e quando esce una versione nuova delle
condizioni, il TMS si apre con le condizioni d'uso a tutto schermo, sopra a tutto; la casella «Ho letto e accetto…» si
accende solo dopo aver fatto scorrere il testo fino in fondo, poi si tocca «Accetto»; «Esci» chiude il programma; un tasto
passa da italiano a inglese. Il giorno e la versione accettati restano su questo PC (localStorage tms-condizioni, nei
backup con le altre impostazioni) e, se c'è già un personal attivo, vanno anche in personal.condizioni. Creare l'hub o
attivarsi le fa accettare ancora una volta, con la casella dell'hub.
IL TUO PROFILO (15i-profilo-coach.js, file TMS_Dati/coach.json, uno per installazione del TMS, nei backup in
libreria/): in alto a destra nella fila delle schede, dopo il simbolo o-o-o del collegamento (quando c'è), la foto del
personal (o le iniziali, o la sagoma); finché non è compilato ha un pallino arancio. Cliccandola si apre «Il tuo
profilo», finestra a gruppi: «Chi sei» (foto ridotta a 256x256 dentro il file, nome e cognome, attività facoltativa),
«Come usi il TMS» (due caselle, almeno una: «Seguo dei clienti» e «Seguo me stesso»; mai compilato = come se seguisse
dei clienti), «Titoli» (un elenco, al massimo 12: tipo fra personal trainer o istruttore, laurea in scienze motorie,
preparatore atletico, medico, medico dietologo, biologo nutrizionista, dietista, fisioterapista, altro; descrizione,
ordine o ente, numero, anno), «Competenze» (otto caselle e «Altre competenze», poi la casella «Dichiaro sotto la mia
responsabilità che titoli e competenze scritti qui sono veri», che salva il giorno) e «Dati del titolare» (nome o
ragione sociale, P.IVA o codice fiscale, telefono, indirizzo, email, conservazione: gli stessi del kit di benvenuto e della
Privacy; senza un nome a parte vale l'attività o il nome del profilo). Il TMS non controlla quello che si dichiara.
Con la dichiarazione, nella scheda del telefono va corpo.coach = {nome, titoli: tipo, descrizione, ente, numero}
(senza l'anno; senza dichiarazione i titoli restano sul PC): il telefono li mostra in «Impostazioni» › «TMS sul PC»
(«Il tuo personal: …») e, con medico, medico dietologo, biologo nutrizionista o dietista, non mostra la «i» del piano
alimentare. Solo «Seguo me stesso»: titoli, competenze e dati del titolare restano al loro posto ma spenti (la finestra
non cambia misura), spariscono kit di benvenuto, Privacy in Modifica parametri, tessera del consenso e «consenso privacy
mancante»; al telefono va corpo.consenso = {mio:true} (niente promemoria della firma, niente «i» della dieta) e niente
corpo.coach. Con tutte e due le caselle il TMS fa come con i clienti; il profilo d'allenamento del personal si segna
in Modifica parametri › Privacy con «Non serve: è il mio profilo».
KIT DI BENVENUTO: accanto al codice di un cliente collegato, «Kit di benvenuto» apre l'anteprima e «Scarica il PDF» fa
Kit_benvenuto_<cliente>.pdf, cinque fogli A4 coi colori del giorno: (1) come si installa l'app, col QR di una pagina
fissa del sito (https://marcomartinellione-create.github.io/TMS/APP/: su Android scarica l'ultimo APK letto da
scheda/versione.json, su iPhone apre la web app, che sta sul sito) e il QR con hub e codice del cliente, scritti anche in chiaro;
(2) l'INFORMATIVA (art. 13 GDPR) col nome e i contatti del personal come titolare; (3) il CONSENSO ai dati sulla salute
(necessario) e alle foto dei progressi (facoltativo), con la firma del genitore se il cliente ha meno di 18 anni o non
ha la data di nascita; (4) DOMANDE PRIMA DI COMINCIARE (otto sì/no; con un sì, prima sentire il medico); (5) LA SUA
STORIA E I SUOI OBIETTIVI (righe da compilare). Informativa e consenso sono un testo base (versione 2 del 6/12/2026)
che il personal controlla e usa sotto la sua responsabilità. Nel riquadro il personal scrive i suoi dati (nome o
ragione sociale, telefono, indirizzo, email, per quanto tiene i dati dopo la fine del rapporto: vuoto = 12 mesi) e
sceglie la lingua (italiano o inglese); i dati restano su questo PC, nel tuo profilo (coach.json › titolare, nei backup). Dentro c'è
il codice del cliente: va mandato solo a lui. Il consenso firmato il personal lo carica nel profilo (Modifica
parametri › Privacy › Carica il foglio firmato), col giorno della firma.
TUTTI I CLIENTI: oltre al profilo aperto, all'avvio il PC controlla subito i telefoni di tutti i clienti collegati,
uno dopo l'altro (telGiroTutti), poi a turno (ogni 90 secondi uno) i telefoni dei
profili non aperti e salva pesate, foto, giorni della dieta e sedute della fascia cardio direttamente nei loro file (corpo.json,
alimentazione.json, foto/), senza aprirli: i valori dello Storico misure scritti a mano restano, un file
illeggibile non si riscrive, e se nel frattempo si cambia profilo non si conferma niente (i file restano
sull'hub e arrivano al giro dopo). La scheda di un cliente non aperto si unisce quando si apre il suo
profilo. In Impostazioni › Telefono collegato c'è la panoramica dei clienti collegati (un pallino per il
telefono di ognuno, ultimo dal telefono, cosa è arrivato, «Apri»).
INDICATORE DEL COLLEGAMENTO: PC e telefono funzionano solo se tutti e due raggiungono l'hub. In fondo a destra
nella fila delle schede c'è il simbolo o-o-o (15c-telefono.js, telSimboloAggiorna; solo se il profilo aperto è
collegato): primo pallino il PC, in mezzo l'hub, ultimo il telefono, ogni tratto col colore del collegamento fra
i due; cambia solo il colore, mai la misura. Cliccandolo si apre uno schema (#tel-schema: stato di ogni tratto con
l'ultimo contatto, la frase su cosa fare quando qualcosa non va, i colori, come funziona; Esc o clic fuori lo
chiudono). In Impostazioni › Telefono collegato la stessa catena coi nomi «PC — hub — telefono». Verde quando si
sentono, giallo se il telefono non si fa sentire da più di 7 giorni, rosso quando il PC non raggiunge l'hub o il
telefono non si è ancora collegato, grigio finché non è stato controllato; sotto la catena delle Impostazioni una
frase dice cosa vuol dire e cosa fare. La riga in cima ai Pesi dice solo settimana e ultimo arrivo dal telefono. Sul telefono, Impostazioni › TMS sul
PC, la stessa catena «telefono — hub — PC» (ocra se il PC del personal non si collega da più di 7 giorni) e il
menu dice «collegamento da controllare» quando un tratto non va. L'ultimo contatto lo registra l'hub dalla sua
versione 3 (tabella visti: solo l'ora, al massimo una scrittura ogni 5 minuti; il PC lo legge da GET /v1/legami, il
telefono da GET /v1/io); con un hub più vecchio vale l'ultimo file arrivato. Tutto quello che passa dall'hub è CIFRATO con AES-GCM, con
la chiave ricavata (HKDF-SHA256) dal codice di quel singolo cliente; dallo stesso codice nascono
anche l'id del collegamento e il gettone d'accesso all'hub, che ne tiene solo l'impronta. L'hub
vede solo file illeggibili, non vede mai codici né chiavi, e non ci sono nomi in chiaro; un file
illeggibile si salta e si riprova al giro dopo. Chiudendo il TMS con una modifica non ancora mandata,
la finestra fa l'ultimo giro con l'hub (al massimo 10 secondi) e poi si chiude. Il PC controlla l'hub ogni 20
secondi a TMS aperto e a profilo del cliente attivo (e 2 secondi dopo ogni modifica della scheda),
il telefono ogni minuto ad app aperta (e pochi secondi dopo ogni modifica). Senza collegamento il
telefono non riceve la scheda (nel browser la PWA mostra solo il benvenuto).

**SCHEDA COLLEGATA** (richiesta dell'utente: «le modifiche di uno modificano l'altra e solo a Salva
si cristallizza»): la scheda settimanale del tab Pesi e quella del telefono sono la stessa,
modificabile dalle due parti (serie, ripetizioni, peso, RIR, note, recupero, test, esercizi
aggiunti, tolti, rinominati o spostati di giorno, fatica e durata delle sedute). Ogni riga ha un id
stabile (campo uid, anche nella scheda Pesi; il ＋set ne fa uno nuovo) e ogni campo l'ora
dell'ultima modifica; a ogni giro ognuno data i campi cambiati da sé rispetto all'ultima scheda
unita, legge il file dell'altro e unisce campo per campo: VINCE L'ORA PIÙ RECENTE (una riga tolta
lascia un segno per un mese). Mentre si scrive in un campo l'unione aspetta il giro dopo. Le righe
del PC senza esercizio (giorno appena aggiunto) restano solo sul PC. La prima volta il telefono
prende la scheda del PC (se aveva una scheda caricata da file in una versione vecchia, chiede una
volta se sostituirla). «Salva nello Storico» CRISTALLIZZA: la settimana va nello Storico come
sempre (la finestra dice quando è arrivato l'ultimo aggiornamento dal telefono), il numero della
settimana sale, fatica, durata e spunte si azzerano anche sul telefono; la scheda resta
collegata e fa da base alla settimana dopo. Dieta (pasti, grammi, kcal e macro già calcolati: il
telefono non ha la banca alimenti), riscaldamento, «l'ultima volta», catalogo degli esercizi,
altezza/età/sesso per la bilancia, FC max e FC a riposo per le zone della fascia cardio e video vanno SOLO dal PC al telefono.

**LEGHE DEI RECORD E SERIE DI COSTANZA (G34, 03/12/2026).** Il modello della popolazione sta in
tools/leghe/ (genera.js, LEGGIMI.md col metodo, MODELLO.md coi numeri, dati in tools/leghe/dati/): miscela
di tre lognormali per sesso, non allenati (norme Cooper per età, pesate con l'età dell'UE), allenati in
palestra (percentili FitnessVolt per classe di peso) e powerlifter da gara (percentili verificati e
OpenPowerlifting), con media dei logaritmi a + b·ln(peso) + c·ln(peso)² e sigma comune; quote dei gruppi
dalle indagini EHIS 2019, HHS PA-04 e HSE 2021. npm run leghe scrive LEGHE_MOD in src/dati/06-leghe.js
(PC) e nella pagina del telefono fra i segni LEGHE:INIZIO e LEGHE:FINE; con --verifica controlla che le
due copie siano aggiornate. Soglie (quota di adulti dello stesso sesso e peso che solleva meno): Legno 0,
Bronzo 0,5, Argento 0,75, Oro 0,9, Platino 0,95, Diamante 0,98, Campione 0,995, Titano 0,999, Olimpico
0,9999; punteggio 1-1000 (100 per lega dal Bronzo, dentro la lega col logaritmo della rarità; 1000 = 1 su
100.000). Le 14 alzate riconosciute e i loro nomi del catalogo sono in LEGHE_MOD.alz[id].nomi. Sul PC
08b-leghe.js: legaAlzata, legaQuota, legaDi (lega, frazione dentro la lega, punteggio), legaKgPer,
legaMassimale (la riga dello Storico col sRM più alto), legaRecord (lega col peso del corpo della stessa
settimana, pesoCorpoScheda, e il sesso del profilo; senza dà no: esercizio, dati, sesso o peso), legaChip,
coppaHtml (la coppa: un'immagine per lega, Legno senza manici, dal Bronzo i manici, dal Platino la stella,
dal Campione l'alloro, Olimpico i raggi; senza lega la coppa vuota tratteggiata in SVG; la stessa funzione è
copiata nella pagina del telefono) e
recFondamentali. SERIE DI COSTANZA, in settimane (Marco, 03/12/2026): conta le settimane di calendario
complete di fila; una settimana è completa se sul telefono ha tanti giorni diversi segnati fatti quanti sono
i giorni della scheda, oppure, se il telefono quella settimana non ha segnato niente, se è nello Storico (le
settimane della storia che va al telefono: serieStoricoLunedi, serieLunediCodice); la settimana in corso non
la rompe finché non è finita (serieCostanza → {settimane, dal}, uguale sul telefono); il manubrio è
un'immagine per tappa (serieImg: grigio a 0, poi sempre più dorato a 1, 4, 13 e 26 settimane, a 52 brilla).
ANIMAZIONI (Marco, 03/12/2026, dai video di prova in Doc/grafica-leghe/animazioni): sul telefono partono solo da
un gesto del cliente (la spunta «Giorno completato», o fatica e durata quando il campo si lascia) e confrontano
in memoria il prima e il dopo (festeControlla; niente si salva): un esercizio del giorno che sale di lega →
festa a tutto schermo (festaApri, festaLegaHtml; le altre leghe salite elencate sotto) e la coppa che gira
nell'elenco dei record (REC_NUOVE, legaBoxSale); la serie che arriva a una tappa → festa del manubrio
(festaTappaHtml); la serie che sale di una settimana → avviso in basso (serieAvviso). Con «riduci animazioni»
si vede subito l'immagine finale. Sul PC il manubrio della serie fa un «curl» quando la serie sale mentre l'app è aperta (SERIE_VISTE). Leghe nuove
sul PC: per ogni fondamentale si ricorda la serie record già vista (localStorage tms-leghe-viste, «profilo|esercizio» →
legaVistaCopia, la copia della serie com'è scritta nello Storico: settimana, kg, ripetizioni, RIR; {} se allora non c'era
nessuna serie; un segno dell'interfaccia fatto di dati scritti, non un risultato; la sua lega si ricalcola ogni volta con
legaRecord(nome, nomeCatalogo, 0, legaVistaBest(nome, segno)), e il vecchio segno numerico, un codice di settimana, vale
come la serie migliore fino a lì); se adesso è più alta, per una settimana nuova o per una serie corretta nella stessa
settimana, la riga mostra la coppa nascosta
(la sagoma col «?»), «Nuova lega» e il titolo del riquadro quante sono (FOND_NASCOSTE); il clic (fondClic) segna la
serie di adesso come vista e apre la riga col passaggio di lega (FOND_ANIMA.svela: la coppa nascosta trema, lampo, la
nuova, la lega di prima lascia il posto alla nuova, «Nuova lega ✦ prima → nuova»). Senza segno si ricorda la serie di
adesso, senza notifiche; un fondamentale ancora senza serie parte da {} e la sua prima lega si scopre con la coppa
nascosta. Record e leghe dei fondamentali seguono il modo scelto (recModo: rm = la serie col massimale stimato più alto,
sRM; max = la serie col carico vero più alto, caricoEff, con qualunque numero di ripetizioni e a pari carico quella con
più ripetizioni; legaMassimale(nome, fino, modo) e legaRecord(nome, nomeCatalogo, fino, visto, modo), che torna anche
modo): coppa, casella, barra, lega dopo e coppa nascosta, con un segno delle leghe viste per modo («profilo|esercizio» e
«profilo|esercizio|max»). Nei dettagli della riga aperta il dato da cui viene la lega sta per primo. Sul telefono la stessa
scelta in cima a I miei record (recModoTel, localStorage tms-rec-modo della pagina, non va al PC; recV, recMeglio,
recPunti/recMigliore/recLega col modo): elenco, coppe, dettaglio col grafico, festa della lega nuova e lega migliore della
card; i «Record» della seduta restano sul massimale stimato. Gli effetti crescono con la lega (LEGA_FX, uguale sul telefono: stelline, strati di raggi, anelli,
scintille, passaggi del riflesso, scossa; colore della lega con le classi lv0…lv8): vetrina del PC, vetrina e festa del
telefono (le tappe della serie con TAPPA_LIV). Il clic su una riga dei
fondamentali (data-rec-fond) la apre o la chiude (FOND_APERTO, in memoria): la coppa grande in una vetrina coi raggi
(fondCoppaGrande) e i dettagli del record sotto (fondVetrina: percentuale, massimale stimato con la serie da cui viene,
carico più alto, barra verso la lega dopo); appena aperta (FOND_ANIMA, una volta sola) la coppa cresce dalla misura
della riga (fondVola, Element.animate), riflesso, stelline, punteggio che conta. Sul telefono il tocco su una riga
di I miei record (REC_ANIMA) apre il dettaglio con la vetrina (recVetrina): la coppa vola dalla riga e si ingrandisce
(recVola), raggi, riflesso, stelline, punteggio che conta e la barra verso la lega dopo; ridisegnando non riparte. Coppe a 512 px e
manubri a 384 px, per la festa a tutto schermo. Le immagini di coppe e manubri sono disegni di Gemini (Marco, 03/12/2026):
tools/leghe/immagini.py li scontorna e li porta alla stessa misura (originali in Doc/grafica-leghe/gemini/,
risultati in tools/leghe/immagini/*.webp) e genera.js li scrive come LEGHE_IMG accanto a LEGHE_MOD. Sul PC sta nel riquadro del profilo aperto (serieProfiloHtml, 13b-profilo.js) se il profilo
ha giorni segnati o uno Storico; note «?» record-leghe e costanza (anche sul telefono). Dati: il telefono tiene
un registro dei giorni segnati fatti o tolti (localStorage tms-allen-<slug>, chiave s|giorno|data) e
manda il gesto all'hub, evento cifrato 'tms-allenamento' {id, chiave, s, g, d, p, v, ora}; il PC lo
salva in DOC.scheda.fatti (chiave → {s, g, d, p, v, t}, vince il gesto più recente) e lo rimanda negli
extra come fatti (ultimi 730 giorni). Negli extra vanno anche storia (per esercizio la serie migliore
di ogni settimana, [scheda, kg, rip, rir], al massimo 260), corpoSett (peso del corpo per settimana),
quote (quota del corpo degli esercizi a corpo libero), e1rm e rirNel1rm. REGOLA DEI DATI GREZZI: si
salvano solo i gesti e le serie; lega, punteggio, record e serie si ricalcolano ogni volta. Sul telefono:
il manubrio col numero dei giorni a destra della card Allenamento del menu e una riga sotto i giorni; la
card «I miei record» (schermata rec): il cliente sceglie gli esercizi (scelta in localStorage
tms-rec-<slug>; finché non sceglie, quelli con una lega fra storia e scheda), per ognuno coppa, lega,
massimale stimato e, toccandolo, l'andamento settimana per settimana con la soglia della lega dopo;
la pillola «Record» sulla riga di un esercizio che in questa settimana supera la settimana migliore
di prima e «Oggi N record» nella Fine del giorno. Attribuzione obbligatoria «Powered by FitnessVolt»
(CC BY 4.0) col collegamento, in fondo alla schermata dei record.

**LEGHE DELLA CORSA (G34, 05/12/2026).** Marco: «applichiamo lo stesso sistema di leghe per la parte di
cardio», partendo dalla corsa (poi il vogatore, paragrafo dopo). Stesse leghe, soglie, coppe e punteggi dei pesi; cambia la
misura: ogni tempo diventa un VDOT (Daniels e Gilbert, la formula di cfVdot; corsaVdot la usa fino a 10 ore e
la ferma a 95) e la lega dice quanti adulti dello stesso sesso, di qualsiasi età, hanno un VO2max più basso.
Popolazione: registro FRIEND (Kaminsky 2015, tools/leghe/dati/friend-vo2max.csv), una normale per sesso e
decennio (20-29 … 70-79) mescolate coi pesi per età UE27 2024 (popolazione.json, eta_decenni; 18-19 come 20-29,
80+ come 70-79); genera.js (sezione 5b) scrive LEGHE_MOD.corsa[sesso] = [[peso, media, ds]…] e in MODELLO.md le
soglie in tempi e il controllo coi percentili di gara RunRepeat (runrepeat-gare.csv): il 10 % più veloce di chi
gareggia cade fra Bronzo e Argento, quindi il modello è prudente. Peso del corpo ed età non entrano. Righe
(CORSA_RIGHE): 5 km, 10 km, mezza (21.097,5 m), maratona (42.195 m), test di Cooper (metri in 12 minuti). Record
di una riga (corsaCandidati, 08c-leghe-corsa.js): le corse del Cardio di tipo «Corsa», non la variante «Trail»
(il tapis roulant è un altro tipo): col grezzo GPS il tratto più veloce lungo esattamente la distanza
(s.migliori, [[metri, secondi]…], sgMigliori in 06c-sedute-grezze.js e gpsMigliori sul telefono, stesso codice:
distanza cumulata, partenza interpolata; non enumerabile, non si salva); senza grezzo le sedute scritte lunghe fra
la distanza e il 5 % in più, col tempo riportato alla distanza; le gare di Test e gare (cardio_test) fra il
99,5 % e il 105 %; il test di Cooper nella sua riga. corsaLega → {V, q, i, f, punti, base, prossima} (base e
prossima in secondi o metri). Soglie mostrate dalla parte sicura (corsaSogliaNum: tempo troncato al secondo,
metri arrotondati ai 10 in su; «mancano» è la differenza dei numeri mostrati). Sul PC il riquadro «Corsa · record
e lega» nel pannello del Cardio (corsaPannello, corsaBind; stesse classi dei fondamentali: fond-riga, vetrina,
coppa nascosta con segno in tms-leghe-viste «profilo|corsa|riga» → {src, id} del record visto). Al telefono
(15-scambio.js, corpo.corsa = corsaPerTelefono()) vanno solo dati scritti: test {id, data, tipo, m, sec} e corse
senza grezzo che entrano in una riga {id, data, km, min}; le corse col GPS il telefono le ha già (SEDUTE_FC col
grezzo). Sul telefono stesse funzioni (blocco «LEGHE DELLA CORSA»), in I miei record la scelta Pesi | Cardio
(recVista, localStorage tms-rec-vista, non va al PC; le scelte vecchie corsa e voga valgono cardio): elenco di Cardio coi
gruppi Corsa e Vogatore, ognuno con la sua nota «i» (renderCardioRec), titolo fuori dal gruppo con corsaNomeTel, dettaglio con vetrina, VDOT,
passo, fonte, barra e le migliori 5 prove (renderCorsaDettaglio, REC_CORSA), festa dopo fcSalvaSeduta se una riga
sale di lega con quella seduta (corsaLegheOra prima, corsaFesta dopo; festaLegaHtml con x.corsa). Nota «?»
record-corsa sul PC e sul telefono. Raccolta dati sempre aperta (tools/leghe/RACCOLTA_DATI.md) e controllo
automatico mensile di paper e campioni nuovi.

**LEGHE DEL VOGATORE (G34, 05/12/2026).** Una riga, i 2000 m (VOGA_RIGA, k voga2000, nello stesso modulo
08c-leghe-corsa.js: corsaLega, corsaMigliore, i testi e la vetrina passano a vogaLega e soci quando r.s è voga).
Misura: il VO2max della formula di Concept2 (VO2 Max Calculator, dati di F. Hagerman, Ohio University) nella
versione per chi non è molto allenato, per tutti: Y litri al minuto = 10,7 − 0,9·t (uomini) o 10,26 − 0,93·t
(donne), t = tempo sui 2000 m in minuti; VO2max = Y·1000 ÷ peso (vogaVO2, VOGA_K; sotto 10 ml/kg/min fuori dai
dati della formula → no fuori; tetto 95). La versione molto allenati (15,7/15,1 − 1,5·t, 14,9/14,6 − 1,5·t)
non si usa: darebbe valori più alti. Peso: quello del giorno della prova (vogaPesoAl: l'ultimo punto di
pesoPunti fino a quel giorno, se no dati_utente.peso, se no il primo punto); senza peso no peso, senza sesso no
sesso. Popolazione e soglie: le stesse della corsa (corsaQuota, LEGHE_MOD.corsa); le soglie in tempo dipendono
dal peso (vogaTempoPer). Il record è la prova col VO2max più alto (vogaOrdine), non per forza la più veloce.
Contano (vogaCandidati, dentro corsaCandidati come voga2000): le sedute del Cardio di tipo «Vogatore» non nella
variante «Canottaggio», lunghe fra 2 e 2,1 km, col tempo riportato ai 2000 m (src vseduta; tempo da cardioMinuti,
quindi al secondo per le sedute del telefono; distanza da cardioKm, anche quella del display), e le prove di Test e gare «Vogatore 2000 m» (dati_utente.voga_test = [{id, data, sec,
nota}], vogaTestPulito: fra 5:00 e 20:00; lista a parte da cardio_test, così andature e previsioni della corsa
non le vedono; src vtest). Sul PC il riquadro «Vogatore · record e lega» sotto quello della corsa (corsaPannello
→ corsaBox per sport, CORSA_BOX; classi corsa-lat voga-lat), solo se c'è almeno una seduta al vogatore o una
prova. Al telefono corpo.voga = vogaPerTelefono(): prove {id, data, sec, kg} e sedute senza grezzo che entrano
{id, data, km, min, kg}, kg = peso scelto da vogaPesoAl (una misura, non un calcolo). Sul telefono stesse
funzioni (vogaVO2, vogaPesoAl coi punti pesPuntiTendenza o il peso del profilo; le sedute del PC con lo stesso id
di una seduta del telefono non si contano due volte, anche per la corsa), il gruppo Vogatore dentro Cardio in I miei record
(renderCardioRec), dettaglio con VO2max e peso, festa dopo fcSalvaSeduta. Nota «?» record-voga
sul PC e sul telefono.

**SUL TELEFONO** l'app si apre su un menu: «Allenamento» (palestra e cardio), «Alimentazione» (piano in
sola lettura, grammi in evidenza; in alto a sinistra la «i» con la nota dieta-piano: cos'è il piano e chi in
Italia può preparare una dieta su misura, cioè medico, biologo nutrizionista o dietista (non c'è con corpo.coach che dichiara
uno di questi titoli né con corpo.consenso.mio, vedi IL TUO PROFILO); dall'ora dei promemoria, predefinita 21:00, in cima chiede «Oggi hai
seguito la dieta?» Sì/No, e prima di quell'ora chiede di ieri se è rimasto in sospeso; in fondo il CALENDARIO
DELLA DIETA del mese, verde sì, rosso no; toccando un giorno compare la matita e sotto la modifica con
«Seguita», «Non seguita» e, se è già segnato, «Togli la scelta»; ogni cambio va al PC
come le pesate, un file cifrato 'tms-dieta' sull'hub, e il PC lo salva in alimentazione.json
(DOC.alimentazione.aderenza: data → {v:'si'|'no'|'', t}, vince il cambio più recente) e lo toglie; nel menu la riga Alimentazione ricorda «segna la dieta di oggi»), «Foto progressi» (fronte/lato/retro, galleria oppure FOTOCAMERA DELL'APP con la
SAGOMA della vista: riquadro 3:4, testa sulla riga in alto al 30%, metà coscia su quella in basso al
78%, inquadratura ricavata dai selfie allo specchio dell'utente ma disegno generico; a richiesta la
foto di prima in trasparenza e l'autoscatto da 3 o 10 s; si salva esattamente il riquadro visto;
senza permesso della fotocamera si ripiega su quella del telefono; col tasto a quattro frecce su una foto fatta, e da
sola per quelle della galleria, si SPOSTA E RITAGLIA sulla sagoma (dito, due dita o barra; si parte
sempre dall'originale; se la foto era già arrivata al PC la nuova porta «sostituisce» e lì prende
il posto della vecchia, il file vecchio resta su disco); rimpicciolite a 1280 px JPEG), «Bilancia», «Cardio» (dentro «Allenamento», vedi sotto) e «Impostazioni» (collegamento col TMS, promemoria e fascia cardio, solo nell'APK; lingua IT/EN e i QR del sito, sempre: nella barra in alto non ci sono più, resta solo il battito). Il tasto indietro
del telefono risale nell'app (video/QR, giorno → lista giorni → menu; solo dal menu l'app si
chiude). Nella scheda si sceglie il **giorno**: aprendolo l'app CHIEDE «Inizio la seduta di oggi?» con «Inizia» e
«Solo guardare». «Inizia» avvia la seduta (inizio salvato sul telefono, resiste a un'app chiusa; uscire e rientrare
non la fa ripartire; una seduta aperta alla volta); «Solo guardare» lascia consultare la scheda senza seduta, per
quel giorno di calendario non lo richiede, e nella zona in alto resta «Inizia la seduta». Se una seduta è già aperta
non chiede niente; un giorno già chiuso in settimana non chiede, c'è «Nuova seduta». Una seduta avviata per sbaglio
si toglie con «annulla seduta» (sotto il tempo, distinto da «Fine seduta»), che chiede conferma e non salva NIENTE:
né durata, né fatica, né battito (la traccia si butta). SEDUTA ATTIVA ANCHE CON L'APP CHIUSA (solo nell'APK): con
una seduta coi pesi o una registrazione Cardio aperta gira un servizio in primo piano Android (notifica fissa con
battito e tempo, un tocco riapre l'app) che tiene un suo collegamento con la fascia o il bracciale (profilo
standard 0x180D) e conserva i battiti con l'ora anche quando Android ferma la pagina a schermo spento; quando la
pagina torna attiva (o prima della «Fine») li prende e riempie solo i tratti di 5 secondi rimasti vuoti, così la
traccia non ha buchi né doppioni. Il servizio parte con «Inizia» o «Avvia registrazione» e si ferma a «Fine» o
«Annulla». La prima volta l'app chiede, spiegandolo, di non ottimizzare la batteria per lei (una volta sola).
FINESTRA MOBILE (Picture-in-Picture, come YouTube): con una seduta o una registrazione aperta, uscendo dall'app col
tasto Home o col gesto, l'app diventa una piccola finestra con la SCHEDA (APK 1.12.0, Marco: «esercizio attuale,
battito, tempo e comandi»): battito col colore della zona, recupero che scende (spento in pausa, verde a zero), esercizio
attuale (o sport e sottocategoria del Cardio) e tempo dell'allenamento. La finestrella non si tocca: i COMANDI sono i
pulsanti di sistema del PiP (al massimo 3, compaiono toccandola): coi pesi «Avvia recupero» (il recupero della scheda per
l'esercizio attuale) o, col recupero in corso, «Pausa»/«Riprendi», «+15 s» e «Ferma»; col Cardio nessun comando. Senza seduta aperta l'app si chiude come sempre, e sui telefoni senza PiP resta la notifica «Allenamento in
corso» (cosa, battito, tempo che scorre; anche sullo schermo bloccato). UN ALLENAMENTO ALLA VOLTA: con una seduta o una
registrazione aperta gli altri giorni e le altre discipline non si aprono (avviso e ritorno a quello in corso), e su
ogni altra pagina dell'app i suoi dettagli restano in alto col tasto «Torna all'allenamento». Sulle pagine dei giorni la barra in alto ha una seconda riga,
la ZONA DELLA SEDUTA: battito della fascia cardio colorato per zona (o «nessuna fascia» col tasto per collegarla),
tempo trascorso, «Fine seduta». «Fine seduta» compila da sola la durata e chiede la fatica RPE (1-10) nei campi di
fine giornata (senza Session-RPE spunta «Giorno completato»). Con la fascia collegata il battito della seduta si
registra da solo e alla chiusura va al PC (file 'tms-seduta-fc': FC media, picco, traccia ogni 5 s, dispositivo,
giorno e settimana); mentre una seduta coi pesi è aperta la sezione «Cardio» non avvia una registrazione a
parte, e con una registrazione cardio in corso la seduta coi pesi non parte. Seduta DIMENTICATA: dopo 3 ore senza attività (campi, timer, giorno aperto) l'app avvisa (anche al menu) e
propone di chiuderla con la durata fino all'ultima attività, oppure «È ancora in corso». Sul PC il battito della
seduta va nella scheda della settimana (DOC.scheda.fcSedute, per giorno: si vede nel tab Pesi accanto a RPE e
minuti, col grafico); «Salva nello Storico» lo sposta in DOC.storico_fc con il codice della settimana (si vede
sulla riga della settimana nello Storico; eliminando la settimana se ne va). NON entra nel tab Cardio né in TL,
ACWR, monotonia o sRPE. Un battito arrivato dopo il salvataggio della sua settimana va su quella settimana salvata;
quello di un cliente non aperto aspetta sull'hub che si apra il profilo. Ogni giornata è una **seduta in tre fasi** (tab):
Riscaldamento (solo se presente nel Training Set: SOLA LETTURA con video, stretching o cardio a
minuti), Esercizi, Fine. I campi di TUTTI gli esercizi sono **già visibili insieme**; i campi
SONO la scheda (RIR e note compresi, come la tabella del PC); sotto ogni esercizio compare
**«l'ultima volta»** (ultima prestazione dallo Storico). Una spunta e una barra di avanzamento
segnano gli esercizi toccati in settimana. Nella fase Fine: se il profilo usa il Session-RPE trova
fatica 0-10 e durata; se NON lo usa, solo una **casella «Giorno completato»**. Ogni esercizio ha un
**timer di recupero** (bottone che parte dal riposo della scheda, con pausa e +15/-15; conta dall'ora di
fine, quindi è giusto anche con l'app in secondo piano; nell'APK, se intanto il recupero finisce, arriva
la notifica «Recupero finito» al secondo giusto: sveglia esatta, permesso USE_EXACT_ALARM). Si
possono **aggiungere/eliminare/modificare** esercizi (il nome si sceglie dal catalogo del coach:
nel TMS si possono usare solo quelli; si salva il nome esatto) e segnare i **test del massimale
(stella)**.
**BILANCIA** (solo nell'APK, serve il Bluetooth; senza, la voce Bilancia ha solo la PESATA A MANO, vedi «IPHONE»): bilance a 8 elettrodi della famiglia
FitDays/iComon (Healthkeep FG2001B-A, Fitdays FG2202WB…). La bilancia manda solo peso e 10
impedenze (tronco, braccia, gambe a 20 e 100 kHz); la composizione la calcola l'app con la formula
WLA25 ricostruita da openScale (riscritta da zero), usando l'altezza che arriva dal PC (età e sesso
servono solo all'età metabolica, non al grasso). Grasso e muscolo per singolo braccio o gamba NON si calcolano (FitDays usa un algoritmo non
pubblico). Confrontata con un rapporto reale di FitDays, tutti i valori dopo il grasso seguono le
stesse derivazioni della WLA25, ma il grasso di FitDays era più alto di circa un punto: per quel
modello FitDays usa un'altra formula del grasso. Sotto l'ultima pesata c'è l'ANDAMENTO DEL PESO, come nei grafici di
borsa: una pesata al giorno (la prima, come nella media), variazione dal giorno prima in kg e %,
grafico ad area per 7 giorni, 1 mese, 3 mesi o tutto, una striscia di sfumature (una per variazione,
più carica se più grande) e la variazione del periodo; verde quando il peso va nella direzione della
fase del piano (cut: giù; bulk: su; mant o nessuna fase: su, come in borsa), rosso quando va contro;
nella lista ogni pesata che conta ha la sua variazione. Nel grafico la linea tratteggiata della TENDENZA
e sotto la riga col ritmo e, col peso obiettivo del coach, la data prevista: stessi calcoli e stessi
punti del PC (quelli che il PC manda con la scheda, più le pesate del telefono dopo l'ultimo giorno che
il PC conosce), con la «i» della nota peso-tendenza. La pesata si salva sul telefono (una lista per
profilo), si toglie col con conferma sulla riga, e va da sola al PC. L'app accetta solo un
risultato arrivato dopo il peso in diretta (non quello ripetuto al collegamento), conferma i
messaggi alla bilancia e si ricorda la bilancia trovata; fuori dalla pagina il Bluetooth si ferma.
Permessi: «Dispositivi nelle vicinanze» senza posizione (fino ad Android 11 Android pretende la
posizione accesa per cercare dispositivi Bluetooth).
**ALLENAMENTO** (la voce del menu): in alto due linguette, «Palestra» (i giorni della
scheda) e «Cardio» (le DISCIPLINE, con le stesse schede dei giorni: Corsa, Camminata, Bici, Nuoto, Vogatore, Ellittica,
Sci di fondo, Salto della corda, HIIT, Altro). **SEZIONE CARDIO** (APK 1.9.0, fatta come un giorno della scheda): aperta
una disciplina si sceglie SOLO fra le sue sottocategorie (Corsa: All'aperto, Tapis roulant, Pista, Trail; Camminata:
All'aperto, Escursione, Tapis roulant; Bici: Strada, Mountain bike, Gravel, Cyclette, Spinning; Nuoto: Piscina, Acque
libere; Vogatore: Al chiuso, Canottaggio; Sci di fondo: Sulla neve, Skierg; Altro: Al chiuso, All'aperto); l'ultima scelta
si ricorda; al PC va lo sport del tab Cardio (Corsa, Tapis roulant, Bici, Cyclette…) con la sottocategoria. Nella fascia
scura in alto battito, tempo, «Avvia», «Fine», «annulla registrazione» (con conferma: non salva niente) e, a fine
registrazione, la fatica RPE 1–10 con «Salva la seduta» o «Butta via»; sotto le linguette «Attività | Le tue sedute» e
la scheda a riquadri (tempo, battito con le zone, FC media, picco). **GPS** nelle sottocategorie all'aperto: il servizio
Android prende le posizioni del GPS (e il barometro, se c'è) anche a schermo spento; la pagina scarta i punti imprecisi
(oltre 25 m) e i salti impossibili, conta la distanza solo quando ci si sposta davvero, il tempo in movimento, il
dislivello col barometro (soglia 3 m) o con la quota del GPS (soglia 8 m), i parziali al km; mostra distanza, passo al km
(velocità in bici), dislivello, tempo in movimento, il percorso sulla mappa di OpenStreetMap (da internet solo le tessere della zona; senza rete resta il percorso), il profilo della
quota e i parziali. Le posizioni restano sul telefono e vanno, cifrate, solo al PC (percorso semplificato, al massimo
400 punti). Senza fascia registra il tempo (e all'aperto il percorso). Niente doppioni: con una seduta coi pesi aperta
non si avvia, e con una registrazione cardio in corso il giorno della scheda non propone la seduta coi pesi. Bozza
salvata ogni 15 s: un'app chiusa a metà non la perde.
**IMPOSTAZIONI** in sezioni: «TMS sul PC» (collegamento), «Smart band e orologi», «Promemoria», «App»
(lingua Italiano | English e i QR del sito); accanto ai titoli lo stato («collegato», «chiave salvata»…).
**SMART BAND E OROLOGI** (APK 1.12.0, Marco 30/11/2026: «che si possa collegare con la maggior parte dei dispositivi in
commercio… user friendly… si sceglie quale abbiamo e parte un tutorial, per ognuno il suo»). Scheda «Il tuo dispositivo»:
si sceglie marca e modello (catalogo DISP: Amazfit Zepp OS, Xiaomi, Garmin, Polar, Samsung, Google/Fitbit, Coros,
Suunto, Huawei/Honor, Whoop, Oura, Withings, fasce cardio, Apple Watch che con Android non va, Altro) e parte il
TUTORIAL a passi di quel dispositivo (cosa otterrai, come collegarlo, con gli stati e i comandi veri dentro i passi).
TRE MODI: «collegamento completo» = protocollo Zepp OS con la chiave, come l'Helio (Amazfit Helio Strap e Ring, Active,
Balance, Bip 5/6, Cheetah, GTR/GTS 3-4, T-Rex 2-3, Falcon, Band 7, Xiaomi Smart Band 7; provato sul bracciale vero solo
l'Helio); «battito in diretta» = Bluetooth standard 0x180D (fasce e orologi che trasmettono il battito: Garmin, Polar,
Coros, Suunto recenti, Huawei, Whoop, Xiaomi Band 10, Helio Strap con Heart Rate Push); «Health Connect» = sonno, passi,
battito, HRV, SpO2, respirazione, battito a riposo scritti dall'app del produttore (Samsung Health, Garmin Connect,
Fitbit, Oura, Whoop, Withings, Polar Flow, Mi Fitness, Zepp…), letti dal TMS (solo lettura, solo Android 14+, plugin
TmsSalute) e messi nel formato dei campioni del bracciale: Salute, widget, calorie e invio al PC sono gli stessi; fra
più app che scrivono lo stesso dato se ne tiene una sola (quella del produttore scelto). Gli allenamenti si avviano
SEMPRE dal TMS. Sotto la scheda solo i riquadri che servono al dispositivo scelto (fascia cardio, Health Connect,
bracciale con la chiave, sempre collegato). CATEGORIE A COLORI (palette dell'app): 1 Completo verde (Zepp OS),
2 Battito + giorno blu (battito in diretta e Health Connect), 3 Solo giorno viola (Health Connect), 4 Solo battito ocra
(fasce, Huawei), 5 Non si collega grigio (Apple Watch). SIMBOLO: lucchetto «Solo sul telefono» (fasce; Zepp OS con la
chiave, account Zepp una volta) o nuvola «Passa dal produttore» (l'app del produttore salva i dati sui suoi server). Nel
pannello: «Quali dati dà ogni dispositivo» (tabella: 12 dati per 5 categorie, pieno sì, mezzo dipende, trattino no; i
dispositivi di ogni categoria) e «Quale scegliere?» (tre elenchi: QUALITÀ DEI SENSORI solo da studi indipendenti, Polar H10
in testa, poi Oura, Garmin, Whoop e orologi Polar, Samsung e Fitbit, Xiaomi; Amazfit, Huawei, Coros, Suunto e Withings senza
studi indipendenti, quindi non classificati; PRIVACY: fasce, poi Zepp OS col TMS, poi chi salva sul cloud del produttore,
infine account obbligatorio o abbonamento; COMPATIBILITÀ COL TMS: Helio Strap, altri Zepp OS, Garmin/Whoop/Pixel Watch
3/Coros, Oura/Samsung, fasce). Fonti in DISP_FONTI (Gillinov 2017, Gilgen-Ammann 2019, Fuller 2020, Miller 2022, Cao 2022,
Chinoy 2021, Concheiro-Moscoso 2023).
**BRACCIALE CON LA CHIAVE** (Impostazioni › Smart band e orologi › Bracciale, solo nell'APK): per i bracciali Zepp OS come
l'Amazfit Helio Strap. Si incolla la CHIAVE del bracciale (16 byte: «0x» + 32 caratteri esadecimali, o senza «0x»;
l'utente la recupera da solo dal suo account Zepp, per esempio col metodo descritto da Gadgetbridge); resta SOLO
sul telefono (non va all'hub, al PC, nei file .tms/.tmsb né nei messaggi), si vede mascherata (ultime 4 cifre) e si
può togliere. «Prova collegamento» cerca il bracciale, apre il canale cifrato sul servizio FEE0 (pezzi da 20 byte,
autenticazione ECDH sulla curva sect163r2 e AES-128 sull'endpoint 0x0082, poi messaggi cifrati con la chiave di
sessione, un contatore e il CRC-32, solo per gli endpoint che il bracciale segna da cifrare nel suo elenco; i pezzi si
scrivono «senza risposta», come fa Zepp), legge il firmware (180A/2A26) e la batteria (endpoint 0x0029, in chiaro) e mostra
«Collegato · firmware X · batteria Y %»; poi stacca. Messaggi chiari per: chiave sbagliata (0x25/0x26), serve
l'abbinamento con Zepp (0x81), da riabbinare (0x07, 0x08, 0x41), bracciale non trovato o Zepp aperto, bracciale
che non risponde neanche alla prima domanda (versione del canale) o che non risponde all'autenticazione. Sotto c'è
«Dettagli tecnici dell'ultimo collegamento» (ogni passo in breve, mai la chiave) con «Copia i dettagli». Un firmware non fra
quelli provati (3.11.0, 3.20.0.1, 3.25.0.3) dà un avviso ma non blocca. La crittografia è scritta da zero nella
pagina (protocollo studiato su Gadgetbridge e unstrap, vedi i crediti). «Sincronizza» (e da solo all'apertura
dell'app, se l'ultima volta è di più di mezz'ora prima; mai durante una seduta o una registrazione) scarica dallo
storico del bracciale (prima chiede quali tipi ha; START/TRANSFER/ACK sull'endpoint 0x004B, dati sulla caratteristica
0005, CRC-32 controllato, ACK dopo ogni START in ogni caso, anche senza dati o con un errore; il trasferimento scade
dopo 20 s senza dati) solo i tipi che l'Helio Strap misura davvero: sonno (72, punteggio e fasi calcolati dal bracciale), HRV RMSSD (73) e
SDNN (78), SpO2 (37, e 38 nel sonno), stress (18 e 19 al minuto), temperatura della pelle (46), respirazione (56),
battito a riposo (58), passi (1, attività al minuto) e la batteria. Un cursore per tipo, con le regole di Zepp
(ultimo record + 1 minuto per sonno e HRV, + 30 s per la SpO2, + 1 s per gli altri; le serie al minuto ripartono dal
minuto dopo l'ultimo), e ogni tipo si scarica a pezzi finché il cursore avanza (la prima volta gli ultimi 2 giorni,
7 per sonno e stress); un tipo rifiutato o col CRC sbagliato si salta; un minuto scaricato due volte non raddoppia. I campioni al minuto restano sul telefono; al PC vanno, cifrati attraverso l'hub, una notte
per giorno del risveglio (evento tms-sonno) e i campioni di ogni giorno (evento tms-bracciale: niente medie, le
calcola il PC), vedi la voce Recupero. Sotto il tasto: «Ultima sincronizzazione: oggi 07:12 · 1 notte, 2 giorni». GLI ALLENAMENTI
SI AVVIANO SEMPRE DAL TMS (decisione di Marco del 30/11/2026, «per conformità»): quelli avviati sul bracciale o nell'app
del produttore non diventano sedute; i loro minuti di battito e passi arrivano comunque coi dati del giorno. Il battito in diretta resta quello della fascia (profilo standard
0x180D, senza chiave).
**WIDGET DELLA GIORNATA** (APK 1.10.0, a fasce dalla 1.11.0, schermata Home del telefono, nativo/TmsWidget.java): quattro
FASCE una sopra l'altra (widget alto, 4 × 3) o due per due (widget basso), ognuna col nome, il numero grande e una barra
che si riempie verso il traguardo: BATTITO (barra dal battito a riposo al massimo, colore della zona), PASSI contro
l'obiettivo, CALORIE contro la GIORNATA TIPICA (media dei giorni interi col bracciale degli ultimi 14, o il fabbisogno del
profilo; barra divisa in metabolismo, vita quotidiana, movimento, digestione), SONNO contro 8 ore (barra divisa nelle fasi,
punteggio del bracciale accanto). I numeri li prepara la pagina (widgetAggiorna:
dopo ogni sincronizzazione, anche quella dei 30 minuti ad app chiusa, all'avvio e uscendo dall'app); il servizio del
«sempre collegato» aggiorna il battito al più una volta al minuto. Toccandolo si apre la Salute.
**SALUTE** (APK 1.9.0, voce «Salute» del menu del telefono, nell'APK e nella web app per iPhone con Salute di Apple; fatta come le app professionali; dalla 1.11.0 ogni
misura ha il tasto «i» con la spiegazione, gli stessi testi dei «?» del Recupero sul PC, e sotto le calorie di oggi il
suggerimento di quante calorie mangiare per la fase, con lo stesso calcolo del PC; la fase, l'esperienza, il metabolismo
basale e il livello di attività arrivano dal PC con la scheda; i passi e il battito al minuto restano sul telefono 16
giorni): in alto il
battito adesso col colore della zona e l'ANELLO DEI PASSI di oggi contro l'OBIETTIVO (di serie 8.000, si sceglie fra
5.000 e 15.000 col tasto «Obiettivo», resta sul telefono); con la chiave del bracciale e la pagina aperta i passi arrivano
IN DIRETTA dal bracciale (endpoint 0x0016) con metri e kcal; i passi degli ultimi 7 giorni in barre con la linea
dell'obiettivo; le CALORIE DI OGGI (APK 1.10.0, kcalGiorno: una STIMA da mezzanotte ad adesso, minuto per minuto, in tre
parti): metabolismo a riposo con Cunningham 1980 (500 + 22 × massa magra, dalla pesata del telefono o dalla massa grassa
del PC) o, senza grasso, Mifflin-St Jeor 1990; vita quotidiana coi multipli del metabolismo della FAO/WHO/UNU 2004 (dormire
1,0 secondo le fasi del bracciale, sveglio senza camminare 1,4); movimento dai passi al minuto (100 passi/min = 3 MET,
130 = 6 MET, CADENCE-Adults 2019; kcal/min = MET × metabolismo a riposo / 1440, i «MET corretti» di Kozey 2010,
anche per sedute e pesi), dal battito oltre il 40 % della riserva cardiaca con
l'equazione di Keytel 2005 e dalle sedute registrate col telefono (cardio col battito della fascia o coi MET del
Compendium 2024, pesi coi MET del Compendium secondo la fatica RPE) più la digestione (10 % del totale); il PC fa lo
stesso calcolo dai campioni (Corpo › Recupero, «Calorie bruciate»); calorie di oggi a 50 kcal (le quattro parti a 10), anche nel widget e nel suggerimento della dieta; a fine pesata e in «Ultima pesata» il grasso in punti interi con «stima della bilancia, non un esame clinico» e il metabolismo basale a 50 kcal; in cima, se c'è, l'AVVISO DI POSSIBILE MALATTIA, con «l'app non è un dispositivo medico … se stai male, senti il medico» (stessi
calcoli del PC, malSegnale; la temperatura della pelle si tiene 32 giorni per il solito dei 30 giorni) e una riga nello spazio
avvisi del menu che porta a Salute; lo STATO (si chiamava Recupero sul telefono; sul PC resta Corpo › Recupero) in sei riquadri (HRV, battito a riposo, SpO2, temperatura della pelle come scarto dal solito,
respirazione, stress) col colore dello stato rispetto al SOLITO della persona (media e deviazione standard dei 14 giorni
prima, servono almeno 4 giorni; SpO2, stress e punteggio del sonno con soglie fisse): verde nella norma, ocra da tenere
d'occhio, rosso lontano dal solito, grigio senza abbastanza storia, ognuno con la linea dei 14 giorni; TOCCANDO UN VALORE si
apre il pannello col grafico grande (salHtmlZoom, pagina 5.14): valore e stato del riquadro, l'ultima misura del bracciale con
l'ora (nel battito a riposo anche il battito adesso, in diretta ogni secondo), il grafico delle ultime 24 ore coi campioni del
bracciale (nel battito a riposo il battito del giorno con la linea del riposo) e quello dei 14 giorni con la fascia del tuo
solito (media ± deviazione standard dei 14 giorni prima; nell'HRV anche la linea viola della media di 7 giorni e sotto la riga
«media 7 giorni … · variabilità …», C13, stesso calcolo del PC dall'HRV della notte: hrvSettimana, hrv7Val, hrvNotteTel); si rifà da solo quando arrivano dati nuovi e ogni minuto; HRV, SpO2,
pelle, respirazione e stress il bracciale li misura a intervalli e arrivano quando scarica; la «i» del riquadro apre la nota; l'ULTIMO RIPOSO (la
notte appena passata; le «notti» che sono pisolini non contano) col punteggio nell'anello, l'ipnogramma a livelli
(sveglio, REM, leggero, profondo), tempo e percentuale di ogni fase, HRV della notte e battito a riposo, e sotto la
riga del bisogno e del debito di sonno degli ultimi 7 giorni (stessi calcoli del PC, nota br-sonno-bisogno); i PISOLINI (S1)
di oggi e di ieri, dai dispositivi e scritti a mano con «＋ Pisolino» (Dalle/Alle, Oggi o Ieri, da 5 minuti a 3 ore, non
nel futuro, non sopra un altro scritto; la matita li modifica o li toglie con conferma; il riquadro c'è solo con un dispositivo
che registra il sonno, pisSensore: il bracciale con la chiave, o Health Connect o Salute di Apple con almeno una notte arrivata; salvati sul telefono per profilo come
i giorni della dieta e mandati al PC come tms-pisolini), col sonno delle 24 ore e, per 30 minuti dopo un pisolino di più di
30 minuti, il consiglio di aspettare prima di allenarsi; il battito di
oggi minuto per minuto (dalle registrazioni del bracciale) e lo stress di oggi a mezz'ore coi colori dei livelli. «Aggiorna»
sincronizza subito. Senza la chiave il battito c'è lo stesso e la parte del sonno porta a Impostazioni › Sensori ›
Bracciale. Legge i dati già sul telefono; al PC vanno gli eventi tms-sonno e tms-bracciale (lo storico è in Corpo ›
Recupero), e tms-pisolini. REGOLA DEI DATI GREZZI anche sul telefono: le sedute registrate salvano il battito al secondo e i punti GPS
così come arrivano (voce a parte per seduta); FC media e picco, distanza, dislivello, parziali e percorso si calcolano
quando la seduta si carica, e al PC va il grezzo (che il PC conserva in TMS_Dati/<profilo>/sedute/ e ricalcola con lo
stesso codice, 06c-sedute-grezze.js). Le pesate salvano peso, impedenze e contesto; la composizione si calcola.
**SEMPRE COLLEGATO** (APK 1.8.1; Impostazioni › Sensori, interruttore «Tieni sempre collegato», ACCESO di serie): con
un bracciale (chiave salvata e bracciale già trovato una volta) o una fascia salvati, un servizio Android in primo
piano tiene il collegamento anche con l'app chiusa o tolta dalle app recenti, riparte all'accensione del telefono e
dopo un aggiornamento dell'app, e se Android lo chiude si riapre da solo. Si ricollega da solo quando il bracciale
torna vicino (ricerca passiva di Android, a basso consumo; dopo un errore riprova con attese crescenti fino a 10
minuti). Notifica fissa discreta: «Bracciale collegato · ♥ 62 · batteria 80 % · sincronizzato alle 07:30» o
«Bracciale: in ricerca…», col tasto «Scollega» (spegne anche l'interruttore). Con la chiave, ogni 30 minuti
sincronizza sonno e dati del giorno e manda gli eventi al PC anche ad app chiusa: se l'app è viva lo fa la sua pagina,
altrimenti il servizio apre la stessa pagina senza finestra, che scarica, manda all'hub e si chiude; in tutti e due i
casi la pagina parla col bracciale attraverso il collegamento del servizio. Mai durante una seduta. Il battito 24 ore
su 24 NON si registra (lo fa già il bracciale). Finché è acceso, Zepp non può collegarsi al bracciale: per usare Zepp
si spegne l'interruttore o si tocca «Scollega». Consuma un po' di batteria in più (poca sul telefono, qualcosa sul
bracciale). Se all'accensione Android non lascia ripartire il servizio, compare la notifica «Bracciale non
collegato · Tocca per ricollegarlo», che apre l'app. In tutte le sezioni delle Impostazioni, quando la sezione è collegata e verde, i comandi
(collega, scollega, prova, chiave…) stanno nel menù «Gestisci»; senza collegamento si vedono subito.
**FASCIA CARDIO** (si collega in «Impostazioni»; solo nell'APK, serve il Bluetooth): qualunque fascia cardio Bluetooth standard
(Polar, Garmin, Wahoo, Coospo…) e i bracciali che condividono il battito col profilo standard
«Heart Rate» (servizio 0x180D, misura 0x2A37, specifica pubblica del Bluetooth SIG): per esempio
l'Amazfit Helio Strap con «Heart Rate Push» acceso in Zepp. La prima volta l'app elenca i
dispositivi vicini che dichiarano quel servizio o hanno il nome di una fascia nota e si tocca la
propria; poi la ritrova da sola. Mostra il battito grande, colorato per zona (5 zone dal 50 al
100 % della FC max: quella del Profilo se c'è, altrimenti stimata dall'età con Tanaka, come il TMS;
FC max e FC a riposo arrivano con la scheda). Il battito resta nella barra in alto su tutte le
schermate; durante la seduta coi pesi si vede nella zona della seduta e si registra con quella (vedi
sopra); la registrazione delle sedute di solo cardio è nella sezione «Cardio» (vedi sopra), con lo schermo
acceso. La pagina Cardio, aperta, ricollega da sola la fascia ricordata; senza fascia ricordata mostra «Collega la
fascia», che porta alle Impostazioni. Se il battito non arriva per 15 secondi, o la fascia rifiuta le notifiche senza abbinamento,
l'app lo dice in parole chiare (stringere la fascia; con l'Helio Strap accendere «Heart Rate Push» e
chiudere Zepp; altrimenti per quel bracciale servirà il collegamento con la sua chiave, non ancora
disponibile). Fuori dalla pagina la fascia resta collegata; con l'app in secondo piano si stacca e
poi si ricollega, tranne durante una registrazione. Sonno e dati del giorno del bracciale si scaricano col
collegamento con la chiave (vedi sopra); gli allenamenti registrati sul bracciale NON si leggono ancora.
**PESATE E FOTO** sono un file ciascuno: il PC le importa (pesate con 'importaPesate': la media di
ogni settimana va da sola nello Storico misure, vedi la voce «Pesate della bilancia»; foto con
'importaFotoRientro': file veri in TMS_Dati/<profilo>/foto/ + metadati in DOC.foto, tag
fronte/lato/retro, con un id che evita i doppioni), le segna fra le «ricevute» e sul telefono
compare «al PC». Le SEDUTE DELLA FASCIA CARDIO viaggiano allo stesso modo (file 'tms-cardio', una
seduta per file) ed entrano nel tab Cardio; una seduta già fra le ricevute non si importa di nuovo.
**IPHONE: LA WEB APP** (06/12/2026; l'utente: niente app iOS a pagamento, «rimaniamo sulla web app», poi «si collega
all'app di salute di apple»; studio in Doc/coordinamento/IPHONE.md). È la stessa pagina dell'APK, che sta sul SITO
all'indirizzo https://marcomartinellione-create.github.io/TMS/APP/web/ (il pulsante «Apri l'app» della pagina
https://marcomartinellione-create.github.io/TMS/APP/ la apre; il primo QR del kit porta a quella pagina; la pagina scrive window.TMS_WEB_VERSIONE = versione dell'app del
telefono, che abilita il collegamento col codice anche nel browser). Il cliente la apre in Safari, la aggiunge alla schermata Home e la usa da lì (i dati di una web app sulla
schermata Home sono separati da quelli di Safari). Fuori: tutto ciò che passa dal Bluetooth (Safari non ha Web
Bluetooth: niente bilancia, fascia, bracciale), la seduta in primo piano a schermo spento, il widget. SALUTE DI APPLE
(solo su iPhone, apPuo: user agent iPhone/iPad e non nell'APK): una pagina web non legge HealthKit, lo fa il comando
«TMS Salute» dei Comandi rapidi (come crearlo: Doc/coordinamento/IPHONE_COMANDO.md; il link di iCloud va in
AP_COMANDO_URL, finché è vuoto la pagina dice che il link lo dà il personal). Impostazioni › Salute di Apple (o
«Aggiorna» nella Salute): «Aggiorna da Salute» apre shortcuts://run-shortcut col giorno da cui leggere (7 giorni la
prima volta, poi 3), il comando copia negli appunti un testo «TMS-SALUTE 1» + righe «tipo;inizio;fine;valore;unità;
fonte» (date ISO 8601 con l'ora; tipi fc, rip, passi, sonno con la fase in inglese o italiano, spo2, resp, peso,
grasso; numeri con virgola o punto, migliaia solo nei passi); tornati, «Incolla i dati di Salute» li legge
(navigator.clipboard, se no una casella per incollarli) e apLeggiTesto li passa a hcUnisci come quelli di Health
Connect (le fasi vicine meno di 45 minuti fanno un sonno, una sola fonte per dato), poi zpPreparaEventi: verso il PC
gli stessi eventi di Health Connect (il PC non cambia). L'HRV di Salute è SDNN, non RMSSD: NON si importa. Peso e
grasso della bilancia letti da Salute diventano pesate (id «ap|<ora ISO>», il grasso conta come misura del
dispositivo, senza impedenze). Il battito delle sedute arriva all'aggiornamento, non in diretta. PESATA A MANO (voce
Bilancia senza bilancia collegata, iPhone compreso): solo il peso, 20-300 kg, con data e ora di adesso (id «m|…»),
salvato e mandato al PC come le altre pesate (tms-pesata; il PC tiene il peso anche senza impedenze).
**AGGIORNAMENTO DELL'APK** (dalla 1.2.6): l'app legge scheda/versione.json dal sito su GitHub
Pages (https://marcomartinellione-create.github.io/TMS/scheda/versione.json: versione, file,
sha256 e url dell'allegato della Release; lo scrive «PUBBLICA.bat») all'avvio e poi al massimo
ogni 6 ore, anche senza collegamento; senza rete tace. Se la versione è più alta di
quella installata la propone, scarica l'APK dalla Release (solo da
github.com/marcomartinellione-create/TMS, via https), ne controlla l'impronta SHA-256 e lo
passa all'installer di Android (conferma dell'utente; la prima volta «Installa app
sconosciute»). Su GitHub viaggia solo l'APK: scheda, pesate e foto passano solo dall'hub.
**SCHERMATA D'ANALISI DELLA PESATA** (solo nell'APK): col primo peso in diretta si apre a tutto schermo,
con la grafica dell'app: la figura del corpo del PC, maschile o femminile secondo la scheda, si riempie
dal basso mentre il peso si stabilizza; a peso fermo gambe, braccia, tronco e testa si illuminano uno
alla volta, con righe di analisi, valori che scorrono, una percentuale scenica e una barra a blocchi.
Per tutta la misura suona musica-pesata.mp3 (data da Marco come libera da copyright; non si
personalizza). Al risultato: «Analisi completata», la musica si ferma, fanfara, vibrazione e una
notifica del telefono (id 7300), poi i valori; un tocco o il tasto indietro la chiudono. Se si scende
prima del risultato si chiude da sola.
**PROMEMORIA** (notifiche locali, in «Impostazioni»): ogni sera all'ora scelta
(predefinita 21:00) la pesata, il lunedì anche le foto, e la domanda sulla dieta (casella a parte,
accesa di serie: con un piano alimentare l'APK chiede una volta il permesso delle notifiche); si
programmano i 28 giorni successivi e si ricalcolano a ogni apertura, pesata, foto o dieta segnata: se
quel giorno la pesata (o le foto, o la dieta) c'è già, quello della sera non suona. Toccandolo si apre
la Bilancia, le Foto o l'Alimentazione.

## 9 · Esercizi e video (tab Esercizi)

- Catalogo di 883 esercizi per gruppo muscolare e sottocategoria (tendine chiuse di
  default, click per aprirle; la sottocategoria si ricava dal nome e dal gruppo muscolare, se non è scritta a mano). «＋ Nuovo» aggiunge un esercizio personalizzato; «matita»
  modifica. L'editor (exEdit in 12-esercizi.js) ha questi vincoli:
  - **Gruppo** e **Tipo** da elenco (Tipo: Multi-articolare, Isolamento, Stretching,
    Pliometria, Cardio, Accessorio; un valore non standard già presente resta selezionabile).
    Il tipo conta: Spinta/Trazione include solo chi inizia per «multi».
  - **Muscoli** dai 17 nomi del catalogo con chip a tre stati (clic: primario -> secondario
    -> nessuno). Serve almeno un primario, altrimenti non salva e lo dice nel modulo.
    Il campo target NON si scrive più a mano: è derivato dai muscoli («Pettorali, Spalle,
    Tricipiti», primari poi secondari).
  - **Fattore TL** fra 0 e 2 (il catalogo va da 0 a 1,05); fuori limite non salva.
  - **Sottocategoria** libera ma con le esistenti proposte mentre si digita (datalist).
  - **Il salvataggio AGGIORNA l'oggetto invece di sostituirlo**: i campi che il modulo non
    mostra (istruzioni, livello, attrezzatura, categoria, id) restano com'erano. Fino alla
    v1.1.13 compresa, aprire un esercizio e premere Salva senza toccare nulla li cancellava
    tutti e sette — muscoli inclusi, quindi l'esercizio spariva dal conteggio del volume.
  - **⧉ Duplica** (nel pannello della matita): apre l'editor in modalità nuovo su una copia integrale
    dell'esercizio (muscoli, istruzioni, video), col nome «… (copia)»; l'originale resta
    intatto. Per creare un esercizio quasi uguale a uno esistente si parte da qui.
  - Gli esercizi creati dall'app portano il campo custom = true. Elimina chiede conferma in stile app.
- **Video**: ogni esercizio ha un video dimostrativo integrato. ATTENZIONE, limite
  noto: nelle versioni attuali la maggior parte dei video integrati è un segnaposto
  identico (882 su 883) — verranno sostituiti progressivamente con le registrazioni
  reali. Dal pannello della matita si possono caricare **video personali** che sostituiscono
  quelli integrati (toggle «Video personali»; fallback automatico al video integrato
  se il personale manca).

## 10 · Report (tab Report)

- **Sezioni personalizzabili**: nell'elenco «Blocchi» la casella decide QUALI blocchi
  entrano nel report (Profilo & corpo, Foto progressi, Riepilogo, Scheda, Andamento,
  Progressione, Record, Cardio, Alimentazione, Dieta × allenamento, Note del coach); il
  trascinamento o le frecce ▲▼ ne decidono l'ORDINE. La scelta si salva per profilo e vale sia
  per il PDF sia per il report digitale. Obiettivo, note del coach e foto prima/dopo si
  scrivono nel riquadro «Documento».
- **Foto prima/dopo nel report**: se ci sono foto (tab Corpo), due selettori nel riquadro «Documento» («Foto prima» e «Dopo»)
  scelgono la foto «Prima» e «Dopo»; con la sezione «Foto progressi» attiva entrano nel report
  (incorporate, quindi funzionano anche offline nel PDF e nel digitale).
- **PDF A4**: bottone «Scarica PDF (A4)» — l'app impagina e genera il PDF da sola
  (download diretto, senza passare dalla stampa del browser).
- **Pagina a due colonne**: a sinistra l'anteprima in fogli A4 veri (stessa impaginazione del
  PDF: quello che si vede è il PDF), a destra gli strumenti (documento, elenco dei blocchi,
  impostazioni del blocco scelto, elemento scelto).
- **Blocchi**: copertina e piè di pagina fissi, le sezioni in mezzo si trascinano nell'elenco o dal
  manico ⠿ nei fogli. Impostazioni per blocco, salvate per profilo: titolo, mostra titolo,
  mostra spiegazione, inizia su pagina nuova, tutto nella stessa pagina (se è più alto di un
  foglio viene diviso comunque), testo piccolo/normale/grande, colore del titolo, grafici
  affiancati o uno sotto l'altro.
- **Elementi e testi**: un clic su un elemento nel foglio (schede, grafico, tabella, testo) lo
  sceglie: «▲ Su», «▼ Giù», «Togli elemento». Doppio clic o «Modifica testo» rende il blocco
  scrivibile nel foglio, con «＋ Riga sopra/sotto» e «Togli riga» per le tabelle. Questi
  ritocchi valgono solo per il documento aperto (non toccano i dati salvati); «↺ Rifai dai dati»
  riporta il blocco ai dati aggiornati.
- **Report digitale**: pagina HTML per smartphone con i video incorporati, da inviare
  all'atleta. Include anche la sezione «Dieta × allenamento» se ci sono periodi.
- Tra le sezioni del report c'è anche **«Cardio · attività e carico interno»** (sedute,
  carico sRPE totale, ore, sport principale, andamento del carico e ultime attività), attivabile
  e riordinabile come le altre.

## 11 · Formule e concetti (per spiegarli all'utente)

- **1RM stimato**: formula di Epley per default — peso × (1 + ripetizioni/30);
  selezionabili anche Brzycki, Lombardi o la media delle tre (parametri del profilo).
- **RIR** (Repetitions In Reserve): ripetizioni che l'utente avrebbe ancora in canna.
  Se «RIR nei calcoli» è attivo, 1RM/%1RM/TL diventano effort-aware (le ripetizioni
  effettive considerate = fatte + RIR).
- **%1RM**: intensità della serie rispetto al massimale stimato.
- **Esercizi a corpo libero** (dal 2026-08-19): per trazioni e dip il carico vero non è
  il numero scritto nella colonna Peso, ma PESO DEL CORPO + quel numero (che vale come
  ZAVORRA: 0 = a corpo libero, 15 = con 15 kg appesi). Vale per %1RM, TL e tonnellaggio.
  I kg MOSTRATI invece sono sempre la zavorra, mai il totale (regola di Marco, 2026-09-29;
  funzione pesoMostrato = il peso scritto): colonna 1RM, card dei Record personali, elenco
  record del Report, serie «Peso max» del grafico di progressione e avviso «Nuovo record»
  al salvataggio. Il record è la zavorra massima; a parità vince chi ha più ripetizioni;
  per il corpo libero conta anche la zavorra 0 («0 kg ×11»). Classificare sul totale faceva
  cambiare il record col peso corporeo: prendere 2 kg produceva un «primato» senza sollevare di più.
  ATTENZIONE al 1RM, che si comporta diversamente (scelta di Marco): per questi esercizi
  la colonna 1RM mostra la ZAVORRA MASSIMA stimata, non il carico totale — cioè quanto
  potresti appenderti per una singola ripetizione («trazioni con +25 kg»), che è il modo
  in cui se ne parla in palestra e il numero su cui si programma. Tecnicamente il CALCOLO
  resta sul carico reale (funzione sRM, sistema completo corpo + zavorra): la sottrazione
  del peso corporeo avviene solo al momento di mostrarlo (funzione rmMostrato), come
  informazione visiva. Non può risultare negativa. La %1RM invece resta calcolata sul carico TOTALE, perché
  indica l intensità della serie e quindi la fascia di allenamento: calcolarla sulla sola
  zavorra la falserebbe (6 ripetizioni finirebbero in "metabolico" invece che in
  "forza+ipertrofia"). Prima una serie di trazioni pulite valeva TL zero, cioè "non allenamento".
  Il peso del corpo arriva dalle misure del tab Corpo: per una riga dello STORICO si usa
  quello DELL EPOCA (misura della stessa settimana, o la più vicina precedente), non
  quello di oggi; in mancanza di misure si usa il peso in anagrafica. Nello storico resta
  salvata la sola zavorra: il corpo si somma al volo, come tutti i valori derivati.
  CRITERIO: entra solo chi solleva il 100% del proprio peso, cioè il corpo è interamente
  sospeso (o in appoggio sulle sole braccia) e viene mosso in verticale. L elenco è
  ESPLICITO (costante CORPO_LIBERO, 16 voci), frutto di una cernita su tutti i 111
  esercizi a peso corporeo del catalogo: 11 trazioni da appeso (alla sbarra, con peso,
  presa supina, presa mista, da lato a lato, a un braccio, dietro il collo presa larga,
  con maniglia a V, Rocky pull-up, scapular pull-up, gorilla chin/crunch), 4 dip (alle
  parallele nelle 3 versioni e agli anelli) e la salita alla corda.
  NON sono inclusi, benché di nome simile:
  · al cavo o a macchina: "Pull-up corda al cavo basso", "Dip alla macchina";
  · assistiti: "Trazioni Assistite con Elastico" (lì semmai l aiuto andrebbe sottratto);
  · a carico PARZIALE: "Dip alla panca" e "Bench dip con peso" (~50%), piegamenti (~65%),
    squat a corpo libero (~70%), "Rematore a corpo libero alla sbarra", "Tricipiti al
    corpo libero alla sbarra";
  · da appeso ma che sollevano le sole gambe senza quota assegnata: "Pike da appeso",
    "Wind sprint".
  Dip alla panca, piegamenti e squat a corpo libero restano SENZA quota: se l utente lo
  chiede, spiega che vanno compilati come prima.
- **Quote parziali: i leg raise** (dal 2026-09-14). La funzione quotaCorpo(nome) in
  01-costanti.js restituisce la frazione di peso corporeo che l esercizio fa sollevare:
  1 per i 16 dell elenco CORPO_LIBERO, 0 per tutto il resto, e per i leg raise la MASSA
  DELLE DUE GAMBE secondo le tabelle di segmentazione di de Leva (1996): 0,40 se il
  profilo e' uomo, 0,42 se donna (coscia 14,2 % + gamba 4,3 % + piede 1,4 % per lato
  nell uomo, un po' di piu' nella donna). NON e' meta' corpo: e' meno. A ginocchia
  piegate la massa e' la stessa ma il braccio di leva scende a circa il 60 %, e siccome
  il modello ragiona in kg e non in momento la quota e' ridotta a 0,25.
  Classificazione fatta leggendo le istruzioni, non il nome:
  · gambe TESE (0,40 / 0,42): "Leg raise da appeso", "Leg raise da sdraiato su panca
    piana", "Sollevamento ginocchia/anche alle parallele" (nonostante il nome, le
    istruzioni dicono "solleva le gambe tenendole distese");
  · ginocchia PIEGATE (0,25): i tre "Leg pull-in" (le istruzioni dicono "piega le
    ginocchia"), "Sollevamento delle anche a ginocchia piegate".
  "Dragon Flag" resta fuori: ruota sulle spalle anche il tronco, non sono solo gambe.
  Il carico effettivo e' zavorra + peso corporeo x quota (caricoEff, tramite corpoNelCarico);
  vale per %1RM, TL e record; il 1RM mostrato toglie solo la quota di corpo (rmMostrato),
  cosi' si legge la zavorra massima alle caviglie. Nella scheda la pillola dice
  "+28 kg (40%)": quanto corpo entra davvero e in che proporzione. E' un
  APPROSSIMAZIONE dichiarata (gambe medie, leva media), accettata da Marco.
- **TL (Training Load)**: volume × intensità, sommato su serie e righe, con un
  fattore per esercizio (esercizi più sistemici pesano di più). Conta soprattutto il
  trend nel tempo, non il valore assoluto.
- **Settimane**: lo storico ragiona per settimane ISO (codice AAAASS). I confronti
  «Δ» valgono solo tra settimane consecutive (il cambio anno è gestito).
- **ACWR** (rapporto acuto/cronico): carico dell'ultima settimana diviso la media
  delle 4 precedenti. Zona di riferimento 0,8-1,3; sopra ~1,5 l'app suggerisce
  cautela/deload. È un segnale, non un verdetto.
- **Session-RPE / carico interno** (Foster): RPE della seduta × durata in minuti.
  L'app confronta il trend del carico interno con quello esterno (indice base 100).
- **Monotonia**: media giornaliera del carico / deviazione standard (zona buona ≤2:
  settimana variata). **Strain**: carico settimanale × monotonia (alto = settimana
  pesante e monotona insieme).
- **Progresso reale a parità di esercizi** (Progressi, «Forza e record»): risponde a «il TL
  è sceso perché ho cambiato scheda o perché sono peggiorato?». Ogni settimana salvata si
  confronta con la precedente solo sugli esercizi presenti in tutte e due; per ognuno il
  rapporto del 1RM stimato (indice di forza) o del TL per serie (indice del TL); il passo è
  la media geometrica dei rapporti pesata sul TL medio dell'esercizio; l'indice (base 100) è
  il prodotto dei passi. Con meno di 3 esercizi in comune o meno di metà del TL in comune è
  un cambio scheda: il passo si salta e l'indice riparte da lì. Un esercizio che cambia oltre
  ×1,2 o ÷1,2 in una settimana non conta per quel passo (altra macchina, errore). Le pause
  contano. La % al mese è la pendenza dei minimi quadrati sul logaritmo dell'indice nelle
  ultime 13 settimane. Calcolato al volo, non salvato; segue il filtro Training Set.
- Basi scientifiche citate nella Guida completa, sezione 12 (Scott 2016, Foster 2001,
  Gabbett 2016, Zourdos 2016, Schoenfeld 2010/2017, Epley 1985, OMS/FAO…).

## 12 · Bug noti e limitazioni (sii onesto su questi punti)

- **Video segnaposto**: 882 video su 883 sono lo stesso clip dimostrativo (in
  sostituzione progressiva nelle prossime release). Soluzione: video personali.
- **Eseguibile non firmato**: avviso SmartScreen al primo avvio (vedi sezione 2).
- **Stampa PDF**: senza le impostazioni indicate (A4, margini Nessuno, scala 100%,
  grafica di sfondo) il risultato può uscire tagliato.
- **Grafici vuoti** finché non ci sono almeno 2-3 settimane salvate nello Storico.
- **Salva nello Storico su una settimana già salvata**: AGGIUNGE righe, non sostituisce
  quelle esistenti (l'app avvisa prima).
- **Telefono collegato**: ci vuole il TMS aperto sul PC, con attivo il profilo del
  cliente (il PC controlla l'hub ogni 20 secondi, il telefono ogni minuto ad app aperta).
- **Rinomina profilo**: cambia il nome visualizzato ma non il nome della cartella
  dati su disco (che resta quello originario). È innocuo.
- **Niente sincronizzazione nativa multi-PC**: i dati si possono spostare con una
  cartella sincronizzata (cloud) o col backup, ma NON va usata l'app su due PC in
  contemporanea sugli stessi dati.
- **Indice OMS**: zuccheri totali come proxy degli zuccheri liberi; grassi trans non
  calcolati (mancano nel dataset USAV).
- **Browser**: solo Chrome/Edge per la modalità HTML; Firefox/Safari mostrano un
  avviso «browser non supportato».
- **Lingua**: italiano e inglese, sul PC e sul telefono (le spiegazioni e le guide in tutte e due).
- **Diagnostica**: 5 click ravvicinati sulla scritta «TMS» in alto a sinistra aprono
  il log errori interno, utile da copiare in una segnalazione.

## 13 · Domande tipiche → dove si fa

- «Nuovo cliente/atleta» → Profilo → ＋ Nuovo profilo.
- «Vedere a colpo d'occhio quali clienti sono a rischio / non aggiornano» → Profilo: il
  semaforo accanto al nome di ogni profilo (verde/giallo/rosso) con ACWR, settimane
  dall'ultimo aggiornamento e PR recenti sotto al nome; se lo Stato del carico dice «scarico
  consigliato» la riga lo scrive, col motivo; se il Recupero mostra l'avviso di possibile malattia
  la riga scrive «possibile malattia» e il pallino ne dice le ragioni (il colore non cambia).
  TUTTI I CLIENTI IN UNA VISTA (F27, 13d-cruscotto.js; 02/12/2026, valori da confermare): una seconda
  riga per cliente con le sedute fatte su previste (giorni della scheda segnati «fatto» sul telefono
  collegato, se no i giorni della settimana di calendario salvati nello Storico), l'ultima pesata (o
  misura a mano; arancio oltre 14 giorni), la dieta seguita negli ultimi 7 giorni (sì su segnati; arancio
  sotto l'80 %) e l'ultimo arrivo dal telefono. CLIENTI CHE TACCIONO (06/12/2026, il semaforo guarda il cliente,
  non il telefono; solo per i profili collegati): «ultima cosa fatta dal cliente» = la più recente fra l'ultima
  azione nell'app (il telefono la manda nella scheda, campo azione = ora in ms: campi della scheda e giorno segnato,
  seduta chiusa, cardio salvato, pesata, dieta segnata, foto, pisolini, «Incolla i dati di Salute»; il PC la tiene in
  TEL.profili[slug].azione, anche per i profili non aperti), l'ultima pesata (non le misure scritte a mano) e l'ultimo
  giorno della dieta segnato; gli scaricamenti del bracciale in sottofondo non contano. Senza niente si conta dal
  collegamento. Con un telefono che non manda l'azione (app più vecchia) conta anche l'ultimo contatto del telefono.
  Da 7 giorni (CLIENTE_SILENZIO): pallino almeno giallo, «in silenzio da N giorni» in arancio al posto della voce
  del telefono, col dettaglio di ogni voce nel suggerimento. Il telefono non rimanda la scheda uguale (la firma
  dell'ultima scritta resta salvata), al massimo una volta ogni 20 ore come segno di vita. Il colore dell'ACWR e del
  pallino segue il numero mostrato a 2 decimali. Ogni voce (e «possibile malattia») si clicca: attiva il
  cliente e apre Pesi, Corpo › Misure, Alimentazione o Corpo › Recupero. Sopra l'elenco «Ordina: per nome
  / per chi seguire prima» (possibile malattia, poi rosso, giallo, verde, senza dati; a pari merito chi
  aggiorna da più tempo); l'ordine è una preferenza dell'app (localStorage tms-prof-ordine), nessun dato
  dei clienti si salva.
  DIALOGO COL CLIENTE (07/12/2026, 15g-report-cliente.js). Note: nella scheda collegata ogni riga ha note (del
  personal: sul telefono si legge sopra i campi e non si cambia) e noteCli (del cliente, il campo «Note» del telefono,
  «com'è andata?»); ogni giorno ha nota (del cliente, nella Fine giornata del telefono), in
  DOC.scheda.rpe.settimanale[giorno].nota. Si uniscono campo per campo come gli altri (TEL_CAMPI, TEL_CAMPI_S); sul PC
  si leggono e basta («Cliente: …» sotto la nota della riga nei Pesi e nella riga del giorno); la notizia dice «N note
  del cliente nella scheda». «Salva nello Storico» tiene noteCli nella riga dello Storico e le note dei giorni in
  DOC.storico_note = [{scheda, giorno, testo, set}] (corpo.json; tolte con la settimana); poi ripartono vuote, sul PC e
  sul telefono. Report del cliente: lo chiede il personal, mai di serie, in Profilo › Modifica parametri › Report del
  cliente: dati_utente.reportCliente = {giorno: 1 lunedì … 7 domenica, dal} per ogni settimana, {chiesto: ora} per
  una volta («Chiedi un report adesso», parte subito; si toglie quando arriva il report che lo porta). Va al telefono
  nella scheda (corpo.reportCliente, con ultimo = data dell'ultimo report arrivato). Il telefono mostra in cima al menu
  «Il tuo personal ti chiede un report» col pallino blu «Da fare» (con i promemoria accesi una notifica alle 21 del
  giorno) e un foglio con energia, fame, sonno e stress da 1 a 5 (ognuno facoltativo) e una riga di testo (500
  caratteri); il report parte come evento 'tms-report-cliente' e il PC lo salva così com'è in DOC.report_cliente
  (corpo.json, anche per i profili non aperti): dati scritti con la loro data, nessuna media si salva. Seconda riga del
  semaforo: «report oggi / N giorni fa», in arancio con energia o sonno a 1–2 o fame o stress a 4–5; «report chiesto N
  giorni fa», in arancio da 2 giorni (REPCLI_ATTESA); clic = elenco dei report. Tessera «Report del cliente» nel profilo
  (ogni quanto, «vedi i report», senza pallino). L'informativa del kit (versione 3) nomina «come ti senti (energia,
  fame, sonno, stress)» se il personal lo chiede.
  COSA VEDE IL CLIENTE SUL TELEFONO (07/12/2026, Marco: «il controllo dalla parte del cliente e non del coach; unico
  controllo del coach sulle kcal della dieta; di base tutto acceso»). Sul telefono, Impostazioni › Cosa vedi: interruttori
  del cliente, tutti accesi di serie, salvati solo sul telefono (localStorage tms-vista = {chiave:false} per le spente) e
  mai mandati al PC: gioco (leghe, coppe, feste e serie di costanza; i record restano coi numeri), peso (colori verde e
  rosso dell'andamento del peso e la parte dell'obiettivo nella riga della tendenza), stato (il riquadro Stato di
  Salute), malattia (l'avviso di possibile malattia: riquadro, riga del menu e pallino rosso), andature (il riquadro
  della corsa), suoni (musica, fanfara e vibrazione della pesata e vibrazioni delle feste; il timer di recupero suona
  sempre). Spegnere nasconde soltanto: i dati si raccolgono e arrivano al PC come prima, e il PC mostra tutto al personal.
  L'unica scelta del personal: «Mostra le kcal della dieta» in Profilo › Modifica parametri › Obiettivi e recupero
  (dati_utente.kcalDietaTel = false solo se spento; nella scheda corpo.kcalDieta): spento, il telefono non mostra le kcal
  del piano (totale, pasti, alimenti e riga del menu) né la dieta suggerita e il consumo reale in Salute; grammi e
  macronutrienti restano. Un telefono vecchio ignora corpo.kcalDieta; senza la chiave (PC vecchio) le kcal si vedono.
  PIANO E FATTO (07/12/2026, decisione 6 di Doc/coordinamento/OPINIONI_APP_2026-12-06.md, Marco: «Fai la B»; 06j-previsto.js).
  Con la scheda collegata il cliente scrive sul telefono serie, ripetizioni, kg e RIR sopra quelli del personal.
  - Previsto: quando dal telefono arriva un valore diverso da quello della riga (telApplica → prevApplica), il PC tiene il
    valore di prima in prev della riga ({serie, rip, peso, rir}, solo i campi cambiati); tornato al previsto il campo si
    toglie; il personal che riscrive il campo sul PC (tabella dei Pesi, o un cambio visto da telSincronizza: Progressioni,
    % del massimale) lo toglie (prevTogli): il previsto è il suo valore nuovo. Al telefono va extra.previsto = {uid: [serie,
    rip, kg, RIR]} di ogni riga non sostituita, e il sommario della riga collegata dice «previsto 4 × 8 × 80 kg · RIR 2».
    Nei Pesi il previsto sta sotto il campo, piccolo e grigio. La scheda ripresa dall'hub su un PC nuovo non crea previsti.
  - Fatto: sul telefono la riga è fatta (exFatto) quando il cliente ha scritto serie, ripetizioni, kg o RIR, o ha toccato il
    tasto «Fatto» della riga (ok- nella bozza; toccato su una riga fatta la rende non fatta, i valori restano); la sola nota
    non basta. Il segno va al PC come campo fatto della riga (TEL_CAMPI, COL_CAMPI) e il telefono scrive righeFatte:1
    nella sua scheda (→ telProf().fattoRighe). Nei Pesi la riga segnata ha «✓ fatto». telSettimanaSalvata azzera i segni.
  - «Salva nello Storico» (solo modalità settimanale, telefono collegato che manda il segno: fattoAttivo): il riquadro elenca
    gli esercizi non segnati, con la casella «Salvali lo stesso, come previsti» spenta di serie. Spenta: le righe non
    segnate non entrano nello Storico (quindi in nessun calcolo, record compresi) e il loro previsto va in
    DOC.storico_saltati = [{scheda, giorno, esercizio, seduta, serie, rip, peso, rir, test, set}] (corpo.json; tolte con la
    settimana), che nessun calcolo legge. Le righe salvate col previsto diverso hanno previsto coi soli campi diversi
    (non le righe sostituite, che hanno alPosto). Poi prev e fatto si tolgono da tutte le righe (fattoChiudi). Lo
    Storico mostra «previsto …» sotto la riga e, sotto la settimana, «Fatti N di M · non segnati dal cliente: …».
    Telefono non aggiornato o cliente senza telefono: nessuna domanda, si salva tutto come prima.
  CHIUDI LE SETTIMANE (07/12/2026, decisione 7 di OPINIONI, Marco: «Fai la A»; 13e-chiudi-settimane.js). Nel tab Profilo,
  sopra l'elenco dei clienti (con più di un profilo), il tasto «Chiudi le settimane». La finestra elenca i profili con la
  scheda settimanale non vuota; per quelli col telefono collegato legge sull'hub la scheda scritta dal telefono (sola
  lettura; senza risposta l'ultima unita, l'ombra, e lo dice). chiudiStato (pura): sedute fatte (giorno segnato fatto, o
  fatica e durata, o tutti i suoi esercizi segnati) su quelle della scheda, esercizi segnati, settimana proposta con
  settimanaDaSalvare come in Salva; un telefono con la settimana del collegamento più vecchia di quella del PC non ha
  ancora ricevuto l'ultima chiusura e le sue spunte non contano. Stati: pronto (spuntato di serie), meta (sedute ancora
  da fare), niente, senzatel (spenti, si possono spuntare), gia (settimana già nello Storico: non si spunta, si fa dai
  Pesi). «Chiudi» apre ogni cliente spuntato con switchProfile, fa telGiro (unione col telefono; se l'hub non risponde il
  cliente si salta), salva con salvaSettimana (06-allenamento.js, la stessa funzione di «Salva nello Storico») con
  scarico = scaricoAttivo() e fuori = fattoAttivo(), fa un altro telGiro (la settimana si chiude subito sul telefono) e
  torna al profilo di partenza. Riepilogo per cliente; un profilo che non si apre o una settimana già salvata si saltano
  e il riepilogo lo dice. Nessun dato nuovo: si salva esattamente come da «Salva nello Storico».
- «Salvare la settimana di tutti i clienti» → Profilo → «Chiudi le settimane» sopra l'elenco dei clienti.
- «Serve una settimana di scarico?» → Pesi → riquadro «Stato del carico» → «Prepara la settimana
  di scarico»; poi «Salva nello Storico» con la casella «Settimana di scarico».
- «Cambiare formula 1RM, RIR, session-RPE» → Profilo → tendina del profilo → 
  Modifica parametri.
- «Cambiare la fase alimentare (Bulk/Mant/Cut)» → Alimentazione → bottoni in cima al tab.
- «Avere la scheda sul telefono» → Impostazioni › Telefono collegato («Crea il tuo hub» in quattro passi, poi
  «Collega un telefono» sul profilo del cliente) e, sul telefono, Impostazioni › TMS sul PC dove si scrivono hub e codice (o si inquadra il QR). Da lì la
  scheda è la stessa sui due e quello che si scrive in palestra arriva da solo nei Pesi.
- «Dare l'app a un cliente nuovo / informativa e consenso privacy» → Impostazioni › Telefono collegato, «Kit di
  benvenuto» accanto al codice del cliente (PDF da stampare o mandare); poi il foglio firmato e il giorno della firma
  in Profilo › Modifica parametri › Privacy (lì anche «Scarica il PDF» del solo foglio da firmare, per chi non ha il
  telefono collegato).
- «Salvare l'allenamento della settimana» → Pesi → Salva nello Storico.
- «Registrare una corsa / un'attività cardio» → Cardio → ＋ Aggiungi attività (data, tipo,
  durata, RPE; FC media facoltativa per il TRIMP).
- «Correggere un dato sbagliato» → nella scheda corrente si corregge direttamente; per una
  settimana già salvata si apre lo Storico e si usa la matita sulla riga sbagliata (serie,
  ripetizioni, peso, RIR, stella). Per rifare tutta la settimana: cestino rosso nella sua barra,
  poi si risalva.
- «Vedere i progressi / il rischio di sovraccarico» → Progressi (record, TL, ACWR).
- «Impostare la dieta» → Alimentazione (fase attiva scelta coi bottoni in cima al tab);
  per le analisi nel tempo registrare i Periodi.
- «Backup prima di formattare il PC» → Profilo → Backup (meglio con la password: tornano anche i
  collegamenti dei telefoni) e il file .tmsb fuori dal PC, o una cartella in Impostazioni › Copia dei
  backup; sul PC nuovo → Ripristina → Ripristina tutto.
- «Passare un cliente a un collega» → Profilo → Esporta sul profilo (file .tms, con i suoi esercizi
  personalizzati e i loro video); il collega fa Importa cliente o doppio clic sul file.
- «Aggiungere un esercizio che manca» → Esercizi → ＋ Nuovo.
- «Stampare la scheda da consegnare» → Report → PDF (impostazioni di stampa sopra).
`;

/* testo completo con intestazione di versione (usato dal download e dal tool) */
function guidaAITesto(){
  return '# Training Monitor System (TMS) — documentazione per assistenti AI\n\n'+
    '_Versione app: '+APP_VERSION+' ('+APP_DATE+'). File generato dall\'app (tab Guida) — '+
    'la copia online vive nel repo: docs/guida-ai.md. Caricalo nella chat di un assistente AI '+
    'per farti aiutare a usare il TMS._\n'+GUIDA_AI_CORPO;
}

function scaricaGuidaAI(){
  try{
    const blob=new Blob([guidaAITesto()],{type:'text/markdown;charset=utf-8'});
    const u=URL.createObjectURL(blob); const a=document.createElement('a');
    a.href=u; a.download='TMS-guida-AI-v'+APP_VERSION+'.md';
    document.body.appendChild(a); a.click();
    setTimeout(()=>{ try{URL.revokeObjectURL(u);}catch(e){} a.remove(); },800);
    avviso(t('Scaricato')+' '+a.download+'.\n'+t('Caricalo nella chat di un assistente AI (ChatGPT, Claude, Gemini…) e fagli le tue domande sul TMS.'));
  }catch(e){ avviso(t('Errore nel download:')+' '+e.message); logErrore('guidaAI', e); }
}
