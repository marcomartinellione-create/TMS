/* ════════════════ CHIUDI LE SETTIMANE (07/12/2026) ════════════════
   Marco, decisione 7 di Doc/coordinamento/OPINIONI_APP_2026-12-06.md: «Fai la A». Con molti clienti «Salva nello Storico»
   uno alla volta era il lavoro del lunedì, e una settimana dimenticata restava aperta anche sul telefono (spunte, fatica e
   durata della settimana prima) e poi si perdeva (la scheda tiene un valore solo per riga).
   - Nel tab Profilo, sopra l'elenco dei clienti, «Chiudi le settimane»: una finestra con una riga per ogni cliente che ha
     la scheda settimanale. Per i clienti col telefono collegato si legge sull'hub la scheda che ha scritto il telefono
     (sola lettura; senza rete l'ultima unita, l'«ombra»): sedute fatte su previste, esercizi segnati, settimana proposta
     come in Salva (settimanaDaSalvare, dalle date dei giorni fatti). Spuntati di serie SOLO i clienti col telefono che
     hanno fatto tutte le sedute; gli altri restano spenti col motivo (sedute ancora da fare, niente di segnato, senza
     telefono); la settimana già salvata non si può spuntare (si fa dai Pesi, che chiede se aggiungere le righe).
   - «Chiudi» apre i clienti spuntati uno dopo l'altro per la stessa strada di quando li apri tu (switchProfile: salva
     quello che lasci, legge quello nuovo; un file illeggibile lo salta), fa un giro col telefono (telGiro: unisce le
     ultime modifiche), salva con salvaSettimana (06-allenamento.js), la stessa funzione di «Salva nello Storico» con le
     sue scelte di serie (esercizi non segnati fuori, scarico se la scheda è la settimana di scarico), fa un altro giro
     perché la settimana si chiuda subito anche sul telefono, e alla fine torna al cliente di prima. Riepilogo per cliente.
   Niente si salva di diverso da «Salva nello Storico»: questa è solo un'altra strada per arrivarci. */

/* pura: lo stato della settimana di un cliente.
   a = {righe (scheda settimanale del PC, solo righe con esercizio), salvate (codici nello Storico), oggi (codice di oggi),
        coll (telefono collegato), remota (scheda scritta dal telefono, o null), letta (l'hub ha risposto), settPC
        (settimana del collegamento sul PC), ombra (ultima unita), fattoRighe, fc (fcSedute della scheda), scarico}
   → {stato: 'pronto'|'meta'|'niente'|'senzatel'|'gia', spunta, previsti, fatti, righe, segnate, code, vecchi, scarico} */
function chiudiStato(a){
  a=a||{};
  const righe=(a.righe||[]).filter(r=>r && String(r.esercizio||'').trim());
  const giorni=[...new Set(righe.map(r=>String(r.giorno||'')))].filter(Boolean), gg=new Set(giorni);
  const salvate=a.salvate instanceof Set? a.salvate : new Set(a.salvate||[]);
  const ultima=Math.max(0, ...[...salvate].map(Number).filter(x=>x>0));
  const out={previsti:giorni.length, fatti:0, righe:righe.length, segnate:0, vecchi:false, scarico:!!a.scarico};
  /* le date dei giorni fatti: il battito delle sedute (scheda del PC), poi quando il cliente ha segnato il giorno */
  const per={}, fc=(a.fc && typeof a.fc==='object')? a.fc : {};
  Object.keys(fc).forEach(g=>{ const x=fc[g]; if(gg.has(g) && x && /^\d{4}-\d\d-\d\d$/.test(String(x.data||''))) per[g]=String(x.data); });
  if(a.coll){
    /* la scheda del telefono vale se ha già ricevuto l'ultima chiusura (settimana uguale): prima di allora le sue spunte
       sono della settimana già salvata. Senza risposta dall'hub si guarda l'ultima unita. */
    let src=null;
    if(a.remota){ if((+a.remota.settimana||1)>=(+a.settPC||1)) src=a.remota; }
    else { src=a.ombra||null; out.vecchi=!a.letta; }
    const conRighe=!!(a.remota? a.remota.righeFatte : a.fattoRighe);
    const rr=((src && src.righe)||[]).filter(r=>r && !r.del && String(r.esercizio||'').trim()), sd=(src && src.sedute)||{};
    out.segnate=conRighe? rr.filter(r=>r.fatto).length : 0;
    giorni.forEach(g=>{ const x=sd[g]||{}, delGiorno=rr.filter(r=>String(r.giorno||'')===g);
      const fatto=!!x.fatto || (+x.rpe>0 && +x.min>0) || (conRighe && delGiorno.length>0 && delGiorno.every(r=>r.fatto));
      if(fatto) out.fatti++;
      if(!per[g] && x.t){ const ts=['fatto','rpe','min'].filter(c=>c==='fatto'? !!x.fatto : (+x[c]>0)).map(c=>+x.t[c]||0).filter(v=>v>0);
        if(ts.length) per[g]=dataLocale(new Date(Math.max(...ts))); } });
  }
  const prop=settimanaDaSalvare(a.oggi, ultima, Object.values(per));
  out.code=prop.code;
  if(salvate.has(prop.code)) out.stato='gia';
  else if(!a.coll) out.stato='senzatel';
  else if(!out.fatti && !out.segnate) out.stato='niente';
  else if(out.fatti<out.previsti) out.stato='meta';
  else out.stato='pronto';
  out.spunta=out.stato==='pronto';
  return out;
}
/* il testo sotto il nome del cliente */
function chiudiDettaglio(c){
  const sett=t('settimana del')+' '+schedaLabel(c.code), sc=c.scarico? ' · '+t('settimana di scarico') : '';
  const seg=c.segnate? ' · '+t('esercizi segnati')+' '+c.segnate+' '+t('di')+' '+c.righe : '';
  const vec=c.vecchi? ' · '+t('telefono non raggiungibile ora: dati dell\'ultimo giro') : '';
  if(c.stato==='gia') return t('La settimana del')+' '+schedaLabel(c.code)+' '+t('è già salvata: per aggiungere righe usa Salva nei Pesi.');
  if(c.stato==='senzatel') return t('Senza telefono: si salva quello che c\'è nei Pesi')+' · '+sett+sc;
  if(c.stato==='niente') return t('Niente di segnato sul telefono questa settimana.')+vec;
  if(c.stato==='meta') return t('sedute')+' '+c.fatti+'/'+c.previsti+': '+t('forse non ha ancora finito.')+seg+' · '+sett+sc+vec;
  return t('sedute')+' '+c.fatti+'/'+c.previsti+seg+' · '+sett+sc+vec;
}
/* i clienti con la scheda settimanale, e lo stato della loro settimana (sola lettura) */
async function chiudiCandidati(){
  const w=isoWeek(new Date()), oggi=schedaCode(w.anno, w.sett), out=[];
  const pe=(typeof telPersonal==='function' && typeof telDisponibile==='function' && telDisponibile())? telPersonal() : null;
  for(const pr of profili){
    const slug=pr.slug; let dati;
    try{ dati=await readProfileFull(slug); }catch(e){ logErrore('chiudi/leggi', e); continue; }
    const sc=dati.scheda||{}, righe=(sc.settimanale||[]).filter(r=>r && String(r.esercizio||'').trim());
    if(!righe.length) continue;
    const p=pe? telProf(slug) : null, coll=!!(p && telCollegato(p));
    let remota=null, letta=false;
    if(coll){ try{ const lista=await telLista(p); letta=true; const f=lista.find(x=>x.nome==='scheda.json');
        if(f && typeof f.testo==='string'){ const d=await telDecifra(f.testo, p.codice); if(d && d.tipo==='tms-collegata' && Array.isArray(d.righe)) remota=d; } }
      catch(e){ logErrore('chiudi/telefono', e); } }
    const scar=sc.scarico && typeof sc.scarico==='object' && sc.scarico.modo==='settimanale' && Array.isArray(sc.scarico.righe);
    const st=chiudiStato({righe:righe, salvate:new Set((dati.storico||[]).map(r=>+r.scheda||0)), oggi:oggi, coll:coll, remota:remota, letta:letta,
      settPC:p? p.settimana : 1, ombra:p? p.ombra : null, fattoRighe:!!(p && p.fattoRighe), fc:sc.fcSedute, scarico:scar});
    out.push(Object.assign({slug:slug, nome:pr.nome||slug}, st));
  }
  const ord={pronto:0, meta:1, niente:2, senzatel:3, gia:4};
  return out.sort((a,b)=>(ord[a.stato]-ord[b.stato]) || String(a.nome).localeCompare(String(b.nome)));
}
let _chiudiIn=false;
async function chiudiSettimaneApri(){
  if(_chiudiIn) return;
  if(scrittureBloccate){ mostraBloccoScritture(); return; }
  modal(`<h3>${t('Chiudi le settimane')}</h3><p class="muted" id="chiudi-attesa">${t('Controllo i clienti e i loro telefoni…')}</p>`);
  let lista; try{ lista=await chiudiCandidati(); }catch(e){ logErrore('chiudi/elenco', e); closeModal(); avviso(t('Non riesco a leggere i clienti:')+' '+((e&&e.message)||e)); return; }
  if(!document.getElementById('chiudi-attesa')) return;   /* finestra chiusa nel frattempo */
  if(!lista.length){ modal(`${croceModal()}<h3>${t('Chiudi le settimane')}</h3><div class="callout callout--info"><div>${t('Nessun cliente ha una scheda settimanale da salvare.')}</div></div>
    <div class="modal__actions"><button class="btn btn--ember" onclick="closeModal()">${t('Ho capito')}</button></div>`); modalChiudibile(); return; }
  const righe=lista.map((c,i)=>`<label class="optchk prog-scelta"><input type="checkbox" data-chiudi="${i}"${c.spunta?' checked':''}${c.stato==='gia'?' disabled':''}><span><b>${esc(c.nome)}</b><span class="muted">${esc(chiudiDettaglio(c))}</span></span></label>`).join('');
  modal(`<h3>${t('Chiudi le settimane')}</h3>
    <p class="muted" style="font-size:13px;margin:0 0 6px">${t('Spuntati di serie i clienti col telefono che hanno fatto tutte le sedute. Per ognuno il TMS apre il profilo, prende le ultime modifiche dal telefono e salva come «Salva nello Storico», poi torna qui.')}</p>
    <div id="chiudi-lista">${righe}</div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">${t('Gli esercizi non segnati dal cliente restano fuori dallo Storico; per salvarli come previsti usa Salva nei Pesi di quel cliente.')}</p>
    <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Annulla')}</button>
      <button class="btn btn--ember" id="chiudi-ok"></button></div>`);
  const ok=document.getElementById('chiudi-ok');
  const scelti=()=>[...document.querySelectorAll('#chiudi-lista [data-chiudi]')].filter(x=>x.checked && !x.disabled).map(x=>lista[+x.dataset.chiudi]);
  const conta=()=>{ const n=scelti().length; ok.disabled=!n; ok.innerHTML=ico('salva','p')+(n===1? t('Chiudi 1 settimana') : n? t('Chiudi')+' '+n+' '+t('settimane') : t('Chiudi')); };
  document.querySelectorAll('#chiudi-lista [data-chiudi]').forEach(x=>x.onchange=conta); conta();
  ok.onclick=()=>{ const s=scelti(); if(s.length) chiudiSettimaneEsegui(s.map(c=>c.slug)); };
}
const chiudiPausa=ms=>new Promise(r=>setTimeout(r, ms));
/* un giro col telefono del cliente aperto, aspettando quello in corso; true se è andato bene */
async function chiudiGiroTelefono(){
  clearTimeout(_telModT);
  while(_telGiroIn) await chiudiPausa(60);
  _telErr=''; await telGiro();
  return !_telErr;
}
async function chiudiSettimaneEsegui(slugs){
  if(_chiudiIn) return; _chiudiIn=true;
  const parti=activeProfile, modo=schedaMode, esiti=[];
  const nomeDi=s=>(profili.find(x=>x.slug===s)||{}).nome||s;
  const avanza=(i, nome)=>modal(`<h3>${t('Chiudi le settimane')}</h3><p id="chiudi-avanza">${t('Chiudo')} ${i+1} ${t('di')} ${slugs.length}: <b>${esc(nome)}</b>…</p>`);
  try{
    for(let i=0;i<slugs.length;i++){
      const slug=slugs[i], nome=nomeDi(slug), es={slug:slug, nome:nome};
      avanza(i, nome);
      try{
        if(scrittureBloccate){ es.saltato=t('scritture bloccate'); esiti.push(es); continue; }
        if(slug!==activeProfile) await switchProfile(slug);
        if(activeProfile!==slug){ es.saltato=t('il profilo non si apre (un file non si legge)'); esiti.push(es); continue; }
        avanza(i, nome);   /* il cambio di profilo ridisegna la pagina: la finestra resta quella dell'avanzamento */
        schedaMode='settimanale';
        const p=telProf(slug), coll=!!(telDisponibile() && telPersonal() && telCollegato(p));
        if(coll && !await chiudiGiroTelefono()){ es.saltato=t('il telefono non si raggiunge ora:')+' '+_telErr; esiti.push(es); continue; }
        if(!righeConEsercizio(schedaRows()).length){ es.saltato=t('la scheda settimanale è vuota'); esiti.push(es); continue; }
        const w=isoWeek(new Date()), code=settimanaDaSalvare(schedaCode(w.anno, w.sett), aggStatus(DOC.storico).last, dateGiorniFatti()).code;
        if(DOC.storico.some(r=>(+r.scheda)===code)){ es.saltato=t('la settimana del')+' '+schedaLabel(code)+' '+t('è già salvata'); esiti.push(es); continue; }
        Object.assign(es, salvaSettimana(code, {scarico:scaricoAttivo(), fuori:fattoAttivo()}));
        if(coll) es.telefono=await chiudiGiroTelefono();   /* la settimana si chiude subito anche sul telefono */
        esiti.push(es);
      }catch(e){ logErrore('chiudi/'+slug, e); es.saltato=t('errore:')+' '+((e&&e.message)||e); esiti.push(es); }
    }
  } finally {
    schedaMode=modo;
    try{ if(activeProfile!==parti && profili.some(x=>x.slug===parti) && !scrittureBloccate) await switchProfile(parti); }catch(e){ logErrore('chiudi/ritorno', e); }
    _chiudiIn=false;
    cruscottoInvalida(); renderAll(); updateStatusDots();
  }
  chiudiRiepilogo(esiti);
}
/* il riepilogo, un cliente per riga */
function chiudiRiepilogo(esiti){
  const fatte=esiti.filter(e=>!e.saltato);
  const riga=e=>{
    if(e.saltato) return `<li><b>${esc(e.nome)}</b>: <span style="color:var(--warn)">${t('non chiusa')}</span>, ${esc(e.saltato)}</li>`;
    const v=[t('settimana del')+' '+schedaLabel(e.code), e.added+' '+t(e.added===1? 'riga nello Storico' : 'righe nello Storico')];
    const prk=Object.keys(e.prs||{});
    if(e.saltati && e.saltati.length) v.push(t('esercizi non segnati lasciati fuori:')+' '+contaEsercizi(e.saltati));
    if(prk.length) v.push(t('Nuovo record:')+' '+prk.map(k=>exName(k)+' '+nf(e.prs[k],1)+' kg').join(', '));
    if(e.tornata) v.push(t('scarico finito, la scheda torna com’era prima'));
    if(e.sostituite) v.push(t('esercizi cambiati dal cliente:')+' '+e.sostituite);
    if(e.ricalcolate) v.push(t('righe in % ricalcolate:')+' '+e.ricalcolate);
    if(e.telefono===false) v.push(t('sul telefono la settimana si chiude quando riapri il cliente'));
    return `<li><b>${esc(e.nome)}</b>: ${esc(v.join(' · '))}</li>`; };
  modal(`${croceModal()}<h3>${t('Settimane chiuse:')} ${fatte.length} ${t('di')} ${esiti.length}</h3>
    <ul id="chiudi-riepilogo" style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.5">${esiti.map(riga).join('')}</ul>
    <div class="modal__actions"><button class="btn btn--ember" onclick="closeModal()">${t('Ho capito')}</button></div>`);
  modalChiudibile();
}
