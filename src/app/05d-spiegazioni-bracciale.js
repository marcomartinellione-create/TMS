/* ════════════════ SPIEGAZIONI DEI VALORI DEL BRACCIALE E DEL SUGGERIMENTO DELLA DIETA (28/11/2026) ════════════════
   Marco: «inseriamo dettagli che spiegano, sia nel pc che nel apk, i valori ricevuti dalla fascia, per capire cosa sono e
   come interpretarli» e «inseriamo un suggerimento della dieta, in base a massa o cut rispetto alla quota calorica consumata».
   Stessa forma delle note dei grafici (SPIEG, 05b-spiegazioni.js): si aprono col «?» accanto al riquadro (spiegaBtn).
   I TESTI SONO GLI STESSI DELL'APP DEL TELEFONO (SAL_INFO in app-android/web/index.html, che li mostra col tasto «i»):
   se ne cambi uno, cambia anche l'altro (lo controlla tests/test-app.js). Le soglie citate sono QUELLE DEL CODICE
   (salStato del telefono, recSolito del PC, dsSuggerisci): se cambiano, la nota va aggiornata insieme.
   Fonti controllate sugli articoli (abstract o testo completo) il 28/11/2026. */
const SPIEG_BR={
'br-battito':{t:'Battito e zone del battito',
  dove:'Telefono › Salute e allenamento in corso · Cardio',
  a:`Quante volte il cuore batte in un minuto, misurato in continuo dal bracciale o dalla fascia al petto. Le zone dicono quanto è intenso lo sforzo rispetto al tuo battito massimo.`,
  s:[['Come si misura',`Il bracciale usa un sensore ottico: una luce verde illumina la pelle e il sensore legge le piccole variazioni di sangue a ogni battito. La fascia al petto legge invece il segnale elettrico del cuore ed è più precisa negli sforzi brevi e intensi.`],
   ['Le zone',`Sono fasce del battito massimo: zona 1 dal 50 al 60 % (molto leggera), zona 2 dal 60 al 70 % (leggera), zona 3 dal 70 all’80 % (moderata), zona 4 dall’80 al 90 % (intensa), zona 5 dal 90 % in su (massimale). Se il battito massimo non è nel profilo si stima con <b>208 − 0,7 × età</b> (Tanaka e coll., 2001), che vale per uomini e donne, allenati e sedentari.`],
   ['Come leggerlo',`Nella corsa, in bici e negli sport di resistenza la zona dice che lavoro stai facendo: zone 1–2 il lavoro lungo e facile, zona 3 il ritmo medio, zone 4–5 gli sforzi duri e brevi. Coi pesi il battito sale per lo sforzo e per la spinta dentro al torace più che per il consumo: lì la zona conta meno.`],
   ['Limiti',`Il sensore ottico sbaglia di più quando il polso si muove, si piega o stringe (pesi, piegamenti), col bracciale lento, col freddo e sui tatuaggi. Il battito massimo stimato dall’età è una media: in una singola persona può essere parecchio diverso; se lo misuri con un test, scrivilo nel profilo.`]],
  b:['Tanaka H, Monahan KD, Seals DR (2001). Age-predicted maximal heart rate revisited. <i>J Am Coll Cardiol</i> 37(1):153–156.']},

'br-fc-riposo':{t:'Battito a riposo',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`Il battito più basso e stabile della giornata, calcolato dal bracciale soprattutto durante il sonno. È uno dei segnali più semplici di come stai recuperando.`,
  s:[['Cosa misura',`Quante volte batte il cuore quando il corpo è del tutto a riposo. Scende con l’allenamento di resistenza (il cuore spinge più sangue a ogni battito) e sale con la fatica, il sonno scarso, l’alcol, il caldo, la poca acqua e quando ci si sta ammalando.`],
   ['Come si confronta',`Più del numero conta lo scarto dal tuo solito. Sul telefono il solito è la media dei 14 giorni prima: verde fino a 2 battiti sopra, ocra fino a 5, rosso oltre. Sul PC la fascia verde del grafico è il «suo solito»: la media ± 1,5 deviazioni standard dei 30 giorni prima.`],
   ['Come leggerlo',`Un giorno solo più alto dice poco: il battito a riposo ha un errore tipico di circa il 10 % (Buchheit, 2014). Conta se resta alto per più giorni di fila: spesso è fatica accumulata o un’influenza in arrivo. In uno studio con orologi da polso, il battito a riposo salito rispetto al proprio solito ha segnalato il COVID-19 prima dei sintomi nel 63 % dei casi (Mishra e coll., 2020).`],
   ['Limiti',`Ogni bracciale lo calcola a modo suo dal battito della notte: non è uguale a quello misurato da sdraiati appena svegli. Confronta sempre valori dello stesso bracciale.`]],
  b:['Buchheit M (2014). Monitoring training status with HR measures: do all roads lead to Rome? <i>Front Physiol</i> 5:73.',
     'Mishra T, Wang M, Metwally AA, et al. (2020). Pre-symptomatic detection of COVID-19 from smartwatch data. <i>Nat Biomed Eng</i> 4(12):1208–1220.']},

'br-hrv':{t:'Variabilità del battito (HRV, RMSSD)',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`Quanto cambia il tempo fra un battito e l’altro. Un cuore a riposo non batte come un metronomo: più variabilità di solito vuol dire un sistema nervoso rilassato e un buon recupero.`,
  s:[['Cosa misura',`Il bracciale misura il tempo fra un battito e il successivo. L’RMSSD (in millisecondi) è la radice della media dei quadrati delle differenze fra intervalli vicini: è la misura principale dell’attività del nervo vago, la parte del sistema nervoso che rallenta il cuore e governa il riposo (Shaffer e Ginsberg, 2017).`],
   ['Come si confronta',`Cambia moltissimo da persona a persona e cala con l’età: un numero da solo non dice se stai bene. Si confronta col tuo solito: sul telefono verde da mezza deviazione standard sotto la media dei 14 giorni prima in su, ocra fino a una e mezza sotto, rosso oltre; sul PC la fascia verde del grafico.`],
   ['Come leggerlo',`Sotto il tuo solito per più giorni: fatica, stress, sonno scarso, alcol o malattia. Nel solito o sopra: recupero buono. Guarda l’andamento di una settimana più del singolo giorno (Plews e coll., 2013): da un giorno all’altro l’HRV ha un errore tipico intorno al 12 % (Buchheit, 2014). Negli atleti molto allenati a volte cala anche mentre la forma cresce.`],
   ['Limiti',`Si misura bene solo da fermi, per questo il bracciale la prende di notte. Marche diverse usano finestre e calcoli diversi: i numeri non si confrontano fra un bracciale e l’altro.`]],
  b:['Shaffer F, Ginsberg JP (2017). An overview of heart rate variability metrics and norms. <i>Front Public Health</i> 5:258.',
     'Plews DJ, Laursen PB, Stanley J, Kilding AE, Buchheit M (2013). Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring. <i>Sports Med</i> 43(9):773–781.',
     'Buchheit M (2014). Monitoring training status with HR measures: do all roads lead to Rome? <i>Front Physiol</i> 5:73.']},

'br-spo2':{t:'Ossigeno nel sangue (SpO2)',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`La percentuale di emoglobina del sangue che trasporta ossigeno, misurata dal bracciale durante la notte.`,
  s:[['Come si misura',`Il sensore illumina la pelle con luce rossa e infrarossa: il sangue ricco di ossigeno e quello povero le assorbono in modo diverso, e dal rapporto si ricava la percentuale.`],
   ['Come si confronta',`Qui conta il valore: l’app la colora verde da 95 % in su, ocra fra 92 e 94 %, rossa sotto 92 %. Di notte brevi cali sono normali: conta la media e quanto spesso scende. In montagna scende per tutti.`],
   ['Come leggerlo',`Valori medi bassi per più notti, o cali frequenti insieme a russare e stanchezza di giorno, sono un buon motivo per parlarne col medico.`],
   ['Limiti',`Il bracciale non è un apparecchio medico. Movimento, bracciale lento, mani fredde e tatuaggi falsano la lettura; con la pelle scura i saturimetri tendono a dare valori più alti del vero (Tobin e Jubran, 2022).`]],
  b:['Tobin MJ, Jubran A (2022). Inaccuracy of pulse oximetry in darker-skinned patients is unchanged across 32 years. <i>Eur Respir J</i> 59(6):2200520.']},

'br-pelle':{t:'Temperatura della pelle',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`La temperatura del polso durante la notte. Il numero dipende dalla stanza e dalle coperte: conta di quanto si scosta dal tuo solito.`,
  s:[['Cosa misura',`Un sensore a contatto legge la temperatura della pelle sotto il bracciale. Non è la temperatura del corpo del termometro: è più bassa e segue l’ambiente.`],
   ['Solo nel sonno',`La temperatura della pelle conta solo durante il sonno: di giorno dipende dall’ambiente e da quello che fai. Il valore di un giorno è la media della notte che finisce quel giorno; un giorno senza notte (bracciale tolto o in carica) non ha la temperatura della pelle.`],
   ['Come si confronta',`Il TMS e l’app mostrano lo scarto dal tuo solito. Sul telefono verde entro ±0,5 °C, ocra fino a ±1 °C, rosso oltre; sul PC «nella fascia» o «fuori dal suo solito» (media ± 1,5 deviazioni standard dei 30 giorni prima).`],
   ['Come leggerlo',`Qualche decimo in più per più notti accompagna spesso febbre e malattie, alcol, pasti tardi e, nelle donne, la seconda metà del ciclo mestruale.`],
   ['Limiti',`Cambia con la stanza, le coperte, la posizione del braccio e quanto è stretto il bracciale: guarda l’andamento di più notti, non la singola.`]],
  b:[]},

'br-resp':{t:'Respirazione',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`Quanti respiri fai in un minuto durante il sonno, ricavati dal bracciale dal ritmo del battito.`,
  s:[['Come si misura',`Il respiro fa salire e scendere di poco il battito (si accelera inspirando, rallenta espirando): il bracciale conta i respiri da questa oscillazione, nei momenti di sonno tranquillo.`],
   ['Come si confronta',`Ognuno ha un suo valore molto stabile. Finché non conosce il tuo solito l’app considera nella norma da 10 a 20 respiri al minuto; poi guarda lo scarto dalla media dei 14 giorni prima: verde entro ±1, ocra entro ±2, rosso oltre. Sul PC la fascia del «suo solito».`],
   ['Come leggerlo',`Proprio perché è stabile, se sale di 2 o più respiri sopra il solito per qualche notte merita attenzione: può essere un’infezione in arrivo, febbre o una fatica forte. Negli ospedali la frequenza respiratoria fuori dalla norma è uno dei segnali che anticipano i peggioramenti (Cretikos e coll., 2008).`],
   ['Limiti',`È una stima indiretta e il bracciale la calcola solo nelle fasi tranquille: un singolo valore diverso non vuol dire niente.`]],
  b:['Cretikos MA, Bellomo R, Hillman K, Chen J, Finfer S, Flabouris A (2008). Respiratory rate: the neglected vital sign. <i>Med J Aust</i> 188(11):657–659.']},

'br-stress':{t:'Stress',
  dove:'Corpo › Recupero (PC) · Salute (telefono)',
  a:`Un indice da 0 a 100 che il bracciale calcola dal battito e dalla sua variabilità nei momenti in cui stai fermo: più è alto, più il sistema nervoso è «in allerta».`,
  s:[['Cosa misura',`Sotto pressione, fisica o mentale, prevale la parte del sistema nervoso che accelera: il battito sale e diventa più regolare, la variabilità scende. Il bracciale traduce questo in un numero da 0 a 100 con un calcolo suo.`],
   ['Le fasce',`Quelle del bracciale: rilassato sotto 40, normale da 40 a 59, medio da 60 a 79, alto da 80 in su. Sul telefono il grafico di oggi le mostra a mezz’ore.`],
   ['Come leggerlo',`Serve a vedere i momenti (e i giorni) più tesi, e se dopo un allenamento duro torni a valori bassi. Una media alta per giorni, insieme a HRV bassa e battito a riposo alto, dice che il recupero non sta andando bene.`],
   ['Limiti',`Non distingue lo stress mentale da quello fisico: caffè, digestione, caldo e movimento lo alzano. È un calcolo del bracciale, non una misura medica.`]],
  b:['Shaffer F, Ginsberg JP (2017). An overview of heart rate variability metrics and norms. <i>Front Public Health</i> 5:258.']},

'br-passi':{t:'Passi',
  dove:'Corpo › Recupero (PC) · Salute e widget (telefono)',
  a:`I passi contati dal bracciale minuto per minuto, il totale del giorno e il traguardo giornaliero.`,
  s:[['Come si misura',`Un accelerometro nel bracciale riconosce il movimento ripetuto del braccio quando cammini o corri. I passi di ogni minuto servono anche a stimare le calorie: 100 passi al minuto corrispondono a una camminata moderata, 3 MET (Tudor-Locke e coll., 2019).`],
   ['Valori di riferimento',`In un’analisi di 15 studi su 47.471 adulti il rischio di morte scendeva coi passi fino a 6.000–8.000 al giorno oltre i 60 anni e 8.000–10.000 sotto i 60, poi si stabilizzava (Paluch e coll., 2022). Il traguardo dell’app è 8.000 se non ne scegli un altro: verde raggiunto, ocra dal 70 %, arancio sotto.`],
   ['Come leggerlo',`Guarda la media della settimana più del singolo giorno. Conta anche il ritmo: i minuti a 100 passi al minuto e più sono già attività moderata.`],
   ['Limiti',`Spingere un carrello o un passeggino, andare in bici o portare borse con quel braccio non fa contare i passi; gesticolare a volte li aggiunge.`]],
  b:['Paluch AE, Bajpai S, Bassett DR, et al. (2022). Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts. <i>Lancet Public Health</i> 7(3):e219–e228.',
     'Tudor-Locke C, Aguiar EJ, Han H, et al. (2019). Walking cadence (steps/min) and intensity in 21–40 year olds: CADENCE-adults. <i>Int J Behav Nutr Phys Act</i> 16:8.']},

'br-sonno':{t:'Sonno: durata, fasi e punteggio',
  dove:'Corpo › Recupero (PC) · Salute e widget (telefono)',
  a:`Quanto hai dormito, in quali fasi, e il punteggio da 0 a 100 dato dal bracciale.`,
  s:[['Come si misura',`Il bracciale riconosce il sonno dal movimento e dal battito e divide la notte in sveglio, leggero, profondo e REM. Il punteggio lo calcola il bracciale (durata, fasi, risvegli): il TMS lo mostra com’è.`],
   ['Le fasi',`<b>Leggero</b>: il passaggio fra veglia e sonno, la parte più lunga della notte. <b>Profondo</b> (sonno a onde lente): il più ristoratore per il corpo, soprattutto nella prima parte della notte. <b>REM</b>: il sonno dei sogni, più frequente verso il mattino. Brevi risvegli sono normali. Con l’età il sonno profondo e il REM diminuiscono e il leggero aumenta (Ohayon e coll., 2004).`],
   ['Valori di riferimento',`La National Sleep Foundation consiglia 7–9 ore agli adulti fino ai 64 anni e 7–8 ore dopo i 65 (Hirshkowitz e coll., 2015). Il punteggio sul telefono è verde da 80, ocra da 60 a 79, rosso sotto 60.`],
   ['Limiti',`I bracciali riconoscono bene quando dormi, meno bene quando sei sveglio a letto, e le fasi sono la parte meno affidabile (Chinoy e coll., 2021): fidati più della durata e dell’andamento che dei minuti di una singola fase.`]],
  b:['Hirshkowitz M, Whiton K, Albert SM, et al. (2015). National Sleep Foundation’s sleep time duration recommendations: methodology and results summary. <i>Sleep Health</i> 1(1):40–43.',
     'Ohayon MM, Carskadon MA, Guilleminault C, Vitiello MV (2004). Meta-analysis of quantitative sleep parameters from childhood to old age in healthy individuals. <i>Sleep</i> 27(7):1255–1273.',
     'Chinoy ED, Cuellar JA, Huwa KE, et al. (2021). Performance of seven consumer sleep-tracking devices compared with polysomnography. <i>Sleep</i> 44(5):zsaa291.']},

'br-calorie':{t:'Calorie bruciate (stima)',
  dove:'Corpo › Recupero (PC) · Salute e widget (telefono)',
  a:`Quante calorie consumi in un giorno, stimate minuto per minuto da sonno, passi, battito, sedute registrate e misure del corpo.`,
  s:[['Le quattro parti',`<b>Metabolismo a riposo</b>: quello che il corpo consuma per vivere (Cunningham dalla massa magra, se no Mifflin-St Jeor). <b>Vita quotidiana</b>: stare svegli, seduti, in piedi (1,4 volte il metabolismo da svegli, 1,0 dormendo: FAO/WHO/UNU 2004). <b>Movimento</b>: passi, battito oltre l’attività moderata e sedute. <b>Digestione</b>: l’energia che serve a digerire e assorbire il cibo.`],
   ['La digestione',`Digerire costa energia: il 20–30 % delle calorie delle proteine, il 5–10 % dei carboidrati, lo 0–3 % dei grassi; con un’alimentazione mista circa il 10 % di quello che si mangia in un giorno, e a peso stabile il 10 % di quello che si consuma (Westerterp, 2004). Nei giorni in cui la dieta è nota (un periodo alimentare che copre quel giorno: il PC manda i periodi anche al telefono) e non è segnata «non seguita», il TMS la calcola dai macronutrienti del piano coi valori centrali: <b>proteine 25 %, carboidrati 7,5 %, grassi 1,5 %</b>; per oggi conta la parte del giorno già passata. Esempio: 150 g di proteine, 250 g di carboidrati e 70 g di grassi fanno 150 + 75 + 9 = 234 kcal. Negli altri giorni la conta come il 10 % del totale: in cut così la sovrastima un po’, in massa la sottostima un po’.`],
   ['Il livello di attività',`Il totale diviso il metabolismo a riposo. Con la digestione al 10 % una giornata tutta da seduti fa circa 1,4, l’inizio della fascia «sedentaria» della FAO (da 1,40 a 1,69). Sul PC si può usare nel profilo col tasto «Usa».`],
   ['Limiti',`È una stima: anche i dispositivi migliori sbagliano molto sulle calorie (O’Driscoll e coll., 2020). Il controllo vero è il peso: se mangi come suggerito e dopo due o tre settimane il peso non va come previsto, la stima va corretta.`]],
  b:['Westerterp KR (2004). Diet induced thermogenesis. <i>Nutr Metab (Lond)</i> 1(1):5.',
     'FAO/WHO/UNU (2004). <i>Human energy requirements</i>. Report of a Joint FAO/WHO/UNU Expert Consultation. FAO Food and Nutrition Technical Report Series 1. Roma: FAO.',
     'O’Driscoll R, Turicchi J, Beaulieu K, et al. (2020). How well do activity monitors estimate energy expenditure? A systematic review and meta-analysis of the validity of current technologies. <i>Br J Sports Med</i> 54(6):332–340.']},

'dieta-suggerita':{t:'Suggerimento della dieta per la fase',
  dove:'Alimentazione (PC) · Salute (telefono)',
  a:`Quante calorie mangiare per la fase scelta (cut, mantenimento, massa), partendo da quelle che bruci davvero secondo il bracciale; con proteine e grassi consigliati.`,
  s:[['Da dove parte',`Dalla media delle calorie bruciate (la stima del bracciale) nei giorni interi col bracciale portato almeno l’80 % del tempo, fra gli ultimi 14; ne servono almeno 4. Senza, dal fabbisogno del profilo: metabolismo basale × livello di attività del tab Corpo.`],
   ['Cut',`Per perdere lo 0,5–1 % del peso a settimana (Helms e coll., 2014). Il suggerimento sta allo 0,7 %: in atleti che si allenavano coi pesi a quel ritmo la massa magra è cresciuta, all’1,4 % no (Garthe e coll., 2011). Deficit al giorno = peso × ritmo × energia per kg ÷ 7. L’energia di un kg perso viene dal modello di Hall (2008), con la massa grassa di adesso: più grasso si ha, più il kg perso è grasso e più vale (con 10 kg di grasso circa 5.550 kcal, con 20 circa 6.830, con 40 circa 7.870; il calcolo è spiegato nella nota del consumo dal peso). Senza la massa grassa si usano 7.700 kcal per kg. Accanto al ritmo il riquadro dice quante kcal per kg ha usato. Proteine 2,3–3,1 g per kg di massa magra (senza la massa grassa 1,6–2,2 g per kg di peso), grassi il 15–30 % delle calorie, il resto carboidrati.`],
   ['Massa',`+10–20 % sopra il consumo per chi è principiante o intermedio, per prendere lo 0,25–0,5 % del peso a settimana; +5–10 % per chi è avanzato, circa lo 0,25 % (Iraki e coll., 2019). Il suggerimento sta al centro. Proteine 1,6–2,2 g/kg, grassi 0,5–1,5 g/kg, il resto carboidrati (almeno 3–5 g/kg). L’esperienza è quella del profilo.`],
   ['Mantenimento',`Il consumo stesso. Proteine 1,6–2,2 g/kg (oltre circa 1,6 g/kg non si guadagna altra massa magra: Morton e coll., 2018), grassi 0,5–1,5 g/kg.`],
   ['Esempio svolto',`80 kg col 15 % di grasso (12 kg), consumo medio 2.640 kcal, cut. Un kg perso vale circa 5.880 kcal. Deficit al centro = 80 × 0,007 × 5.880 ÷ 7 = 470 kcal: <b>circa 2.170 kcal al giorno</b>, da 1.970 (1 % a settimana) a 2.300 (0,5 %), cioè da −0,4 a −0,8 kg a settimana. Senza la massa grassa, con 7.700 kcal per kg: circa 2.020 (da 1.760 a 2.200).`],
   ['Limiti',`L’energia per kg è quella del peso perso all’inizio, e il modello di Hall descrive la persona media (allenamento coi pesi e molte proteine possono cambiare quanto del peso perso è massa magra). Col calo il corpo consuma meno: la perdita rallenta, e il peso risponde a un cambio di calorie in tempi lunghi (Hall e coll., 2011). È un punto di partenza: si controlla il peso dopo 2–3 settimane e si corregge. Se il suggerimento scende sotto il metabolismo a riposo il TMS lo dice: meglio un ritmo più lento.`]],
  b:['Helms ER, Aragon AA, Fitschen PJ (2014). Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. <i>J Int Soc Sports Nutr</i> 11:20.',
     'Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J (2011). Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes. <i>Int J Sport Nutr Exerc Metab</i> 21(2):97–104.',
     'Iraki J, Fitschen P, Espinar S, Helms E (2019). Nutrition recommendations for bodybuilders in the off-season: a narrative review. <i>Sports</i> 7(7):154.',
     'Morton RW, Murphy KT, McKellar SR, et al. (2018). A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. <i>Br J Sports Med</i> 52(6):376–384.',
     'Hall KD (2008). What is the required energy deficit per unit weight loss? <i>Int J Obes</i> 32(3):573–576.',
     'Hall KD, Sacks G, Chandramohan D, et al. (2011). Quantification of the effect of energy imbalance on bodyweight. <i>Lancet</i> 378(9793):826–837.']},

/* C17 (02/12/2026, valori da confermare con Marco): bisogno e debito di sonno (09i-sonno-bisogno.js; telefono sonBisogno/
   sonDebito). Fonti controllate in rete il 02/12/2026 (abstract); le fasce NSF per età controllate lo stesso giorno sul rapporto finale. */
'br-sonno-bisogno':{t:'Bisogno e debito di sonno',
  dove:'Corpo › Recupero, riquadro «Ultima notte» e grafico «Sonno per fase» (PC) · Salute › Ultimo riposo (telefono)',
  a:`Quante ore di sonno servono a notte (il bisogno) e quante ne sono mancate negli ultimi 7 giorni rispetto a quel bisogno (il debito). Il debito si accumula notte dopo notte; una notte più lunga lo ripaga in parte.`,
  s:[['Il bisogno',`Di serie viene dalle raccomandazioni per età della National Sleep Foundation (Hirshkowitz e coll., 2015), al centro della fascia consigliata: <b>10 h</b> fino a 13 anni (fascia 9–11), <b>9 h</b> da 14 a 17 (8–10), <b>8 h</b> da 18 a 64 (7–9), <b>7 h 30</b> dai 65 anni (7–8). Senza data di nascita vale quello degli adulti. Il coach può scrivere un bisogno personale in Profilo › Modifica parametri (da 4 a 12 ore): allora vale quello, ed è l’unico dato che si salva.`],
   ['Il debito',`Per ognuna delle notti dei 7 giorni fino all’ultima arrivata, la differenza fra il bisogno e il sonno dormito (le fasi profondo, leggero e REM, come «Dormito»): <div class="spf">debito = Σ (bisogno − dormito)</div> Le notti sopra il bisogno tolgono debito; se il totale va sotto zero è «nessun debito». Le notti senza dati non contano (fra parentesi quante sono state contate, se meno di 7); i sonnellini nemmeno.`],
   ['Esempio svolto',`Bisogno 8 h. Ultimi 7 giorni: 6 h 30, 7 h, 7 h 15, 8 h 30, 6 h 45, 7 h 30, 7 h. Differenze: 1 h 30 + 1 h + 45 min − 30 min + 1 h 15 + 30 min + 1 h = <b>5 h 30</b> di debito.`],
   ['Come leggerlo',`Restare per due settimane a 6 ore a notte ha peggiorato l’attenzione quanto una o due notti in bianco, e chi lo faceva non se ne accorgeva (Van Dongen e coll., 2003). Un debito che resta alto settimana dopo settimana conta più di una notte corta. Per gli adulti il consenso degli esperti è di almeno 7 ore a notte con regolarità (Watson e coll., 2015). La linea verde fitta nel grafico «Sonno per fase» è il bisogno.`],
   ['Limiti',`Il bisogno vero cambia da persona a persona (genetica, allenamento, malattia): quello per età è una media, per questo il coach può scriverne uno personale. Il sonno dormito è quello del bracciale, che riconosce bene quando dormi e meno bene quando sei sveglio a letto (Chinoy e coll., 2021). Bisogno di serie, dormito e debito si ricalcolano ogni volta.`]],
  b:['Hirshkowitz M, Whiton K, Albert SM, et al. (2015). National Sleep Foundation’s sleep time duration recommendations: methodology and results summary. <i>Sleep Health</i> 1(1):40–43.',
     'Hirshkowitz M, Whiton K, Albert SM, et al. (2015). National Sleep Foundation’s updated sleep duration recommendations: final report. <i>Sleep Health</i> 1(4):233–243.',
     'Watson NF, Badr MS, Belenky G, et al. (2015). Recommended amount of sleep for a healthy adult: a joint consensus statement of the American Academy of Sleep Medicine and Sleep Research Society. <i>Sleep</i> 38(6):843–844.',
     'Van Dongen HPA, Maislin G, Mullington JM, Dinges DF (2003). The cumulative cost of additional wakefulness: dose-response effects on neurobehavioral functions and sleep physiology from chronic sleep restriction and total sleep deprivation. <i>Sleep</i> 26(2):117–126.',
     'Chinoy ED, Cuellar JA, Huwa KE, et al. (2021). Performance of seven consumer sleep-tracking devices compared with polysomnography. <i>Sleep</i> 44(5):zsaa291.']},

/* C14 (02/12/2026, valori da confermare con Marco): avviso di possibile malattia (09j-malattia.js; telefono malSegnale). Fonti
   controllate in rete il 02/12/2026 (abstract; non i testi completi). */
'br-malattia':{t:'Avviso di possibile malattia',
  dove:'Corpo › Recupero, in cima, e semaforo del Profilo (PC) · Salute, in cima, e menu (telefono)',
  a:`Un avviso che compare quando più valori del bracciale escono dal solito del cliente tutti insieme, nella direzione che spesso accompagna l’inizio di un’influenza o di un’altra infezione: battito a riposo, temperatura della pelle e respirazione più alti, HRV più bassa. Non è una diagnosi: dice solo che conviene chiedere al cliente come sta.`,
  s:[['Quando compare',`Si guardano l’ultimo giorno con dati e quello prima. Ogni valore disponibile deve uscire dal <b>suo solito</b> (media ± 1,5 deviazioni standard dei 30 giorni prima, almeno 7 valori, come nel resto del Recupero) nella direzione giusta, in almeno uno dei due giorni: <b>battito a riposo sopra</b>, <b>temperatura della pelle sopra</b>, <b>respirazione sopra</b>, <b>HRV sotto</b>. La temperatura della pelle conta solo durante il sonno: di giorno dipende dall’ambiente e da quello che fai, quindi un giorno senza la notte non ha la pelle (e non entra nemmeno nel suo solito). Se un valore manca (il bracciale non l’ha mandato o mancano 7 giorni di storia) si usano gli altri e l’avviso lo dice; con meno di due valori non dice niente. Si vede solo se l’ultimo dato è di oggi, di ieri o dell’altro ieri.`],
   ['Perché questi segnali',`Con un’infezione il battito a riposo e la respirazione tendono a salire e l’HRV a scendere (Natarajan e coll., 2020). Con orologi da polso il battito a riposo salito rispetto al proprio solito ha segnalato il COVID-19 prima dei sintomi nel 63 % dei casi (Mishra e coll., 2020) e ha migliorato la sorveglianza dell’influenza (Radin e coll., 2020); la respirazione nel sonno è salita, in una parte dei casi, già prima dei sintomi (Miller e coll., 2020); la temperatura della pelle misurata in continuo sale con la febbre (Smarr e coll., 2020). Insieme sbagliano meno di uno da solo.`],
   ['Esempio svolto',`Solito del battito a riposo 54 bpm con deviazione standard 3 (fascia 49,5–58,5), della pelle 33,6 °C con 0,3 (33,15–34,05), della respirazione 14,5 con 0,8 (13,3–15,7), dell’HRV 55 ms con 8 (43–67). Ieri 60 bpm e pelle 34,2 °C; oggi respirazione 16,4 e HRV 38 ms: tutti e quattro fuori, nella direzione giusta, in due giorni di fila → «Possibile inizio di malattia».`],
   ['Come leggerlo',`È un invito a chiedere: come ti senti, hai dormito? Alcol, caldo, un viaggio o un allenamento molto duro possono dare lo stesso quadro. Se il cliente sta male o ha la febbre, meglio il riposo e, se serve, il medico. Il TMS non manda notifiche: l’avviso si vede aprendo il Recupero, il Profilo o la Salute del telefono.`],
   ['Limiti',`Non è un dispositivo medico e non fa diagnosi. Le soglie sono una scelta del TMS, da confermare: l’avviso può mancare durante una malattia e comparire senza. La respirazione il bracciale la misura solo nel sonno. I valori vanno confrontati solo con quelli dello stesso bracciale.`]],
  b:['Natarajan A, Su HW, Heneghan C (2020). Assessment of physiological signs associated with COVID-19 measured using wearable devices. <i>npj Digit Med</i>, doi:10.1038/s41746-020-00363-7.',
     'Mishra T, Wang M, Metwally AA, et al. (2020). Pre-symptomatic detection of COVID-19 from smartwatch data. <i>Nat Biomed Eng</i> 4(12):1208–1220.',
     'Radin JM, Wineinger NE, Topol EJ, Steinhubl SR (2020). Harnessing wearable device data to improve state-level real-time surveillance of influenza-like illness in the USA: a population-based study. <i>Lancet Digit Health</i> 2(2):e85–e93.',
     'Miller DJ, Capodilupo JV, Lastella M, et al. (2020). Analyzing changes in respiratory rate to predict the risk of COVID-19 infection. <i>PLoS One</i> 15(12):e0243693.',
     'Smarr BL, Aschbacher K, Fisher SM, et al. (2020). Feasibility of continuous fever monitoring using wearable devices. <i>Sci Rep</i> 10:21640.']},

/* E21 (02/12/2026, valori da confermare con Marco): consumo reale dal peso e dalla dieta (09k-consumo-peso.js; telefono cpConsumo).
   Fonti controllate in rete il 02/12/2026 (abstract). */
'consumo-dal-peso':{t:'Consumo reale dal peso e dalla dieta',
  dove:'Alimentazione, riquadro «Suggerimento per la fase» (PC) · Salute, suggerimento della dieta (telefono)',
  a:`Quante calorie consuma davvero il cliente, ricavate dal bilancio fra quello che mangia (la dieta del piano, nei giorni in cui l’ha segnata «seguita») e quanto cambia il suo peso. È un controllo della stima del bracciale e del fabbisogno del profilo: se il peso non va come previsto, è questo il consumo vero.`,
  s:[['Il calcolo',`Bilancio dell’energia: quello che si consuma è quello che si mangia meno quello che il corpo mette da parte (o più quello che prende dalle sue riserve). <div class="spf">consumo = kcal del piano − ritmo del peso ÷ 7 × energia per kg</div> Le kcal del piano sono la media del piano del periodo alimentare nei giorni segnati «seguita»; il ritmo è quello della tendenza del peso (kg a settimana, la riga sotto il grafico Peso); l’energia per kg è quella di un kg di peso cambiato, qui sotto.`],
   ['Energia per kg',`Un kg di peso perso o preso non è tutto grasso: una parte è massa magra, che è soprattutto acqua e vale molto meno. Il modello di Hall (2008) dà al grasso 39,5 MJ per kg (circa 9.440 kcal) e alla massa magra 7,6 MJ per kg (circa 1.820 kcal: proteine con 1,6 g d’acqua per grammo); la quota di massa magra viene dall’equazione di Forbes rivista da Hall (2007) e dipende da quanto grasso si ha: più grasso, più il peso che cambia è grasso. <div class="spf">magra ÷ Δpeso = 1 − (Gf − Gi) ÷ Δpeso, con Gf = 10,4 × W(Gi ÷ 10,4 × exp((Gi + Δpeso) ÷ 10,4))</div> Gi e Gf sono la massa grassa all’inizio e alla fine (kg), W la funzione W di Lambert, 10,4 la costante di Forbes. La massa grassa è quella dell’ultima pesata (peso × grasso %; se la bilancia non l’ha misurata, quella del profilo) e il tratto è quello dei 28 giorni. Con poco cambio di peso: circa 5.550 kcal per kg con 10 kg di grasso, 6.830 con 20, 7.480 con 30, 7.870 con 40. Per esempio 25 kg persi partendo da 20 kg di grasso valgono 24,7 MJ per kg (circa 5.910 kcal), come nell’articolo. Senza la massa grassa si usano 7.700 kcal per kg (la vecchia regola delle 3.500 kcal per libbra, che vale per chi ha molto grasso): la riga lo dice.`],
   ['Da quali giorni',`I 28 giorni fino all’ultima pesata, gli stessi del ritmo. Servono la dieta segnata «seguita», con un periodo alimentare che copre quel giorno, in <b>almeno l’80 % dei giorni</b> (23 su 28), e il ritmo del peso (3 pesate in almeno 14 giorni, l’ultima negli ultimi 28). Se manca qualcosa la riga dice cosa. I giorni «non seguita» e quelli non segnati non contano: per quelli non si sa cosa si è mangiato.`],
   ['Quale consumo usare',`Sul PC il coach sceglie se il suggerimento parte dal consumo stimato (bracciale o profilo) o da questo; la scelta vale finché l’app resta aperta e non si salva. Sul telefono la riga si legge e basta.`],
   ['Esempio svolto',`Piano da 2.200 kcal seguito 25 giorni su 28, peso che scende di 0,4 kg a settimana; all’ultima pesata 80 kg col 20 % di grasso (16 kg). In 28 giorni il peso è sceso di 1,6 kg: da 16 kg di grasso l’energia è circa 6.490 kcal per kg. 2.200 − (−0,4 ÷ 7 × 6.490) = 2.200 + 371 = <b>2.570 kcal</b> al giorno (con 7.700 kcal per kg sarebbero 2.640).`],
   ['Come leggerlo',`Se è molto diverso dal consumo stimato, la stima del bracciale o il livello di attività del profilo vanno corretti: il peso è il controllo vero. Funziona tanto meglio quanto più il cliente segue davvero il piano nei giorni che segna.`],
   ['Limiti',`Presume che nei giorni «seguita» il cliente abbia mangiato esattamente il piano (per ora non si segna cosa si mangia). Il modello di Hall descrive la persona media: allenamento coi pesi e molte proteine possono cambiare la quota di massa magra (Hall, 2008), e la massa grassa della bilancia ha il suo margine d’errore. Nelle prime settimane di una dieta nuova si perdono anche acqua e glicogeno (Hall e coll., 2011): su quelle settimane il numero è meno affidabile. Niente si salva: si ricalcola a ogni vista.`]],
  b:['Forbes GB (1987). Lean body mass–body fat interrelationships in humans. <i>Nutr Rev</i> 45:225–231.',
     'Hall KD (2007). Body fat and fat-free mass inter-relationships: Forbes’s theory revisited. <i>Br J Nutr</i> 97:1059–1063.',
     'Hall KD (2008). What is the required energy deficit per unit weight loss? <i>Int J Obes</i> 32(3):573–576.',
     'Hall KD, Sacks G, Chandramohan D, et al. (2011). Quantification of the effect of energy imbalance on bodyweight. <i>Lancet</i> 378(9793):826–837.',
     'Walker J (1991). <i>The Hacker’s Diet: how to lose weight and hair through stress and poor nutrition</i>. Fourmilab (edizione in rete: fourmilab.ch/hackdiet).']},

/* E23 (02/12/2026, valori da confermare con Marco): tendenza del peso, ritmo e data prevista (09h-peso-tendenza.js; telefono
   pesTendenza/pesRitmo). Fonti controllate in rete il 02/12/2026 (pagine del libro di Walker, abstract degli articoli). */
'peso-tendenza':{t:'Tendenza del peso, ritmo e data prevista',
  dove:'Corpo › Misure, grafico Peso (PC) · Bilancia › Andamento del peso (telefono)',
  a:`Il peso di un giorno balla di uno o due chili per acqua, sale, cibo ancora da digerire e glicogeno. La tendenza è una linea smussata che segue il peso vero sotto queste oscillazioni; da lei vengono il ritmo (quanti kg a settimana) e, se il coach ha scritto un peso obiettivo, la data in cui ci si arriverebbe a questo ritmo.`,
  s:[['Da quali pesate',`Una pesata al giorno: quella che conta nella media della settimana (la prima, o la prima con la composizione). Nelle settimane senza pesate della bilancia conta la misura scritta a mano nello Storico misure, messa a metà della settimana (il giovedì), perché il giorno vero non è segnato. Il telefono usa le stesse pesate del PC (arrivano con la scheda) più quelle appena fatte, non ancora arrivate al PC: così i due danno gli stessi numeri.`],
   ['La tendenza',`Ogni giorno la tendenza fa il <b>10 %</b> della strada verso il peso del giorno (media mobile esponenziale, come nel metodo di Walker): <div class="spf">T = T<sub>prima</sub> + (1 − 0,9<sup>g</sup>) × (peso − T<sub>prima</sub>)</div> dove g sono i giorni dalla pesata prima: con una pesata al giorno il 10 %, con una a settimana il 52 %. Una pesata isolata sposta poco la linea, un cambio vero la sposta giorno dopo giorno. Si parte dalla prima pesata.`],
   ['Il ritmo',`La pendenza della retta più vicina (minimi quadrati) ai valori della tendenza degli ultimi <b>28 giorni</b>, in kg a settimana. Servono almeno <b>3 pesate distese su almeno 14 giorni</b>, e l’ultima pesata non più vecchia di 28 giorni. Sotto 0,05 kg a settimana il peso è «stabile».`],
   ['La data prevista',`Dall’ultimo valore della tendenza al <b>peso obiettivo</b>, al ritmo di adesso: <div class="spf">giorni = (obiettivo − tendenza) ÷ (ritmo ÷ 7)</div> Si scrive solo se il ritmo va verso l’obiettivo e ci si arriva entro un anno; entro 0,3 kg l’obiettivo è «raggiunto». Il peso obiettivo lo scrive il coach in Profilo › Modifica parametri e va al telefono con la scheda.`],
   ['Esempio svolto',`Tendenza 80,0 kg, scesa di 1,6 kg nelle ultime quattro settimane: ritmo −0,4 kg a settimana (−0,057 kg al giorno). Obiettivo 78 kg: (78 − 80) ÷ (−0,057) = 35 giorni, cioè <b>cinque settimane</b> dopo l’ultima pesata.`],
   ['Come leggerlo',`Guarda la linea tratteggiata più dei singoli punti. In definizione un ritmo fra lo 0,5 e l’1 % del peso a settimana aiuta a tenere la massa magra (Helms e coll., 2014); in massa di solito si resta sotto lo 0,5 %.`],
   ['Limiti',`La data è una proiezione a ritmo costante: col calo di peso il corpo consuma meno e il ritmo rallenta (Hall e coll., 2011), quindi di solito ci si arriva un po’ dopo. La tendenza segue il peso con qualche giorno di ritardo, soprattutto nelle prime settimane. Con poche pesate (per esempio una a settimana) il ritmo è meno preciso. Niente di questo si salva: si ricalcola ogni volta.`]],
  b:['Walker J (1991). <i>The Hacker’s Diet: how to lose weight and hair through stress and poor nutrition</i>. Fourmilab (edizione in rete: fourmilab.ch/hackdiet).',
     'Hall KD, Sacks G, Chandramohan D, et al. (2011). Quantification of the effect of energy imbalance on bodyweight. <i>Lancet</i> 378(9793):826–837.',
     'Helms ER, Aragon AA, Fitschen PJ (2014). Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. <i>J Int Soc Sports Nutr</i> 11:20.']},

/* C20 (02/12/2026, valori da confermare con Marco): VO2max, VDOT, andature e previsioni di gara (06i-forma-cardio.js; telefono
   andProva/andAndature). Le percentuali delle andature riproducono le tabelle del libro di Daniels (VDOT 50: soglia 4:15 e
   intervalli 3:55 al km; 5 km 19:57, 10 km 41:21, maratona 3:10:49). */
'cardio-forma':{t:'VO2max, VDOT, andature e previsioni di gara',
  dove:'Cardio › Forma e andature (PC) · Cardio, corsa › Le tue andature (telefono)',
  a:`Da una gara o da un test corso a tutta si stima quanto ossigeno il corpo riesce a usare al massimo (VO2max) e, col metodo di Jack Daniels, a che passo fare le corse facili, il ritmo maratona, la soglia, gli intervalli e le ripetute, e in quanto tempo si correrebbero oggi 5 km, 10 km, la mezza e la maratona.`,
  s:[['Da quale prova',`Conta la prova <b>più recente</b> scritta dal coach in Cardio › Forma e andature › Test e gare: una <b>gara</b> o una prova a tempo corsa a tutta, da 1,5 km alla maratona, oppure il <b>test di Cooper</b> (quanti metri si corrono in 12 minuti). Si salvano solo data, distanza e tempo: tutto il resto si ricalcola ogni volta. Una prova di più di 4 mesi fa dà andature meno giuste, e il riquadro lo dice. Il telefono vede le andature solo se il coach le accende in Profilo › Modifica parametri.`],
   ['VDOT (Daniels e Gilbert)',`Con la velocità della gara v (metri al minuto) e la sua durata t (minuti):
     <div class="spf">VO2(v) = −4,60 + 0,182258·v + 0,000104·v²<span class="spn">(1)</span></div>
     <div class="spf">%max(t) = 0,8 + 0,1894393·e<sup>−0,012778·t</sup> + 0,2989558·e<sup>−0,1932605·t</sup><span class="spn">(2)</span></div>
     <div class="spf">VDOT = VO2(v) ÷ %max(t) &nbsp;[ml/kg/min]<span class="spn">(3)</span></div>
     La (1) è quanto ossigeno costa correre a quella velocità, la (2) quale parte del massimo si regge per quel tempo. Il VDOT è il VO2max «che si vede nelle gare»: si usa come VO2max stimato. Vale fra 3,5 e 300 minuti.`],
   ['Test di Cooper',`<div class="spf">VO2max = (metri in 12 minuti − 504,9) ÷ 44,73<span class="spn">(4)</span></div>
     Le andature invece vengono dal VDOT degli stessi 12 minuti, come se fossero una gara: i due numeri di solito sono diversi (la (4) viene da un confronto con le misure in laboratorio, il VDOT dalle gare), e il riquadro li mostra tutti e due. Esempio: 2800 m → VO2max 51,3 (Cooper), VDOT 43,9.`],
   ['Le andature',`Si cerca la velocità a cui la (1) dà una certa parte del VDOT, e da lì il passo al chilometro:
     <b>E facile</b> 59–74 % (riscaldamento, corse lunghe, recupero: la maggior parte dei chilometri); <b>M maratona</b> il passo della maratona prevista; <b>T soglia</b> 88 % (circa il passo che si regge un’ora: prove da 20 minuti o frazioni da 5–10 minuti); <b>I intervalli</b> 97,5 % (frazioni da 3–5 minuti); <b>R ripetute</b> 105 % (tratti brevi e veloci, circa il passo del miglio).`],
   ['Previsioni di gara',`Per ogni distanza si cerca il tempo t per cui la (3) dà lo stesso VDOT della prova (bisezione). Accanto a ogni tempo c’è il passo medio al chilometro.`],
   ['Esempio svolto',`10 km in 41:20 → v = 241,9 m/min, t = 41,3 min: VO2 = 44,3, %max = 0,887, <b>VDOT 50,0</b>. Andature: facile 4:54–5:52, maratona 4:31, soglia 4:15, intervalli 3:55, ripetute 3:41 al km. Previsioni: 5 km 19:56, mezza 1:31:32, maratona 3:10:42.`],
   ['Come leggerlo',`Le andature dicono a che passo fare ogni tipo di seduta perché faccia l’effetto voluto: più veloce non è meglio. Le previsioni valgono se ci si è allenati per quella distanza: per mezza e maratona servono i chilometri. Dopo qualche settimana di allenamento una prova nuova aggiorna tutto.`],
   ['Limiti',`Le formule vengono da corridori allenati: per chi corre da poco le previsioni sulle distanze lunghe sono ottimiste. Caldo, salite, vento e fondo cambiano i tempi; una prova non corsa a tutta dà un VDOT più basso del vero. Il test di Cooper viene da 115 militari dell’aviazione americana: per altri gruppi l’errore può essere più grande. Vale solo per la corsa. Niente di questo si salva: si ricalcola a ogni vista.`]],
  b:['Daniels J, Gilbert J (1979). <i>Oxygen Power: Performance Tables for Distance Runners</i>. Tempe (AZ): edizione degli autori.',
     'Daniels J (2013). <i>Daniels’ Running Formula</i>, 3ª ed. Champaign: Human Kinetics.',
     'Cooper KH (1968). A means of assessing maximal oxygen intake: correlation between field and treadmill testing. <i>JAMA</i> 203(3):201–204.']},
};
