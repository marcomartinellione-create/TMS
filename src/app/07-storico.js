/* ════════════════ RENDER: STORICO ════════════════ */
let stFilt={esercizio:'',macro:'',scheda:''};
/* ── pannello laterale dello Storico: ciò che la tabella non dice a colpo d'occhio, sulle
      righe ATTUALMENTE filtrate — carico per settimana, serie medie per gruppo, esercizi più pesanti */
function pannelloStorico(rows){
  rows=(rows||[]).filter(r=>!r.test);
  if(!rows.length) return `<div class="lat"><h4>${t('In sintesi')}</h4><div class="empty">${t('Nessuna riga con questi filtri.')}</div></div>`;
  const sett={}, perEx={}, per={}, D={}, I={}; GRUPPI_PESI.forEach(g=>{ per[g]=0; D[g]=0; I[g]=0; });
  rows.forEach(r=>{ const s=+r.scheda||0, x=sTL(r); sett[s]=(sett[s]||0)+x; perEx[r.esercizio]=(perEx[r.esercizio]||0)+x;
    const acc=accumulaSerie({}, r.esercizio, +r.serie||0, macroDi(r));
    Object.keys(acc.per).forEach(g=>{ if(g in per){ per[g]+=acc.per[g]; D[g]+=acc.D[g]||0; I[g]+=acc.I[g]||0; } }); });
  const codici=Object.keys(sett).map(Number).sort((a,b)=>a-b), ult=codici.slice(-12), nS=codici.length||1;
  const maxS=Math.max(1,...ult.map(c=>sett[c])), totTL=codici.reduce((a,c)=>a+sett[c],0);
  GRUPPI_PESI.forEach(g=>{ per[g]=per[g]/nS; D[g]=D[g]/nS; I[g]=I[g]/nS; });
  const top=Object.keys(perEx).sort((a,b)=>perEx[b]-perEx[a]).slice(0,7), maxE=Math.max(1,...top.map(n=>perEx[n]));
  return `<div class="lat"><h4>${t('Carico per settimana')} <span class="muted">${nS} ${t('settimane')} · ${t('media')} ${nfk(totTL/nS)}</span>${spiegaBtn('storico-carico')}</h4>
      <div class="lat-giorni">${ult.slice().reverse().map(c=>`<span class="mono">${esc(schedaLabel(c))}</span><span class="lat-barra" style="margin:0"><span style="width:${(sett[c]/maxS*100).toFixed(1)}%;background:var(--orange)"></span></span><span class="mono">${nfk(sett[c])}</span>`).join('')}</div>
      ${codici.length>12?`<div class="lat-nota">${t('le ultime 12 di')} ${codici.length}</div>`:''}</div>
    <div class="lat"><h4>${t('Serie per gruppo')} <span class="muted">${t('media a settimana')}</span>${spiegaBtn('serie-gruppo')}</h4>${bilRigheHTML(per,{D:D,I:I})}${bilLegendaDI()}</div>
    <div class="lat"><h4>${t('Esercizi che pesano di più')} <span class="muted">${t('quota del TL')}</span>${spiegaBtn('storico-esercizi')}</h4>
      <div class="lat-giorni">${top.map(n=>`<span title="${esc(exName(n))}" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(exName(n))}</span><span class="lat-barra" style="margin:0"><span style="width:${(perEx[n]/maxE*100).toFixed(1)}%;background:var(--gold-2)"></span></span><span class="mono">${Math.round(perEx[n]/totTL*100)}%</span>`).join('')}</div></div>`;
}
function renderStorico(){
  const schede=[...new Set(DOC.storico.map(r=>+r.scheda))].sort((a,b)=>b-a);
  /* cercando un esercizio si trovano anche le righe fatte al suo posto (B8, alPosto) */
  let rows=DOC.storico.filter(r=>
    (!stFilt.esercizio||(String(r.esercizio||'')+' '+String(r.alPosto||'')).toLowerCase().includes(stFilt.esercizio.toLowerCase()))&&
    (!stFilt.macro||macroDi(r)===stFilt.macro)&&
    (!stFilt.scheda||(+r.scheda)===(+stFilt.scheda)));
  const totTL=rows.reduce((a,r)=>a+sTL(r),0);
  let body='',last=null;
  const posizione=new Map(); DOC.storico.forEach((r,i)=>posizione.set(r,i));   /* indice vero nello Storico (la tabella è filtrata e capovolta) */
  rows.slice().reverse().forEach(r=>{
    /* nella barra della settimana, a destra, il tasto che elimina QUELLA registrazione:
       prende il posto del vecchio «Annulla ultimo», che sapeva togliere solo l'ultima */
    if(r.scheda!==last){last=r.scheda; body+=`<tr class="day-sep"><td colspan="12"><div style="display:flex;align-items:center;gap:10px">
      <span>▌ ${t('Scheda')} ${r.scheda} <span style="opacity:.7;font-weight:400">· ${esc(schedaLabel(r.scheda))}</span></span><span style="flex:1"></span>
      ${(DOC.storico_fc||[]).map((f,k)=>(+f.scheda)===(+r.scheda)? `<span class="fc-sed" style="display:inline-flex;gap:5px;align-items:center;font-weight:400">${esc(giornoNome(f.giorno))} ${sedutaFcPill(f, `data-fcst="${k}"`)}</span>` : '').join('')}
      <button class="btn btn--sm btn--del no-print" data-delsched="${r.scheda}" title="${esc(t('Elimina tutte le righe di questa settimana'))}" aria-label="${esc(t('Elimina tutte le righe di questa settimana'))}">${ico('cestino','p')}</button></div></td></tr>`;
      /* le note dei giorni scritte dal cliente (15g) */
      const nd=(DOC.storico_note||[]).filter(x=>(+x.scheda)===(+r.scheda) && String(x.testo||'').trim());
      if(nd.length) body+=`<tr><td colspan="12" class="l muted nota-cli" style="font-size:12px;white-space:normal" title="${esc(t('Scritte dal cliente sul telefono'))}">${t('Note del cliente:')} ${nd.map(x=>'<b>'+esc(giornoNome(x.giorno))+'</b> '+esc(x.testo)).join(' · ')}</td></tr>`;
      body+=saltatiStoricoHtml(r.scheda);}   /* piano e fatto (06j): fatti e non segnati della settimana */
    const [fl,fc]=fascia(sPct(r));
    body+=`<tr${r.test?' style="background:rgba(122,62,168,.06)"':''}><td class="l">${esc(exName(r.esercizio))}${alPostoPill(r)}${previstoStoricoHtml(r)}${notaCliHtml(r.noteCli)}</td><td>${esc(t(macroDi(r))||'')}</td><td class="num">${(+r.seduta||1)}${r.test?' '+ico('stella','p pieno'):''}</td>
      <td class="num">${nf(r.serie,0)}</td><td class="num">${nf(r.rip,0)}</td><td class="num">${nf(r.peso,1)}</td>
      <td class="num">${(r.rir==null||r.rir==='')?'–':r.rir}</td><td class="num cell-calc">${nf(rmMostrato(r),1)}</td><td class="num cell-calc">${nf(sPct(r),1)}</td>
      <td class="num cell-out">${nfk(sTL(r))}</td><td><span class="fascia ${fc}">${t(fl)}</span></td>
      <td class="no-print"><button class="btn btn--sm" data-edrow="${posizione.get(r)}" title="${esc(t('correggi questa riga'))}" aria-label="${esc(t('correggi questa riga'))}">${ico('matita','p')}</button></td></tr>`;
  });
  document.getElementById('panel-storico').innerHTML=`
   <div class="bar">
     <div class="field"><label>${t('Cerca esercizio')}</label><input class="search" id="st-es" value="${esc(stFilt.esercizio)}" placeholder="${t('es. Squat…')}"></div>
     <div class="field"><label>${t('Gruppo')}</label><select id="st-macro"><option value="">${t('tutti')}</option>${GRUPPI.map(g=>`<option value="${g}"${stFilt.macro===g?' selected':''}>${t(g)}</option>`).join('')}</select></div>
     <div class="field"><label>${t('Scheda')}</label><select id="st-sched"><option value="">${t('tutte')}</option>${schede.map(s=>`<option${(+stFilt.scheda)===s?' selected':''}>${s}</option>`).join('')}</select></div>
     <div class="spacer"></div><span class="pill">${rows.length} ${t('righe · TL')} ${nfk(totTL)}</span>
   </div>
   <div class="pag"><div class="pag__main">
   <div class="tbl-wrap"><table>
     <thead><tr><th class="l">${t('Esercizio')}</th><th>${t('Gruppo')}</th><th>${t('Sed.')}</th><th>${t('Serie')}</th><th>${t('Rip.')}</th><th>${t('Peso')}</th><th>RIR</th><th>1RM</th><th>%1RM</th><th>TL</th><th>${t('Fascia')}</th><th class="no-print"></th></tr></thead>
     <tbody>${body||`<tr><td colspan="12" class="empty">${t('Nessun record.')}</td></tr>`}</tbody></table></div>
   </div><aside class="pag__side no-print">${pannelloStorico(rows)}</aside></div>`;
  document.getElementById('st-es').oninput=e=>{stFilt.esercizio=e.target.value; ridisegnaConFuoco('panel-storico', renderStorico);};
  document.getElementById('st-macro').onchange=e=>{stFilt.macro=e.target.value; renderStorico();};
  document.getElementById('st-sched').onchange=e=>{stFilt.scheda=e.target.value; renderStorico();};
  document.querySelectorAll('#panel-storico [data-delsched]').forEach(b=>{ b.onclick=()=>eliminaScheda(+b.dataset.delsched); });
  document.querySelectorAll('#panel-storico [data-edrow]').forEach(b=>{ b.onclick=()=>modificaRigaStorico(+b.dataset.edrow); });
  document.querySelectorAll('#panel-storico [data-fcst]').forEach(b=>{ b.onclick=()=>{ const f=(DOC.storico_fc||[])[+b.dataset.fcst]; if(f) sedutaFcModal(f, giornoNome(f.giorno)+' · '+schedaLabel(f.scheda)); }; });
}
/* ── CORREGGERE UNA RIGA GIÀ SALVATA (2026-11-11, richiesta di Marco) ─────────────
   Prima un peso sbagliato in una settimana salvata si sistemava solo eliminando l'INTERA
   settimana e risalvandola. Ora ogni riga ha il suo ✎: si correggono serie, ripetizioni,
   peso, RIR e il segno ★ di test, oppure si toglie quella riga soltanto. Esercizio e
   settimana non si cambiano da qui: sono ciò che identifica la riga. 1RM, %1RM, TL e
   tutto il resto non sono salvati, quindi si riallineano da soli. */
function modificaRigaStorico(i){
  const r=DOC.storico[i]; if(!r) return;
  const clib=isCorpoLibero(r.esercizio);
  modal(`<h3>${t('Correggi una riga dello Storico')}</h3>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px"><b>${esc(exName(r.esercizio))}</b>${alPostoPill(r)} · ${t('Scheda')} ${esc(r.scheda)} · ${esc(schedaLabel(r.scheda))}</div>
    <div class="row">
      <div class="field"><label>${t('Serie')}</label><input id="rs-serie" type="number" min="0" step="1" value="${r.serie??''}"></div>
      <div class="field"><label>${t('Rip.')}</label><input id="rs-rip" type="number" min="0" step="1" value="${r.rip??''}"></div>
      <div class="field"><label>${t('Peso')}${clib?' <span class="muted" style="text-transform:none">('+t('zavorra')+')</span>':''}</label><input id="rs-peso" type="number" min="0" step="0.5" value="${r.peso??''}"></div>
      <div class="field"><label>RIR</label><input id="rs-rir" type="number" min="0" max="10" value="${r.rir??''}" placeholder="–"></div>
    </div>
    <label class="optchk" style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:4px"><input type="checkbox" id="rs-test" style="width:auto;flex:0 0 auto"${r.test?' checked':''}> <span>${t('Test del massimale (escluso dalla progressione)')}</span></label>
    <div class="ex-err" id="rs-err" hidden></div>
    <div class="modal__actions"><button class="btn btn--danger" id="rs-del">${ico('cestino')}${t('Elimina riga')}</button><span style="flex:1"></span>
      <button class="btn" onclick="closeModal()">${t('Annulla')}</button><button class="btn btn--ember" id="rs-ok">${t('Salva')}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='560px';
  const num=id=>{ const v=document.getElementById(id).value; return v===''? null : +v; };
  const dopo=()=>{ cruscottoInvalida(); if(curTab==='storico') renderStorico(); else renderAll(); updateStatusDots(); };
  document.getElementById('rs-ok').onclick=()=>{
    const se=num('rs-serie'), ri=num('rs-rip'), pe=num('rs-peso'), rr=num('rs-rir');
    if([se,ri,pe].some(v=>v==null||!isFinite(v)||v<0) || (rr!=null&&(!isFinite(rr)||rr<0))){
      const e=document.getElementById('rs-err'); e.textContent=t('Serie, ripetizioni e peso devono essere numeri da zero in su.'); e.hidden=false; return; }
    r.serie=se; r.rip=ri; r.peso=pe; r.rir=rr; r.test=document.getElementById('rs-test').checked;
    persist('storico'); closeModal(); dopo();
  };
  document.getElementById('rs-del').onclick=()=>{
    chiediConferma(t('Elimino questa riga?'),
      `<b>${esc(exName(r.esercizio))}</b> · ${nf(r.serie,0)}×${nf(r.rip,0)} · ${nf(r.peso,1)} kg<br>${t('Viene tolta solo questa riga; il resto della settimana resta.')} ${t('L\'operazione non si può annullare.')}`,
      ()=>{ const k=DOC.storico.indexOf(r); if(k<0) return;
        DOC.storico.splice(k,1); persist('storico');
        if(!DOC.storico.some(x=>(+x.scheda)===(+r.scheda))) togliCaricoInterno(r.scheda);   /* era l'ultima riga di quella settimana */
        dopo(); }, {testoOk:t('Elimina')});
    const no=document.getElementById('cc-no'); if(no) no.onclick=()=>modificaRigaStorico(DOC.storico.indexOf(r));   /* Annulla riporta alla correzione */
  };
  setTimeout(()=>{ try{ const p=document.getElementById('rs-peso'); p.focus(); p.select(); }catch(e){} },0);
}

