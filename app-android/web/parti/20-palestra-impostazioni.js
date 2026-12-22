/* ── LA MIA PALESTRA (B6 e P1, 01/12/2026, elenco di Marco; posto deciso in Doc/coordinamento/PIANO_MIGLIORIE_UI.md).
      La scrive il COACH nel TMS sul PC (Marco: «le palestre vivono all'interno dell'app del coach e non del cliente»)
      e arriva con la scheda (extra.palestra): qui si legge e basta, in Impostazioni › La mia palestra. Senza, i valori
      di serie, gli stessi del PC. Sotto i campi degli esercizi col bilanciere, l'EZ o i manubri (attrezzatura del
      catalogo, la mappa arriva con la scheda) una riga dice cosa caricare; se i kg non si possono caricare, il più
      vicino. Niente pannelli (R11). ── */
/* 01/12/2026, Marco: «esiste il bilanciere EZ e i manubri possono essere modulari, quindi peso manubrio scarico più
   dischi per manubrio, o set, dove vanno di kg in kg fino a 10 kg e poi di 2 kg in 2 kg fino a 50». */
const PAL_KEY='tms-palestra', PAL_TUTTI=[25,20,15,10,5,2.5,2,1.25,1,0.5];
const PAL_MAN_DEF={tipo:'set', p1:1, fino:10, p2:2, max:50};
const PAL_DEF={bil:20, ez:10, dischi:[25,20,15,10,5,2.5,1.25], man:PAL_MAN_DEF};
/* manubri: {tipo:'set', p1, fino, p2, max} o {tipo:'mod', manico}; la 1.13.0 salvava solo il passo (un numero) */
function palMan(m){
  if(m && typeof m==='object' && m.tipo==='mod') return {tipo:'mod', manico:Math.max(0, +m.manico||0)};
  if(m && typeof m==='object' && m.tipo==='set'){ const p1=+m.p1>0? +m.p1 : 1, fino=Math.max(p1, +m.fino||10), p2=+m.p2>0? +m.p2 : 2, max=Math.max(fino, +m.max||50); return {tipo:'set', p1, fino, p2, max}; }
  if(+m>0) return {tipo:'set', p1:+m, fino:50, p2:+m, max:50};
  return Object.assign({}, PAL_MAN_DEF);
}
function palLeggi(){ try{ const o=JSON.parse(localStorage.getItem(PAL_KEY)||'null'); if(o && Array.isArray(o.dischi) && o.dischi.length){ o.man=palMan(o.man); if(!(+o.ez>=0) || o.ez===undefined) o.ez=PAL_DEF.ez; return o; } }catch(e){} return null; }
/* pesi dei manubri di un set, in ordine */
function palPesiSet(m){ m=palMan(m); const o=[]; for(let x=m.p1; x<=m.fino+1e-9; x+=m.p1) o.push(Math.round(x*100)/100);
  for(let x=(o.length? o[o.length-1] : 0)+m.p2; x<=m.max+1e-9; x+=m.p2) o.push(Math.round(x*100)/100); return o; }
function palScrivi(o){ try{ localStorage.setItem(PAL_KEY, JSON.stringify(o)); }catch(e){} }
/* la palestra scelta dal coach per la scheda di adesso (PC dalla 1.1.50), ripulita; null = valori di serie */
function palDalCoach(){
  const p=SCHEDA && (SCHEDA.palestra || (SCHEDA.extra && SCHEDA.extra.palestra));
  if(!p || typeof p!=='object') return null;
  const dischi=(Array.isArray(p.dischi)? p.dischi : []).map(Number).filter(x=>x>0 && x<=50).sort((a,b)=>b-a);
  if(!dischi.length) return null;
  const n=(x,d)=>(x==null || x==='' || !isFinite(+x) || +x<0)? d : +x;
  return {nome:String(p.nome||'').slice(0,60), bil:n(p.bil,PAL_DEF.bil), ez:n(p.ez,PAL_DEF.ez), dischi, man:palMan(p.man),
    attrezzi:Array.isArray(p.attrezzi)? p.attrezzi.map(String) : null}; }
function palUsa(){ return palDalCoach()||PAL_DEF; }
function palN(x){ x=Math.round(x*1000)/1000; const s=String(x); return LANGP==='en'? s : s.replace('.',','); }
/* esercizi della scheda col bilanciere (dal catalogo del coach) */
function eBilanciere(nome){ const l=(SCHEDA && (SCHEDA.bilanciere || (SCHEDA.extra && SCHEDA.extra.bilanciere)))||[]; return Array.isArray(l) && l.indexOf(String(nome||'').trim())>=0; }
/* attrezzo dell'esercizio (dal catalogo del coach): 'bilanciere', 'bilanciere ez', 'manubri' o '' (PC dalla 1.1.50:
   mappa `attrezzi`; prima solo la lista `bilanciere`) */
function attrezzoDi(nome){ nome=String(nome||'').trim();
  const m=(SCHEDA && (SCHEDA.attrezzi || (SCHEDA.extra && SCHEDA.extra.attrezzi)))||null;
  if(m && typeof m==='object' && m[nome]) return String(m[nome]);
  return eBilanciere(nome)? 'bilanciere' : ''; }
/* cosa mettere per lato (funzione pura): {sotto} sotto il bilanciere, {lato:[…]} se si carica esatto, altrimenti
   anche {vicino}: il totale caricabile più vicino (a pari distanza quello più leggero). Coppie di dischi senza limite. */
function palCarica(kg, pal){
  pal=pal||PAL_DEF; kg=+kg||0; const bar=+pal.bil||0;
  const dischi=[...new Set((pal.dischi||[]).map(Number).filter(x=>x>0))].sort((a,b)=>b-a);
  if(!(kg>0) || !dischi.length) return null;
  if(kg<bar-1e-9) return {bar, sotto:true};
  const U=x=>Math.round(x*100), T=U((kg-bar)/2), D=dischi.map(U), M=T+D[0];
  const n=new Array(M+1).fill(Infinity), da=new Array(M+1).fill(-1); n[0]=0;
  for(let x=1;x<=M;x++) D.forEach((d,j)=>{ if(d<=x && n[x-d]+1<n[x]){ n[x]=n[x-d]+1; da[x]=j; } });
  const lato=x=>{ const o=[]; while(x>0 && da[x]>=0){ o.push(dischi[da[x]]); x-=D[da[x]]; } return o.sort((a,b)=>b-a); };
  if(n[T]<Infinity) return {bar, lato:lato(T)};
  let giu=T, su=T; while(giu>0 && n[giu]===Infinity) giu--; while(su<M && n[su]===Infinity) su++;
  const x=(n[su]<Infinity && (su-T)<(T-giu))? su : giu;
  return {bar, lato:lato(x), vicino:Math.round((bar+2*x/100)*1000)/1000};
}
/* la riga sotto i campi: bilanciere (e EZ) coi dischi per lato; manubri a set (il peso che c'è) o modulari (manubrio
   scarico + dischi per lato). attr = attrezzo dell'esercizio; senza, il bilanciere */
function palTesto(kg, attr){
  const pu=palUsa(); attr=attr||'bilanciere'; kg=+kg||0;
  if(attr==='manubri'){
    const m=palMan(pu.man);
    if(m.tipo==='set'){ if(!(kg>0)) return ''; const pesi=palPesiSet(m); if(!pesi.length) return '';
      if(pesi.some(x=>Math.abs(x-kg)<1e-6)) return tt('Manubri da')+' '+palN(kg)+' kg';
      if(kg>pesi[pesi.length-1]) return tt('Manubri')+': '+tt('più pesanti di')+' '+palN(pesi[pesi.length-1])+' kg '+tt('non ci sono');
      const v=pesi.reduce((b,x)=>Math.abs(x-kg)<Math.abs(b-kg)-1e-9? x : b, pesi[0]);
      return tt('Manubri')+' · '+tt('più vicino')+': '+palN(v)+' kg'; }
    return palTestoBar(palCarica(kg, {bil:m.manico, dischi:pu.dischi}), tt('Manubrio')); }
  if(attr==='bilanciere ez') return palTestoBar(palCarica(kg, {bil:(pu.ez!=null? pu.ez : PAL_DEF.ez), dischi:pu.dischi}), tt('EZ'));
  return palTestoBar(palCarica(kg, pu), tt('Bilanciere'));
}
function palTestoBar(c, nome){
  if(!c) return '';
  if(c.sotto) return tt('meno del bilanciere')+' ('+palN(c.bar)+' kg)';
  const lato=c.lato.length? c.lato.map(palN).join(' + ') : '';
  if(c.vicino==null) return lato? nome+' '+palN(c.bar)+' kg · '+tt('per lato')+': '+lato : tt('solo il bilanciere')+' ('+palN(c.bar)+' kg)';
  return nome+' '+palN(c.bar)+' kg · '+tt('più vicino')+': '+palN(c.vicino)+' kg'+(lato? ' ('+tt('per lato')+' '+lato+')' : '');
}
function palRiga(rid){ const el=$('dischi-'+rid), inp=$('p-'+rid); if(!el || !inp) return; const r=rowById(rid);
  el.textContent=palTesto(String(inp.value).replace(',','.'), attrezzoDi(r && nomeFatto(r))); }   /* con la sostituzione (B8), l'attrezzo di quello fatto */
function palRigheTutte(){ document.querySelectorAll('.ex-dischi').forEach(el=>palRiga(String(el.id).replace('dischi-',''))); }
document.addEventListener('input', e=>{ const id=(e.target && e.target.id)||''; if(/^p-\d+$/.test(id)) palRiga(id.slice(2)); });
/* Impostazioni › La mia palestra: quella del coach, da leggere */
const PAL_ALTRI=[['kettlebell','Kettlebell'],['cavi','Cavi'],['macchina','Macchine'],['bande elastiche','Bande elastiche'],['fitball','Fitball'],['palla medica','Palla medica'],['foam roller','Foam roller']];
function palRender(){
  const box=$('pal-box'); if(!box) return;
  const pc=palDalCoach(), u=pc||PAL_DEF, m=palMan(u.man), at=pc && pc.attrezzi, ha=a=>!at || at.indexOf(a)>=0;
  { const n=$('pal-nome'); if(n) n.textContent=pc? (pc.nome||tt('La tua palestra')) : tt('Valori di serie'); }
  { const pl=$('pal-pill'); if(pl){ pl.textContent=pc? tt('dal tuo coach') : tt('di serie'); pl.classList.toggle('si', !!pc); } }
  const kg=x=>palN(x)+' kg', pill=x=>'<span class="pal-disco">'+esc(x)+'</span>', riga=(lab,val)=>'<div class="col-lab">'+esc(tt(lab))+'</div>'+val;
  let h='';
  if(ha('bilanciere')) h+=riga('Bilanciere', '<div class="pal-val">'+kg(u.bil)+'</div>');
  if(ha('bilanciere ez')) h+=riga('Bilanciere EZ', '<div class="pal-val">'+kg(u.ez!=null? u.ez : PAL_DEF.ez)+'</div>');
  if(ha('bilanciere') || ha('bilanciere ez') || (ha('manubri') && m.tipo==='mod')) h+=riga('Dischi (kg)', '<div class="pal-dischi">'+u.dischi.map(x=>pill(palN(x))).join('')+'</div>');
  if(ha('manubri')) h+=riga('Manubri', '<div class="pal-val">'+esc(m.tipo==='mod'? tt('modulari, manubrio scarico')+' '+kg(m.manico)
    : tt('a set: ogni')+' '+kg(m.p1)+' '+tt('fino a')+' '+kg(m.fino)+', '+tt('poi ogni')+' '+kg(m.p2)+' '+tt('fino a')+' '+kg(m.max))+'</div>');
  const altri=at? PAL_ALTRI.filter(x=>at.indexOf(x[0])>=0).map(x=>tt(x[1])) : [];
  if(altri.length) h+=riga('Attrezzi e macchine', '<div class="pal-dischi">'+altri.map(pill).join('')+'</div>');
  if(!h) h='<div class="pal-val">'+esc(tt('Nessun attrezzo: solo esercizi a corpo libero.'))+'</div>';
  const el=$('pal-elenco'); if(el) el.innerHTML=h;
}

/* ── IMPOSTAZIONI A SOTTO-PAGINE (01/12/2026, Marco: «nelle impostazioni dell'apk voglio dei sotto menu con la stessa
      estetica della parte cardio, es. smart band è un sotto menù»). In cima l'elenco delle voci (come le discipline
      del Cardio: nome, una riga sotto, freccia); toccandone una si apre solo quella sezione, col titolo nella barra in
      alto; «Indietro» torna all'elenco. Lingua e «Seguici» restano sotto l'elenco. ── */
let IMP_SEZ='', IMP_DIRETTO=false;   /* diretto: sotto-pagina aperta da un'altra parte dell'app (Indietro ci torna) */
const IMP_VOCI=[['pc','TMS sul PC'], ['sens','Smart band e orologi'], ['pal','La mia palestra'], ['avv','Promemoria'], ['vista','Cosa vedi']];
function impDisponibile(k){ try{ return k==='pc'? !!colPuo() : k==='sens'? !!(window.tmsBLE || apPuo()) : k==='avv'? !!window.tmsAvvisi : true; }catch(e){ return k==='pal'; } }
function impMeta(k){
  try{
    if(k==='pc') return colAttivo()? tt('collegato al PC')+(COL.ultimo? ' · '+tt('controllato alle')+' '+colOraBreve(COL.ultimo) : '') : tt('non collegato');
    if(k==='sens'){ if(apPuo()) return tt('Salute di Apple'); const d=dispScelto(); return d? dispNome(d) : tt('nessun dispositivo'); }
    if(k==='pal'){ const p=palDalCoach(); return p? (p.nome||tt('dal tuo coach')) : tt('valori di serie'); }
    if(k==='avv'){ const c=avvConf(), L=svLette(), n=L? L.lista.filter(a=>a.on).length : 0;
      return ((c.on || c.dieta)? tt('ogni sera alle')+' '+c.ora : tt('spenti'))+(n? ' · '+n+' '+tt(n===1? 'sveglia' : 'sveglie') : ''); }
    if(k==='vista'){ const n=VISTA_VOCI.filter(v=>!vistaOn(v[0])).length; return n? n+' '+tt(n===1? 'spento' : 'spenti') : tt('tutto acceso'); }
  }catch(e){}
  return '';
}
function impVoci(){
  notifAggiorna();
  const box=$('imp-voci'); if(!box) return;
  box.innerHTML=IMP_VOCI.filter(v=>impDisponibile(v[0])).map(v=>{ const m=impMeta(v[0]);
    return '<button type="button" class="day-card" data-imp-vai="'+v[0]+'"><span class="day-l"><span class="day-name">'+esc(tt(v[1]))+'</span>'+
      (m? '<span class="day-meta">'+esc(m)+'</span>' : '')+'</span><span class="day-r"><span class="chev">'+ico('avanti')+'</span></span></button>'; }).join('');
  box.querySelectorAll('[data-imp-vai]').forEach(b=>{ b.onclick=()=>{ navEntra(); IMP_DIRETTO=false; impMostra(b.getAttribute('data-imp-vai')); }; });
}
function impMostra(k){
  IMP_SEZ=k||'';
  document.querySelectorAll('#col .imp-pag').forEach(p=>{ p.hidden=(p.getAttribute('data-imp')!==IMP_SEZ); });
  const v=$('imp-voci'), a=$('imp-app'); if(v) v.hidden=!!IMP_SEZ; if(a) a.hidden=!!IMP_SEZ;
  if(!IMP_SEZ) impVoci(); else if(IMP_SEZ==='pal') palRender(); else if(IMP_SEZ==='vista') vistaRender();
  if(IMP_SEZ==='avv'){ svRender(); ntStato(); }   /* sveglie e avvisi del bracciale (in Promemoria dal 15/12/2026): lo stato del permesso delle notifiche */
  try{ barraAggiorna(); window.scrollTo(0,0); }catch(e){}
}
/* ── COSA VEDI (07/12/2026, Marco: «voglio che il controllo sia dalla parte del cliente e non del coach; unico controllo
      del coach è sulle kcal delle diete; di base però parte sempre tutto acceso»). In Impostazioni › Cosa vedi il cliente
      spegne da sé le parti che non vuole: leghe, coppe, feste e serie; colori del peso e obiettivo; Stato in Salute;
      avviso di possibile malattia; andature di corsa; musica, fanfara e vibrazioni. Si salva solo la scelta, per il
      telefono (localStorage tms-vista: {chiave:false} per le spente; senza = acceso), e non va al PC. Spegnere nasconde
      e basta: i dati si raccolgono e arrivano al PC come prima. Le kcal della dieta (piano, pasti, dieta suggerita) le
      decide il personal: SCHEDA.corpo.kcalDieta === false le nasconde (senza la chiave, da un PC vecchio, si vedono). ── */
const VISTA_VOCI=[['gioco','Leghe, coppe, feste e serie','i record restano, coi numeri'], ['peso','Colori del peso e obiettivo','la linea del peso resta, neutra'],
  ['stato','Stato in Salute','HRV, battito a riposo, SpO2, pelle, respirazione e stress'], ['malattia','Avviso di possibile malattia','dai dati del bracciale'],
  ['andature','Andature di corsa','dalla prova scritta dal tuo personal'], ['suoni','Musica, fanfara e vibrazioni','della pesata e delle feste; il timer di recupero suona sempre']];
function vistaConf(){ try{ const o=JSON.parse(localStorage.getItem('tms-vista')||'{}'); return (o && typeof o==='object' && !Array.isArray(o))? o : {}; }catch(e){ return {}; } }
function vistaOn(k){ return vistaConf()[k]!==false; }
function vistaSegna(k, on){ const o=vistaConf(); if(on) delete o[k]; else o[k]=false; try{ localStorage.setItem('tms-vista', JSON.stringify(o)); }catch(e){} }
function kcalDieta(){ return !(SCHEDA && SCHEDA.corpo && SCHEDA.corpo.kcalDieta===false); }
function vistaRender(){
  const box=$('vista-box'); if(!box) return;
  box.innerHTML=VISTA_VOCI.map(v=>'<label class="col-riga"><input type="checkbox" data-vista="'+v[0]+'"'+(vistaOn(v[0])? ' checked' : '')+'><span>'+esc(tt(v[1]))+
    '<br><small class="fine">'+esc(tt(v[2]))+'</small></span></label>').join('');
  box.querySelectorAll('[data-vista]').forEach(c=>{ c.onchange=()=>{ vistaSegna(c.getAttribute('data-vista'), c.checked); vistaApplica(); }; });
  const n=$('vista-nota'); if(n) n.innerHTML=esc(tt('Spegni quello che non ti serve: sparisce solo da questo telefono. I dati arrivano al tuo personal come prima.'))+
    (kcalDieta()? '' : ' '+esc(tt('Le kcal della dieta le ha nascoste il tuo personal.')));
}
/* dopo un cambio: si ridisegna quello che c'è a vista (le pagine chiuse si disegnano quando si aprono) */
function vistaApplica(){
  [()=>renderSerie(), ()=>renderRecCard(), ()=>{ if(!$('rec').hidden) renderRec(); }, ()=>renderAndamento(), ()=>malMenu(), ()=>renderSal(),
   ()=>fcRenderAndature(), ()=>notifAggiorna()].forEach(f=>{ try{ f(); }catch(e){} });
}
function colSegnoPesata(p){
  if(!colAttivo()) return '';
  if(p.pc) return ' <span class="pc-ok" title="'+esc(tt('arrivata al PC'))+'">'+ico('check')+esc(tt('al PC'))+'</span>';
  if(p.ev) return ' <span class="pc-via" title="'+esc(tt('in viaggio verso il PC'))+'">⏳</span>';
  return '';
}

/* ── ⬆ APK nuovo: dal 18/11/2026 su GitHub. «PUBBLICA» sul PC mette
      l'APK fra gli allegati della release del TMS e scrive scheda/versione.json sul sito (GitHub Pages):
      {versione, file, sha256, url, pubblicata}. L'app lo legge all'avvio e poi al massimo ogni 6 ore
      (APK_OGNI); senza rete tace e riprova dopo mezz'ora. Al sì scarica il plugin nativo (tmsAggiorna,
      in nativo.js): solo da https://github.com/marcomartinellione-create/TMS/…, con l'impronta SHA-256
      controllata prima di passarlo all'installer di Android, che chiede comunque conferma. Su GitHub
      viaggia SOLO l'APK: scheda, pesate e foto passano dall'hub del TMS, cifrate. ── */
const APK_FONTE='https://marcomartinellione-create.github.io/TMS/scheda/versione.json';
const APK_URL_OK='https://github.com/marcomartinellione-create/TMS/';
const APK_OGNI=6*3600*1000, APK_RIPROVA=30*60*1000;
function colVer(v){ return String(v||'').split('.').map(x=>parseInt(x,10)||0); }
function colVerMaggiore(a,b){ const x=colVer(a), y=colVer(b); for(let i=0;i<3;i++){ if((x[i]||0)!==(y[i]||0)) return (x[i]||0)>(y[i]||0); } return false; }
function apkValido(v){ return !!(v && /^\d+\.\d+\.\d+$/.test(String(v.versione||'')) && /^[\w.-]+\.apk$/.test(String(v.file||''))
  && /^[0-9a-f]{64}$/i.test(String(v.sha256||'')) && String(v.url||'').indexOf(APK_URL_OK)===0); }
async function colApk(forza){
  const A=window.tmsAggiorna; if(!A || typeof fetch!=='function') return;
  const ora=Date.now();
  if(COL.apkInCorso || (!forza && COL.apkControllo && ora-COL.apkControllo<APK_OGNI)) return;
  COL.apkInCorso=true;
  let v=null;
  try{
    const ctrl=(typeof AbortController==='function')? new AbortController() : null, to=setTimeout(()=>{ if(ctrl) ctrl.abort(); }, 12000);
    const fonte=String(window.TMS_APK_FONTE||APK_FONTE);
    const r=await fetch(fonte+(fonte.indexOf('?')<0 && /^https:/.test(fonte)?'?t='+Math.floor(ora/600000):''), {cache:'no-store', signal:ctrl?ctrl.signal:undefined});
    clearTimeout(to);
    if(r && r.ok){ v=await r.json(); COL.apkControllo=ora; }   /* senza rete: niente, si riprova al prossimo giro */
  }catch(e){ v=null; }
  finally{ COL.apkInCorso=false; }
  const att=String(window.TMS_APK_VERSIONE||'');
  if(!apkValido(v) || !att || !colVerMaggiore(v.versione, att)){ if(v) COL.apk=null; colRender(); return; }
  COL.apk=v; colRender();
  if(COL.chiestoApk===v.versione) return;
  COL.chiestoApk=v.versione;
  if(confirm(tt('C\'è TMS Scheda')+' '+v.versione+' '+tt('(adesso hai la')+' '+att+').\n'+tt('La installo? Android ti chiede di confermare; scheda, bozza e pesate restano.'))) await colInstallaApk();
}
async function colInstallaApk(){
  const v=COL.apk; if(!v || COL.apkScarico || !window.tmsAggiorna) return;
  COL.apkScarico=true; colRender();
  try{ const r=await window.tmsAggiorna.scarica(String(v.url), String(v.sha256));
    if(r && r.permesso===false) alert(tt('Android chiede il permesso: consenti a TMS Scheda di «installare app sconosciute», poi torna qui e tocca di nuovo «Installa».')); }
  catch(e){ alert(tt('Aggiornamento non riuscito:')+' '+((e&&e.message)||e)); }
  finally{ COL.apkScarico=false; colRender(); }
}

/* ── 📷 «Inquadra il QR» (25/11/2026, richiesta di Marco): il PC mostra il codice del cliente come QR
      (contenuto «TMS:» + l'hub del personal + «/» + il codice; senza hub, quello di prima); qui la fotocamera lo legge col lettore di codici di Android
      (BarcodeDetector) e il collegamento parte da solo. Sui telefoni senza lettore resta il codice da scrivere. ── */
const QRS={stream:null, t:0, det:null};
function qrPuo(){ return typeof window.BarcodeDetector==='function' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function qrAperto(){ const ov=$('qrscan'); return !!ov && !ov.hidden; }
/* dal testo letto, {codice, hub} (solo i QR del TMS: «TMS:» + [hub + «/»] + 20 lettere e cifre); null se non è uno dei nostri */
function qrCodiceDa(testo){
  const m=String(testo||'').trim().match(/^TMS:(?:([A-Z0-9.-]+)\/)?([A-Z0-9-]+)$/i); if(!m) return null;
  const c=colPulito(m[2]), hub=m[1]? colHubDa(m[1]) : '';
  return (c.length===COL_LUNGO && hub!==null)? {codice:c, hub:hub} : null; }
async function qrApri(){
  if(!qrPuo()) return;
  try{ QRS.det=new window.BarcodeDetector({formats:['qr_code']}); }catch(e){ alert(tt('Questo telefono non riesce a leggere i QR: scrivi il codice.')); return; }
  const ov=$('qrscan'), v=ov.querySelector('video'); ov.hidden=false;
  try{ QRS.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}, audio:false}); v.srcObject=QRS.stream; await v.play(); }
  catch(e){ qrChiudi(); alert(tt('Senza il permesso della fotocamera non posso leggere il QR: scrivi il codice.')); return; }
  const giro=async()=>{ if(!qrAperto()) return;
    try{ const r=await QRS.det.detect(v); const c=(r||[]).map(x=>qrCodiceDa(x&&x.rawValue)).find(Boolean); if(c){ qrTrovato(c); return; } }catch(e){}
    QRS.t=setTimeout(giro, 250); };
  giro(); }
function qrChiudi(){
  clearTimeout(QRS.t);
  if(QRS.stream){ try{ QRS.stream.getTracks().forEach(t=>t.stop()); }catch(e){} QRS.stream=null; }
  const ov=$('qrscan'); if(ov){ ov.hidden=true; const v=ov.querySelector('video'); if(v) try{ v.srcObject=null; }catch(e){} } }
function qrTrovato(q){
  qrChiudi(); try{ if(navigator.vibrate) navigator.vibrate(60); }catch(e){}
  const inp=$('col-codice'); if(inp) inp.value=q.codice.match(/.{1,4}/g).join('-');
  const ih=$('col-hub'); if(ih) ih.value=q.hub? colHubCorto(q.hub) : '';
  colCollega(); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden && qrAperto()) qrChiudi(); });
/* — tendina delle sezioni collegate (27/11/2026, Marco: «le parti di "collega" "scollega" sono nascoste in un menù a
     tendina se è tutto green, collegato; solo se non è collegato nulla compare il prompt "collega"») — */
function impTendina(id, ok){
  const b=$(id); if(!b) return;
  const era=b.classList.contains('imp-ok');
  b.classList.toggle('imp-ok', !!ok);
  if(!ok || !era) b.classList.remove('aperta');
  const t=b.querySelector('.imp-apri'); if(t) t.setAttribute('aria-expanded', b.classList.contains('aperta')? 'true' : 'false'); }
document.addEventListener('click', e=>{ const t=e.target && e.target.closest && e.target.closest('.imp-apri'); if(!t) return;
  const b=$(t.getAttribute('data-apri')); if(!b) return; b.classList.toggle('aperta'); t.setAttribute('aria-expanded', b.classList.contains('aperta')? 'true' : 'false'); });
/* ── schermata «⚙ Impostazioni» (27/11/2026, Marco: «dove ora esiste "collegamento e promemoria" metti impostazioni,
      mettici collegamento e promemoria e spostaci lingua e qrcode, lasciando in alto solo il battito cardiaco»):
      collegamento col TMS (solo nell'APK), promemoria (solo nell'APK), lingua e QR (sempre). Gli id restano quelli
      di prima (#col, #vai-col, #lang-btn, #qr-btn). ── */
function colAvvisoMenu(testo){ COL.avviso=testo; clearTimeout(COL.avvisoT); COL.avvisoT=setTimeout(()=>{ COL.avviso=''; colRender(); }, 15000); colRender(); }
async function colCollega(){
  if(!colPuo()) return;
  const codice=colPulito($('col-codice').value), hub=colHubDa($('col-hub')? $('col-hub').value : '');
  if(hub===null){ alert(tt('Il nome dell\'hub non va bene: scrivilo come te l\'ha dato il tuo personal (per esempio marco-rossi).')); return; }
  if(codice.length!==COL_LUNGO){ alert(tt('Il codice ha 20 lettere e numeri: te lo dà il tuo personal (nel suo TMS, ⚙ Impostazioni › Telefono collegato).')); return; }
  COL.msg=tt('Controllo il codice…'); COL.msgErr=false; colRender();
  let id, st=null;
  COL.hubProva=hub||COL_HUB;   /* finché il collegamento non c'è, l'hub scritto */
  try{
    id=await colIdentita(codice);
    const lista=await colListaPc(codice, id.lid);
    const fs=lista.find(x=>x.nome==='stato.json');
    if(fs && typeof fs.testo==='string'){ try{ st=await colDecifra(fs.testo, codice); }catch(e){ st=null; } }
  }catch(e){ COL.hubProva=''; COL.msgErr=true;
    COL.msg=e.stato? (hub? tt('Codice sconosciuto su questo hub: controlla il codice e il nome dell\'hub, o chiedi al tuo personal un codice nuovo.') : tt('Codice sconosciuto: controlla di averlo scritto giusto, o chiedi al tuo personal un codice nuovo.'))
      : String((e&&e.message)||e)+(hub? ' '+tt('Controlla anche il nome dell\'hub.') : '');
    colRender(); return; }
  COL.hubProva='';
  const pr=(st && st.tipo==='tms-stato' && st.profilo)||{};
  colSalvaConf(Object.assign({codice:codice, lid:id.lid, slug:pr.slug||'cliente', nome:pr.nome||''}, hub? {hub:hub} : {}));
  COL.chiesto={}; COL.firmaScritta=''; colScrittaAzzera(); COL.stato=''; COL.msgErr=false; COL.msg=pr.nome? tt('Collegato a')+' «'+pr.nome+'».' : tt('Collegato'); $('col-codice').value=''; if($('col-hub')) $('col-hub').value='';
  colRender(); colGiro();
}
function colStacca(){
  const c=colConf(); colSalvaConf({}); COL.id=null; COL.idDi=''; COL.stato=''; COL.firmaScritta=''; colScrittaAzzera(); COL.rifiutata=false;
  /* la scheda resta sul telefono come una scheda normale, non più collegata */
  if(colCollegata()){ SCHEDA.collegata=false; salvaScheda(SCHEDA); }
  COL.msgErr=false; COL.msg=c.nome? tt('Scollegato da')+' «'+c.nome+'».' : ''; colRender();
}
function colApri(sez){ try{ fcStato(FC.stato); zpRender(); dispRender(); if(dispHa('hc')) hcControlla(); palRender(); }catch(e){} navEntra();
  IMP_DIRETTO=(typeof sez==='string' && !!sez); impMostra(typeof sez==='string'? sez : ''); if(!SCHEDA){ $('benvenuto').hidden=true; ['menu','home','alim','foto','bil','fc','sal'].forEach(x=>{ $(x).hidden=true; }); $('col').hidden=false; } else mostra('col'); colRender(); avvRender(); colPresto(); }
function colEsci(){ if(SCHEDA){ aggiornaStato(); mostra('menu'); } else { $('col').hidden=true; avvia(); } }
/* ── CAMBIO DI TELEFONO (07/12/2026, decisione 9 di OPINIONI, Marco: «Fai la B»). Lo stesso codice vale su più telefoni:
      sul telefono nuovo il cliente inquadra lo stesso QR e la scheda arriva da sola. Quello che il telefono vecchio aveva
      registrato (pesate, foto, sedute cardio, sonno e campioni del bracciale, report) sta sul PC del personal, e il telefono
      nuovo lo riprende da lì: «Riprendi i miei dati dal personal» lascia sull'hub l'evento tms-ripristino {id}; il PC, al
      giro di questo cliente, scrive i pezzi dal-pc/rip/<id>-<k>.json e l'indice dal-pc/rip/<id>.json
      (src/app/15h-cambio-telefono.js) e conferma la richiesta; qui si leggono uno alla volta (dalla v4 l'hub non li mette
      nell'elenco), si uniscono senza doppioni (gli id) e parte tms-ripristino-letto {id}: il PC toglie i file (se nessuno
      li legge, li toglie lui dopo un giorno). Quello che arriva è segnato «arrivato al PC» (pc): non riparte. Sono i dati
      grezzi che il PC aveva ricevuto da un telefono: la regola dei dati grezzi non cambia.
      Stato in localStorage RIP_KEY = {id, lid, chiesto, ev, pc, pezzi, k, conta, fatto, perso, errore, lettoEv, lettoPc}.
      Il pannello «Cambio di telefono» dice anche, sul telefono vecchio, cosa non è ancora partito e mostra la chiave del
      bracciale da ricopiare (sta solo su questo telefono). Il backup automatico di Android è spento (allowBackup=false):
      i dati di un telefono nuovo tornano così, dal personal. ── */
const RIP_KEY='tms-ripristino';
function ripStato(){ try{ const o=JSON.parse(localStorage.getItem(RIP_KEY)||'null'); return (o && typeof o==='object' && o.id && o.lid && o.lid===colConf().lid)? o : null; }catch(e){ return null; } }
function ripSalvaStato(o){ try{ if(o) localStorage.setItem(RIP_KEY, JSON.stringify(o)); else localStorage.removeItem(RIP_KEY); }catch(e){} }
function ripChiedi(){
  const s={id:'rip-'+Date.now().toString(36)+(Math.random().toString(36)+'000000').slice(2, 8), lid:colConf().lid, chiesto:new Date().toISOString()};
  ripSalvaStato(s); colRender(); colPresto(); return s; }
/* i nomi dei file della richiesta: fuori dall'elenco di ogni giro (un hub più vecchio della v4 ce li metterebbe col contenuto) */
function ripSalta(){ const s=ripStato(); if(!s || s.lettoPc || s.perso) return [];
  const n=['rip/'+s.id+'.json']; for(let k=0;k<(+s.pezzi||60);k++) n.push('rip/'+s.id+'-'+k+'.json'); return n; }
/* al giro: la storia preparata dal PC (lista = l'elenco di dal-pc/ di questo giro). Un pezzo alla volta: se il giro si
   interrompe si riparte dal pezzo dopo l'ultimo unito */
async function ripLeggi(lista){
  const s=ripStato(); if(!s || !s.pc || s.fatto || s.perso || !colCollegata()) return;
  if(window.TmsServizio) return;                       /* la pagina invisibile del servizio no: la fa l'app aperta */
  const perso=()=>{ s.perso=new Date().toISOString(); ripSalvaStato(s); colRender(); };
  /* il PC conferma la richiesta solo dopo aver scritto i file: se non ci sono più, li ha tolti lui (un giorno) */
  if(!(lista||[]).some(f=>f && f.nome==='rip/'+s.id+'.json')){ perso(); return; }
  if(ZP.inCorso || zpLockPreso()) return;              /* il bracciale sta scaricando: al giro dopo */
  try{
    zpLock(true);
    const ti=await colLeggi('dal-pc/rip/'+s.id+'.json'); if(ti==null){ perso(); return; }
    const ind=await colDecifra(ti);
    if(!ind || ind.tipo!=='tms-ripristino' || ind.id!==s.id || !(+ind.pezzi>0)) throw new Error(tt('i dati preparati dal tuo personal non si leggono'));
    s.pezzi=+ind.pezzi; s.conta=(ind.conta && typeof ind.conta==='object')? ind.conta : null; ripSalvaStato(s);
    for(let k=+s.k||0;k<s.pezzi;k++){
      zpLock(true);
      const t=await colLeggi('dal-pc/rip/'+s.id+'-'+k+'.json'); if(t==null){ perso(); return; }
      const pz=await colDecifra(t);
      if(!pz || pz.tipo!=='tms-ripristino-pezzo' || pz.id!==s.id || +pz.k!==k) throw new Error(tt('i dati preparati dal tuo personal non si leggono'));
      await ripImporta(pz);
      s.k=k+1; ripSalvaStato(s); ripStatoRender(); }
    s.fatto=new Date().toISOString(); delete s.errore; ripSalvaStato(s);
    ripRidisegna();
  }catch(e){ s.errore=String((e&&e.message)||e); ripSalvaStato(s); }
  finally{ zpLock(false); ripStatoRender(); } }
function ripRidisegna(){
  try{ SAL.cache=null; renderSal(); }catch(e){}
  try{ renderBil(); bilAggiornaMenu(); }catch(e){}
  try{ renderFoto(); }catch(e){}
  try{ fcAggiornaMenu(); if(!$('fc').hidden) renderFc(); }catch(e){}
  try{ repcliMenu(); }catch(e){} }
/* un pezzo della storia dentro i dati di questo telefono: quello che c'è già (stesso id, stessa vista, stesso giorno) resta */
async function ripImporta(pz){
  const lista=k=>Array.isArray(pz[k])? pz[k] : [];
  /* pesate: quelle salvate e quelle in memoria, più quelle nuove */
  if(lista('pesate').length){
    let sal=null; try{ sal=await pesLeggi(); }catch(e){}
    const l=PESATE.filter(Boolean), ids=new Set(l.map(p=>String(p.id)));
    (Array.isArray(sal)? sal : []).forEach(p=>{ if(p && !ids.has(String(p.id))){ if(p.imp) pesComponi(p); l.push(p); ids.add(String(p.id)); } });
    lista('pesate').forEach(p=>{ if(!p || !p.id || !(+p.peso>0) || !/^\d{4}-\d\d-\d\d$/.test(String(p.data||'')) || ids.has(String(p.id))) return;
      const x=Object.assign({}, p, {pc:true}); delete x.ev; if(x.imp) pesComponi(x); l.push(x); ids.add(String(x.id)); });
    l.sort((a,b)=>(String(a.data)+'T'+String(a.ora||'')).localeCompare(String(b.data)+'T'+String(b.ora||'')));
    PESATE=l; await pesSalva(); }
  /* foto: l'ultima di ogni vista, solo dove qui non ce n'è una (è la «foto di prima» della fotocamera) */
  if(lista('foto').length){
    let f=null; try{ f=await fotoLeggi(); }catch(e){} f=(f && typeof f==='object')? f : {};
    FOTO_VISTE.forEach(v=>{ if(!FOTO[v] && f[v]) FOTO[v]=f[v]; });   /* quelle salvate e non ancora in memoria restano */
    let cambia=false;
    lista('foto').forEach(x=>{ const v=x && x.tag;
      if(FOTO_VISTE.indexOf(v)<0 || FOTO[v] || !/^data:image\//.test(String(x.img||''))) return;
      FOTO[v]={id:String(x.id||''), img:x.img, data:String(x.data||'').slice(0, 10), pc:true}; cambia=true; });
    if(cambia) await fotoSalva(); }
  /* sedute cardio: il grezzo nella sua voce (come le registra questo telefono), le sedute di prima coi valori di allora */
  if(lista('cardio').length){
    let l=null; try{ l=await fcLeggiKv(fcKey()); }catch(e){} l=Array.isArray(l)? l : [];
    const ids=new Set(l.map(x=>x && String(x.id)).concat(SEDUTE_FC.map(x=>x && String(x.id)))), nuove=[];
    for(const s of lista('cardio')){
      if(!s || !s.id || !/\|fc$/.test(String(s.id)) || !s.data || ids.has(String(s.id))) continue;
      const x={id:String(s.id), data:s.data, ora:s.ora||'', tipo:s.tipo, durata:s.durata, rpe:(s.rpe==null? '' : s.rpe), pc:true};
      ['durataSec','dispositivo','disc','variante','distanzaScritta'].forEach(k=>{ if(s[k]!=null && s[k]!=='') x[k]=s[k]; });
      if(s.inizio!=null && (typeof s.hr==='string' || Array.isArray(s.fix))){ x.inizio=s.inizio; x.grezzo=1;
        await fcScriviKv(fcGrezzoKey(x.id), {hr:typeof s.hr==='string'? s.hr : '', fix:Array.isArray(s.fix)? s.fix : []}); }
      else FC_CALCOLATI.forEach(k=>{ if(s[k]!=null) x[k]=s[k]; });
      nuove.push(x); ids.add(x.id); }
    if(nuove.length){
      /* in memoria subito (una seduta salvata intanto non le perde), poi salvate e ricaricate coi valori calcolati */
      const qui=new Set(SEDUTE_FC.map(x=>x && String(x.id)));
      l.forEach(x=>{ if(x && !qui.has(String(x.id))){ SEDUTE_FC.push(x); qui.add(String(x.id)); } });
      nuove.forEach(x=>SEDUTE_FC.push(x));
      SEDUTE_FC.sort((a,b)=>(String(a.data)+String(a.ora||'')).localeCompare(String(b.data)+String(b.ora||'')));
      await fcSalva(); await fcCarica(); } }
  /* pisolini e report: dove qui non c'è niente */
  if(pz.pisolini && typeof pz.pisolini==='object' && SCHEDA){
    const o=pisLeggi(); let cambia=false;
    Object.keys(pz.pisolini).forEach(d=>{ const v=pz.pisolini[d];
      if(!/^\d{4}-\d\d-\d\d$/.test(d) || !v || !Array.isArray(v.l) || o.giorni[d]!==undefined || o.mod[d]) return;
      o.giorni[d]=v.l.filter(z=>z && z.inizio && z.fine).map(z=>({inizio:String(z.inizio), fine:String(z.fine)}));
      o.mod[d]=String(v.t||'') || new Date(0).toISOString(); o.pc[d]=o.mod[d]; cambia=true; });
    if(cambia) pisScrivi(o); }
  if(lista('report').length && SCHEDA){
    const o=repcliLeggi(), ids=new Set(o.lista.map(x=>x && String(x.id))); let cambia=false;
    lista('report').forEach(r=>{ if(!r || !r.id || ids.has(String(r.id))) return; o.lista.push(Object.assign({}, r, {pc:true})); ids.add(String(r.id)); cambia=true; });
    if(cambia){ o.lista.sort((a,b)=>String((a&&a.ora)||'').localeCompare(String((b&&b.ora)||''))); repcliScrivi(o); } }
  /* sonno e campioni del bracciale: dentro i dati del bracciale, segnati come già arrivati al PC */
  if(lista('notti').length || lista('bracciale').length){
    if(!ZP.inCorso) ZPD=null; await zpdCarica();
    const ora=new Date().toISOString(), giorni=[];
    lista('notti').forEach(x=>{ if(!x || !/^\d{4}-\d\d-\d\d$/.test(String(x.id)) || !x.inizio || !x.fine || ZPD.notti[x.id]) return;
      const da=new Date(x.inizio).getTime(), a=new Date(x.fine).getTime(); if(!(a>da)) return;
      const n={id:x.id, inizio:x.inizio, fine:x.fine, fasi:Array.isArray(x.fasi)? x.fasi : [], _da:da, _a:a};
      if(x.punteggio!=null && x.punteggio!=='') n.punteggio=x.punteggio; if(Array.isArray(x.sonnellini) && x.sonnellini.length) n.sonnellini=x.sonnellini;
      ZPD.notti[x.id]=n;
      const k='sonno|'+x.id, dati=zpNotteEvento(n), f=zpFirma(dati);
      if(!ZPD.eventi[k]) ZPD.eventi[k]={id:k+'|'+f, tipo:'tms-sonno', dati:dati, firma:f, ev:ora, pc:true}; });
    lista('bracciale').forEach(g=>{ if(g && /^\d{4}-\d\d-\d\d$/.test(String(g.data)) && +g.n>0){ ripGiornoInZpd(g); giorni.push(g.data); } });
    zpPota();
    giorni.forEach(d=>{ const k='bracciale|'+d; if(ZPD.eventi[k]) return; const g=zpGiornoGrezzo(d); if(!g) return; const f=zpFirma(g);
      ZPD.eventi[k]={id:k+'|'+f, tipo:'tms-bracciale', dati:null, firma:f, ev:ora, pc:true}; });
    await zpdSalva(); try{ SAL.cache=null; }catch(e){} } }
/* un giorno del bracciale come lo manda il telefono (zpGiornoGrezzo) → campioni nelle serie di ZPD. Ci va solo quello che
   questo telefono terrebbe (zpPota); un minuto che c'è già (stessa ora, o stesso minuto per le serie al minuto) resta */
function ripGiornoInZpd(g){
  const d0=new Date(g.data+'T00:00:00').getTime(), n=+g.n||0, ora=Date.now(), lim={19:10, 46:32, 1:16};
  const metti=(tipo, voci, alMinuto)=>{ voci=voci.filter(v=>ora-v[0]<(lim[tipo]||45)*86400000); if(!voci.length) return 0;
    const l=ZPD.s[tipo]||(ZPD.s[tipo]=[]), ch=t=>alMinuto? Math.floor(t/60000) : t, gia=new Set(l.map(v=>ch(v[0]))); let k=0;
    voci.forEach(v=>{ if(gia.has(ch(v[0]))) return; l.push(v); gia.add(ch(v[0])); k++; });
    if(k) l.sort((a,b)=>a[0]-b[0]); return k; };
  if(typeof g.att==='string'){ const u=fcHrDa64(g.att), v=[];
    for(let k=0;k<n && 3*k+2<u.length;k++){ const p=u[3*k]|(u[3*k+1]<<8), hr=u[3*k+2];
      if(p===0xFFFF || (!p && !hr)) continue; v.push([d0+k*60000, p, hr||null]); }
    const tot=v.reduce((a,x)=>a+x[1], 0);
    if(metti(1, v, true) && ZPD.passi[g.data]!=null) ZPD.passi[g.data]=Math.max(ZPD.passi[g.data], (ZPD.s[1]||[]).filter(x=>zpGiornoDi(x[0])===g.data).reduce((a,x)=>a+(+x[1]||0), 0));
    if(ZPD.passi[g.data]==null && v.length) ZPD.passi[g.data]=tot; }
  if(typeof g.str==='string'){ const u=fcHrDa64(g.str), v=[];
    for(let k=0;k<n && k<u.length;k++) if(u[k]!==0xFF && u[k]<=100) v.push([d0+k*60000, u[k]]);
    metti(19, v, true); }
  if(typeof g.pel==='string'){ const u=fcHrDa64(g.pel), v=[];
    for(let k=0;k<n && 2*k+1<u.length;k++){ const w=u[2*k]|(u[2*k+1]<<8); if(w===0x7FFF) continue; v.push([d0+k*60000, (w>32767? w-65536 : w)/100]); }
    metti(46, v, true); }
  [['s18',18],['hrv',73],['sdnn',78],['spo',37],['spn',38],['res',56],['rip',58]].forEach(c=>{ if(!Array.isArray(g[c[0]])) return;
    metti(c[1], g[c[0]].filter(x=>Array.isArray(x) && isFinite(+x[0]) && isFinite(+x[1])).map(x=>[d0+Math.round(+x[0])*1000, +x[1]]), false); });
  if(g.bat!=null && isFinite(+g.bat) && ZPD.batt[g.data]==null) ZPD.batt[g.data]=+g.bat; }
/* cosa non è ancora arrivato al PC: [non partito, sull'hub ad aspettare il PC] per tipo */
async function ripInSospeso(){
  const c={pesate:[0,0], foto:[0,0], cardio:[0,0], sedute:[0,0], bracciale:[0,0], altro:[0,0]};
  const conta=(k, x)=>{ if(x && !x.pc) c[k][x.ev? 1 : 0]++; };
  PESATE.forEach(p=>conta('pesate', p));
  FOTO_VISTE.forEach(v=>{ const f=FOTO[v]; if(f && f.img) conta('foto', f); });
  SEDUTE_FC.forEach(x=>conta('cardio', x));
  SEDUTE_PESI_FC.forEach(x=>conta('sedute', x));
  try{ if(!ZP.inCorso) ZPD=null; await zpdCarica();
    const gg=[{}, {}]; Object.keys(ZPD.eventi).forEach(k=>{ const e=ZPD.eventi[k]; if(e && !e.pc) gg[e.ev? 1 : 0][k.split('|')[1]]=1; });
    c.bracciale=[Object.keys(gg[0]).length, Object.keys(gg[1]).length]; }catch(e){}
  { const pa=palLeggi(); if(pa && pa.id) conta('altro', pa); }
  if(SCHEDA){
    [dietaLeggi(), pisLeggi()].forEach(o=>Object.keys(o.mod).forEach(d=>{ if(o.pc[d]!==o.mod[d]) c.altro[o.ev[d]? 1 : 0]++; }));
    repcliLeggi().lista.forEach(x=>conta('altro', x));
    { const o=allenLeggi(); Object.keys(o.e).forEach(k=>{ const x=o.e[k]; if(x && o.pc[k]!==x.t) c.altro[o.ev[k]? 1 : 0]++; }); } }
  return c; }
const RIP_NOMI={pesate:['pesata','pesate'], foto:['foto','foto','photo','photos'], cardio:['seduta cardio','sedute cardio'], sedute:['seduta coi pesi (battito)','sedute coi pesi (battito)'],
  bracciale:['giorno di sonno e bracciale','giorni di sonno e bracciale'], notti:['notte','notti'], pisolini:['giorno di pisolini','giorni di pisolini'],
  report:['report','report','check-in','check-ins'], altro:['altra cosa (dieta, pisolini, report, giorni fatti)','altre cose (dieta, pisolini, report, giorni fatti)']};
/* le parole uguali al singolare e al plurale in italiano hanno l'inglese a parte (terzo e quarto posto) */
function ripElenco(c){ return Object.keys(RIP_NOMI).filter(k=>+c[k]>0).map(k=>{ const n=RIP_NOMI[k], i=+c[k]===1? 0 : 1;
  return c[k]+' '+((LANGP==='en' && n[2])? n[2+i] : tt(n[i])); }).join(', '); }
/* lo stato della richiesta, in Collegamento e nel pannello: [testo, classe] o null */
function ripStatoTesto(){
  const s=ripStato(); if(!s) return null;
  if(s.fatto){ if(Date.now()-Date.parse(s.fatto)>7*86400000) return null;
    const el=s.conta? ripElenco(s.conta) : '';
    return ['✓ '+tt('Dati ripresi dal tuo personal')+' ('+colQuando(s.fatto)+')'+(el? ': '+el+'.' : '.'), 'ok']; }
  if(s.perso) return [tt('I dati preparati dal tuo personal non sono più sull\'hub (ci restano un giorno): chiedili di nuovo.'), 'warn'];
  if(s.pc) return [tt('Il tuo personal ha preparato i tuoi dati: li sto riprendendo')+(s.pezzi? ' ('+(+s.k||0)+'/'+s.pezzi+')' : '')+'…'+(s.errore? '\n'+s.errore : ''), s.errore? 'warn' : ''];
  return [tt('Richiesta mandata')+' ('+colQuando(s.chiesto)+'). '+tt('I dati arrivano quando il PC del tuo personal è acceso col TMS aperto: può volerci un po\'.'), '']; }
function ripStatoRender(){
  const r=ripStatoTesto();
  ['rip-stato','rip-stato-f'].forEach(id=>{ const el=$(id); if(!el) return; el.hidden=!r;
    if(r){ el.className='col-stato'+(r[1]? ' '+r[1] : ''); el.textContent=r[0]; } });
  const b=$('rip-chiedi'); if(b){ const s=ripStato(); b.disabled=!colAttivo() || !!(s && !s.fatto && !s.perso); } }
/* il pannello «Cambio di telefono» */
async function ripConta(){
  const el=$('rip-conta'); if(!el) return;
  const c=await ripInSospeso(), da={}, hub={}; Object.keys(c).forEach(k=>{ da[k]=c[k][0]; hub[k]=c[k][1]; });
  const a=ripElenco(da), b=ripElenco(hub), r=[];
  if(!a && !b) r.push('✓ '+tt('Tutto quello che hai registrato qui è arrivato al tuo personal.'));
  if(a) r.push(tt('Non ancora partito:')+' '+a+'. '+tt('Tocca «Manda adesso» con la rete accesa.'));
  if(b) r.push(tt('Partito, aspetta il PC del tuo personal sull\'hub:')+' '+b+'. '+tt('Gli arriva quando apre il TMS, anche se cambi telefono.'));
  el.textContent=r.join('\n'); el.style.whiteSpace='pre-line'; }
async function ripFoglio(){
  const chiave=ZP.chiave;
  const html='<h3>'+esc(tt('Cambio di telefono'))+'</h3>'+
    '<p class="info-abs">'+esc(tt('Lo stesso codice vale anche sul telefono nuovo: la scheda arriva da sola. Quello che hai registrato qui ce l\'ha il tuo personal, e il telefono nuovo lo riprende da lui.'))+'</p>'+
    '<h4>'+esc(tt('Prima di lasciare questo telefono'))+'</h4>'+
    '<p id="rip-conta">'+esc(tt('Controllo…'))+'</p>'+
    '<button type="button" class="btn-lite" id="rip-manda">'+ico('ricarica')+'<span>'+esc(tt('Manda adesso'))+'</span></button>'+
    (chiave? '<p>'+esc(tt('La chiave del bracciale sta solo su questo telefono: copiala e scrivila sul telefono nuovo, in Impostazioni › Smart band e orologi. Se ricolleghi il bracciale all\'app Zepp o lo azzeri, la chiave cambia e va presa di nuovo.'))+'</p>'+
      '<div class="rip-chiave" id="rip-chiave" hidden></div>'+
      '<button type="button" class="btn-lite" id="rip-mostra">'+ico('lucchetto')+'<span>'+esc(tt('Mostra la chiave del bracciale'))+'</span></button>' : '')+
    '<h4>'+esc(tt('Sul telefono nuovo'))+'</h4>'+
    '<ol class="rip-passi"><li>'+esc(tt('Installa TMS Scheda come la prima volta (la pagina per scaricarla te la dà il tuo personal).'))+'</li>'+
    '<li>'+esc(tt('In Impostazioni › TMS sul PC tocca «Inquadra il QR» e inquadra lo stesso QR di questo telefono: il codice non cambia (se non ce l\'hai, chiedilo al tuo personal).'))+'</li>'+
    '<li>'+esc(tt('Nella stessa pagina apri «Cambio di telefono» e tocca «Riprendi i miei dati dal personal»: tornano sedute cardio (con record e leghe), sonno e bracciale degli ultimi giorni, pesate, foto e report.'))+'</li>'+
    '<li>'+esc(tt('Rifai le scelte di questo telefono: cosa vedi nel menu, promemoria, bilancia, fascia cardio e bracciale.'))+'</li></ol>'+
    '<div class="col-stato" id="rip-stato-f" hidden></div>'+
    '<button type="button" class="btn-big" id="rip-chiedi">'+ico('nuvola')+'<span>'+esc(tt('Riprendi i miei dati dal personal'))+'</span></button>'+
    '<p class="rip-nota">'+esc(tt('Telefono perso o rubato? Chiedi al tuo personal un codice nuovo: quello vecchio smette di funzionare, e quello che non era ancora partito resta lì.'))+'</p>';
  foglioApri(html, c=>{
    const m=c.querySelector('#rip-manda');
    if(m) m.onclick=async()=>{ m.disabled=true; const sp=m.querySelector('span'); if(sp) sp.textContent=tt('Mando…');
      try{ for(let k=0;k<300 && COL.inCorso;k++) await new Promise(r=>setTimeout(r, 100)); COL.msg=''; await colGiro(); }catch(e){}
      m.disabled=false; if(sp) sp.textContent=tt('Manda adesso');
      if(COL.stato && COL.stato!=='ok'){ const el=$('rip-conta'); if(el){ await ripConta(); el.textContent+='\n'+tt('Il collegamento non va: riprova con la rete accesa.')+(COL.errore? ' ('+COL.errore+')' : ''); } }
      else await ripConta(); };
    const mo=c.querySelector('#rip-mostra'), ch=c.querySelector('#rip-chiave');
    if(mo && ch) mo.onclick=async()=>{
      if(ch.hidden){ ch.textContent='0x'+String(ZP.chiave||''); ch.hidden=false;
        let ok=false; try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(ch.textContent); ok=true; } }catch(e){}
        const sp=mo.querySelector('span'); if(sp) sp.textContent=tt(ok? 'Chiave copiata: nascondila' : 'Nascondi la chiave'); }
      else { ch.hidden=true; ch.textContent=''; const sp=mo.querySelector('span'); if(sp) sp.textContent=tt('Mostra la chiave del bracciale'); } };
    const q=c.querySelector('#rip-chiedi');
    if(q) q.onclick=()=>{ if(q.disabled) return; ripChiedi(); ripStatoRender(); };
  });
  ripStatoRender(); await ripConta(); }
function colRender(){
  notifAggiorna();
  const P=colPuo(), conf=colConf(), att=colAttivo();
  { const cp=$('col-personal'); if(cp){ const h=att? coachTelHtml() : ''; cp.innerHTML=h; cp.hidden=!h; } }
  { const b=$('col-da-ben'); if(b) b.hidden=!P; }
  { const cb=$('col-box'); if(cb) cb.hidden=!P; const sz=$('imp-sez-pc'); if(sz) sz.hidden=!P;
    const sn=$('imp-sez-sens'); if(sn) sn.hidden=!window.tmsBLE; const sa=$('imp-sez-avv'); if(sa) sa.hidden=!window.tmsAvvisi;
    const pl=$('col-pill'); if(pl){ const on=P && colAttivo(); pl.textContent=on? tt('collegato') : tt('non collegato'); pl.classList.toggle('si', on); }
    impTendina('col-box', P && colAttivo()); }
  if(!IMP_SEZ) try{ impVoci(); }catch(e){}
  { const fi=$('fc-imp'); if(fi) fi.hidden=!window.tmsBLE || !dispVuole('battito'); }
  try{ dispRender(); }catch(e){}
  { const n=$('ben-solo-apk'); if(n) n.hidden=P; }
  const avv=$('avv-box'); if(avv) avv.hidden=!window.tmsAvvisi;
  const meta=$('meta-col');
  if(!P){ if(meta) meta.textContent=tt('lingua e QR'); return; }
  if(meta){ const cc=colCollegamento(), bene=!COL.stato || (cc.tel==='on' && cc.pc==='on');
    meta.textContent=att? (bene? tt('collegato al PC')+(COL.ultimo?' · '+tt('controllato alle')+' '+colOraBreve(COL.ultimo):'') : tt('collegamento da controllare')) : tt('collegamento, promemoria, lingua e QR'); }
  /* avvisi in cima al menu (e al benvenuto) */
  const pz=[];
  if(COL.apk) pz.push('<div class="avviso col-avviso">'+ico('freccia-su')+'<span>'+esc(tt('C\'è TMS Scheda'))+' <b>'+esc(COL.apk.versione)+'</b></span><button type="button" data-col-az="apk"'+(COL.apkScarico?' disabled':'')+'>'+esc(COL.apkScarico? tt('Scarico…') : tt('Installa'))+'</button></div>');
  if(att && COL.rifiutata && !colCollegata()) pz.push('<div class="avviso col-avviso">'+ico('link')+'<span>'+esc(tt('Il TMS sul PC ha collegato la sua scheda: la usi al posto di questa?'))+'</span><button type="button" data-col-az="collega">'+esc(tt('Usala'))+'</button></div>');
  if(COL.avviso) pz.push('<div class="avviso ok riga-ic">'+ico('check')+'<span>'+esc(COL.avviso)+'</span></div>');
  ['col-avvisi','col-avvisi-ben'].forEach(id=>{ const box=$(id); if(!box) return; box.innerHTML=pz.join('');
    box.querySelectorAll('[data-col-az]').forEach(b=>{ b.onclick=()=>{ const az=b.getAttribute('data-col-az'); if(az==='apk') colInstallaApk(); else { COL.rifiutata=false; COL.chiesto.collega=1; SCHEDA=null; colGiro(); } }; }); });
  /* schermata */
  const stEl=$('col-stato'); if(!stEl) return;
  let testo, cls='';
  if(!att) testo=tt('Scrivi l\'hub e il codice che ti ha dato il tuo personal e tocca «Collega».');
  else { testo=tt('Profilo:')+' '+(conf.nome||conf.slug)+(conf.hub? '\n'+tt('Hub:')+' '+colHubCorto(conf.hub) : '');
    if(COL.stato==='ok'){ const cc=colCollegamento();
      if(cc.pc==='warn'){ cls='warn'; testo+='\n'+tt('Il PC del tuo personal non si collega da')+' '+Math.floor((Date.now()-COL.pcVisto)/86400000)+' '+tt('giorni')+': '+tt('quello che mandi aspetta sull\'hub e gli arriva quando riapre il TMS.'); }
      else { cls='ok'; testo+='\n✓ '+tt('Telefono e PC collegati all\'hub e fra loro: scheda, pesate e foto passano da sole.'); }
      testo+='\n'+tt('Ultimo controllo:')+' '+colOraBreve(COL.ultimo)+(COL.pcVisto? ' · '+tt('ultimo contatto del PC:')+' '+colQuando(COL.pcVisto) : ''); }
    else if(COL.stato==='attesa'){ cls='warn'; testo+='\n'+tt('Il PC del tuo personal non ha ancora scritto niente.')+' '+tt('Finché non lo fa, la scheda non arriva e quello che mandi aspetta sull\'hub.'); }
    else if(COL.stato==='illeggibile'){ cls='err'; testo+='\n'+tt('Non riesco a leggere i file del PC: forse il tuo personal ha creato un codice nuovo.'); }
    else if(COL.stato==='staccato' || COL.stato==='errore'){ cls='err'; testo+='\n'+COL.errore; } }
  if(COL.msg){ testo+='\n'+COL.msg; if(COL.msgErr) cls='err'; }
  stEl.className='col-stato'+(cls?' '+cls:''); stEl.textContent=testo; stEl.style.whiteSpace='pre-line';
  { const ca=$('col-catena'); if(ca){ ca.hidden=!att; if(att){ const cc=colCollegamento(); ca.innerHTML=colCatenaHtml(cc); ca.setAttribute('aria-label', colCatenaDetta(cc)||tt('Controllo il collegamento…')); } } }
  const cb=$('col-codice-box'); if(cb) cb.hidden=att;
  { const q=$('col-qr'), o=$('col-oppure'), si=!att && qrPuo(); if(q) q.hidden=!si; if(o) o.hidden=!si; }
  ['col-ora','col-stacca','col-cambio'].forEach(id=>{ const b=$(id); if(b) b.hidden=!att; });
  ripStatoRender();
}

