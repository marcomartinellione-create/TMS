/* ════ 🎁 KIT DI BENVENUTO, CONDIZIONI D'USO E CONSENSO (06/12/2026) ════
   Marco, 06/12/2026, sulle opinioni dell'app (Doc/coordinamento/OPINIONI_APP_2026-12-06.md, problema 1): il TMS va anche
   ad altri personal; scelta la soluzione B, con questa precisazione: «se io do il TMS a un personal poi è lui il
   responsabile dei dati dei nuovi clienti e di notificarli, quindi ha un documento a parte dove si prende la
   responsabilità di informare i suoi nuovi clienti».
   Tre pezzi:
   · CONDIZIONI D'USO del TMS, fra l'autore del programma e il personal: si accettano al primo avvio (CONDIZIONI ALL'AVVIO,
     più sotto: senza, il TMS non si usa), di nuovo prima di creare l'hub o di attivarsi
     (o dopo, da Impostazioni › Telefono collegato) e si salvano data e versione nello stato del collegamento
     (personal.condizioni = {versione, data}). Il personal è il TITOLARE dei dati dei suoi clienti e li informa lui.
     Versione 2 (06/12/2026, soluzione B, 15f-hub.js): l'hub sta sull'account Cloudflare del personal, Cloudflare è il SUO
     fornitore e l'autore non tratta i dati di nessuno (nella versione 1 il gestore dell'hub era responsabile, art. 28).
   · KIT DI BENVENUTO di un cliente collegato: un PDF A4 di cinque pagine (come si installa l'app su Android e iPhone, col
     QR della pagina fissa del sito docs/APP/; QR e codice del cliente; informativa e consenso come testo base col nome del
     personal; domande prima di cominciare; storia e obiettivi). I dati del personal stanno in localStorage 'tms-titolare'
     (nei backup, con le altre impostazioni).
   · CONSENSO nel profilo: il giorno in cui il cliente ha firmato e la versione del testo (dati_utente.consenso =
     {data, versione}, oppure {mio:true} per il profilo del personal). Dati SCRITTI: rispettano la regola dei dati grezzi.
     Nel semaforo del Profilo «consenso privacy mancante» per i profili collegati senza: un promemoria per il personal.
   · FOGLIO DEL CONSENSO in Profilo › Modifica parametri › Privacy (06/12/2026, Marco: «un download del consenso privacy ed un
     upload di quello firmato in modo che io ci possa accedere direttamente e che venga salvato nel bk»): si scarica il
     foglio da firmare (informativa e consenso, 2 pagine) e si carica quello firmato (PDF o foto), che resta nella cartella
     del profilo così com'è, in documenti/ (nei backup e nel cliente esportato: PK_GREZZI), e si apre col programma del PC.
   I testi sono una base da far controllare a un consulente privacy: se cambiano, si alza la loro versione. */

const COND_VERSIONE=2, COND_DATA='2026-12-06';   /* condizioni d'uso per i personal (2: un hub per ogni personal) */
const KIT_VERSIONE=3, KIT_DATA='2026-12-07';     /* informativa e consenso del kit (2: l'hub è del personal; 3: il report del cliente) */
/* la pagina fissa del sito che scarica l'ultimo APK (Android) o apre la web app (iPhone, docs/APP/web/): docs/APP/index.html.
   Nel QR va in MAIUSCOLO (il codificatore di 15d-qr.js è alfanumerico): host e schema non distinguono, il percorso è già maiuscolo */
const KIT_APP_URL='https://marcomartinellione-create.github.io/TMS/APP/';
const KIT_TITOLARE_KEY='tms-titolare';
/* l'autore del programma (le condizioni lo nominano): da completare con nome e contatto di Marco; vuoto = «chi ti ha dato il TMS» */
const AUTORE_TMS={nome:'', contatto:''};

function kitL(l){ return (l||LANG)==='en'? 'en' : 'it'; }
function kitData(iso, L){ if(!iso) return ''; const d=new Date(String(iso).length===10? iso+'T12:00:00' : iso); return isNaN(d)? String(iso) : d.toLocaleDateString(kitL(L)==='en'?'en-GB':'it-IT'); }
function kitSost(s, o){ return String(s).replace(/\{(\w+)\}/g, (m,k)=> (o && o[k]!=null)? o[k] : m); }

/* ── i dati del personal (titolare del trattamento), su questo PC. Dal 07/12/2026 stanno nel tuo profilo
      (15i-profilo-coach.js, DOC.coach.titolare, in coach.json); l'impostazione tms-titolare di prima ci passa da sola.
      Senza un nome scritto a parte vale quello dell'attività o della persona, e quel nome di ripiego non si salva ── */
function kitTitolare(){
  const ti=coach().titolare;
  return {nome:ti.nome||coachNomeTitolare(), piva:ti.piva, indirizzo:ti.indirizzo, email:ti.email, telefono:ti.telefono, conservazione:ti.conservazione};
}
function kitSalvaTitolare(o){
  const s=v=>String(v==null?'':v).trim().slice(0,200), d={nome:s(o.nome), indirizzo:s(o.indirizzo), email:s(o.email), telefono:s(o.telefono), conservazione:s(o.conservazione)};
  if(d.nome && d.nome===coachNomeTitolare()) d.nome='';
  coachSalvaTitolare(d);
  return kitTitolare();
}

/* ── consenso del cliente (scritto nel profilo dal personal) ── */
function kitConsensoOk(u){ const c=u&&u.consenso; return !!(c && (c.mio || /^\d{4}-\d{2}-\d{2}$/.test(String(c.data||'')))); }
function kitConsensoManca(slug, u){ return !coachSoloMe() && typeof telCollegato==='function' && telCollegato(telProf(slug)) && !kitConsensoOk(u); }
function kitConsensoTesto(u){
  const c=u&&u.consenso;
  if(c && c.mio) return t('non serve: è il profilo del personal');
  if(kitConsensoOk(u)) return t('firmato il')+' '+kitData(c.data)+' · '+t('versione')+' '+(+c.versione||1);
  return '';
}
/* per la scheda del telefono (corpo.consenso): null finché il personal non ha registrato l'informativa firmata, e il
   telefono lo ricorda al cliente; la stessa condizione del promemoria del semaforo, così si spengono insieme */
function consensoPerTelefono(u){
  if(coachSoloMe()) return {mio:true};   /* il TMS è solo per te (15i-profilo-coach.js): niente promemoria né «i» della dieta */
  if(!kitConsensoOk(u)) return null;
  const c=u.consenso;
  return c.mio? {mio:true} : {data:String(c.data), versione:+c.versione||1};
}
/* minorenne o età sconosciuta: nel consenso c'è anche la firma di un genitore */
function kitMinore(u){ if(!(u && u.nascita)) return true; const e=etaOf(u); return !(e>=18); }

/* ══ CONDIZIONI D'USO (personal ↔ autore del programma) ══ */
const COND_TESTI={
  it:{titolo:'Condizioni d\'uso del TMS', versione:'Versione {v} del {data}',
    intro:'Valgono fra te, il personal che usa questo TMS, e l\'autore del programma{autore}. Leggile e accettale prima di usare il TMS.',
    autoreVuoto:', cioè chi ti ha dato il TMS',
    sez:[
      {h:'Che cosa ricevi', p:'Il TMS per il PC e l\'app TMS Scheda per i tuoi clienti, così come sono, da usare per il tuo lavoro. L\'hub è il piccolo programma su internet che passa scheda, dieta, pesate, foto e gli altri dati fra il tuo PC e i telefoni dei tuoi clienti: gira sul TUO account Cloudflare, e lo crea e lo aggiorna il TMS.'},
      {h:'Il tuo hub, sul tuo account Cloudflare', p:'L\'account è tuo, quindi:', li:[
        'accetti tu le condizioni di Cloudflare, che è il TUO fornitore e tratta i dati per conto tuo secondo il suo accordo sulla protezione dei dati (controllalo nelle condizioni di Cloudflare);',
        'il database dell\'hub sta in Europa (giurisdizione UE, o Europa occidentale se l\'account non la permette);',
        'la chiave che dai al TMS serve solo a creare e aggiornare l\'hub: resta su questo PC (e nei backup con la password). Tieni al sicuro l\'account e la chiave; se pensi che qualcuno l\'abbia vista, cancellala su Cloudflare e creane un\'altra;',
        'il piano gratuito ha dei limiti (per esempio 100.000 richieste al giorno): oltre, l\'hub si ferma fino al giorno dopo, senza costi. Se passi a un piano a pagamento, i costi sono tuoi;',
        'se invece usi l\'hub di qualcun altro (con un suo codice d\'invito), quella persona tratta i dati dei tuoi clienti per conto tuo: serve un accordo scritto fra voi (art. 28 GDPR).']},
      {h:'I dati dei tuoi clienti: il titolare sei tu', p:'Per i dati dei tuoi clienti il titolare del trattamento sei tu (Regolamento UE 2016/679, «GDPR»). Quindi tocca a te:', li:[
        'dare a ogni cliente l\'informativa e raccogliere il suo consenso scritto prima di collegare il suo telefono (per chi ha meno di 18 anni anche quello di un genitore); nel kit di benvenuto c\'è un testo base da controllare e completare, che usi sotto la tua responsabilità;',
        'conservare i consensi firmati e rispondere alle richieste dei clienti (vedere, correggere, cancellare i loro dati);',
        'tenere al sicuro il PC, i backup, il codice di recupero e i codici dei clienti;',
        'se succede qualcosa ai dati dei tuoi clienti, avvisare loro e, quando la legge lo chiede, il Garante della privacy;',
        'usare i numeri del TMS come stime per seguire l\'allenamento: non sono diagnosi né prescrizioni.']},
      {h:'Che cosa fa (e non fa) l\'autore', p:'L\'autore scrive il TMS, l\'app e il programma dell\'hub, ma non gestisce il tuo hub e non vede i dati dei tuoi clienti: non ha la chiave del tuo account né i codici. Il programma dell\'hub, quando esce una versione nuova, lo aggiorna il TMS sul tuo account. Quel programma:', li:[
        'fa passare solo file cifrati col codice di ogni cliente: nemmeno Cloudflare li può leggere;',
        'non tiene uno storico: resta solo l\'ultima versione di ogni file; pesate e foto si cancellano appena il tuo PC le ha ricevute, e comunque dopo 30 giorni;',
        'cancella i file di un cliente quando stacchi il suo telefono.']},
      {h:'Codici', p:'Il codice di recupero e i codici dei clienti aprono i dati: li avete solo tu e i tuoi clienti, e se li perdi non si possono ricostruire.'},
      {h:'Limiti', p:'Il TMS non è un dispositivo medico. Il programma è dato così com\'è: l\'hub può fermarsi per guasti di Cloudflare o della rete, e lo storico vero resta sul tuo PC, quindi fai i backup.'},
      {h:'Cambi', p:'Se queste condizioni cambiano, il TMS te le mostra di nuovo col numero della versione nuova.'}],
    nota:'Accettando, il TMS salva su questo PC il giorno e la versione di queste condizioni.',
    check:'Ho letto e accetto le condizioni: l\'hub è sul mio account, e per i dati dei miei clienti il titolare sono io e li informo io.'},
  en:{titolo:'Terms of use of the TMS', versione:'Version {v} of {data}',
    intro:'They apply between you, the trainer using this TMS, and the author of the software{autore}. Read and accept them before using the TMS.',
    autoreVuoto:', that is whoever gave you the TMS',
    sez:[
      {h:'What you get', p:'The TMS for the PC and the TMS Scheda app for your clients, as they are, to use for your work. The hub is the small internet program that passes program, diet, weigh-ins, photos and the other data between your PC and your clients\' phones: it runs on YOUR Cloudflare account, and the TMS creates and updates it.'},
      {h:'Your hub, on your Cloudflare account', p:'The account is yours, so:', li:[
        'you accept Cloudflare\'s terms; Cloudflare is YOUR provider and processes the data on your behalf under its data protection agreement (check it in Cloudflare\'s terms);',
        'the hub database is in Europe (EU jurisdiction, or Western Europe if the account does not allow it);',
        'the key you give the TMS is used only to create and update the hub: it stays on this PC (and in password-protected backups). Keep the account and the key safe; if you think someone has seen it, delete it on Cloudflare and create another;',
        'the free plan has limits (for example 100,000 requests a day): beyond them the hub stops until the next day, at no cost. If you move to a paid plan, the costs are yours;',
        'if instead you use someone else\'s hub (with their invitation code), that person processes your clients\' data on your behalf: you need a written agreement between you (art. 28 GDPR).']},
      {h:'Your clients\' data: you are the controller', p:'For your clients\' data you are the data controller (EU Regulation 2016/679, «GDPR»). So it is up to you to:', li:[
        'give every client the privacy notice and collect their written consent before linking their phone (for anyone under 18, a parent\'s too); the welcome kit holds a base text to check and complete, which you use under your own responsibility;',
        'keep the signed consents and answer your clients\' requests (seeing, correcting, deleting their data);',
        'keep your PC, the backups, the recovery code and the clients\' codes safe;',
        'if something happens to your clients\' data, tell them and, when the law requires it, the data protection authority;',
        'use the TMS numbers as estimates to follow the training: they are neither diagnoses nor prescriptions.']},
      {h:'What the author does (and does not do)', p:'The author writes the TMS, the app and the hub program, but does not run your hub and does not see your clients\' data: they have neither your account key nor the codes. When a new version of the hub program comes out, the TMS updates it on your account. That program:', li:[
        'passes only files encrypted with each client\'s code: not even Cloudflare can read them;',
        'keeps no history: only the latest version of each file stays; weigh-ins and photos are deleted as soon as your PC has received them, and in any case after 30 days;',
        'deletes a client\'s files when you unlink their phone.']},
      {h:'Codes', p:'The recovery code and the clients\' codes open the data: only you and your clients have them, and if you lose them they cannot be rebuilt.'},
      {h:'Limits', p:'The TMS is not a medical device. The software is provided as it is: the hub may stop for Cloudflare or network faults, and the real history stays on your PC, so make backups.'},
      {h:'Changes', p:'If these terms change, the TMS shows them to you again with the new version number.'}],
    nota:'By accepting, the TMS saves on this PC the day and the version of these terms.',
    check:'I have read and accept the terms: the hub is on my account, and for my clients\' data I am the controller and I inform them myself.'}};

function condAccettate(){ const p=typeof telStato==='function'? telStato().personal : null; return (p && p.condizioni && +p.condizioni.versione>0)? p.condizioni : null; }
function condInRegola(){ const c=condAccettate(); return !!(c && +c.versione>=COND_VERSIONE); }
function condNuove(){ return {versione:COND_VERSIONE, data:new Date().toISOString()}; }
function condHtml(L){
  const T=COND_TESTI[kitL(L)], g=AUTORE_TMS.nome? ' ('+esc(AUTORE_TMS.nome)+(AUTORE_TMS.contatto? ', '+esc(AUTORE_TMS.contatto) : '')+')' : esc(T.autoreVuoto);
  return `<div class="cond-testo"><div class="muted" style="font-size:12px;margin:0 0 8px">${esc(kitSost(T.versione,{v:COND_VERSIONE, data:kitData(COND_DATA,L)}))}</div>
    <p>${kitSost(esc(T.intro),{autore:g})}</p>
    <ol>${T.sez.map(s=>`<li><b>${esc(s.h)}</b>. ${esc(s.p)}${s.li? `<ul>${s.li.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>
    <div class="lat-nota">${esc(T.nota)}</div></div>`;
}
/* le condizioni in un riquadro: con `accetta` c'è la casella e il pulsante, senza si leggono e basta */
function condModal(opz){
  opz=opz||{}; const T=COND_TESTI[kitL()];
  modal(`${croceModal()}<h3>${esc(T.titolo)}</h3>${condHtml()}
    ${opz.accetta? `<label class="optchk cond-check"><input type="checkbox" id="cond-ok"> <span>${esc(T.check)}</span></label>` : ''}
    <div class="modal__actions"><button class="btn" id="cond-indietro">${ico('indietro','p')}${t('Torna alle Impostazioni')}</button>
      ${opz.accetta? `<button class="btn btn--ember" id="cond-accetta" disabled>${esc(opz.bottone||t('Accetto'))}</button>` : ''}</div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='720px';
  document.getElementById('cond-indietro').onclick=()=>{ if(opz.indietro) opz.indietro(); };
  if(opz.accetta){
    const ck=document.getElementById('cond-ok'), b=document.getElementById('cond-accetta');
    ck.onchange=()=>{ b.disabled=!ck.checked; };
    b.onclick=async()=>{ if(!ck.checked) return; b.disabled=true;
      try{ await opz.accetta(condNuove()); }catch(e){ logErrore('condizioni', e); avviso(String((e&&e.message)||e)); }
      if(opz.indietro) opz.indietro(); };
  }
  modalChiudibile();
}
/* un personal già attivo (prima delle condizioni, o con una versione vecchia) le accetta dalle Impostazioni */
function condSalva(c){ const p=telStato().personal; if(!p) return; p.condizioni=c||condNuove(); telSalva(); }

/* ══ CONDIZIONI ALL'AVVIO (06/12/2026, Marco: «le condizioni d'uso devono essere lette e accettate per forza prima di
   utilizzare l'app») ══
   Al primo avvio, e quando esce una versione nuova delle condizioni, il TMS per PC si apre con le condizioni a tutto
   schermo, sopra a tutto: «Accetto» si accende solo dopo aver fatto scorrere il testo fino in fondo e spuntato la casella;
   l'altra strada è «Esci». È un riquadro suo (#cond-avvio, come il disclaimer), non il modal generico: un altro riquadro
   aperto all'avvio (aggiornamento, avvisi) non lo può sostituire. L'accettazione si salva su questo PC in localStorage
   'tms-condizioni' ({versione, data}, nei backup con le altre impostazioni) e, se c'è già un personal attivo senza le
   condizioni in regola, anche in personal.condizioni come all'«Attiva». Creare l'hub o attivarsi le fa accettare ancora
   una volta, con la casella dell'hub (15f-hub.js). */
const COND_AVVIO_KEY='tms-condizioni';
function condAvvioSalvate(){ try{ const c=JSON.parse(localStorage.getItem(COND_AVVIO_KEY)||'null'); return (c && +c.versione>0)? c : null; }catch(e){ return null; } }
function condAvvioOk(){ const c=condAvvioSalvate(); return condInRegola() || !!(c && +c.versione>=COND_VERSIONE); }
/* → true se il riquadro si è aperto; forza: lo apre anche con le condizioni già accettate (prove) */
function condAvvio(forza){
  if(!forza && condAvvioOk()) return false;
  const T=COND_TESTI[kitL()], altra=LANG==='en'? 'it' : 'en', vecchio=document.getElementById('cond-avvio'); if(vecchio) vecchio.remove();
  const ov=document.createElement('div'); ov.className='overlay cond-avvio'; ov.id='cond-avvio';
  ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-label', T.titolo);
  ov.innerHTML=`<div class="overlay__logo"><span class="mk">${ico('sigillo')}</span><span class="br">Training Monitor System</span></div>
    <div class="overlay__card cond-avvio__card">
      <h2>${esc(T.titolo)}</h2>
      ${condHtml()}
      <div class="lat-nota" id="cond-avvio-scorri">${t('Fai scorrere il testo fino in fondo per poter accettare.')}</div>
      <label class="optchk cond-check"><input type="checkbox" id="cond-avvio-ok" disabled> <span>${esc(T.check)}</span></label>
      <div class="modal__actions"><button class="btn" id="cond-avvio-lingua">${altra==='en'? 'English' : 'Italiano'}</button>
        <button class="btn" id="cond-avvio-esci">${t('Esci')}</button>
        <button class="btn btn--gold" id="cond-avvio-accetta" disabled>${t('Accetto')}</button></div></div>`;
  document.body.appendChild(ov);
  const box=ov.querySelector('.cond-testo'), ck=ov.querySelector('#cond-avvio-ok'), b=ov.querySelector('#cond-avvio-accetta'), hint=ov.querySelector('#cond-avvio-scorri');
  /* letto: il testo è arrivato in fondo (o ci sta tutto senza scorrere); una volta letto resta letto */
  const letto=()=>{ if(!ck.disabled || !box) return; if(box.scrollTop+box.clientHeight>=box.scrollHeight-8){ ck.disabled=false; hint.hidden=true; } };
  if(box) box.addEventListener('scroll', letto);
  window.addEventListener('resize', letto); letto();
  ck.onchange=()=>{ b.disabled=!ck.checked; };
  b.onclick=()=>{ if(!ck.checked) return; const c=condNuove();
    try{ localStorage.setItem(COND_AVVIO_KEY, JSON.stringify(c)); }catch(e){ logErrore('condizioni/avvio', e); }
    try{ if(typeof telStato==='function' && telStato().personal && !condInRegola()) condSalva(c); }catch(e){ logErrore('condizioni/avvio', e); }
    window.removeEventListener('resize', letto); ov.remove(); };
  ov.querySelector('#cond-avvio-esci').onclick=()=>{ try{ window.close(); }catch(e){} };
  ov.querySelector('#cond-avvio-lingua').onclick=()=>setLang(altra);
  return true;
}

/* ══ KIT DI BENVENUTO DEL CLIENTE ══ */
const KIT_TESTI={
  it:{
    kit:'Il tuo kit di benvenuto', per:'Per {cliente}', da:'da {titolare}', ilPersonal:'il tuo personal',
    intro:'Il tuo personal prepara scheda e dieta nel Training Monitor System (TMS) sul suo computer; tu le trovi nell\'app TMS Scheda sul telefono, annoti quello che fai e lui lo vede. Bastano tre passi.',
    p1:'Scarica l\'app',
    p1a:'<b>Android</b>: inquadra il QR con la fotocamera e scarica il file TMS-Scheda (.apk), poi aprilo. La prima volta il telefono chiede di consentire l\'installazione da questa fonte: consentila e tocca «Installa».',
    p1i:'<b>iPhone</b>: inquadra il QR, la pagina si apre in Safari; tocca Condividi › «Aggiungi alla schermata Home» e apri l\'app dall\'icona. Su iPhone bilancia, fascia cardio e bracciale via Bluetooth non ci sono.',
    p2:'Collegala al tuo personal', codice:'Il tuo codice',
    p2a:'<b>Android</b>: nell\'app, Impostazioni › «Inquadra il QR» e inquadra questo QR (oppure scrivi l\'hub e il codice).',
    p2i:'<b>iPhone</b>: nell\'app, Impostazioni › scrivi l\'hub e il codice e tocca «Collega».', hub:'L\'hub del tuo personal',
    avviso:'Il codice è solo tuo: chi lo ha può leggere i tuoi dati. Tieni questo foglio per te.',
    p3:'Leggi, firma e riporta i fogli',
    p3t:'Nelle pagine che seguono ci sono l\'informativa sui tuoi dati, il consenso da firmare, le domande prima di cominciare e la tua storia con i tuoi obiettivi. Compilali e riportali al personal: l\'informativa tienila tu.',
    facolt:'Se vuoi',
    facoltT:'Bilancia, fascia cardio e bracciale si collegano dalle Impostazioni dell\'app (su Android). Su iPhone i dati dell\'app Salute arrivano col comando «TMS Salute»: il link te lo dà il personal.',
    dubbi:'Per qualsiasi dubbio', versioneKit:'Kit versione {v}',
    inf:'Informativa sul trattamento dei dati personali', infSotto:'art. 13 del Regolamento UE 2016/679 («GDPR»)',
    infTit:'Chi è il titolare', infTitT:'Il titolare del trattamento è il tuo personal:',
    nomeL:'Nome', indirizzoL:'Indirizzo', emailL:'Email', telefonoL:'Telefono', pivaL:'P.IVA o C.F.',
    infDati:'Quali dati', infDatiL:[
      'dati anagrafici e di contatto: nome, data di nascita, sesso, altezza;',
      'dati sulla salute e sul corpo: peso, misure, composizione corporea stimata dalla bilancia, foto dei progressi, risposte alle domande prima di cominciare e alla tua storia; se usi bilancia, fascia cardio, bracciale o l\'app Salute del telefono, anche battito, sonno, ossigeno nel sangue, passi e calorie stimate;',
      'allenamenti e alimentazione: schede, serie, carichi, fatica, note, diario della dieta e, se il personal te lo chiede, come ti senti (energia, fame, sonno, stress);',
      'posizione GPS, solo durante le uscite all\'aperto che decidi di registrare.'],
    infPerche:'Perché e su quale base', infPercheL:[
      'per programmare e seguire il tuo allenamento (e l\'alimentazione, se è nel servizio): è il servizio che chiedi (art. 6.1.b GDPR);',
      'i dati sulla salute si trattano solo col tuo consenso esplicito (art. 9.2.a GDPR): senza, il personal non può usare il TMS con i tuoi dati sulla salute;',
      'non si usano per pubblicità, non si vendono e non si danno ad altri; nessuna decisione su di te la prende un programma da solo: i numeri del TMS sono stime che il personal valuta.'],
    infCome:'Come e dove', infComeL:[
      'lo storico dei tuoi dati sta sul computer del personal, nel programma Training Monitor System (TMS); sul tuo telefono c\'è l\'app TMS Scheda;',
      'fra il telefono e il computer i dati passano dall\'hub del tuo personal, un piccolo programma su internet che gira sul suo account Cloudflare (database in Europa), cifrati col tuo codice personale: Cloudflare vede solo file illeggibili. Sull\'hub resta solo l\'ultima versione della scheda; pesate e foto si cancellano appena il computer del personal le riceve, al massimo dopo 30 giorni;',
      'l\'app chiede a GitHub se c\'è una versione nuova e, quando guardi un percorso, scarica la mappa da OpenStreetMap: vedono l\'indirizzo internet del telefono, nessun dato tuo;',
      'se usi l\'app di un produttore (bracciale, bilancia) o l\'app Salute del telefono, per quella parte valgono le regole del produttore.'],
    infChi:'Chi altro li tratta', infChiT:'Cloudflare, fornitore dell\'hub del titolare, come responsabile del trattamento per suo conto: vede solo dati cifrati. L\'autore del programma TMS non riceve i tuoi dati.',
    infQuanto:'Per quanto tempo', infQuantoT:'Per tutta la durata del rapporto col personal e, dopo, per {conservazione}; poi si cancellano.', conservazioneDef:'12 mesi',
    infDiritti:'I tuoi diritti', infDirittiT:'Puoi chiedere al titolare di vedere i tuoi dati, correggerli, cancellarli, limitarne l\'uso, averne una copia leggibile da un computer e opporti al trattamento (artt. 15–22 GDPR). Puoi ritirare il consenso quando vuoi, senza conseguenze su quanto fatto prima: il personal stacca il tuo telefono, i tuoi file sull\'hub si cancellano e i dati sulla salute non arrivano più. Puoi fare reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it).',
    infMinori:'Minori', infMinoriT:'Per chi ha meno di 18 anni l\'informativa la legge e il consenso lo firma anche un genitore o chi ne fa le veci.',
    infNota:'Testo base del TMS, versione {v} del {data}: il titolare lo controlla, lo completa e lo usa sotto la sua responsabilità.',
    cons:'Consenso al trattamento dei dati sulla salute',
    consIo:'Io sottoscritto/a {cliente}, nato/a il {nascita}, ho letto l\'informativa di {titolare} (versione {v} del {data}) e:',
    consSalute:'<b>do il consenso</b> al trattamento dei miei dati sulla salute e sul corpo per programmare e seguire il mio allenamento col TMS (serve per usare l\'app);',
    consFoto:'<b>do il consenso</b> alle foto dei progressi (facoltativo: senza, le foto non si fanno e il personal non le riceve).',
    luogoData:'Luogo e data', firma:'Firma', genitore:'Solo se ha meno di 18 anni: genitore o chi ne fa le veci',
    genNome:'Nome e cognome del genitore', genFirma:'Firma del genitore',
    consNota:'Il personal conserva questo foglio e segna il giorno nel TMS (Profilo › Modifica parametri › Consenso privacy).',
    dom:'Domande prima di cominciare', domIntro:'Rispondi sì o no. Servono al personal per scegliere come cominciare; non sostituiscono la visita medica.',
    si:'Sì', no:'No',
    domL:[
      'Un medico ti ha mai detto che hai un problema di cuore o la pressione alta?',
      'Ti capita di sentire dolore al petto, a riposo, nella vita di tutti i giorni o mentre fai attività fisica?',
      'Negli ultimi 12 mesi hai perso l\'equilibrio per un capogiro o hai perso conoscenza?',
      'Hai un\'altra malattia che dura nel tempo (per esempio diabete, asma, malattie dei reni, del fegato o dei polmoni, un tumore)?',
      'Prendi farmaci prescritti per una malattia che dura nel tempo?',
      'Hai un problema alle ossa, alle articolazioni o ai muscoli, o un infortunio recente, che l\'attività fisica potrebbe peggiorare?',
      'Sei incinta o hai partorito negli ultimi 6 mesi?',
      'Un medico ti ha detto di fare attività fisica solo sotto controllo medico?'],
    domSe:'Se hai risposto sì anche a una sola domanda, prima di cominciare o di aumentare l\'attività senti il tuo medico e porta il suo parere al personal.',
    domCambi:'Se qualcosa cambia (una malattia, un infortunio, una gravidanza), dillo subito al personal.',
    sto:'La tua storia e i tuoi obiettivi',
    stoInf:'Infortuni, operazioni o dolori, anche passati', stoMal:'Malattie, farmaci, allergie o intolleranze alimentari',
    stoLav:'La tua giornata', stoLavL:['soprattutto seduto','soprattutto in piedi','lavoro fisico'], stoSonno:'Di solito dormi ore',
    stoAtt:'Attività fisica di adesso (che cosa e quante volte a settimana)',
    stoEsp:'Esperienza con i pesi', stoEspL:['mai','meno di 1 anno','da 1 a 3 anni','più di 3 anni'],
    stoTempo:'Giorni a settimana per allenarti', stoDurata:'tempo per volta', stoDove:'Dove', stoDoveL:['palestra','casa','all\'aperto'],
    stoObi:'Obiettivo principale', stoObiL:['dimagrire','più massa muscolare','più forza','salute e benessere','uno sport:'],
    stoQuando:'In quanto tempo vorresti arrivarci', stoPiace:'Che cosa ti piace fare, e che cosa no', stoVoto:'Quanto ci tieni, da 1 a 10'},
  en:{
    kit:'Your welcome kit', per:'For {cliente}', da:'from {titolare}', ilPersonal:'your trainer',
    intro:'Your trainer prepares program and diet in the Training Monitor System (TMS) on their computer; you find them in the TMS Scheda app on your phone, log what you do and they see it. Three steps are enough.',
    p1:'Get the app',
    p1a:'<b>Android</b>: scan the QR with the camera and download the TMS-Scheda file (.apk), then open it. The first time the phone asks to allow installing from this source: allow it and tap «Install».',
    p1i:'<b>iPhone</b>: scan the QR, the page opens in Safari; tap Share › «Add to Home Screen» and open the app from the icon. On iPhone scale, heart rate strap and band over Bluetooth are not available.',
    p2:'Link it to your trainer', codice:'Your code',
    p2a:'<b>Android</b>: in the app, Settings › «Scan the QR» and scan this QR (or type the hub and the code).',
    p2i:'<b>iPhone</b>: in the app, Settings › type the hub and the code and tap «Link».', hub:'Your trainer\'s hub',
    avviso:'The code is yours only: whoever has it can read your data. Keep this sheet to yourself.',
    p3:'Read, sign and bring back the sheets',
    p3t:'The following pages hold the privacy notice about your data, the consent to sign, the questions before starting and your history with your goals. Fill them in and bring them back to your trainer: keep the privacy notice.',
    facolt:'If you like',
    facoltT:'Scale, heart rate strap and band are linked from the app Settings (on Android). On iPhone the Health app data arrive with the «TMS Salute» shortcut: your trainer gives you the link.',
    dubbi:'For any doubt', versioneKit:'Kit version {v}',
    inf:'Privacy notice on the processing of personal data', infSotto:'art. 13 of EU Regulation 2016/679 («GDPR»)',
    infTit:'Who the controller is', infTitT:'The data controller is your trainer:',
    nomeL:'Name', indirizzoL:'Address', emailL:'Email', telefonoL:'Phone', pivaL:'VAT or tax code',
    infDati:'Which data', infDatiL:[
      'personal and contact data: name, date of birth, sex, height;',
      'health and body data: weight, measurements, body composition estimated by the scale, progress photos, answers to the questions before starting and to your history; if you use a scale, heart rate strap, band or the phone Health app, also heart rate, sleep, blood oxygen, steps and estimated calories;',
      'training and nutrition: programs, sets, loads, effort, notes, diet log and, if your personal trainer asks, how you feel (energy, hunger, sleep, stress);',
      'GPS position, only during the outdoor sessions you choose to record.'],
    infPerche:'Why and on what basis', infPercheL:[
      'to plan and follow your training (and nutrition, if part of the service): it is the service you ask for (art. 6.1.b GDPR);',
      'health data are processed only with your explicit consent (art. 9.2.a GDPR): without it, the trainer cannot use the TMS with your health data;',
      'they are not used for advertising, not sold and not given to others; no decision about you is taken by a program alone: the TMS numbers are estimates your trainer weighs.'],
    infCome:'How and where', infComeL:[
      'the history of your data stays on your trainer\'s computer, in the Training Monitor System (TMS) program; on your phone there is the TMS Scheda app;',
      'between phone and computer the data pass through your trainer\'s hub, a small internet program running on their Cloudflare account (database in Europe), encrypted with your personal code: Cloudflare only sees unreadable files. Only the latest version of the program stays on the hub; weigh-ins and photos are deleted as soon as your trainer\'s computer receives them, at most after 30 days;',
      'the app asks GitHub whether there is a new version and, when you look at a route, downloads the map from OpenStreetMap: they see the phone\'s internet address, none of your data;',
      'if you use a manufacturer\'s app (band, scale) or the phone Health app, the manufacturer\'s rules apply to that part.'],
    infChi:'Who else processes them', infChiT:'Cloudflare, provider of the controller\'s hub, as data processor on their behalf: it only sees encrypted data. The author of the TMS software does not receive your data.',
    infQuanto:'For how long', infQuantoT:'For the whole relationship with your trainer and, afterwards, for {conservazione}; then they are deleted.', conservazioneDef:'12 months',
    infDiritti:'Your rights', infDirittiT:'You can ask the controller to see your data, correct them, delete them, restrict their use, get a machine-readable copy and object to the processing (arts. 15–22 GDPR). You can withdraw your consent at any time, with no effect on what was done before: your trainer unlinks your phone, your files on the hub are deleted and health data no longer arrive. You can lodge a complaint with the data protection authority (in Italy www.garanteprivacy.it).',
    infMinori:'Minors', infMinoriT:'For anyone under 18 a parent or guardian reads the notice and also signs the consent.',
    infNota:'TMS base text, version {v} of {data}: the controller checks it, completes it and uses it under their own responsibility.',
    cons:'Consent to the processing of health data',
    consIo:'I, the undersigned {cliente}, born on {nascita}, have read the privacy notice of {titolare} (version {v} of {data}) and:',
    consSalute:'<b>I give my consent</b> to the processing of my health and body data to plan and follow my training with the TMS (needed to use the app);',
    consFoto:'<b>I give my consent</b> to progress photos (optional: without it, no photos are taken and the trainer does not receive them).',
    luogoData:'Place and date', firma:'Signature', genitore:'Only if under 18: parent or guardian',
    genNome:'Parent\'s full name', genFirma:'Parent\'s signature',
    consNota:'The trainer keeps this sheet and records the day in the TMS (Profile › Edit parameters › Privacy consent).',
    dom:'Questions before starting', domIntro:'Answer yes or no. They help your trainer choose how to start; they do not replace a medical check-up.',
    si:'Yes', no:'No',
    domL:[
      'Has a doctor ever told you that you have a heart condition or high blood pressure?',
      'Do you feel chest pain at rest, in daily life or during physical activity?',
      'In the last 12 months have you lost your balance because of dizziness or lost consciousness?',
      'Do you have another long-term condition (for example diabetes, asthma, kidney, liver or lung disease, cancer)?',
      'Do you take prescribed medicines for a long-term condition?',
      'Do you have a bone, joint or muscle problem, or a recent injury, that physical activity could make worse?',
      'Are you pregnant or have you given birth in the last 6 months?',
      'Has a doctor told you to do physical activity only under medical supervision?'],
    domSe:'If you answered yes to even one question, talk to your doctor before starting or increasing activity and bring their advice to your trainer.',
    domCambi:'If something changes (an illness, an injury, a pregnancy), tell your trainer straight away.',
    sto:'Your history and your goals',
    stoInf:'Injuries, operations or pain, past ones too', stoMal:'Illnesses, medicines, food allergies or intolerances',
    stoLav:'Your day', stoLavL:['mostly sitting','mostly standing','physical work'], stoSonno:'You usually sleep hours',
    stoAtt:'Physical activity now (what and how many times a week)',
    stoEsp:'Experience with weights', stoEspL:['never','less than 1 year','1 to 3 years','more than 3 years'],
    stoTempo:'Days a week to train', stoDurata:'time per session', stoDove:'Where', stoDoveL:['gym','home','outdoors'],
    stoObi:'Main goal', stoObiL:['lose fat','more muscle','more strength','health and wellbeing','a sport:'],
    stoQuando:'How soon would you like to get there', stoPiace:'What you like doing, and what not', stoVoto:'How much you care, from 1 to 10'}};

/* i pezzi della pagina */
const kitRiga=(w)=>`<span class="kit-riga"${w? ` style="min-width:${w}mm"` : ''}></span>`;
const kitBox=()=>'<span class="kit-box"></span>';
function kitCampo(v, w){ return v? esc(v) : kitRiga(w); }
function kitTesta(titolo, destra){ return `<div class="comp-tit"><h1>${esc(titolo)}</h1><div class="comp-brand">✦ TRAINING MONITOR SYSTEM<br><span>${destra}</span></div></div>`; }
function kitFirme(T){ return `<div class="kit-firme"><div>${esc(T.luogoData)}</div><div>${esc(T.firma)}</div></div>`; }

/* le cinque pagine del kit (HTML): anteprima nel riquadro e fogli del PDF.
   d = {cliente, nascita, codice, titolare:{…}, minore} */
function kitPagine(L, d){
  L=kitL(L); const T=KIT_TESTI[L], ti=d.titolare||{}, cli=esc(d.cliente||''), titNome=ti.nome? esc(ti.nome) : esc(T.ilPersonal);
  const contatti=[ti.nome, ti.telefono, ti.email].filter(Boolean).map(esc).join(' · ');
  const piede=`<div class="comp-nota">${contatti? esc(T.dubbi)+': '+contatti+' · ' : ''}${esc(kitSost(T.versioneKit,{v:KIT_VERSIONE}))} · TMS ${esc(APP_VERSION)}</div>`;
  const lista=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  const scelte=a=>a.map(x=>`<span class="kit-scelta">${kitBox()} ${esc(x)}</span>`).join(' ');
  const righe=n=>`<div class="kit-righe">${'<div></div>'.repeat(n)}</div>`;
  const urlVisto=KIT_APP_URL.replace(/^https:\/\//,'');
  const p1=`<div class="comp-pg kit-pg">${kitTesta(T.kit, esc(kitSost(T.per,{cliente:cli})))}
    <p class="kit-intro">${esc(T.intro)}</p>
    <div class="kit-passo"><div class="kit-qr">${qrSvg(KIT_APP_URL.toUpperCase(), 128)}<div class="kit-url">${esc(urlVisto)}</div></div>
      <div><h2><span class="kit-n">1</span>${esc(T.p1)}</h2><p>${T.p1a}</p><p>${T.p1i}</p></div></div>
    <div class="kit-passo"><div class="kit-qr">${d.codice? qrSvg(qrTestoCodice(d.codice), 128) : ''}</div>
      <div><h2><span class="kit-n">2</span>${esc(T.p2)}</h2>${d.codice && !hubDiPrima(hubDelPersonal())? `<p>${esc(T.hub)}: <span class="kit-codice">${esc(hubNomeCorto(hubDelPersonal()))}</span></p>` : ''}<p>${esc(T.codice)}: <span class="kit-codice">${esc(telCodiceBello(d.codice||''))}</span></p><p>${T.p2a}</p><p>${T.p2i}</p>
      <div class="kit-avviso">${esc(T.avviso)}</div></div></div>
    <div class="kit-passo"><div></div><div><h2><span class="kit-n">3</span>${esc(T.p3)}</h2><p>${esc(T.p3t)}</p></div></div>
    <div class="sec">${esc(T.facolt)}</div><p>${esc(T.facoltT)}</p>${piede}</div>`;
  const conserva=esc(ti.conservazione||T.conservazioneDef);
  const p2=`<div class="comp-pg kit-pg">${kitTesta(T.inf, esc(T.infSotto))}
    <div class="sec">${esc(T.infTit)}</div><p>${esc(T.infTitT)}</p>
    <div class="kit-titolare"><span>${esc(T.nomeL)}: <b>${kitCampo(ti.nome,70)}</b></span><span>${esc(T.indirizzoL)}: ${kitCampo(ti.indirizzo,80)}</span>
      <span>${esc(T.emailL)}: ${kitCampo(ti.email,55)}</span><span>${esc(T.telefonoL)}: ${kitCampo(ti.telefono,40)}</span>${ti.piva? `<span>${esc(T.pivaL)}: ${esc(ti.piva)}</span>` : ''}</div>
    <div class="sec">${esc(T.infDati)}</div>${lista(T.infDatiL)}
    <div class="sec">${esc(T.infPerche)}</div>${lista(T.infPercheL)}
    <div class="sec">${esc(T.infCome)}</div>${lista(T.infComeL)}
    <div class="sec">${esc(T.infChi)}</div><p>${esc(T.infChiT)}</p>
    <div class="sec">${esc(T.infQuanto)}</div><p>${kitSost(esc(T.infQuantoT),{conservazione:conserva})}</p>
    <div class="sec">${esc(T.infDiritti)}</div><p>${esc(T.infDirittiT)}</p>
    <div class="sec">${esc(T.infMinori)}</div><p>${esc(T.infMinoriT)}</p>
    <div class="comp-nota">${esc(kitSost(T.infNota,{v:KIT_VERSIONE, data:kitData(KIT_DATA,L)}))}</div></div>`;
  const p3=`<div class="comp-pg kit-pg">${kitTesta(T.cons, cli)}
    <p class="kit-io">${kitSost(esc(T.consIo),{cliente:d.cliente? '<b>'+cli+'</b>' : kitRiga(70), nascita:d.nascita? esc(kitData(d.nascita,L)) : kitRiga(30), titolare:'<b>'+titNome+'</b>', v:KIT_VERSIONE, data:esc(kitData(KIT_DATA,L))})}</p>
    <div class="kit-consensi"><p>${kitBox()}<span>${T.consSalute}</span></p><p>${kitBox()}<span>${T.consFoto}</span></p></div>
    ${kitFirme(T)}
    ${d.minore? `<div class="sec">${esc(T.genitore)}</div><div class="kit-firme"><div>${esc(T.genNome)}</div><div>${esc(T.genFirma)}</div></div>` : ''}
    <div class="comp-nota">${esc(T.consNota)} · ${esc(kitSost(T.versioneKit,{v:KIT_VERSIONE}))}</div></div>`;
  const p4=`<div class="comp-pg kit-pg">${kitTesta(T.dom, cli)}
    <p>${esc(T.domIntro)}</p>
    <table class="comp-tab kit-dom"><tbody>${T.domL.map((q,i)=>`<tr><td class="kit-dom-n">${i+1}</td><td>${esc(q)}</td><td class="kit-sn">${kitBox()} ${esc(T.si)}</td><td class="kit-sn">${kitBox()} ${esc(T.no)}</td></tr>`).join('')}</tbody></table>
    <div class="kit-avviso">${esc(T.domSe)}</div><p>${esc(T.domCambi)}</p>
    ${kitFirme(T)}${d.minore? `<div class="kit-firme"><div>${esc(T.genFirma)}</div><div></div></div>` : ''}${piede}</div>`;
  const p5=`<div class="comp-pg kit-pg">${kitTesta(T.sto, cli)}
    <div class="comp-voce">${esc(T.stoInf)}</div>${righe(3)}
    <div class="comp-voce">${esc(T.stoMal)}</div>${righe(2)}
    <div class="comp-voce">${esc(T.stoLav)}</div><p>${scelte(T.stoLavL)} · ${esc(T.stoSonno)} ${kitRiga(14)}</p>
    <div class="comp-voce">${esc(T.stoAtt)}</div>${righe(2)}
    <div class="comp-voce">${esc(T.stoEsp)}</div><p>${scelte(T.stoEspL)}</p>
    <div class="comp-voce">${esc(T.stoTempo)}</div><p>${kitRiga(14)} · ${esc(T.stoDurata)} ${kitRiga(24)} · ${esc(T.stoDove)}: ${scelte(T.stoDoveL)}</p>
    <div class="comp-voce">${esc(T.stoObi)}</div><p>${scelte(T.stoObiL)} ${kitRiga(40)}</p>
    <div class="comp-voce">${esc(T.stoQuando)}</div>${righe(1)}
    <div class="comp-voce">${esc(T.stoPiace)}</div>${righe(3)}
    <div class="comp-voce">${esc(T.stoVoto)}</div><p>${kitRiga(14)}</p>
    ${kitFirme(T)}${piede}</div>`;
  return [p1,p2,p3,p4,p5];
}
/* i dati del kit per il profilo aperto */
function kitDati(){
  const u=DOC.dati_utente||{}, p=telProf();
  return {cliente:String(u.nome||profNome()||'').trim(), nascita:u.nascita||'', codice:(p&&p.codice)||'', titolare:kitTitolare(), minore:kitMinore(u)};
}
let _kitLingua='';
function kitModal(indietro){
  const p=telProf(); if(!telCollegato(p)) return;
  const ti=kitTitolare(), L=kitL(_kitLingua||LANG), u=DOC.dati_utente||{}, cons=kitConsensoTesto(u), nome=esc(profNome());
  const campo=(id,lab,v,ph)=>`<div class="field"><label for="${id}">${t(lab)}</label><input id="${id}" value="${esc(v)}"${ph? ` placeholder="${esc(ph)}"` : ''} autocomplete="off"></div>`;
  modal(`${croceModal()}<h3>${t('Kit di benvenuto per')} «${nome}»</h3>
    <div class="lat-nota" style="margin:0 0 8px">${t('Un PDF da stampare o da mandare al cliente: come si installa l\'app (Android e iPhone), il QR e il codice per collegarla, l\'informativa e il consenso da firmare, le domande prima di cominciare, la sua storia e i suoi obiettivi.')}</div>
    <div class="lat-nota tel-avviso" style="margin:0 0 10px">${t('Dentro c\'è il codice del cliente: mandalo solo a lui.')}</div>
    <div class="imp-etich">${t('I tuoi dati (titolare del trattamento)')}</div>
    <div class="row">${campo('kit-nome','Nome o ragione sociale',ti.nome)}${campo('kit-tel','Telefono',ti.telefono)}</div>
    <div class="row">${campo('kit-ind','Indirizzo',ti.indirizzo)}${campo('kit-email','Email',ti.email)}</div>
    <div class="row">${campo('kit-cons','Per quanto tieni i dati dopo la fine del rapporto',ti.conservazione, KIT_TESTI[L].conservazioneDef)}
      <div class="field"><label for="kit-lingua">${t('Lingua del kit')}</label><select id="kit-lingua"><option value="it"${L==='it'?' selected':''}>Italiano</option><option value="en"${L==='en'?' selected':''}>English</option></select></div></div>
    <div class="lat-nota">${t('Per i dati dei tuoi clienti il titolare sei tu. Informativa e consenso sono un testo base (versione')} ${KIT_VERSIONE}${t('): controllali, se serve con un consulente privacy, e usali sotto la tua responsabilità.')}</div>
    <div class="lat-nota" id="kit-stato-cons">${t('Consenso di questo cliente:')} <b>${cons? esc(cons) : t('non ancora segnato')}</b>${cons? '' : ' · '+t('quando ti riporta il foglio firmato, caricalo in Profilo › Modifica parametri › Privacy.')}</div>
    <div class="kit-anteprima" id="kit-anteprima">${kitPagine(L, kitDati()).join('')}</div>
    <div class="modal__actions"><button class="btn" id="kit-indietro">${ico('indietro','p')}${t('Torna alle Impostazioni')}</button><button class="btn btn--ember" id="kit-pdf">${ico('documento')}${t('Scarica il PDF')}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='880px';
  const leggi=()=>({nome:document.getElementById('kit-nome').value, telefono:document.getElementById('kit-tel').value, indirizzo:document.getElementById('kit-ind').value,
    email:document.getElementById('kit-email').value, conservazione:document.getElementById('kit-cons').value});
  const ridisegna=()=>{ const ti2=kitSalvaTitolare(leggi()), d=kitDati(); d.titolare=ti2; const box=document.getElementById('kit-anteprima'); if(box) box.innerHTML=kitPagine(_kitLingua||LANG, d).join(''); };
  ['kit-nome','kit-tel','kit-ind','kit-email','kit-cons'].forEach(id=>{ const el=document.getElementById(id); if(el) el.onchange=ridisegna; });
  document.getElementById('kit-lingua').onchange=e=>{ _kitLingua=kitL(e.target.value); const c=document.getElementById('kit-cons'); if(c) c.placeholder=KIT_TESTI[_kitLingua].conservazioneDef; ridisegna(); };
  document.getElementById('kit-indietro').onclick=()=>{ kitSalvaTitolare(leggi()); if(indietro) indietro(); };
  document.getElementById('kit-pdf').onclick=()=>{ kitSalvaTitolare(leggi()); kitPDF(_kitLingua||LANG); };
  modalChiudibile();
}
async function kitPDF(L){
  const d=kitDati(); if(!d.codice){ avviso(t('Collega prima il telefono di questo cliente.')); return; }
  return kitFogliPDF(kitPagine(L, d), (kitL(L)==='en'? 'Welcome_kit_' : 'Kit_benvenuto_')+kitNomeFile(d.cliente)+'.pdf', 'kit-pdf');
}
function kitNomeFile(n){ return String(n||'TMS').replace(/[^\w-]+/g,'_')||'TMS'; }
/* il foglio da firmare (informativa e consenso) del profilo aperto; o = valori della finestra non ancora salvati {cliente, nascita} */
async function kitConsensoPDF(L, o){
  const d=Object.assign(kitDati(), o||{}); d.minore=kitMinore({nascita:d.nascita});
  return kitFogliPDF(kitPagine(L, d).slice(1,3), (kitL(L)==='en'? 'Privacy_consent_' : 'Consenso_privacy_')+kitNomeFile(d.cliente)+'.pdf', 'm-cons-scarica');
}
/* fogli A4 (HTML .comp-pg) → PDF scaricato col nome dato; btnId = il pulsante che intanto aspetta */
async function kitFogliPDF(pagine, nomeFile, btnId){
  if(typeof html2canvas!=='function'){ avviso(t('Generatore PDF non disponibile in questa copia.')); return; }
  const btn=document.getElementById(btnId), lab=btn? btn.innerHTML : ''; if(btn){ btn.innerHTML=t('Genero PDF…'); btn.disabled=true; }
  const stage=document.createElement('div'); stage.id='pdf-stage';
  try{
    stage.innerHTML=pagine.join(''); document.body.appendChild(stage);
    const fotogramma=()=>new Promise(r=>(typeof requestAnimationFrame==='function'? requestAnimationFrame : setTimeout)(()=>r()));
    await fotogramma(); await fotogramma();
    const images=[];
    for(const pg of [...stage.children]){
      const canvas=await html2canvas(pg,{scale:2,backgroundColor:'#ffffff',logging:false,useCORS:true,
        onclone:(doc)=>{ try{ doc.documentElement.setAttribute('data-theme','giorno'); }catch(e){} }});
      images.push({bytes:dataUrlToBytes(canvas.toDataURL('image/jpeg',0.92)), w:canvas.width, h:canvas.height});
    }
    const pdf=imagesToPdf(images);
    const blob=new Blob([pdf],{type:'application/pdf'}), u=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=u; a.download=nomeFile; document.body.appendChild(a); a.click();
    setTimeout(()=>{ try{ URL.revokeObjectURL(u); }catch(e){} a.remove(); }, 1500);
  }catch(e){ logErrore('kitPDF:'+nomeFile, e); avviso(t('Errore nella generazione del PDF:')+' '+e.message); }
  finally{ try{ if(stage.parentNode) stage.parentNode.removeChild(stage); }catch(e){} if(btn){ btn.innerHTML=lab; btn.disabled=false; } }
}

/* ── IL FOGLIO DEL CONSENSO nel profilo (06/12/2026) ──
   Il foglio firmato (PDF o foto) sta nella cartella del profilo: documenti/consenso_<giorno del caricamento>.<pdf|jpg|png>,
   così com'è (un documento scritto: regola dei dati grezzi). Nel profilo c'è solo il nome del file (dati_utente.consenso.file).
   documenti/ è fra le sottocartelle che vanno nei backup e nel cliente esportato (PK_GREZZI, 14b-pacchetto.js); non va mai
   al telefono né all'hub. Si apre col programma del PC (ponte tmsFS.apri, electron/main.js); nel browser in una scheda. */
const KIT_DOC_DIR='documenti', KIT_DOC_MAX=15*1024*1024, KIT_DOC_EST={'application/pdf':'pdf', 'image/jpeg':'jpg', 'image/png':'png'};
function kitDocFile(u){ const f=String((u && u.consenso && u.consenso.file)||''); return /^consenso_[\w-]+\.(pdf|jpg|png)$/.test(f)? f : ''; }
function kitDocEst(file){
  const tipo=String((file && file.type)||'').toLowerCase(); if(KIT_DOC_EST[tipo]) return KIT_DOC_EST[tipo];
  if(tipo && !/octet-stream/.test(tipo)) return '';
  const m=String((file && file.name)||'').toLowerCase().match(/\.(pdf|jpe?g|png)$/); return m? (m[1]==='jpeg'? 'jpg' : m[1]) : ''; }
async function kitDocCartella(slug, crea){ const pd=await dataDir.getDirectoryHandle(slug,{create:!!crea}); return pd.getDirectoryHandle(KIT_DOC_DIR,{create:!!crea}); }
/* «caricato il 6/12/2026 · PDF» dal nome del file */
function kitDocDescr(u){ const f=kitDocFile(u); if(!f) return ''; const m=f.match(/^consenso_(\d{4}-\d{2}-\d{2})/), est=f.split('.').pop().toUpperCase();
  return (m? t('caricato il')+' '+kitData(m[1])+' · ' : '')+(est==='PDF'? 'PDF' : t('foto')+' '+est); }
/* carica il foglio firmato del profilo aperto: torna il nome del file, o '' (e dice perché) */
async function kitConsensoCarica(file){
  if(!file) return '';
  if(!dataDir){ avviso(t('Il TMS non è collegato ai dati.')); return ''; }
  if(scrittureBloccate){ mostraBloccoScritture(); return ''; }
  const est=kitDocEst(file);
  if(!est){ avviso(t('Il foglio firmato si carica come PDF o come foto (JPG o PNG).')); return ''; }
  if(!(file.size>0) || file.size>KIT_DOC_MAX){ avviso(t('Il file è vuoto o troppo grande: al massimo 15 MB.')); return ''; }
  const slug=activeProfile, u=DOC.dati_utente||(DOC.dati_utente={}), prima=kitDocFile(u), nome='consenso_'+dataOggi()+'.'+est;
  try{
    const dati=new Uint8Array(await file.arrayBuffer());
    const dd=await kitDocCartella(slug, true), fh=await dd.getFileHandle(nome,{create:true}), w=await fh.createWritable(); await w.write(dati); await w.close();
    if(prima && prima!==nome){ try{ await dd.removeEntry(prima); }catch(e){ logErrore('consenso/togli:'+prima, e); } }
  }catch(e){ logErrore('consenso/carica', e); avviso(t('Non sono riuscito a salvare il foglio firmato:')+' '+(e.message||e)); return ''; }
  /* il giorno della firma, se non è ancora scritto: oggi (si può correggere) */
  const c=(u.consenso && !u.consenso.mio)? Object.assign({}, u.consenso) : {};
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(c.data||''))){ c.data=dataOggi(); c.versione=KIT_VERSIONE; }
  c.file=nome; u.consenso=c; profParamCache[slug]=u;
  persist('corpo'); if(typeof cruscottoInvalida==='function') cruscottoInvalida();
  return nome;
}
/* apre il foglio firmato di un profilo: col programma del PC (lettore PDF, foto) o, nel browser, in una scheda nuova */
async function kitConsensoApri(slug){
  slug=slug||activeProfile; const u=slug===activeProfile? DOC.dati_utente : profParamCache[slug], nome=kitDocFile(u);
  if(!nome || !dataDir) return false;
  try{
    if(dataDir._local && window.tmsFS && typeof window.tmsFS.apri==='function'){ await window.tmsFS.apri(SUBDIR+'/'+slug+'/'+KIT_DOC_DIR+'/'+nome); return true; }
    const dd=await kitDocCartella(slug, false), f=await (await dd.getFileHandle(nome,{create:false})).getFile();
    const url=URL.createObjectURL(new Blob([await f.arrayBuffer()],{type:mimeDi(nome)}));
    if(!window.open(url, '_blank')){ const a=document.createElement('a'); a.href=url; a.download=nome; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(()=>{ try{ URL.revokeObjectURL(url); }catch(e){} }, 60000);
    return true;
  }catch(e){ logErrore('consenso/apri', e); avviso(t('Non riesco ad aprire il foglio firmato:')+' '+(e.message||e)); return false; }
}
/* toglie il foglio firmato del profilo aperto (resta nei backup già fatti) */
async function kitConsensoTogli(){
  const u=DOC.dati_utente||{}, nome=kitDocFile(u); if(!nome) return false;
  if(scrittureBloccate){ mostraBloccoScritture(); return false; }
  if(!await conferma(t('Tolgo il foglio firmato di questo cliente? Resta nei backup già fatti.'), {pericolo:true, testoOk:t('Togli')})) return false;
  try{ const dd=await kitDocCartella(activeProfile, false); await dd.removeEntry(nome); }
  catch(e){ if(!(e && e.name==='NotFoundError')){ logErrore('consenso/togli', e); avviso(t('Non sono riuscito a togliere il foglio firmato:')+' '+(e.message||e)); return false; } }
  delete u.consenso.file; profParamCache[activeProfile]=u; persist('corpo');
  return true;
}
/* la sezione «Privacy» di Profilo › Modifica parametri */
function kitPrivacySezione(u){
  if(coachSoloMe()) return '';   /* il TMS è solo per te: niente consenso da raccogliere */
  const c=(u && u.consenso)||{}, mio=!!c.mio, ti=kitTitolare(), L=kitL(_kitLingua||LANG);
  const campo=(id,lab,v,ph)=>`<div class="field"><label for="${id}">${t(lab)}</label><input id="${id}" value="${esc(v)}"${ph? ` placeholder="${esc(ph)}"` : ''} autocomplete="off"></div>`;
  return `<section class="imp-sez anag-largo" id="m-privacy"><h4>${t('Privacy')}</h4>
    <div class="anag-cons">
      <div class="field"><label for="m-consenso">${t('Giorno della firma del consenso')}</label><input id="m-consenso" type="date" value="${esc((!mio && c.data)||'')}"${mio? ' disabled' : ''}></div>
      <label class="optchk"><input type="checkbox" id="m-consenso-mio"${mio? ' checked' : ''}> <span>${t('Non serve: è il mio profilo (sono io il personal)')}</span></label></div>
    <div id="m-cons-doc"${mio? ' hidden' : ''}>
      <div class="imp-riga anag-doc"><span><b>${t('Foglio da firmare')}</b><span class="lat-nota">${t('Informativa e consenso, 2 pagine A4, col nome del cliente e i tuoi dati di titolare.')}</span></span>
        <span class="anag-azioni"><select id="m-cons-lingua" aria-label="${t('Lingua del foglio')}"><option value="it"${L==='it'? ' selected' : ''}>Italiano</option><option value="en"${L==='en'? ' selected' : ''}>English</option></select><button class="btn btn--sm" id="m-cons-scarica">${ico('scarica','p')}${t('Scarica il PDF')}</button></span></div>
      <div class="imp-riga anag-doc"><span><b>${t('Foglio firmato')}</b><span class="lat-nota" id="m-cons-file"></span></span><span class="anag-azioni" id="m-cons-azioni"></span></div>
      <input type="file" id="m-cons-input" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden>
      <details class="anag-tit"><summary>${t('I tuoi dati di titolare nel foglio')}: <span id="m-tit-sint"></span></summary>
        <div class="row">${campo('m-tit-nome','Nome o ragione sociale',ti.nome)}${campo('m-tit-tel','Telefono',ti.telefono)}</div>
        <div class="row">${campo('m-tit-ind','Indirizzo',ti.indirizzo)}${campo('m-tit-email','Email',ti.email)}</div>
        ${campo('m-tit-cons','Per quanto tieni i dati dopo la fine del rapporto',ti.conservazione, KIT_TESTI[L].conservazioneDef)}
        <div class="lat-nota">${t('Valgono per tutti i clienti e per il kit di benvenuto; restano su questo PC e vanno nei backup.')}</div></details>
      <div class="lat-nota">${t('Il titolare dei dati dei tuoi clienti sei tu: il foglio è un testo base (versione')} ${KIT_VERSIONE}${t('), da controllare, se serve con un consulente privacy. Il foglio firmato resta in questo PC, nella cartella del cliente, e va nei backup; non va al telefono né all’hub.')}</div></div>
  </section>`;
}
/* i comandi della sezione; form() = {cliente, nascita} scritti nella finestra (anche non ancora salvati) */
function kitPrivacyAggancia(form){
  const $=id=>document.getElementById(id), u=()=>DOC.dati_utente||{};
  const mio=$('m-consenso-mio'), dt=$('m-consenso'), doc=$('m-cons-doc');
  if(mio && dt) mio.onchange=()=>{ dt.disabled=mio.checked; if(doc) doc.hidden=mio.checked; };
  const azioni=()=>{
    const f=kitDocFile(u()), s=$('m-cons-file'), g=$('m-cons-azioni'); if(!g) return;
    if(s) s.textContent=f? kitDocDescr(u()) : t('non ancora caricato · PDF o foto, al massimo 15 MB');
    g.innerHTML=f? `<button class="btn btn--sm" id="m-cons-apri">${ico('occhio','p')}${t('Apri')}</button><button class="btn btn--sm" id="m-cons-carica">${ico('carica','p')}${t('Sostituisci')}</button><button class="btn btn--sm" id="m-cons-togli" title="${t('Togli il foglio firmato')}" aria-label="${t('Togli il foglio firmato')}">${ico('cestino','p')}</button>`
                 : `<button class="btn btn--sm" id="m-cons-carica">${ico('carica','p')}${t('Carica il foglio firmato')}</button>`;
    $('m-cons-carica').onclick=()=>{ const inp=$('m-cons-input'); if(inp){ inp.value=''; inp.click(); } };
    if($('m-cons-apri')) $('m-cons-apri').onclick=()=>kitConsensoApri(activeProfile);
    if($('m-cons-togli')) $('m-cons-togli').onclick=async()=>{ if(await kitConsensoTogli()) azioni(); };
  };
  azioni();
  { const inp=$('m-cons-input'); if(inp) inp.onchange=async()=>{ const f=inp.files && inp.files[0]; if(!f) return;
      if(await kitConsensoCarica(f)){ if(dt && !dt.value && u().consenso && u().consenso.data) dt.value=u().consenso.data; azioni(); } }; }
  { const b=$('m-cons-scarica'); if(b) b.onclick=()=>{ const l=$('m-cons-lingua'); kitConsensoPDF(l? l.value : LANG, form? form() : null); }; }
  /* i dati del titolare: si salvano a ogni modifica (valgono per tutti i clienti) */
  const ids={nome:'m-tit-nome', telefono:'m-tit-tel', indirizzo:'m-tit-ind', email:'m-tit-email', conservazione:'m-tit-cons'};
  const sintesi=()=>{ const ti=kitTitolare(), el=$('m-tit-sint'); if(el) el.textContent=ti.nome? [ti.nome, ti.email||ti.telefono].filter(Boolean).join(' · ') : t('ancora da scrivere (nel foglio restano le righe da completare a mano)'); };
  Object.keys(ids).forEach(k=>{ const el=$(ids[k]); if(el) el.onchange=()=>{ const o={}; Object.keys(ids).forEach(j=>{ const x=$(ids[j]); o[j]=x? x.value : ''; }); kitSalvaTitolare(o); sintesi(); }; });
  sintesi();
  { const l=$('m-cons-lingua'), c=$('m-tit-cons'); if(l && c) l.onchange=()=>{ c.placeholder=KIT_TESTI[kitL(l.value)].conservazioneDef; }; }
}
