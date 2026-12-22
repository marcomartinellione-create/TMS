/* ── FOTO PROGRESSI: tre viste (fronte/lato/retro), da fotocamera o galleria. Restano nel
      telefono (IndexedDB) e viaggiano nel file di rientro come immagini incorporate; il TMS
      le salva nel tab Corpo. Vengono RIMPICCIOLITE prima di essere incorporate, altrimenti
      tre scatti da telefono farebbero un file da decine di MB impossibile da mandare. ── */
const FOTO_VISTE=['fronte','lato','retro'];
const FOTO_LAB={fronte:'Fronte',lato:'Lato',retro:'Retro'};
const FOTO_MAXLATO=1280, FOTO_Q=.82;
let FOTO={}, fotoVistaAttesa='';
function fotoKey(){ return 'tms-foto-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente')+'-'+((SCHEDA&&SCHEDA.esportata)||''); }
async function fotoSalva(){ const s=JSON.stringify(FOTO);
  try{ if(typeof indexedDB!=='undefined'){ await idbReq('readwrite',st=>st.put(s,fotoKey())); return; } }catch(e){}
  try{ localStorage.setItem(fotoKey(),s); }catch(e){} }
async function fotoLeggi(){
  try{ if(typeof indexedDB!=='undefined'){ const s=await idbReq('readonly',st=>st.get(fotoKey())); if(s) return JSON.parse(s); } }catch(e){}
  try{ const s=localStorage.getItem(fotoKey()); if(s) return JSON.parse(s); }catch(e){}
  return {}; }
/* rimpicciolisce lo scatto: lato lungo max 1280 px, JPEG. createImageBitmap rispetta
   l'orientamento EXIF (foto scattate in verticale non escono ruotate). */
async function fotoRidimensiona(file){
  const disegna=(src,w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h;
    c.getContext('2d').drawImage(src,0,0,w,h); return c.toDataURL('image/jpeg',FOTO_Q); };
  const scala=(w,h)=>{ const m=Math.max(w,h); if(m<=FOTO_MAXLATO) return [w,h];
    const k=FOTO_MAXLATO/m; return [Math.round(w*k),Math.round(h*k)]; };
  try{ if(typeof createImageBitmap==='function'){
    const bm=await createImageBitmap(file,{imageOrientation:'from-image'});
    const [w,h]=scala(bm.width,bm.height); const out=disegna(bm,w,h); if(bm.close) bm.close(); return out; } }catch(e){}
  /* ripiego: FileReader + <img> */
  const dataUri=await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=()=>rej(fr.error); fr.readAsDataURL(file); });
  try{ const im=await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>rej(0); i.src=dataUri; });
    const [w,h]=scala(im.naturalWidth||im.width, im.naturalHeight||im.height); return disegna(im,w,h);
  }catch(e){ return dataUri; }
}
async function fotoAggiungi(vista,file){
  if(!file) return;
  let img=null;
  try{ img=await fotoRidimensiona(file); }catch(e){ alert(tt('Non riesco a leggere questa immagine.')); return; }
  await ritApri(vista, img, {nuova:true});   /* prima di salvarla la si mette sulla sagoma */
}
async function fotoMetti(vista, img){
  FOTO[vista]={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), img:img, data:dataLoc(new Date())};
  await fotoSalva(); azioneSegna(); renderFoto(); colPresto(); avvPianifica();
}

/* ── SAGOMA e FOTOCAMERA dentro l'app (richiesta di Marco, 17/11/2026: «una silhouette, così che siano
      sempre inquadrate uguali»). La fotocamera del telefono non lascia disegnare niente sopra: qui la
      foto si fa in un riquadro 3:4 con la sagoma della vista (fronte, lato, retro) e, a richiesta, la
      foto di prima in trasparenza. Inquadratura ricavata dalle foto di Marco (selfie allo specchio):
      testa sulla riga in alto (30%), metà coscia sulla riga in basso (78%), al centro; braccio col
      telefono davanti al viso. Il disegno è generico, non ricalcato. Si salva esattamente il riquadro
      che si vede. ── */
function fotoSagoma(vista, suff){
  const arto=(d,w)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
  const forme={
    fronte:
      '<ellipse cx="152" cy="141" rx="17" ry="21"/>'+
      '<rect x="143" y="152" width="18" height="22" rx="7"/>'+
      '<path d="M150 167C170 167 186 171 192 181L187 202C183 217 175 229 175 241C176 251 181 257 181 267L179 312L155 312L151 285L149 285L145 312L121 312L119 267C119 257 125 251 125 241C125 229 117 217 113 202L108 181C114 171 130 167 150 167Z"/>'+
      arto('M190 182L197 232L199 280',15)+'<ellipse cx="199" cy="287" rx="7" ry="9"/>'+
      arto('M111 183L102 207L136 160',14)+'<ellipse cx="139" cy="156" rx="8" ry="9"/>'+
      '<rect x="128" y="117" width="22" height="40" rx="5"/>',
    lato:
      '<ellipse cx="153" cy="143" rx="18" ry="21"/>'+
      '<rect x="143" y="154" width="18" height="22" rx="7"/>'+
      '<path d="M146 165C137 172 131 184 133 201C135 221 143 238 141 250C137 260 131 268 135 281L139 312L166 312L168 281C170 267 173 256 173 243C173 229 177 213 176 197C175 181 169 170 161 165Z"/>'+
      arto('M150 186L157 236L176 266',14)+'<ellipse cx="179" cy="270" rx="7" ry="8"/>'+
      arto('M163 192L172 211L183 168',13)+'<ellipse cx="184" cy="164" rx="7" ry="8"/>'+
      '<rect x="177" y="130" width="15" height="38" rx="4"/>',
    retro:
      '<ellipse cx="152" cy="141" rx="17" ry="21"/>'+
      '<rect x="143" y="152" width="18" height="22" rx="7"/>'+
      '<path d="M150 167C170 167 186 171 192 181L187 202C183 217 175 229 175 241C176 251 181 257 181 267L179 312L155 312L151 285L149 285L145 312L121 312L119 267C119 257 125 251 125 241C125 229 117 217 113 202L108 181C114 171 130 167 150 167Z"/>'+
      arto('M190 182L197 232L199 280',15)+'<ellipse cx="199" cy="287" rx="7" ry="9"/>'+
      arto('M111 183L100 208L124 152',14)+'<ellipse cx="126" cy="148" rx="8" ry="9"/>'+
      '<rect x="117" y="113" width="18" height="34" rx="4"/>'
  };
  const f=forme[vista]||forme.fronte, id='sg-'+(forme[vista]?vista:'fronte')+(suff||'');
  return '<svg class="cam-sagoma" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
    '<defs><g id="'+id+'" fill="#fff">'+f+'</g>'+
    '<filter id="'+id+'-b" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/>'+
    '<feComposite in="d" in2="SourceAlpha" operator="out" result="b"/><feFlood flood-color="#fff"/><feComposite in2="b" operator="in"/></filter>'+
    '<filter id="'+id+'-o" x="-5%" y="-5%" width="110%" height="110%"><feMorphology in="SourceAlpha" operator="dilate" radius="3.4" result="d"/>'+
    '<feComposite in="d" in2="SourceAlpha" operator="out" result="b"/><feFlood flood-color="#000" flood-opacity=".55"/><feComposite in2="b" operator="in"/></filter></defs>'+
    '<use href="#'+id+'" opacity=".16"/><use href="#'+id+'" filter="url(#'+id+'-o)"/><use href="#'+id+'" filter="url(#'+id+'-b)"/>'+
    '<g stroke="#fff" stroke-width="1.6" stroke-dasharray="5 5" opacity=".8"><line x1="18" y1="119" x2="62" y2="119"/><line x1="238" y1="119" x2="282" y2="119"/>'+
    '<line x1="18" y1="312" x2="62" y2="312"/><line x1="238" y1="312" x2="282" y2="312"/></g></svg>';
}
const CAM={stream:null, vista:'', facing:'environment', timer:0, prima:false, conto:null};
function camDisponibile(){ return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia==='function'); }
/* il riquadro 3:4 al centro di un'immagine vw×vh (lo stesso che si vede col «cover») */
function camRitaglio(vw, vh){
  let w=vw, h=vh; if(vw*4>vh*3) w=Math.round(vh*3/4); else h=Math.round(vw*4/3);
  return {x:Math.round((vw-w)/2), y:Math.round((vh-h)/2), w:w, h:h}; }
function camFerma(){ if(CAM.stream){ try{ CAM.stream.getTracks().forEach(t=>t.stop()); }catch(e){} CAM.stream=null; } const v=$('cam-video'); if(v) try{ v.srcObject=null; }catch(e){} }
async function camAvviaFlusso(){
  camFerma();
  const st=await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:CAM.facing, width:{ideal:1920}, height:{ideal:1440}}});
  CAM.stream=st; const v=$('cam-video'); v.srcObject=st; v.classList.toggle('specchio', CAM.facing==='user');
  try{ await v.play(); }catch(e){}
}
function camRender(){
  const f=FOTO[CAM.vista];
  $('cam-titolo').textContent=tt(FOTO_LAB[CAM.vista]||'Foto progressi');
  $('cam-sagoma').innerHTML=fotoSagoma(CAM.vista,'-cam');
  const pr=$('cam-prima'), pb=$('cam-prima-btn');
  pb.disabled=!(f&&f.img); pb.classList.toggle('on', !!(CAM.prima&&f&&f.img)); pb.title=tt('Foto di prima in trasparenza');
  if(f&&f.img&&CAM.prima){ pr.src=f.img; pr.hidden=false; } else { pr.hidden=true; pr.removeAttribute('src'); }
  const tb=$('cam-timer'); $('cam-timer-t').textContent=(CAM.timer? CAM.timer+' s' : '0'); tb.classList.toggle('on', !!CAM.timer); tb.title=tt('Autoscatto');
  $('cam-gira').title=tt('Cambia fotocamera'); $('cam-chiudi').title=tt('Chiudi');
}
/* true = fotocamera aperta; false = non c'è o niente permesso (chi chiama ripiega sulla fotocamera del telefono) */
async function camApri(vista){
  if(!camDisponibile()) return false;
  CAM.vista=vista; clearInterval(CAM.conto); $('cam-conto').hidden=true;
  camRender(); $('cam').hidden=false; navEntra();
  try{ await camAvviaFlusso(); return true; }
  catch(e){ camChiudi(); try{ history.back(); }catch(e2){} return false; }
}
function camChiudi(){ camFerma(); clearInterval(CAM.conto); CAM.conto=null; const c=$('cam-conto'); if(c) c.hidden=true; const el=$('cam'); if(el) el.hidden=true; }
function camScatta(){
  if(CAM.conto) return;
  if(!CAM.timer){ camFoto(); return; }
  let n=CAM.timer; const c=$('cam-conto'); c.textContent=String(n); c.hidden=false;
  CAM.conto=setInterval(()=>{ n--; if(n>0){ c.textContent=String(n); return; } clearInterval(CAM.conto); CAM.conto=null; c.hidden=true; camFoto(); }, 1000);
}
async function camFoto(){
  const v=$('cam-video'), vw=v.videoWidth, vh=v.videoHeight; if(!vw||!vh) return;
  const r=camRitaglio(vw, vh), k=Math.min(1, FOTO_MAXLATO/Math.max(r.w, r.h));
  const cv=document.createElement('canvas'); cv.width=Math.round(r.w*k); cv.height=Math.round(r.h*k);
  const g=cv.getContext('2d');
  if(CAM.facing==='user'){ g.translate(cv.width,0); g.scale(-1,1); }   /* come si vede nel riquadro */
  g.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
  const img=cv.toDataURL('image/jpeg', FOTO_Q);
  try{ if(navigator.vibrate) navigator.vibrate(60); }catch(e){}
  const vista=CAM.vista; navIndietro();
  await fotoMetti(vista, img);
}
/* ── SPOSTA E RITAGLIA (richiesta di Marco, 17/11/2026: «permetti di spostare e ritagliare le foto per
      centrarle rispetto alla sagoma anche dopo averle scattate»). La foto si trascina col dito e si
      ingrandisce con due dita o con la barra; si salva il riquadro 3:4 che si vede (960×1280). Si parte
      sempre dalla foto originale (orig), così ritagliare più volte non la rovina. Se la foto vecchia era
      già partita verso il PC, la nuova porta «sostituisce»: lì prende il suo posto invece di aggiungersi. ── */
const RIT={vista:'', src:'', iw:0, ih:0, F:300, H:400, base:1, z:1, x:0, y:0, nuova:false, punti:new Map()};
/* dove disegnare l'immagine in una tela W×Hc, dato quello che si vede nel riquadro F×H (funzione pura) */
function ritParametri(st, W, Hc){
  const k=W/st.F, sc=st.base*st.z*k;
  return {dx:st.x*k, dy:st.y*k, dw:st.iw*sc, dh:st.ih*sc, W:W, H:Hc}; }
function ritCentra(){ RIT.z=1; RIT.base=Math.max(RIT.F/RIT.iw, RIT.H/RIT.ih); RIT.x=(RIT.F-RIT.iw*RIT.base)/2; RIT.y=(RIT.H-RIT.ih*RIT.base)/2; }
function ritDisegna(){
  const im=$('rit-img'), sc=RIT.base*RIT.z;
  im.style.width=(RIT.iw*sc)+'px'; im.style.height=(RIT.ih*sc)+'px';
  im.style.transform='translate('+RIT.x+'px,'+RIT.y+'px)';
  $('rit-zoom').value=String(Math.round(RIT.z*100)); }
function ritZoomA(z, cx, cy){
  z=Math.max(.5, Math.min(4, z)); const s0=RIT.base*RIT.z, s1=RIT.base*z;
  RIT.x=cx-(cx-RIT.x)*s1/s0; RIT.y=cy-(cy-RIT.y)*s1/s0; RIT.z=z; ritDisegna(); }
async function ritApri(vista, src, opz){
  opz=opz||{};
  const im=$('rit-img');
  try{ await new Promise((ok,ko)=>{ im.onload=ok; im.onerror=ko; im.src=src; if(im.complete&&im.naturalWidth) ok(); }); }
  catch(e){ alert(tt('Non riesco a leggere questa immagine.')); return; }
  RIT.vista=vista; RIT.src=src; RIT.nuova=!!opz.nuova; RIT.punti.clear();
  RIT.iw=im.naturalWidth||960; RIT.ih=im.naturalHeight||1280;
  $('rit-titolo').textContent=tt(FOTO_LAB[vista]||'Foto progressi');
  $('rit-sagoma').innerHTML=fotoSagoma(vista,'-rit');
  $('rit').hidden=false; navEntra();
  const q=$('rit-quadro').getBoundingClientRect(); RIT.F=q.width||300; RIT.H=q.height||400;
  ritCentra();
  const t=opz.taglio; if(t && isFinite(t.z) && isFinite(t.fx) && isFinite(t.fy)){ RIT.z=t.z; RIT.x=t.fx*RIT.F; RIT.y=t.fy*RIT.H; }
  ritDisegna();
}
function ritChiudi(){ const el=$('rit'); if(el) el.hidden=true; RIT.punti.clear(); }
async function ritSalva(){
  const W=Math.round(FOTO_MAXLATO*3/4), Hc=FOTO_MAXLATO, p=ritParametri(RIT, W, Hc);
  const cv=document.createElement('canvas'); cv.width=W; cv.height=Hc;
  const g=cv.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,W,Hc); g.drawImage($('rit-img'), p.dx, p.dy, p.dw, p.dh);
  const img=cv.toDataURL('image/jpeg', FOTO_Q), vista=RIT.vista, vecchia=FOTO[vista];
  const nuova={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), img:img,
    data:(!RIT.nuova && vecchia && vecchia.data) || dataLoc(new Date()), orig:RIT.src,
    taglio:{z:RIT.z, fx:RIT.x/RIT.F, fy:RIT.y/RIT.H}};
  /* ritaglio di una foto già partita (o arrivata) al PC: lì la sostituisce */
  if(!RIT.nuova && vecchia){ if(vecchia.ev||vecchia.pc) nuova.sostituisce=vecchia.id; else if(vecchia.sostituisce) nuova.sostituisce=vecchia.sostituisce; }
  FOTO[vista]=nuova; navIndietro();
  await fotoSalva(); azioneSegna(); renderFoto(); colPresto(); avvPianifica();
}
{ const q=$('rit-quadro');
  const pos=e=>{ const r=q.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top}; };
  q.addEventListener('pointerdown',e=>{ try{ q.setPointerCapture(e.pointerId); }catch(e2){} RIT.punti.set(e.pointerId, pos(e)); });
  q.addEventListener('pointermove',e=>{
    if(!RIT.punti.has(e.pointerId)) return;
    const p=pos(e), prima=RIT.punti.get(e.pointerId);
    if(RIT.punti.size===1){ RIT.x+=p.x-prima.x; RIT.y+=p.y-prima.y; RIT.punti.set(e.pointerId,p); ritDisegna(); return; }
    const altri=[...RIT.punti.entries()].filter(([id])=>id!==e.pointerId); if(!altri.length) return;
    const o=altri[0][1], d0=Math.hypot(prima.x-o.x, prima.y-o.y), d1=Math.hypot(p.x-o.x, p.y-o.y);
    const m0={x:(prima.x+o.x)/2, y:(prima.y+o.y)/2}, m1={x:(p.x+o.x)/2, y:(p.y+o.y)/2};
    RIT.x+=m1.x-m0.x; RIT.y+=m1.y-m0.y;
    if(d0>4) ritZoomA(RIT.z*d1/d0, m1.x, m1.y); else ritDisegna();
    RIT.punti.set(e.pointerId,p); });
  ['pointerup','pointercancel','lostpointercapture'].forEach(n=>q.addEventListener(n,e=>{ RIT.punti.delete(e.pointerId); }));
  $('rit-zoom').oninput=e=>ritZoomA((+e.target.value||100)/100, RIT.F/2, RIT.H/2);
  $('rit-reset').onclick=()=>{ ritCentra(); ritDisegna(); };
  $('rit-annulla').onclick=()=>navIndietro();
  $('rit-ok').onclick=()=>{ ritSalva(); }; }
$('cam-chiudi').onclick=()=>navIndietro();
$('cam-scatta').onclick=camScatta;
$('cam-timer').onclick=()=>{ CAM.timer=CAM.timer===0?3:(CAM.timer===3?10:0); camRender(); };
$('cam-prima-btn').onclick=()=>{ CAM.prima=!CAM.prima; camRender(); };
$('cam-gira').onclick=async()=>{ CAM.facing=CAM.facing==='environment'?'user':'environment'; try{ await camAvviaFlusso(); }catch(e){ alert(tt('Non riesco ad aprire questa fotocamera.')); } };
async function fotoRimuovi(vista){
  if(!confirm(tt('Vuoi togliere questa foto?'))) return;
  delete FOTO[vista]; await fotoSalva(); renderFoto();
}
function fotoQuante(){ return FOTO_VISTE.filter(v=>FOTO[v]&&FOTO[v].img).length; }
/* le viste senza una foto fatta in questa settimana (da lunedì, oggi compreso): le usa il pallino blu della voce Foto */
function fotoMancantiSettimana(adesso){ const d=adesso||new Date(), lun=dataLoc(new Date(d.getFullYear(), d.getMonth(), d.getDate()-((d.getDay()+6)%7)));
  return FOTO_VISTE.filter(v=>!(FOTO[v] && FOTO[v].img && String(FOTO[v].data||'')>=lun)); }
function renderFoto(){
  notifAggiorna();
  const box=$('foto-grid');
  const mf=$('meta-foto'); if(mf){ const n=fotoQuante();
    mf.textContent=n? (n+' '+tt('di')+' '+FOTO_VISTE.length) : tt('nessuna foto'); }
  if(!box) return;
  box.innerHTML=FOTO_VISTE.map(v=>{ const f=FOTO[v];
    return '<div class="foto-box'+(f?' pieno':'')+'" data-foto="'+v+'">'+
      (f? '<img src="'+f.img+'" alt="'+esc(tt(FOTO_LAB[v]))+'"><span class="foto-ok">'+ico('check')+esc(tt(FOTO_LAB[v]))+(colAttivo()&&f.pc?' · '+esc(tt('al PC')):'')+'</span>'+
          '<button type="button" class="foto-x" data-fotox="'+v+'" title="'+esc(tt('Togli la foto'))+'" aria-label="'+esc(tt('Togli la foto'))+'">'+ico('x')+'</button>'+
          '<button type="button" class="foto-ed" data-fotoed="'+v+'" title="'+esc(tt('Sposta e ritaglia sulla sagoma'))+'" aria-label="'+esc(tt('Sposta e ritaglia sulla sagoma'))+'">'+ico('sposta')+'</button>'
        : '<span class="foto-ico">'+ico('camera')+'</span><span class="foto-lab">'+esc(tt(FOTO_LAB[v]))+'</span>')+
      '</div>'; }).join('');
  box.querySelectorAll('[data-foto]').forEach(b=>{ b.onclick=()=>{ fotoVistaAttesa=b.getAttribute('data-foto');
    const inp=$('foto-file'); if(inp){ inp.value=''; inp.click(); } }; });   /* nell'APK nativo.js chiede «Scatta (con la sagoma)» o «Galleria» */
  box.querySelectorAll('[data-fotox]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); fotoRimuovi(b.getAttribute('data-fotox')); }; });
  box.querySelectorAll('[data-fotoed]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); const v=b.getAttribute('data-fotoed'), f=FOTO[v];
    if(f&&f.img) ritApri(v, f.orig||f.img, {taglio:f.taglio}); }; });
}

/* ── bozza autosalvata (localStorage, per scheda). I campi partono precompilati col
      PREVISTO del coach: le spunte ✔ si basano sui campi TOCCATI dal cliente
      (set _t nella bozza), non sul semplice «campo non vuoto». ── */
let TOCCATI=new Set();
function idsCampi(){ const ids=[]; WROWS.forEach(r=>{ ['s-','r-','p-','rir-','n-'].forEach(p=>ids.push(p+r.rid)); });
  GIORNI.forEach((g,gi)=>{ ids.push('rpe-'+gi); ids.push('min-'+gi); ids.push('nd-'+gi); }); return ids; }
/* la bozza salva sia i valori compilati (chiavi piatte s-/r-/p-/rir-/n-/rpe-/min-, come
   sempre) sia la STRUTTURA (_wrows: aggiunte/eliminazioni/rinomine/spostamenti/★) */
function salvaBozza(){ if(!stOk||!SCHEDA) return;
  const o={_t:[...TOCCATI], _wrows:WROWS.map(r=>({rid:r.rid, uid:r.uid, giorno:r.giorno, esercizio:r.esercizio, note:r.note,
    video:r.video, serie:r.serie, rip:r.rip, peso:r.peso, rir:r.rir, rest:r.rest, custom:r.custom, test:r.test,
    pct:r.pct, alt:r.alt, altv:r.altv||null, sost:r.sost||'', piano:r.piano||null, noteCli:r.noteCli||''}))};   /* % del massimale (A4) e sostituzione (B8) restano anche dopo un ridisegno */
  idsCampi().forEach(id=>{ const el=$(id); if(el&&el.value!=='') o[id]=el.value; });
  GIORNI.forEach((g,gi)=>{ const c=$('fatto-'+gi); if(c&&c.checked) o['fatto-'+gi]='1'; });
  try{ localStorage.setItem(BK,JSON.stringify(o));
    const n=$('bozza-stato'); if(n) n.textContent=tt('salvato')+' '+new Date().toLocaleTimeString(LANGP==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'}); }catch(e){}
  colModificata(); }
function caricaBozza(){ TOCCATI=new Set(); if(!stOk) return; let raw=null; try{ raw=localStorage.getItem(BK); }catch(e){}
  if(!raw) return; try{ const o=JSON.parse(raw);
    Object.keys(o).forEach(id=>{ if(id==='_t'||id==='_wrows') return; const el=$(id); if(!el) return;
      if(el.type==='checkbox') el.checked=(o[id]==='1'); else el.value=o[id]; });
    TOCCATI=new Set(Array.isArray(o._t)? o._t : Object.keys(o).filter(k=>k!=='_t'&&k!=='_wrows'));
    const n=$('bozza-stato'); if(n) n.textContent=tt('Ho ricaricato quello che avevi scritto.'); }catch(e){} }
/* un esercizio è «fatto» quando il cliente ha scritto serie, ripetizioni, kg o RIR, oppure ha toccato «Fatto» (ok-, per quando
   l'ha fatto esattamente come previsto). La sola nota non basta: «com'è andata?» si scrive anche per dire che non l'ha fatto.
   Piano e fatto (07/12/2026): il segno va al PC con la scheda collegata (campo `fatto` della riga) e il PC lascia fuori dallo
   Storico gli esercizi non segnati, se il personal non dice altro */
const FATTO_PX=['s-','r-','p-','rir-','ok-'];
function exFatto(rid){ return FATTO_PX.some(p=>TOCCATI.has(p+rid)); }
/* un giorno è «completato» SOLO con un gesto esplicito di fine seduta: la spunta «Giorno
   completato» (modalità senza fatica) oppure fatica+durata inseriti (modalità con RPE).
   Modificare un campo — es. aumentare le serie — NON conta come seduta conclusa. */
function giornoCompletato(gi){ const c=$('fatto-'+gi);
  if(c) return c.checked;
  return !!(num('rpe-'+gi) && num('min-'+gi)); }
/* spunte ✔ (giorni ed esercizi) + barra di avanzamento della seduta */
function aggiornaStato(){ notifAggiorna(); if(!SCHEDA) return;
  GIORNI.forEach((g,gi)=>{
    const rows=wrowsDelGiorno(g); let fatti=0;
    rows.forEach(r=>{ const ok=exFatto(r.rid); if(ok) fatti++;
      const ck=$('ck-'+r.rid); if(ck){ ck.innerHTML=ok?SPUNTA:''; ck.classList.toggle('on', ok); ck.setAttribute('aria-pressed', ok?'true':'false'); }
      const ob=document.querySelector('[data-ok="'+r.rid+'"]'); if(ob) ob.classList.toggle('on', ok); });
    const s=$('stato-'+gi); if(s) s.innerHTML=giornoCompletato(gi)?SPUNTA:'';
    const dm=$('dmeta-'+gi); if(dm) dm.textContent=(fatti?fatti+'/'+rows.length+' '+tt('fatti'):rows.length+' '+tt(rows.length===1?'esercizio':'esercizi'));
    const pb=$('prog-'+gi); if(pb) pb.style.width=(rows.length?Math.round(fatti/rows.length*100):0)+'%';
    const pl=$('plab-'+gi); if(pl) pl.textContent=fatti+'/'+rows.length+' '+tt('fatti');
  });
  allenSegna(); const ns=renderSerie(); recAggiorna();   /* G34: giorni fatti, serie di costanza, record */
  festeControlla(ns);   /* le feste di coppe e serie, solo dopo un gesto del cliente */
}

