let profOpen=null, profParamCache={}, profBkAperto=false;
/* quanto c'è nel profilo aperto, a colpo d'occhio (pannello laterale del tab Profilo) */
function riepilogoProfiloAperto(){
  const st=DOC.storico||[], sett=new Set(st.map(r=>+r.scheda).filter(Boolean));
  const ult=sett.size? Math.max(...sett) : 0, io=DOC.storico_io||[], S=(DOC.scheda&&DOC.scheda.setsOrdine)||[];
  const R=(a,b)=>`<div class="lat-num"><span>${a}</span><b>${b}</b></div>`;
  return `<div class="lat"><h4>${esc(profNome()||'—')} <span class="muted">${t('profilo aperto')}</span></h4>
    ${serieProfiloHtml()}
    ${R(t('Settimane di allenamento salvate'), sett.size)}
    ${ult? R(t('Ultima settimana salvata'), esc(schedaLabel(ult))) : ''}
    ${R(t('Righe nello Storico'), st.length)}
    ${R(t('Misure corporee'), io.length+(io.length? ' <span class="muted" style="font-weight:400">· '+esc(schedaLabel(io[io.length-1].scheda))+'</span>' : ''))}
    ${R(t('Attività cardio'), (DOC.cardio||[]).length)}
    ${R(t('Foto progressi'), (DOC.foto||[]).length)}
    ${R('Training Set', !S.length? '—' : !tsGruppi().length? esc(S.join(', '))
        : tsPerGruppo(S).map(b=>esc(b.gruppo||t('Senza gruppo'))+': '+b.nomi.map(esc).join(', ')).join(' · '))}
    ${R(t('Periodi alimentari'), (((DOC.alimentazione||{}).periodi)||[]).length)}</div>`;
}
function renderProfilo(){
  profParamCache[activeProfile]=DOC.dati_utente;
  const FL={epley:'Epley',brzycki:'Brzycki',lombardi:'Lombardi',media:t('Media')};
  const items=f27ProfiliOrdinati().map(p=>{   /* F27: per nome o per chi seguire prima */
    const isAct=p.slug===activeProfile, open=profOpen===p.slug, u=profParamCache[p.slug];
    let body='';
    if(open){
      if(u){
        /* il pallino delle tessere c'è solo se qualcosa non va (07/12/2026, Marco: «i pallini segnano solo se c'è qualcosa che
           non va, verde equivale a nessun pallino»): rosso = manca un dato che serve ai calcoli, o il consenso di un cliente
           col telefono collegato; altrimenti niente pallino */
        const kSt=v=>v? 'k--niente' : 'k--danger', kOpz=()=>'k--niente';
        const kCons=kitConsensoManca(p.slug, u)? 'k--danger' : 'k--niente';
        body=`<div class="cards" style="margin-top:8px">
          <div class="card ${kSt(u.sesso==='M' || u.sesso==='F')}"><div class="card__k">${t('Sesso')}</div><div class="card__v">${esc(u.sesso||'—')}</div></div>
          <div class="card ${kSt(!!u.nascita)}"><div class="card__k">${t('Data di nascita')}</div><div class="card__v" style="font-size:17px">${u.nascita?new Date(u.nascita).toLocaleDateString(LANG==='en'?'en-GB':'it-IT'):'—'}</div><div class="card__sub">${etaOf(u)?etaOf(u)+' '+t('anni'):''}</div></div>
          <div class="card ${kSt(+u.altezza>0)}"><div class="card__k">${t('Altezza')}</div><div class="card__v">${u.altezza?nf(u.altezza,0):'—'}<small> cm</small></div></div>
          <div class="card ${kSt(ESPERIENZE.includes(u.esperienza))}"><div class="card__k">${t('Esperienza')}</div><div class="card__v" style="font-size:17px">${ESPERIENZE.includes(u.esperienza)?esc(t(ESP_NOME[u.esperienza])):'—'}</div></div>
          <div class="card ${kOpz(u.useRir)}"><div class="card__k">${t('RIR nei calcoli')}</div><div class="card__v" style="font-size:18px">${u.useRir?t('Sì'):t('No')}</div></div>
          <div class="card ${kOpz(u.useRpe)}"><div class="card__k">Session-RPE</div><div class="card__v" style="font-size:18px">${u.useRpe?t('Sì'):t('No')}</div></div>
          <div class="card k--niente"><div class="card__k">${t('Formula 1RM')}</div><div class="card__v" style="font-size:17px">${FL[u.e1rm||'epley']}</div></div>
          ${coachSoloMe()? '' : `<div class="card ${kCons}" id="prof-consenso-${esc(p.slug)}"><div class="card__k">${t('Consenso privacy')}</div><div class="card__v" style="font-size:15px">${u.consenso&&u.consenso.mio? t('non serve') : kitConsensoOk(u)? esc(kitData(u.consenso.data)) : '—'}</div><div class="card__sub">${u.consenso&&u.consenso.mio? t('profilo del personal') : kitConsensoOk(u)? t('versione')+' '+(+u.consenso.versione||1) : (kitConsensoManca(p.slug,u)? `<span style="color:var(--warn)">${t('mancante')}</span>` : '')}${kitDocFile(u)? ` · <a href="#" data-pcons="${esc(p.slug)}">${t('apri il foglio')}</a>` : ''}</div></div>`}
          <div class="card k--niente"><div class="card__k">${t('Report del cliente')}</div><div class="card__v" style="font-size:15px">${esc(repcliImpostTesto(u))}</div><div class="card__sub">${repcliImpost(u).chiesto? t('chiesto una volta')+' · ' : ''}<a href="#" data-repcli-vedi="${esc(p.slug)}">${t('vedi i report')}</a></div></div>
        </div>
        <div class="bar no-print" style="margin-top:8px">
          ${isAct?`<span class="muted" style="align-self:center">${t('profilo attivo')}</span>`:`<button class="btn btn--ember" data-pact="${esc(p.slug)}">${t('Attiva')}</button>`}
          <button class="btn" data-pedit="${esc(p.slug)}">${ico('matita')}${t('Modifica parametri')}</button>
          <button class="btn" data-pren="${esc(p.slug)}">${ico('matita')}${t('Rinomina')}</button>
          <button class="btn" data-pexp="${esc(p.slug)}" title="${t('Un file .tms con tutto il cliente, da passare a un collega o su un altro PC')}">${ico('scarica','p')}${t('Esporta')}</button>
          ${profili.length>1?`<button class="btn" data-parc="${esc(p.slug)}" title="${t('Esporta il cliente in un file .tms e lo toglie dalla lista')}">${ico('scarica','p')}${t('Archivia')}</button>`:''}
          ${profili.length>1?`<button class="btn btn--danger" data-pdel="${esc(p.slug)}">${ico('x')}${t('Elimina')}</button>`:''}
        </div>`;
      } else { body=`<div class="muted" style="padding:8px">${t('Caricamento parametri…')}</div>`; }
    }
    return `<div class="prof-item" data-slug="${esc(p.slug)}" style="border:1px solid var(--border);border-radius:var(--r-sm);margin-bottom:8px;background:${isAct?'var(--gold-t)':'var(--paper-2)'}">
      <div data-popen="${esc(p.slug)}" style="display:flex;align-items:center;gap:10px;padding:11px 13px;cursor:pointer">
        <span style="display:inline-flex;color:var(--ink-3)">${ico(open?'giu':'avanti','p')}</span>
        <span class="cr-led" id="cr-led-${esc(p.slug)}" style="font-size:13px;color:var(--ink-4);flex:0 0 auto" title="Stato in calcolo…">●</span>
        <div style="flex:1;min-width:0">
          <div style="font-family:var(--font-disp);font-size:17px;display:flex;align-items:center;gap:7px">${ico('utente')}${esc(p.nome)}${isAct?` <span class="pill">${t('attivo')}</span>`:''}</div>
          <div class="muted" id="cr-sum-${esc(p.slug)}" style="font-size:11.5px;margin-top:2px">…</div>
          <div class="muted" id="cr-f27-${esc(p.slug)}" style="font-size:11.5px;margin-top:1px" hidden></div>
          ${p.creato?`<div class="muted mono" style="font-size:11px;margin-top:1px">${t('creato il')} ${esc(dataBreve(p.creato))}</div>`:''}
        </div>
        <span class="gruppo no-print" title="${t('Archivi del profilo')}">
          <button class="btn" data-parch="storico" data-pslug="${esc(p.slug)}" ${isAct?'id="lnk-storico"':''} title="${t('Tutte le settimane di allenamento salvate')}">${isAct?'<span id="dot-storico" class="prof-dot">●</span> ':''}${ico('rotolo','p')}${t('Storico')}</button>
          <button class="btn" data-parch="storicocorpo" data-pslug="${esc(p.slug)}" ${isAct?'id="lnk-misure"':''} title="${t('Tutte le misure corporee salvate')}">${isAct?'<span id="dot-misure" class="prof-dot">●</span> ':''}${ico('corpo','p')}${t('Misure')}</button>
        </span>
      </div>${open?`<div style="padding:0 13px 12px">${body}</div>`:''}</div>`;
  }).join('');
  document.getElementById('panel-profilo').innerHTML=`
   <div class="bar"><div class="field" style="flex:1"><label>${t('Profili')}</label>
     <div style="font-family:var(--font-disp);font-size:20px;color:var(--ember-2);display:flex;align-items:center;gap:8px">${ico('utente')}${profili.length} ${t(profili.length===1?'profilo':'profili')}</div></div>
     <span class="no-print" style="display:flex;gap:8px"><label class="btn" style="cursor:pointer" title="${t('Aggiunge un cliente da un file .tms')}">${ico('carica','p')}${t('Importa cliente')}<input type="file" id="prof-importa" accept=".tms" style="display:none"></label>
     <button class="btn btn--ember" id="prof-new">${t('＋ Nuovo profilo')}</button></span></div>
   <div class="pag"><div class="pag__main">
   ${profili.length>1? `<div class="bar no-print" style="margin:0 0 8px"><span class="muted" style="align-self:center;font-size:12px">${t('Ordina')}</span>
     <span class="gruppo" role="group" aria-label="${esc(t('Ordine dei clienti'))}">${[['nome','per nome'],['priorita','per chi seguire prima']].map(([k,lab])=>`<button class="btn btn--sm${f27Ordine()===k?' is-on':''}" data-prof-ordine="${k}" aria-pressed="${f27Ordine()===k}">${t(lab)}</button>`).join('')}</span>
     <span style="flex:1"></span><button class="btn btn--sm" id="prof-chiudi" title="${esc(t('Salva nello Storico la settimana di più clienti in una volta (decidi tu chi)'))}">${ico('salva','p')}${t('Chiudi le settimane')}</button></div>` : ''}
   <div id="prof-elenco">${items||`<div class="empty">${t('Nessun profilo.')}</div>`}</div>
   </div><aside class="pag__side no-print">${riepilogoProfiloAperto()}
   <div class="sec no-print" style="margin-top:4px">${t('Backup (tutti i profili insieme)')}</div>
   <div class="bar no-print"><button class="btn btn--ember" id="prof-backup" title="${t('Tutto il TMS in un file .tmsb: profili, foto, catalogo, ricette, video personali, impostazioni')}">${ico('scarica')}${t('Backup')}</button> <label class="btn" style="cursor:pointer" title="${t('Riprende un backup: tutto, oppure un cliente alla volta')}">${ico('carica')}${t('Ripristina')}<input type="file" id="prof-restore" accept=".tmsb,.json,application/json" style="display:none"></label></div>
   <div class="callout callout--info no-print" style="margin-top:8px"><div>${t('Il <b>Backup</b> contiene tutto quello che hai inserito: tutti i profili con le foto, il catalogo degli esercizi, le ricette, i video personali, le impostazioni e il taccuino. Con <b>Ripristina</b> lo riprendi tutto, oppure solo un cliente. Con una password ci vanno anche i collegamenti dei telefoni.')}</div></div>
   ${copiaFuoriRiquadro()}
   <div class="no-print" id="prof-orfani"></div>
   <div class="no-print" id="prof-autobk" style="margin-top:8px"></div>
   <div class="no-print" id="prof-cestino"></div>
   </aside></div>`;
  /* Storico e Misure nella riga di ogni profilo: se non è quello attivo, prima lo si attiva */
  document.querySelectorAll('#panel-profilo [data-parch]').forEach(b=>b.onclick=async ev=>{ if(ev) ev.stopPropagation();
    const slug=b.dataset.pslug, dove=b.dataset.parch; if(slug!==activeProfile){ await switchProfile(slug); if(slug!==activeProfile) return; } showTab(dove); });
  updateStatusDots();   /* i pallini verde/rosso accanto a Storico e Misure */
  { const pn=document.getElementById('prof-new'); if(pn) pn.onclick=()=>chiediTesto(t('Nuovo profilo (atleta/cliente)'),'',v=>{ const n=(v||'').trim(); if(!n)return; createProfile(n); }); }
  { const bk=document.getElementById('prof-backup'); if(bk) bk.onclick=()=>backupScarica(); }
  { const cf=document.getElementById('prof-copia-scegli'); if(cf) cf.onclick=()=>copiaFuoriScegli(); }
  { const ca=document.getElementById('prof-copia-ora'); if(ca) ca.onclick=()=>copiaFuoriAdesso(ca); }
  cestinoRiquadro(document.getElementById('prof-cestino')).catch(e=>logErrore('cestino', e));
  orfaniRiquadro(document.getElementById('prof-orfani')).catch(e=>logErrore('orfani', e));
  { const rs=document.getElementById('prof-restore'); if(rs) rs.onchange=e=>{ if(e.target.files&&e.target.files[0]){ restoreData(e.target.files[0]); e.target.value=''; } }; }
  { const pi=document.getElementById('prof-importa'); if(pi) pi.onchange=async e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(f) await pacchettoImporta(new Uint8Array(await f.arrayBuffer())); }; }
  document.querySelectorAll('#panel-profilo [data-pexp]').forEach(b=>b.onclick=ev=>{ if(ev) ev.stopPropagation(); pacchettoEsporta(b.dataset.pexp, false); });
  document.querySelectorAll('#panel-profilo [data-parc]').forEach(b=>b.onclick=ev=>{ if(ev) ev.stopPropagation(); pacchettoEsporta(b.dataset.parc, true); });
  /* backup automatici (e copie fatte prima di un ripristino): un solo pulsante; aperto, mostra
     tutte le copie con il loro «ripristina». Resta aperto/chiuso fra un ridisegno e l'altro. */
  { const ab=document.getElementById('prof-autobk');
    if(ab) Promise.all([listaBackupAutomatici().catch(()=>[]), listaCopieDiSicurezza().catch(()=>[])]).then(([l,ls])=>{
      if(!ab.isConnected) return;
      l=l||[]; ls=ls||[];
      const voce=(x,ora)=>`<span class="pill"${x.mensile?' data-mensile="1"':''}>${esc(x.data||'?')}${ora&&x.ora?' '+esc(x.ora):''}${x.mensile?' · <b>'+t('mensile')+'</b>':''} · <a href="#" data-autobk="${esc(x.file)}" style="color:var(--ember-2)">${t('ripristina')}</a></span>`;
      ab.innerHTML=`<button class="btn" id="prof-autobk-btn" aria-expanded="${profBkAperto?'true':'false'}">${ico('salva','p')}${t('Backup automatici')} <span class="pill">${l.length+ls.length}</span><span class="bk-freccia">${ico(profBkAperto?'su':'giu','p')}</span></button>
        <div id="prof-autobk-lista" class="prof-bk-lista"${profBkAperto?'':' hidden'}>
          <div class="muted" style="font-size:11.5px;margin-bottom:2px;flex-basis:100%">${t('Uno a settimana, fatti dall\'app da sola (ultime')} ${AUTOBK_MAX} ${t('copie, più la prima di ogni mese per un anno, in')} <span class="mono">TMS_Dati/${AUTOBK_DIR}/</span>).</div>
          ${l.length? l.map(x=>voce(x,false)).join(' ') : `<span class="muted" style="font-size:12px">${t('Ancora nessuna copia.')}</span>`}
          ${ls.length?`<div style="margin-top:7px;font-size:12px;flex-basis:100%">${t('<b>Prima dell\'ultimo ripristino</b> (per tornare indietro):')} ${ls.map(x=>voce(x,true)).join(' ')}</div>`:''}
        </div>`;
      const bt=document.getElementById('prof-autobk-btn'), li=document.getElementById('prof-autobk-lista');
      bt.onclick=()=>{ profBkAperto=!profBkAperto; li.hidden=!profBkAperto; bt.setAttribute('aria-expanded', profBkAperto?'true':'false');
        { const fr=bt.querySelector('.bk-freccia'); if(fr) fr.innerHTML=ico(profBkAperto?'su':'giu','p'); } };
      ab.querySelectorAll('[data-autobk]').forEach(a=>a.onclick=ev=>{ ev.preventDefault(); ripristinaBackupAutomatico(a.dataset.autobk); });
    }); }
  document.querySelectorAll('#panel-profilo [data-popen]').forEach(h=>h.onclick=()=>{
    const slug=h.dataset.popen; profOpen = profOpen===slug ? null : slug; renderProfilo();
    if(profOpen && !profParamCache[profOpen]){ const want=profOpen;
      getProfileData(want).then(d=>{ profParamCache[want]=d.dati_utente||{}; if(profOpen===want) renderProfilo(); }).catch(()=>{ profParamCache[want]={}; if(profOpen===want) renderProfilo(); }); }
  });
  document.querySelectorAll('#panel-profilo [data-pact]').forEach(b=>b.onclick=()=>switchProfile(b.dataset.pact));
  { const pc=document.getElementById('prof-chiudi'); if(pc) pc.onclick=()=>chiudiSettimaneApri().catch(e=>logErrore('chiudi', e)); }   /* 13e-chiudi-settimane.js */
  /* F27: l'ordine dell'elenco (preferenza dell'app su questo PC, non un dato dei clienti) */
  document.querySelectorAll('#panel-profilo [data-prof-ordine]').forEach(b=>b.onclick=()=>{
    try{ localStorage.setItem(F27_ORDINE_KEY, b.dataset.profOrdine==='priorita'? 'priorita' : 'nome'); }catch(e){} renderProfilo(); });
  document.querySelectorAll('#panel-profilo [data-pedit]').forEach(b=>b.onclick=async()=>{ const slug=b.dataset.pedit; if(slug!==activeProfile){ await switchProfile(slug); if(slug!==activeProfile) return; } anagraficaModal(); });
  document.querySelectorAll('#panel-profilo [data-pren]').forEach(b=>b.onclick=()=>renameProfile(b.dataset.pren));
  document.querySelectorAll('#panel-profilo [data-pcons]').forEach(a=>a.onclick=ev=>{ ev.preventDefault(); kitConsensoApri(a.dataset.pcons); });
  document.querySelectorAll('#panel-profilo [data-repcli-vedi]').forEach(a=>a.onclick=ev=>{ ev.preventDefault(); repcliElenco(a.dataset.repcliVedi).catch(e=>logErrore('profilo/report', e)); });
  document.querySelectorAll('#panel-profilo [data-pdel]').forEach(b=>b.onclick=()=>deleteProfile(b.dataset.pdel));
  aggiornaSemafori();  /* dipinge il semaforo di rischio su ogni riga profilo (async, sola lettura) */
}

/* Profilo › Modifica parametri. 06/12/2026 (Marco: «ora è un po' grezzo»): le stesse voci a gruppi, come nelle
   Impostazioni (titoli .imp-sez h4), su due colonne quando c'è posto; in fondo la Privacy col foglio del consenso (15e-kit.js) */
function anagraficaModal(){
  const u=DOC.dati_utente; const act=profili.find(p=>p.slug===activeProfile)||{};
  const nota=(x,id)=>`<div class="lat-nota"${id? ` id="${id}"` : ''}>${x}</div>`;
  const chk=(id,on,x)=>`<label class="optchk"><input type="checkbox" id="${id}"${on? ' checked' : ''}> <span>${x}</span></label>`;
  const fcStimata=(()=>{ const e=etaOf(u); return e? Math.round(208-0.7*e) : ''; })();
  modal(`<h3>${t('Modifica parametri')} <span class="anag-chi">${esc(u.nome||act.nome||'')}</span></h3>
  <div class="anag">
    <section class="imp-sez"><h4>${t('Anagrafica')}</h4>
      <div class="field"><label for="m-nome">${t('Nome')}</label><input id="m-nome" value="${esc(u.nome||act.nome||'')}"></div>
      <div class="row">
        <div class="field anag-corto"><label for="m-sesso">${t('Sesso')}</label><select id="m-sesso"><option value="M"${(u.sesso||'')==='M'?' selected':''}>M</option><option value="F"${(u.sesso||'')==='F'?' selected':''}>F</option></select></div>
        <div class="field anag-corto"><label for="m-altezza">${t('Altezza (cm)')}</label><input id="m-altezza" type="number" value="${u.altezza??''}"></div>
        <div class="field"><label for="m-nascita">${t('Data di nascita')}</label><input id="m-nascita" type="date" value="${esc(u.nascita||'')}"></div></div>
      <div class="field"><label for="m-esperienza">${t('Esperienza di allenamento')}</label><select id="m-esperienza"><option value="">—</option>${ESPERIENZE.map(e=>`<option value="${e}"${u.esperienza===e?' selected':''}>${esc(t(ESP_NOME[e]))}</option>`).join('')}</select>
        ${nota(t('Sceglie il riferimento della ragnatela «distribuzione fra i gruppi», insieme al tipo di allenamento del Training Set (barra Pesi).'))}</div>
    </section>
    <section class="imp-sez"><h4>${t('Pesi e calcoli')}</h4>
      <div class="field"><label for="m-e1rm">${t('Formula 1RM stimato')}</label><select id="m-e1rm"><option value="epley"${(u.e1rm||'epley')==='epley'?' selected':''}>${t('Epley (default)')}</option><option value="brzycki"${u.e1rm==='brzycki'?' selected':''}>Brzycki</option><option value="lombardi"${u.e1rm==='lombardi'?' selected':''}>Lombardi</option><option value="media"${u.e1rm==='media'?' selected':''}>${t('Media delle 3')}</option></select></div>
      ${chk('m-userir', u.useRir, t('Considera il <b>RIR</b> nei calcoli (1RM / %1RM / TL effort-aware)'))}
      ${chk('m-userpe', u.useRpe, t('Abilita il <b>Session-RPE</b> / carico interno (RPE × durata per giorno · Foster)'))}
    </section>
    <section class="imp-sez"><h4>${t('Cardio · frequenza cardiaca')}</h4>
      <div class="row"><div class="field"><label for="m-fcrip">${t('FC a riposo (bpm)')}</label><input id="m-fcrip" type="number" min="0" value="${u.fcRiposo??''}" placeholder="60"></div>
        <div class="field"><label for="m-fcmax">${t('FC max (bpm)')}</label><input id="m-fcmax" type="number" min="0" value="${u.fcMax??''}" placeholder="${fcStimata}"></div></div>
      ${nota(t('Migliorano il TRIMP delle attività cardio. FC max vuota = stimata dall’età.'))}
    </section>
    <section class="imp-sez"><h4>${t('Obiettivi e recupero')}</h4>
      <div class="row"><div class="field"><label for="m-pesobj">${t('Peso obiettivo (kg)')}</label><input id="m-pesobj" type="number" step="0.1" min="30" max="300" value="${(+u.peso_obiettivo>0)? u.peso_obiettivo : ''}"></div>
        <div class="field"><label for="m-sonno">${t('Bisogno di sonno (ore)')}</label><input id="m-sonno" type="number" step="0.25" min="4" max="12" value="${(+u.sonno_bisogno>0)? u.sonno_bisogno : ''}" placeholder="${sonnoBisogno(etaOf(u), '').ore}"></div></div>
      ${nota(t('Peso obiettivo vuoto = nessuno; nel grafico del peso il Corpo dice quando ci si arriva.'))}
      ${nota(t('Sonno vuoto = quello per l’età; il Recupero dice il debito degli ultimi 7 giorni.'))}
      ${chk('m-kcaltel', u.kcalDietaTel!==false, t('Mostra le <b>kcal della dieta</b> nell’app del telefono (piano, pasti e dieta suggerita)'))}
      ${nota(t('Spento: il cliente vede grammi e macronutrienti, non le kcal. Il resto lo sceglie il cliente sul telefono, in Impostazioni › Cosa vedi.'))}
    </section>
    <section class="imp-sez anag-largo"><h4>${t('Palestra')}</h4>
      <div class="field"><label for="m-palestra-id">${t('Decide i kg che si caricano e gli esercizi che si vedono')}</label>
      <select id="m-palestra-id">${palestraOpzioni(palestraCliente(u)? u.palestraId : '', (u.palestra && Array.isArray(u.palestra.dischi) && u.palestra.dischi.length)? t('Nessuna: quella scritta dal cliente sul telefono') : t('Nessuna: valori di serie'))}</select>
      ${nota(palestraTesto(u), 'm-palestra')}</div>
    </section>
    ${repcliSezione(u)}
    ${kitPrivacySezione(u)}
  </div>
  <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Annulla')}</button><button class="btn btn--ember" id="m-ok">${t('Salva')}</button></div>`);
  { const ps=document.getElementById('m-palestra-id'), pn=document.getElementById('m-palestra'); if(ps && pn) ps.onchange=()=>{ pn.innerHTML=palestraTesto(u, ps.value); }; }
  kitPrivacyAggancia(()=>({cliente:document.getElementById('m-nome').value.trim()||u.nome||act.nome||'', nascita:document.getElementById('m-nascita').value}));
  repcliAggancia(u);   /* «Chiedi un report adesso» (15g-report-cliente.js) */
  document.getElementById('m-ok').onclick=()=>{ const nome=document.getElementById('m-nome').value.trim();
    u.nome=nome; u.sesso=document.getElementById('m-sesso').value;
    u.altezza=document.getElementById('m-altezza').value===''?'':+document.getElementById('m-altezza').value;
    u.nascita=document.getElementById('m-nascita').value;
    { const e=document.getElementById('m-esperienza').value; if(ESPERIENZE.includes(e)) u.esperienza=e; else delete u.esperienza; }
    u.useRir=document.getElementById('m-userir').checked;
    u.useRpe=document.getElementById('m-userpe').checked;
    u.e1rm=document.getElementById('m-e1rm').value;
    u.fcRiposo=document.getElementById('m-fcrip').value===''?'':+document.getElementById('m-fcrip').value;
    u.fcMax=document.getElementById('m-fcmax').value===''?'':+document.getElementById('m-fcmax').value;
    /* la palestra scelta dal coach (P1): va anche al telefono, con la scheda */
    let perTelefono=false;
    { const ps=document.getElementById('m-palestra-id'), v=ps? ps.value : '', prima=u.palestraId||'';
      if(v && palestraConId(v)) u.palestraId=v; else delete u.palestraId; perTelefono=(u.palestraId||'')!==prima; }
    /* E23: il peso obiettivo (scritto dal coach, l'unico dato che la tendenza del peso salva); va al telefono con la scheda */
    { const el=document.getElementById('m-pesobj'), v=el? el.value : '', n=+v, prima=+u.peso_obiettivo||0;
      if(v!=='' && n>=30 && n<=300) u.peso_obiettivo=Math.round(n*10)/10; else delete u.peso_obiettivo;
      if((+u.peso_obiettivo||0)!==prima) perTelefono=true; }
    /* le kcal della dieta nel telefono (07/12/2026): l'unica cosa del telefono che sceglie il personal; di serie accese.
       Si salva solo lo spento (kcalDietaTel:false) e va al telefono con la scheda (corpo.kcalDieta) */
    { const el=document.getElementById('m-kcaltel'), prima=u.kcalDietaTel!==false; if(el && !el.checked) u.kcalDietaTel=false; else delete u.kcalDietaTel;
      if((u.kcalDietaTel!==false)!==prima) perTelefono=true; }
    /* C17: il bisogno di sonno personale (scritto dal coach; vuoto = quello per l'età); va al telefono con la scheda */
    { const el=document.getElementById('m-sonno'), v=el? el.value : '', n=+v, prima=+u.sonno_bisogno||0;
      if(v!=='' && n>=SONNO_MIN && n<=SONNO_MAX) u.sonno_bisogno=Math.round(n*4)/4; else delete u.sonno_bisogno;
      if((+u.sonno_bisogno||0)!==prima) perTelefono=true; }
    /* il report del cliente (15g): ogni settimana in un giorno, o solo quando lo chiede il personal; va al telefono con la scheda */
    if(repcliSalvaScelta(u, (document.getElementById('m-repcli')||{}).value||'')) perTelefono=true;
    /* il consenso privacy del kit di benvenuto (15e-kit.js): il giorno scritto dal personal e la versione del testo firmato.
       Al telefono va solo se c'è (promemoria della privacy). La versione si prende quando il giorno cambia: un giorno già
       segnato tiene la sua. Il nome del foglio firmato (caricato subito, non con «Salva») resta */
    if(document.getElementById('m-privacy')){ const mio=document.getElementById('m-consenso-mio'), dt=document.getElementById('m-consenso'), v=dt? dt.value : '', prima=u.consenso||null, foglio=kitDocFile(u);   /* niente Privacy (il TMS è solo per te): il consenso resta com'è */
      if(mio && mio.checked) u.consenso={mio:true};
      else if(/^\d{4}-\d{2}-\d{2}$/.test(v)) u.consenso={data:v, versione:(prima && prima.data===v && +prima.versione>0)? +prima.versione : KIT_VERSIONE};
      else delete u.consenso;
      if(foglio) u.consenso=Object.assign(u.consenso||{}, {file:foglio});
      if(typeof cruscottoInvalida==='function') cruscottoInvalida(); }
    const p=profili.find(x=>x.slug===activeProfile); if(p&&nome)p.nome=nome;
    persist('corpo'); persist('profili'); closeModal(); renderProfilo();
    if(perTelefono && typeof telSchedaToccata==='function'){ try{ telSchedaToccata(); }catch(e){} } };
}

