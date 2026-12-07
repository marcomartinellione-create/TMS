/* ════════════════ IL TUO PROFILO (profilo del coach, 07/12/2026) ════════════════
   Marco: «una sezione profilo coach che andrà riempita con i dati, dove autodichiara titolo e competenze, se dietologo la
   parte di informativa della dieta non si applica … future proof, sia sull'estetica sia sulla funzione, vive nel PC di
   ogni installazione del TMS ed è individuale»; poi «creiamo anche un'opzione per se stessi … niente P.IVA, niente ordine
   professionale» (scelta B: due spunte, «Seguo dei clienti» e «Seguo me stesso», almeno una) e «il profilo lo metterei
   accanto ai 3 pallini di connessione, sulla destra, con la foto profilo».

   Dove: DOC.coach, in TMS_Dati/coach.json, accanto a esercizi, ricette, palestre e modelli (stessa lettura rigorosa, nei
   backup, MAI nel pacchetto né nel seed dell'installer). Uno per installazione.
   Cosa: solo quello che la persona scrive (regola dei dati grezzi). Cosa abilita un titolo lo decide il codice (COACH_DIETA):
   una regola nuova, domani, non chiede di riscrivere i profili.
     {versione:1, nome, foto (data URI JPEG, 256×256 ritagliata al centro), attivita, uso:{clienti, me},
      titoli:[{tipo, descrizione, ente, numero, anno}], competenze:[chiavi di COACH_COMPETENZE], competenzeAltro,
      dichiarazione:{data} | null, titolare:{nome, piva, indirizzo, email, telefono, conservazione}}
   uso assente = mai compilato: il TMS fa come prima (segue dei clienti) e la foto in alto ha il pallino.
   «Seguo me stesso» da solo: niente titoli, P.IVA, ordine, kit di benvenuto e consenso privacy (uso personale: tutti i
   profili sono tuoi, e al telefono va corpo.consenso {mio:true}, che spegne promemoria e «i» della dieta).
   Il titolare prende il posto dell'impostazione tms-titolare del kit (si sposta qui da sola la prima volta).
   Al telefono (corpo.coach, 15-scambio.js): il nome e, se dichiarati, i titoli; con un titolo di COACH_DIETA la «i» del
   piano alimentare non si mostra. Arrivano col prossimo invio della scheda. */
const COACH_TITOLI=[
  {k:'pt', n:'Personal trainer o istruttore'}, {k:'scienze-motorie', n:'Laurea in scienze motorie'}, {k:'preparatore', n:'Preparatore atletico'},
  {k:'medico', n:'Medico'}, {k:'dietologo', n:'Medico dietologo'}, {k:'biologo-nutrizionista', n:'Biologo nutrizionista'},
  {k:'dietista', n:'Dietista'}, {k:'fisioterapista', n:'Fisioterapista'}, {k:'altro', n:'Altro'}];
/* in Italia la dieta su misura la preparano medico (dietologo compreso), biologo nutrizionista e dietista (nota dieta-piano) */
const COACH_DIETA=['medico', 'dietologo', 'biologo-nutrizionista', 'dietista'];
const COACH_COMPETENZE=[
  {k:'forza', n:'Forza e pesi'}, {k:'ipertrofia', n:'Ipertrofia'}, {k:'dimagrimento', n:'Dimagrimento'}, {k:'resistenza', n:'Corsa e resistenza'},
  {k:'atletica', n:'Preparazione atletica'}, {k:'alimentazione', n:'Alimentazione'}, {k:'postura', n:'Postura e rieducazione'}, {k:'over60', n:'Over 60'}];
const COACH_MAX_TITOLI=12, COACH_FOTO_MAX=400000;

function pulisciCoach(o){
  o=(o && typeof o==='object' && !Array.isArray(o))? o : {};
  const s=(v,n)=>String(v==null? '' : v).trim().slice(0, n||200), b=v=>v===true;
  const foto=(typeof o.foto==='string' && o.foto.length<=COACH_FOTO_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(o.foto))? o.foto : '';
  const uso=(o.uso && typeof o.uso==='object' && (b(o.uso.clienti) || b(o.uso.me)))? {clienti:b(o.uso.clienti), me:b(o.uso.me)} : null;
  const titoli=(Array.isArray(o.titoli)? o.titoli : []).map(x=>{ x=(x && typeof x==='object')? x : {};
      const tipo=COACH_TITOLI.some(v=>v.k===x.tipo)? x.tipo : '';
      const r={tipo, descrizione:s(x.descrizione,160), ente:s(x.ente,160), numero:s(x.numero,40), anno:/^\d{4}$/.test(String(x.anno||''))? String(x.anno) : ''};
      return (r.tipo || r.descrizione)? r : null; }).filter(Boolean).slice(0, COACH_MAX_TITOLI);
  const competenze=[...new Set((Array.isArray(o.competenze)? o.competenze : []).filter(k=>COACH_COMPETENZE.some(v=>v.k===k)))];
  const di=o.dichiarazione, dichiarazione=(di && /^\d{4}-\d{2}-\d{2}$/.test(String(di.data||'')))? {data:String(di.data)} : null;
  const ti=(o.titolare && typeof o.titolare==='object')? o.titolare : {};
  const titolare={nome:s(ti.nome), piva:s(ti.piva,40), indirizzo:s(ti.indirizzo), email:s(ti.email), telefono:s(ti.telefono), conservazione:s(ti.conservazione)};
  return {versione:1, nome:s(o.nome,120), foto, attivita:s(o.attivita,160), uso, titoli, competenze, competenzeAltro:s(o.competenzeAltro,300), dichiarazione, titolare};
}
function coach(){ if(!DOC.coach || DOC.coach.versione!==1) DOC.coach=pulisciCoach(DOC.coach); return DOC.coach; }
function coachCompilato(){ return !!coach().uso; }
/* mai compilato = come prima: segue dei clienti */
function coachClienti(){ const u=coach().uso; return !u || u.clienti; }
function coachSoloMe(){ const u=coach().uso; return !!(u && u.me && !u.clienti); }
function coachDichiarato(){ return !!coach().dichiarazione; }
/* un titolo dichiarato che in Italia permette la dieta su misura (la stessa regola che il telefono applica a corpo.coach: vedi dietaInfoServe) */
/* exported coachAbilitaDieta */
function coachAbilitaDieta(){ const c=coach(); return coachClienti() && coachDichiarato() && c.titoli.some(x=>COACH_DIETA.includes(x.tipo)); }
function coachIniziali(n){ const p=String(n||'').trim().split(/\s+/).filter(Boolean); return ((p[0]||'').charAt(0)+(p.length>1? p[p.length-1].charAt(0) : '')).toUpperCase(); }
/* il nome del titolare nel kit quando non è scritto a parte: l'attività, se no il nome */
function coachNomeTitolare(){ const c=coach(); return c.attivita || c.nome || ''; }
function coachSalvaTitolare(d){ const c=coach(); c.titolare=pulisciCoach({titolare:Object.assign({}, c.titolare, d)}).titolare; coachSalva(); }
function coachSalva(){ DOC.coach=pulisciCoach(DOC.coach); persist('coach'); coachAvatarRender(); }
/* al telefono, con la scheda: il nome e i titoli dichiarati (null = niente da dire) */
function coachPerTelefono(){
  const c=coach(); if(!coachClienti()) return null;
  const titoli=coachDichiarato()? c.titoli.filter(x=>x.tipo).map(x=>({tipo:x.tipo, descrizione:x.descrizione, ente:x.ente, numero:x.numero})) : [];
  return (c.nome || titoli.length)? {nome:c.nome, titoli} : null;
}
/* la prima volta i dati del titolare scritti nel kit (impostazione tms-titolare) passano nel profilo */
function coachMigraTitolare(){
  try{ const raw=localStorage.getItem(KIT_TITOLARE_KEY); if(!raw) return false;
    const c=coach(), ti=c.titolare, vuoto=!['nome','indirizzo','email','telefono','conservazione'].some(k=>ti[k]);
    if(vuoto){ const o=JSON.parse(raw)||{}; c.titolare=pulisciCoach({titolare:Object.assign({}, ti, o)}).titolare;
      if(!c.nome && c.titolare.nome) c.nome=c.titolare.nome.slice(0,120);
      if(!scrittureBloccate) persist('coach'); }
    if(!scrittureBloccate) localStorage.removeItem(KIT_TITOLARE_KEY);
    return vuoto;
  }catch(e){ logErrore('coach/migra', e); return false; } }

/* ── la foto in alto a destra, accanto al simbolo o-o-o ── */
function coachAvatarHtml(c, cls){
  const ini=coachIniziali(c.nome);
  return c.foto? `<img class="${cls}__img" src="${c.foto}" alt="">` : ini? `<span class="${cls}__ini">${esc(ini)}</span>` : `<span class="${cls}__ini">${ico('utente')}</span>`; }
function coachAvatarRender(){
  const b=document.getElementById('coach-av'); if(!b) return;
  const c=coach(), manca=!coachCompilato();
  b.innerHTML=coachAvatarHtml(c, 'coach-av')+(manca? '<i class="coach-av__p" aria-hidden="true"></i>' : '');
  const tit=(c.nome? c.nome+' · ' : '')+t('Il tuo profilo')+(manca? ' · '+t('da compilare') : '');
  b.title=tit; b.setAttribute('aria-label', tit);
  b.hidden=false;
}

/* ── la finestra «Il tuo profilo»: a gruppi come Modifica parametri; con «Seguo me stesso» da solo le parti dei clienti
      restano al loro posto, spente (la finestra non cambia misura) ── */
let _coachBozza=null;
function coachModal(){
  const c=JSON.parse(JSON.stringify(coach())); _coachBozza=c;
  const nota=x=>`<div class="lat-nota">${x}</div>`;
  const chk=(id,on,x)=>`<label class="optchk"><input type="checkbox" id="${id}"${on? ' checked' : ''}> <span>${x}</span></label>`;
  const campo=(id,lab,v,ph,extra)=>`<div class="field"><label for="${id}">${t(lab)}</label><input id="${id}" value="${esc(v||'')}"${ph? ` placeholder="${esc(ph)}"` : ''} autocomplete="off"${extra||''}></div>`;
  const uso=c.uso||{clienti:false, me:false}, L=kitL(LANG);
  modal(`${croceModal()}<h3>${t('Il tuo profilo')}</h3>
  <div class="lat-nota" style="margin:-4px 0 12px">${t('Resta su questo PC, vale per tutto il TMS e va nei backup. Lo scrivi tu: il TMS non controlla quello che dichiari.')}</div>
  <div class="anag coach-anag">
    <section class="imp-sez"><h4>${t('Chi sei')}</h4>
      <div class="coach-foto-riga"><span class="coach-foto" id="cp-foto">${coachAvatarHtml(c, 'coach-foto')}</span>
        <span class="anag-azioni"><button class="btn btn--sm" id="cp-foto-scegli">${ico('carica','p')}${t('Scegli una foto')}</button><button class="btn btn--sm" id="cp-foto-togli"${c.foto? '' : ' disabled'}>${t('Togli')}</button></span>
        <input type="file" id="cp-foto-input" accept="image/jpeg,image/png,image/webp" hidden></div>
      ${campo('cp-nome','Nome e cognome',c.nome)}
      <div class="coach-cl">${campo('cp-attivita','Attività (facoltativa)',c.attivita,t('per esempio il nome dello studio'))}</div>
    </section>
    <section class="imp-sez"><h4>${t('Come usi il TMS')}</h4>
      ${chk('cp-uso-clienti', uso.clienti, t('<b>Seguo dei clienti</b>'))}
      ${nota(t('Titoli e competenze, dati del titolare, kit di benvenuto e consenso privacy dei clienti.'))}
      ${chk('cp-uso-me', uso.me, t('<b>Seguo me stesso</b>'))}
      ${nota(t('Da solo: il TMS è per te, niente titoli, P.IVA, ordine professionale, kit e consenso privacy. Con i clienti, il tuo profilo d’allenamento lo segni in Profilo › Modifica parametri › Privacy («è il mio profilo»).'))}
      <div class="lat-nota coach-err" id="cp-uso-err" aria-live="polite"></div>
    </section>
    <section class="imp-sez anag-largo coach-cl"><h4>${t('Titoli')}</h4>
      <div id="cp-titoli"></div>
      <button class="btn btn--sm" id="cp-tit-agg">${ico('piu','p')}${t('Aggiungi un titolo')}</button>
      ${nota(t('Al telefono dei clienti vanno il tuo nome e i titoli dichiarati, con ordine o ente e numero, così possono controllarli. Con medico, dietologo, biologo nutrizionista o dietista la «i» del piano alimentare non compare: in Italia la dieta su misura la possono preparare loro.'))}
    </section>
    <section class="imp-sez coach-cl"><h4>${t('Competenze')}</h4>
      <div class="coach-comp">${COACH_COMPETENZE.map(x=>`<label class="optchk"><input type="checkbox" data-cp-comp="${x.k}"${c.competenze.includes(x.k)? ' checked' : ''}> <span>${esc(t(x.n))}</span></label>`).join('')}</div>
      ${campo('cp-comp-altro','Altre competenze',c.competenzeAltro)}
      ${chk('cp-dich', !!c.dichiarazione, t('Dichiaro sotto la mia responsabilità che titoli e competenze scritti qui sono veri'))}
      ${nota(c.dichiarazione? t('Dichiarato il')+' '+esc(kitData(c.dichiarazione.data))+'.' : t('Senza la dichiarazione i titoli restano su questo PC e non vanno al telefono.'))}
    </section>
    <section class="imp-sez coach-cl"><h4>${t('Dati del titolare')}</h4>
      ${campo('cp-tit-nome','Nome o ragione sociale',c.titolare.nome,coachNomeTitolare())}
      <div class="row">${campo('cp-tit-piva','P.IVA o codice fiscale',c.titolare.piva)}${campo('cp-tit-tel','Telefono',c.titolare.telefono)}</div>
      <div class="row">${campo('cp-tit-ind','Indirizzo',c.titolare.indirizzo)}${campo('cp-tit-email','Email',c.titolare.email)}</div>
      ${campo('cp-tit-cons','Per quanto tieni i dati dopo la fine del rapporto',c.titolare.conservazione,KIT_TESTI[L].conservazioneDef)}
      ${nota(t('Valgono per tutti i clienti: nel kit di benvenuto e nel foglio della privacy.'))}
    </section>
  </div>
  <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Annulla')}</button><button class="btn btn--ember" id="cp-ok">${t('Salva')}</button></div>`, {chiave:'coach'});
  { const m=document.getElementById('modal'); if(m) m.style.maxWidth='880px'; }
  const $=id=>document.getElementById(id);
  /* i titoli: una riga per titolo (tipo, descrizione, ordine o ente, numero, anno) */
  const titoliRender=()=>{ const box=$('cp-titoli'); if(!box) return;
    box.innerHTML=c.titoli.length? c.titoli.map((x,i)=>`<div class="coach-tit" data-cp-tit="${i}">
        <div class="field"><label>${t('Titolo')}</label><select data-cp-f="tipo"><option value="">—</option>${COACH_TITOLI.map(v=>`<option value="${v.k}"${x.tipo===v.k? ' selected' : ''}>${esc(t(v.n))}</option>`).join('')}</select></div>
        <div class="field coach-tit__d"><label>${t('Descrizione')}</label><input data-cp-f="descrizione" value="${esc(x.descrizione)}" placeholder="${esc(t('per esempio la specializzazione o il corso'))}" autocomplete="off"></div>
        <div class="field coach-tit__d"><label>${t('Ordine o ente')}</label><input data-cp-f="ente" value="${esc(x.ente)}" autocomplete="off"></div>
        <div class="field coach-tit__n"><label>${t('Numero')}</label><input data-cp-f="numero" value="${esc(x.numero)}" autocomplete="off"></div>
        <div class="field coach-tit__a"><label>${t('Anno')}</label><input data-cp-f="anno" value="${esc(x.anno)}" inputmode="numeric" maxlength="4" autocomplete="off"></div>
        <button class="btn btn--sm btn--del coach-tit__x" data-cp-tit-x="${i}" title="${esc(t('Togli questo titolo'))}" aria-label="${esc(t('Togli questo titolo'))}">${ico('cestino','p')}</button></div>`).join('')
      : `<div class="lat-nota coach-vuoto">${t('Nessun titolo ancora.')}</div>`;
    box.querySelectorAll('[data-cp-tit]').forEach(r=>{ const i=+r.dataset.cpTit;
      r.querySelectorAll('[data-cp-f]').forEach(el=>{ el.oninput=el.onchange=()=>{ c.titoli[i][el.dataset.cpF]=el.value; }; }); });
    box.querySelectorAll('[data-cp-tit-x]').forEach(b=>{ b.onclick=()=>{ c.titoli.splice(+b.dataset.cpTitX, 1); titoliRender(); }; });
    const agg=$('cp-tit-agg'); if(agg) agg.disabled=c.titoli.length>=COACH_MAX_TITOLI;
  };
  titoliRender();
  $('cp-tit-agg').onclick=()=>{ if(c.titoli.length>=COACH_MAX_TITOLI) return; c.titoli.push({tipo:'', descrizione:'', ente:'', numero:'', anno:''}); titoliRender();
    const r=document.querySelector('#cp-titoli [data-cp-tit="'+(c.titoli.length-1)+'"] select'); if(r) try{ r.focus(); }catch(e){} };
  /* le parti dei clienti si spengono (non spariscono) con «Seguo me stesso» da solo */
  const usoAgg=()=>{ const cl=$('cp-uso-clienti').checked, me=$('cp-uso-me').checked, spente=me && !cl;
    document.querySelectorAll('#modal .coach-cl').forEach(s=>{ s.classList.toggle('coach-off', spente); s.querySelectorAll('input,select,button').forEach(el=>{ el.disabled=spente; }); });
    if(!spente){ const agg=$('cp-tit-agg'); if(agg) agg.disabled=c.titoli.length>=COACH_MAX_TITOLI; }
    $('cp-uso-err').textContent=''; };
  $('cp-uso-clienti').onchange=usoAgg; $('cp-uso-me').onchange=usoAgg; usoAgg();
  /* la foto: ritagliata al centro e ridotta a 256×256 */
  $('cp-foto-scegli').onclick=()=>{ const i=$('cp-foto-input'); if(i){ i.value=''; i.click(); } };
  $('cp-foto-togli').onclick=()=>{ c.foto=''; $('cp-foto').innerHTML=coachAvatarHtml(Object.assign({}, c, {nome:$('cp-nome').value}), 'coach-foto'); $('cp-foto-togli').disabled=true; };
  $('cp-foto-input').onchange=async()=>{ const f=$('cp-foto-input').files && $('cp-foto-input').files[0]; if(!f) return;
    const uri=await coachFotoRidotta(f);
    if(!uri){ avviso(t('Non riesco a leggere questa immagine: prova con una foto JPG o PNG.')); return; }
    c.foto=uri; $('cp-foto').innerHTML=coachAvatarHtml(c, 'coach-foto'); $('cp-foto-togli').disabled=false; };
  $('cp-ok').onclick=()=>{
    const cl=$('cp-uso-clienti').checked, me=$('cp-uso-me').checked;
    if(!cl && !me){ $('cp-uso-err').textContent=t('Scegli almeno una delle due: segui dei clienti, te stesso o tutti e due.'); return; }
    c.nome=$('cp-nome').value; c.attivita=$('cp-attivita').value; c.uso={clienti:cl, me};
    c.competenze=[...document.querySelectorAll('#modal [data-cp-comp]')].filter(x=>x.checked).map(x=>x.dataset.cpComp);
    c.competenzeAltro=$('cp-comp-altro').value;
    const d=$('cp-dich').checked; c.dichiarazione=d? (c.dichiarazione || {data:dataLocale(new Date())}) : null;
    const tn=$('cp-tit-nome').value.trim();
    c.titolare={nome:(tn===coachNomeTitolare() || tn===(c.attivita||c.nome||'').trim())? '' : tn, piva:$('cp-tit-piva').value, telefono:$('cp-tit-tel').value,
      indirizzo:$('cp-tit-ind').value, email:$('cp-tit-email').value, conservazione:$('cp-tit-cons').value};
    DOC.coach=pulisciCoach(c); _coachBozza=null;
    persist('coach'); coachAvatarRender();
    if(typeof cruscottoInvalida==='function') try{ cruscottoInvalida(); }catch(e){}
    if(typeof telSchedaToccata==='function') try{ telSchedaToccata(); }catch(e){}   /* nome e titoli vanno al telefono con la scheda */
    closeModal(); try{ renderAll(); }catch(e){}
  };
  modalChiudibile();
}
/* la foto scelta: quadrata al centro, 256×256, JPEG; null se non si legge */
function coachFotoRidotta(f){
  return new Promise(res=>{
    if(!f || !/^image\//.test(f.type||'') || f.size>25*1024*1024) return res(null);
    const fr=new FileReader();
    fr.onerror=()=>res(null);
    fr.onload=()=>{ const img=new Image();
      img.onerror=()=>res(null);
      img.onload=()=>{ try{ const L=256, cv=document.createElement('canvas'), x=cv.getContext && cv.getContext('2d'); if(!x) return res(null);
          const lato=Math.min(img.naturalWidth||img.width, img.naturalHeight||img.height); if(!(lato>0)) return res(null);
          cv.width=L; cv.height=L;
          x.drawImage(img, ((img.naturalWidth||img.width)-lato)/2, ((img.naturalHeight||img.height)-lato)/2, lato, lato, 0, 0, L, L);
          const uri=cv.toDataURL('image/jpeg', 0.86); res(/^data:image\/jpeg;base64,/.test(uri) && uri.length<=COACH_FOTO_MAX? uri : null);
        }catch(e){ res(null); } };
      img.src=fr.result; };
    fr.readAsDataURL(f); });
}
document.addEventListener('click', e=>{ const b=e.target && e.target.closest && e.target.closest('#coach-av'); if(b){ e.preventDefault(); coachModal(); } });
