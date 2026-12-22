/* ── 🔔 PROMEMORIA della sera (il trasporto window.tmsAvvisi sta in nativo.js): ogni sera la
      pesata, il lunedì anche le foto. Si programmano i prossimi 28 giorni e si rifà il conto a
      ogni apertura, pesata o foto: se oggi ti sei già pesato (o hai già fatto le foto) quello di
      stasera non suona. ── */
const AVV_KEY='tms-avvisi', AVV={n:null, err:''};
function avvConf(){ try{ const o=JSON.parse(localStorage.getItem(AVV_KEY)||'{}')||{}; return {on:!!o.on, dieta:o.dieta!==false, ora:/^\d\d:\d\d$/.test(String(o.ora||''))? o.ora : '21:00'}; }catch(e){ return {on:false, dieta:true, ora:'21:00'}; } }
function avvSalvaConf(c){ try{ localStorage.setItem(AVV_KEY, JSON.stringify(c)); }catch(e){} }
function avvLista(adesso){
  const c=avvConf(), dieta=c.dieta && haDietaScheda(); if(!SCHEDA || (!c.on && !dieta)) return [];
  const hm=c.ora.split(':').map(Number), oggi=dataLoc(adesso);
  const fatto=avvFattiOggi(oggi), pesOggi=fatto.pesata, fotoOggi=fatto.foto, dietaOggi=fatto.dieta;
  const out=[];
  /* il report chiesto dal personal: alla prima sera se è da fare adesso, poi ogni settimana nel suo giorno */
  const rc=c.on? repcliConf() : null; let repOra=!!(rc && repcliDovuto(adesso));
  for(let k=0;k<28;k++){
    const d=new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()+k, hm[0], hm[1], 0, 0);
    if(d<=adesso) continue;
    const pesa=c.on && !(k===0 && pesOggi), foto=c.on && d.getDay()===1 && !(k===0 && fotoOggi);
    if(pesa || foto) out.push({id:7000+k, at:d.toISOString(), pagina:pesa?'bil':'foto',
      titolo: pesa&&foto? tt('⚖ Pesata e 📷 foto del lunedì') : pesa? tt('⚖ Pesata della sera') : tt('📷 Foto del lunedì'),
      testo: pesa&&foto? tt('Sali sulla bilancia con TMS Scheda aperta, poi fai le foto dei progressi (fronte, lato, retro).') :
             pesa? tt('Sali sulla bilancia con TMS Scheda aperta.') : tt('Fai le foto dei progressi: fronte, lato, retro.')});
    if(rc && (repOra || (k>0 && +rc.giorno===(d.getDay()+6)%7+1))){ repOra=false;
      out.push({id:7100+k, at:d.toISOString(), pagina:'repcli', titolo:tt('📝 Il tuo personal ti chiede un report'), testo:tt('Come stai andando? Bastano due minuti in TMS Scheda.')}); }
    /* la dieta della sera: se oggi è già segnata, stasera non suona */
    if(dieta && !(k===0 && dietaOggi)) out.push({id:7050+k, at:d.toISOString(), pagina:'alim',
      titolo:tt('🍽 Com’è andata la dieta?'), testo:tt('Segna in TMS Scheda se oggi hai seguito il piano alimentare.')});
  }
  return out;
}
/* la prima volta che c'è un piano alimentare l'APK chiede di poter mandare la domanda della sera */
function dietaPermesso(){
  const c=avvConf(); if(!window.tmsAvvisi || !c.dieta || !haDietaScheda()) return;
  try{ if(localStorage.getItem('tms-dieta-chiesto')) return; localStorage.setItem('tms-dieta-chiesto','1'); }catch(e){ return; }
  window.tmsAvvisi.permesso(true).then(()=>avvPianifica()).catch(()=>{}); }
let _avvT=null;
function avvPianifica(){
  if(!window.tmsAvvisi) return;
  dietaPermesso();
  clearTimeout(_avvT); _avvT=setTimeout(async()=>{
    try{ AVV.n=await window.tmsAvvisi.pianifica(avvLista(new Date())); AVV.err=''; }catch(e){ AVV.err=String((e&&e.message)||e); }
    avvRender(); }, 400);
}
function avvRender(){
  notifAggiorna();
  const c=avvConf(), on=$('avv-on'), ora=$('avv-ora'), st=$('avv-stato'); if(!on) return;
  on.checked=c.on; if(ora) ora.value=c.ora;
  { const dt=$('avv-dieta'); if(dt) dt.checked=c.dieta; }
  if(!st) return;
  if(AVV.err) st.textContent=AVV.err;
  else if(!c.on && !c.dieta) st.textContent=tt('Spenti.');
  else if(!SCHEDA) st.textContent=tt('Partono quando c\'è una scheda.');
  else { const l=avvLista(new Date()); st.textContent=l.length? tt('Il prossimo:')+' '+colQuando(l[0].at)+' — '+l[0].titolo : ''; }
}
async function avvCambia(){
  const c=avvConf(); c.on=!!$('avv-on').checked; c.ora=/^\d\d:\d\d$/.test($('avv-ora').value||'')? $('avv-ora').value : '21:00';
  { const dt=$('avv-dieta'); if(dt) c.dieta=!!dt.checked; }
  if((c.on || c.dieta) && window.tmsAvvisi){
    let ok=false; try{ ok=await window.tmsAvvisi.permesso(true); }catch(e){ ok=false; }
    if(!ok){ c.on=false; c.dieta=false; alert(tt('Android non permette le notifiche a TMS Scheda: abilitale nelle impostazioni del telefono (App › TMS Scheda › Notifiche) e riprova.')); }
  }
  avvSalvaConf(c); avvRender(); avvPianifica(); alimMeta(); if(!$('alim').hidden) renderAlim();
}
/* tocco sul promemoria: si apre la pagina giusta */
function apriDaAvviso(pagina){
  if(!SCHEDA || pagina==='timer') return;   /* fine recupero: si resta dove si era */
  navLivelli=0; mostra('menu');
  if(pagina==='foto'){ navEntra(); mostra('foto'); }
  else if(pagina==='alim'){ if(haDietaScheda()){ navEntra(); renderAlim(); mostra('alim'); } }
  else if(pagina==='repcli'){ if(repcliDovuto()) repcliApri(); }
  else if(window.tmsBLE){ navEntra(); mostra('bil'); renderBil(); bilAvvia(); }
}
window.apriDaAvviso=apriDaAvviso;

/* ── PALLINI DELLE NOTIFICHE INTERNE (02/12/2026, Marco: «se parte il trigger, aperta l'app, nella home vicino alla
      scritta Salute, sulla sua destra, c'è un pallino colorato … rosso se si è in malattia: è una notifica importante;
      blu un'azione da completare: pesarsi, foto, o allenarsi (scheda non ancora chiusa) etc.; giallo una notifica
      (sonno sotto il consigliato). Applichiamo questa logica in tutta l'APK»). Solo dentro l'app, niente notifiche
      di Android. Nel menu un pallino a destra del nome della voce, uno solo, del colore più importante (rosso > blu >
      giallo); dentro la pagina lo stesso pallino sulla riga o sul riquadro che lo causa.
      notifSegnali() dice cosa c'è; notifDisegna() lo mette nella pagina e toglie i pallini che non servono più.
      Le funzioni che cambiano i dati o ridisegnano una pagina chiamano notifAggiorna(): il conto si fa una volta
      sola, subito dopo che hanno finito. Spegnimento: il rosso quando il segnale di malattia si spegne; il blu solo
      ad azione fatta; il giallo anche quando la pagina che lo mostra è stata vista (resta acceso fino all'uscita da
      quella pagina e torna con una notte nuova). «Visto» è uno stato dell'interfaccia, come tms-sed-guardo: non è
      un dato e non va al PC. ── */
const NOTIF_KEY='tms-notif-visti', NOTIF_PESO={rosso:3, blu:2, giallo:1}, NOTIF_PAGINA={scheda:'home'}, NOTIF_TIENI=14;
/* oggi: pesata fatta, foto fatte, dieta segnata (li usano i promemoria della sera e i pallini) */
function avvFattiOggi(oggi){
  return {pesata:PESATE.some(p=>p && p.data===oggi), foto:FOTO_VISTE.some(v=>FOTO[v] && FOTO[v].data===oggi), dieta:!!dietaLeggi().giorni[oggi]}; }
function notifSel(s){ return String(s).replace(/["\\]/g, '\\$&'); }
function notifVisti(){ try{ const o=JSON.parse(localStorage.getItem(NOTIF_KEY)||'{}'); return (o && typeof o==='object' && !Array.isArray(o))? o : {}; }catch(e){ return {}; } }
/* i segnali accesi adesso: [{dove (voce del menu), colore, motivo, posti (selettori dentro la pagina), chiave}].
   Con tutti=true anche i gialli già visti (servono a segnarli). */
function notifSegnali(adesso, tutti){
  adesso=adesso||new Date();
  const out=[], oggi=dataLoc(adesso), tel=!!window.tmsBLE;
  const metti=(dove, colore, motivo, posti, chiave)=>{ out.push({dove:dove, colore:colore, motivo:motivo, posti:posti||[], chiave:chiave||dove}); };
  const prova=f=>{ try{ f(); }catch(e){} };   /* un segnale che non si riesce a calcolare non ferma gli altri */
  if(!SCHEDA) return out;
  const sens=['#imp-voci [data-imp-vai="sens"] .day-name'];
  /* ROSSO · C14: possibile inizio di malattia (lo stesso segnale della riga in cima a Salute e nel menu) */
  prova(()=>{ const r=tel? malTel() : null;
    if(r && r.acceso && r.recente) metti('sal', 'rosso', 'Importante: possibile inizio di malattia', ['#sal-avviso .sal-malattia b'], 'mal'); });
  /* BLU · l'informativa privacy da firmare e riportare al personal (la stessa riga in cima al menu) */
  prova(()=>{ if(privDaFirmare()) metti('menu', 'blu', 'Da fare: firma l\'informativa privacy del tuo personal', ['#privacy-riga > span'], 'privacy'); });
  /* BLU · il report chiesto dal personal (la stessa riga in cima al menu) */
  prova(()=>{ if(repcliDovuto(adesso)) metti('menu', 'blu', 'Da fare: il tuo personal ti chiede un report', ['#repcli-riga > span'], 'repcli'); });
  /* BLU · la seduta coi pesi avviata e non chiusa */
  prova(()=>{ if(!SED.s) return; const gi=sedGi();
    metti('scheda', 'blu', SED.dimenticata? 'Da fare: la seduta è aperta da molte ore, chiudila' : 'Da fare: chiudi la seduta in corso',
      ['#home-fasi [data-hf="p"]'].concat(gi>=0? ['#days [data-go="'+gi+'"] .day-name'] : []), 'sed'); });
  /* BLU · la registrazione cardio in corso, o finita e ancora da salvare */
  prova(()=>{ const r=FC.reg || FC.chiudi; if(!r) return;
    metti('scheda', 'blu', FC.reg? 'Da fare: chiudi la registrazione cardio' : 'Da fare: salva la registrazione cardio',
      ['#home-fasi [data-hf="c"]', '#home-sport [data-fcvai="'+notifSel(fcDiscDi(r))+'"] .day-name'], 'fc'); });
  /* BLU · un giorno iniziato (qualcosa segnato) e non ancora segnato come fatto in fondo; quello della seduta aperta ha già il suo */
  prova(()=>{ const sg=sedGi();
    GIORNI.forEach((g,gi)=>{ if(gi===sg || giornoCompletato(gi)) return;
      if(wrowsDelGiorno(g).some(r=>exFatto(r.rid)) || TOCCATI.has('rpe-'+gi) || TOCCATI.has('min-'+gi))
        metti('scheda', 'blu', 'Da fare: giorno iniziato, segnalo come fatto in fondo',
          ['#home-fasi [data-hf="p"]', '#days [data-go="'+gi+'"] .day-name', '#fine-'+gi], 'giorno|'+g); }); });
  /* BLU · la domanda della dieta in Alimentazione (la stessa che compare nella pagina) */
  prova(()=>{ if(dietaDaChiedere(adesso)) metti('alim', 'blu', 'Da fare: segna se hai seguito la dieta', ['#alim-body .dieta-q .pick-title > span'], 'dieta'); });
  /* BLU · la pesata: la regola dei promemoria della sera (accesi; dall'ora scelta a mezzanotte, finché non è fatta) */
  prova(()=>{ const c=avvConf(); if(!c.on || !tel) return;
    const hm=c.ora.split(':').map(Number); if(adesso.getHours()*60+adesso.getMinutes()<hm[0]*60+hm[1]) return;
    if(!avvFattiOggi(oggi).pesata) metti('bil', 'blu', 'Da fare: la pesata di stasera', ['#bil-tit'], 'pesata'); });
  /* BLU · le foto dei progressi che mancano nella settimana (da lunedì a domenica), coi promemoria accesi o spenti
     (Marco, 02/12: «il pallino blu deve essere anche per la foto progressi quando per quella settimana mancano») */
  prova(()=>{ const manca=fotoMancantiSettimana(adesso); if(!manca.length) return;
    metti('foto', 'blu', 'Da fare: le foto di questa settimana',
      manca.map(v=>'#foto-grid [data-foto="'+v+'"] .foto-lab, #foto-grid [data-foto="'+v+'"] .foto-ok'), 'foto'); });
  /* BLU · Impostazioni: quello che si è fermato e si sistema solo a mano (gli stati di passaggio, «in ricerca» o un
     errore di rete, si sistemano da soli e non hanno il pallino) */
  prova(()=>{ if(tel && ZP.chiave && dispVuole('zepp') && !zpVerde() && !ZP.inCorso)
    metti('col', 'blu', 'Da fare: collega il bracciale', sens.concat('#zp-box .imp-tit > span:first-child'), 'zp'); });
  prova(()=>{ if(hcPuo() && dispHa('hc') && HC.info && HC.info.ok && !hcPronto())
    metti('col', 'blu', 'Da fare: consenti i dati in Health Connect', sens.concat('#hc-box .imp-tit > span:first-child'), 'hc'); });
  prova(()=>{ const st=SEMPRE.st;
    if(window.tmsSeduta && window.tmsSeduta.sempre && sempreVoluto() && sempreDispositivo() && st && st.bluetooth===false)
      metti('col', 'blu', 'Da fare: riaccendi il Bluetooth', sens.concat('#sempre-box .imp-tit > span:first-child'), 'bt'); });
  prova(()=>{ if(colAttivo() && (COL.stato==='illeggibile' || COL.stato==='staccato'))
    metti('col', 'blu', 'Da fare: ricollega il telefono al PC', ['#imp-voci [data-imp-vai="pc"] .day-name', '#col-box .imp-tit > span:first-child'], 'pc'); });
  /* GIALLO · C17: l'ultima notte (finita oggi o ieri) più corta del bisogno di sonno; S1: coi pisolini dello stesso giorno
     (scelta A), quindi si spegne quando notte + pisolini arrivano al bisogno */
  prova(()=>{ if(!tel || !ZPD) return;
    const notti=sonNottiVere().sort((a,b)=>String(a.fine).localeCompare(String(b.fine)));
    const n=notti[notti.length-1], ieri=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-1));
    if(!n || (n.id!==oggi && n.id!==ieri)) return;
    const c=SCHEDA.corpo||{}, b=sonBisogno(c.eta, c.sonno_bisogno);
    const g=pisGiorniTel()[n.id];
    if(sonDormito(n)+(g? g.min : 0)<b.ore*60) metti('sal', 'giallo', 'Da sapere: hai dormito meno del tuo bisogno', ['#sal-sonno-tit'], 'sonno|'+n.id); });
  /* GIALLO · S1: un pisolino di più di 30 minuti finito da meno di mezz'ora: prima di allenarsi meglio aspettare (Walsh 2021,
     inerzia del sonno); sulle voci dell'allenamento */
  prova(()=>{ const p=pisAppenaFinito(adesso); if(!p) return;
    metti('scheda', 'giallo', 'Da sapere: dopo un pisolino lungo aspetta mezz’ora prima di allenarti', ['#home-fasi [data-hf="p"]', '#home-fasi [data-hf="c"]'], 'pisolino|'+p.fine); });
  return tutti? out : notifSpegniVisti(out); }
/* i gialli già visti si spengono; restano accesi solo durante la visita in cui sono stati visti */
function notifSpegniVisti(l){ const v=notifVisti(); return l.filter(s=>s.colore!=='giallo' || !v[s.chiave] || NOTIF.visita.has(s.chiave)); }
function notifPaginaAperta(dove){ const p=$(NOTIF_PAGINA[dove]||dove); return !!(p && !p.hidden); }
/* la pagina che mostra un giallo è aperta: è visto (si ricorda per NOTIF_TIENI giorni, poi si dimentica) */
function notifSegnaVisti(l, adesso){
  NOTIF.visita.forEach((d,k)=>{ if(!notifPaginaAperta(d)) NOTIF.visita.delete(k); });   /* uscito dalla pagina: la visita è finita */
  const v=notifVisti(), lim=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-NOTIF_TIENI)); let cambia=false;
  l.forEach(s=>{ if(s.colore==='giallo' && !v[s.chiave] && notifPaginaAperta(s.dove)){ v[s.chiave]=dataLoc(adesso); NOTIF.visita.set(s.chiave, s.dove); cambia=true; } });
  Object.keys(v).forEach(k=>{ if(!(String(v[k])>=lim)){ delete v[k]; cambia=true; } });
  if(cambia) try{ localStorage.setItem(NOTIF_KEY, JSON.stringify(v)); }catch(e){} }
/* mette i pallini (nel menu e nelle pagine) e toglie quelli spenti; tocca la pagina solo dove cambia qualcosa */
function notifDisegna(){
  NOTIF.prog=false;
  if(!document || !document.body) return;   /* pagina già chiusa */
  const adesso=new Date(), tutti=notifSegnali(adesso, true);
  notifSegnaVisti(tutti, adesso);
  const mappa=new Map();   /* elemento → {colore, motivi} */
  const aggiungi=(el, s)=>{ if(!el) return; const x=mappa.get(el)||{colore:'', motivi:[]};
    if(!x.colore || NOTIF_PESO[s.colore]>NOTIF_PESO[x.colore]) x.colore=s.colore;
    if(!x.motivi.some(m=>m.t===s.motivo)) x.motivi.push({t:s.motivo, p:NOTIF_PESO[s.colore]}); mappa.set(el, x); };
  notifSpegniVisti(tutti).forEach(s=>{
    aggiungi(document.querySelector('#vai-'+s.dove+' .macro-name'), s);
    s.posti.forEach(q=>{ let l=[]; try{ l=document.querySelectorAll(q); }catch(e){} l.forEach(el=>aggiungi(el, s)); }); });
  document.querySelectorAll('[data-notif]').forEach(p=>{ if(!mappa.has(p.parentNode)) p.remove(); });
  mappa.forEach((x, el)=>{
    let p=[...el.children].find(c=>c.hasAttribute('data-notif'));
    if(!p){ p=document.createElement('span'); p.setAttribute('data-notif', '1'); p.setAttribute('role', 'img'); }
    const cls='notif-pt '+x.colore, lab=x.motivi.sort((a,b)=>b.p-a.p).map(m=>tt(m.t)).join(' · ');
    if(p.className!==cls) p.className=cls;
    if(p.getAttribute('aria-label')!==lab) p.setAttribute('aria-label', lab);
    if(el.lastChild!==p) el.appendChild(p); }); }
/* da chiamare quando cambiano i dati o si ridisegna una pagina: il conto si fa una volta sola, appena finito */
function notifAggiorna(){ if(NOTIF.prog) return; NOTIF.prog=true;
  Promise.resolve().then(()=>{ try{ notifDisegna(); }catch(e){ NOTIF.prog=false; } }); }
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) notifAggiorna(); });   /* di ritorno nell'app: l'ora o il giorno possono essere cambiati */
$('vai-col').onclick=()=>colApri(); $('col-da-ben').onclick=()=>colApri('pc'); $('ben-imp').onclick=()=>colApri();
$('zp-salva').onclick=()=>{ zpSalvaChiave(); }; $('zp-prova').onclick=()=>{ zpProva(); }; $('zp-togli').onclick=()=>{ zpTogliChiave(); };
$('zp-sinc').onclick=()=>{ zpSincronizza(true); };
$('disp-scegli').onclick=()=>dispApri(); $('disp-tutorial').onclick=()=>dispRivedi(); $('dispclose').onclick=()=>dispChiudi();
$('dispov').onclick=e=>{ if(e.target===$('dispov')) dispChiudi(); };
$('hc-consenti').onclick=()=>{ hcConsenti(); }; $('hc-leggi').onclick=()=>{ hcSincronizza(true); };
$('hc-apri').onclick=()=>{ try{ if(window.tmsSalute && window.tmsSalute.apri) window.tmsSalute.apri(); }catch(e){} };
$('zp-diag-copia').onclick=()=>{ zpDiagCopia(); };
document.querySelectorAll('#fc-fasi [data-ff]').forEach(b=>{ b.onclick=()=>fcFasi(b.dataset.ff); });
$('sal-aggiorna').onclick=()=>{ salAggiorna(); };
$('sempre-on').onchange=e=>{ try{ localStorage.setItem(SEMPRE_KEY, e.target.checked? '1' : '0'); }catch(x){} natSempre(); svRender(); vbRecupero(); };
/* vibrazioni, sveglie e notifiche del bracciale (15/12/2026) */
$('vb-recupero').onchange=e=>{ const c=vbConf(); c.recupero=!!e.target.checked; vbSalvaConf(c); vbRecupero(); svRender(); };
$('vb-prova').onclick=()=>{ vbProva(); };
$('sv-stile').onchange=e=>{ svStile(e.target.value); };
$('sv-nuova').onclick=()=>{ svEditor(null); };
$('sv-leggi').onclick=()=>{ svLeggi(); };
$('nt-on').onchange=e=>{ ntScegli(e.target.checked, (NT.st && NT.st.app) || []).then(()=>{ if(e.target.checked && NT.st && !NT.st.permesso) ntRender(); }); };
$('nt-permesso').onclick=()=>{ const ts=window.tmsSeduta; if(ts && ts.notificheApri) Promise.resolve(ts.notificheApri()).catch(()=>{}); };
$('nt-scegli').onclick=()=>{ ntApri(); };
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && !window.TmsServizio) ntStato(); });
zpCaricaChiave().then(()=>zpdCarica()).then(()=>{ zpRender(); ZP.pronta=true;
  if(window.TmsServizio){ servizioGiro(); return; }          /* pagina invisibile del servizio: scarica, manda e chiude */
  natSempreAvvio().catch(()=>{});
  setTimeout(()=>{ widgetAggiorna(true); }, 2500);   /* il widget coi dati già sul telefono */
  Promise.resolve(window.tmsSeduta && window.tmsSeduta.widgetAperto && window.tmsSeduta.widgetAperto()).then(r=>{ if(r && r.si) salDaWidget(); }).catch(()=>{});
  setTimeout(()=>{ zpSincAuto().catch(()=>{}); hcSincAuto().catch(()=>{}); }, 3000); }).catch(()=>{ if(window.TmsServizio) servizioFine(null); });
/* uscendo dall'app il widget prende gli ultimi numeri */
document.addEventListener('visibilitychange',()=>{ if(document.hidden && !window.TmsServizio && ZPD) widgetAggiorna(true); });
/* tornando nell'app: i dati del bracciale si rileggono (il servizio può averli scaricati ad app chiusa) e lo stato
   del «sempre collegato» si riprende (anche «Scollega» toccato nella notifica) */
document.addEventListener('visibilitychange',()=>{ if(document.hidden || window.TmsServizio) return;
  if(!ZP.inCorso){ ZPD=null; zpdCarica().then(()=>zpRender()).catch(()=>{}); }
  natSempreAvvio().catch(()=>{}); });
document.querySelectorAll('[data-col-esci]').forEach(b=>{ b.onclick=navIndietro; });
$('col-collega').onclick=colCollega;
$('col-qr').onclick=qrApri;
$('qrscan-x').onclick=qrChiudi;
$('col-ora').onclick=()=>{ COL.msg=''; colGiro(); };
$('col-cambio').onclick=()=>{ ripFoglio(); };
$('col-stacca').onclick=async()=>{ if(confirm(tt('Il telefono smette di scambiare dati col PC (quelli già arrivati restano). Continuo?'))) colStacca(); };
$('avv-on').onchange=avvCambia; $('avv-ora').onchange=avvCambia; $('avv-dieta').onchange=avvCambia;

/* ── suggerimento d'installazione (solo se non già installata) ── */
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e; mostraInstallHint(); });
function isStandalone(){ try{ return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone===true; }catch(e){ return false; } }
function mostraInstallHint(){
  const boxes=[$('install-hint'),$('install-hint-2')];
  if(isStandalone()){ boxes.forEach(b=>{ if(b) b.hidden=true; }); return; }
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent||'');
  let html;
  if(deferredInstall) html=tt('<b>Installa l’app sul telefono</b> per averla sempre a portata di mano: ')+'<button type="button" id="btn-install" class="vbtn" style="font-weight:bold">'+tt('Installa')+'</button>';
  else if(ios) html=tt('<b>Aggiungi l’app alla schermata Home</b>: tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>«Aggiungi alla schermata Home»</b>. Da lì funziona anche offline.');
  else html=tt('<b>Aggiungi l’app alla schermata Home</b>: menu del browser (⋮) → <b>«Installa app»</b> o <b>«Aggiungi a schermata Home»</b>. Da lì funziona anche offline.');
  boxes.forEach(b=>{ if(b){ b.innerHTML=html; b.hidden=false; } });
  const bi=document.getElementById('btn-install');
  if(bi) bi.onclick=async()=>{ try{ await deferredInstall.prompt(); }catch(e){} deferredInstall=null; mostraInstallHint(); };
}

/* ── avvio + service worker (offline & auto-aggiornamento) ── */
durRipristina().then(lingua=>{ if(lingua){ location.reload(); return new Promise(()=>{}); } })
  .then(()=>leggiScheda()).then(d=>{ SCHEDA=(validaScheda(d)?d:null); avvia(); }).catch(()=>{ SCHEDA=null; avvia(); }).then(()=>{ colAvvia(); });
if('serviceWorker' in navigator){ try{ navigator.serviceWorker.register('sw.js'); }catch(e){} }
