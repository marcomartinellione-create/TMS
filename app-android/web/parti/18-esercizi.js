/* ── aggiungi / elimina / test 1RM / modifica un esercizio (agiscono su WROWS) ── */
function addEsercizio(gi){
  const g=GIORNI[gi]; if(g==null) return;
  const rid=ridSeq++;
  WROWS.push(normRow({giorno:g, esercizio:'', serie:3, rip:10, peso:0, rir:null, rest:'1:30', custom:true, test:false}, rid));
  salvaBozza(); renderScheda(); mostra('day-'+gi); mostraFase(gi,'e'); openEdit(rid);
  { const c=$('ex-'+rid); if(c&&c.scrollIntoView) try{ c.scrollIntoView({block:'center'}); }catch(e){} }
}
function delEsercizio(rid){
  const r=rowById(rid); if(!r) return;
  if(!confirm(tt('Vuoi eliminare questo esercizio dalla scheda?'))) return;
  const gi=giornoIndex(r.giorno);
  WROWS=WROWS.filter(x=>x.rid!==+rid);
  ['s-','r-','p-','rir-','n-','ok-'].forEach(p=>TOCCATI.delete(p+rid));
  salvaBozza(); renderScheda(); mostra('day-'+gi); mostraFase(gi,'e');
}
function toggleStar(rid){
  const r=rowById(rid); if(!r) return; r.test=!r.test;
  const b=document.querySelector('[data-star="'+rid+'"]'); if(b) b.classList.toggle('on', r.test);
  salvaBozza();
}
/* «Fatto» della riga (07/12/2026, piano e fatto): non ancora fatto = fatto come previsto; già fatto (anche per un campo
   scritto) = non fatto: i valori scritti restano, ma il personal lo vede non segnato */
function toggleFatto(rid){
  if(!rowById(rid)) return;
  if(exFatto(rid)) FATTO_PX.forEach(p=>TOCCATI.delete(p+rid)); else TOCCATI.add('ok-'+rid);
  azioneSegna(); salvaBozza(); aggiornaStato(); sedAttivita();
}
/* ── PANNELLO GENERICO (#fogliov, regola R3 del piano: Doc/coordinamento/PIANO_MIGLIORIE_UI.md): un pannello sopra la
      pagina, stesso stile della nota «i»; mai aperto da un altro pannello. Si chiude con la ✕, toccando fuori o col
      tasto Indietro (risali). ── */
function foglioApri(html, aggancia){ const ov=$('fogliov'), c=$('foglio-corpo'); if(!ov || !c) return false;
  c.innerHTML=html; ov.style.display='flex'; const p=ov.querySelector('.info-panel'); if(p) p.scrollTop=0;
  if(typeof aggancia==='function') aggancia(c); return true; }
function foglioChiudi(){ const ov=$('fogliov'); if(!ov) return;
  ov.querySelectorAll('video').forEach(v=>{ try{ v.pause(); }catch(e){} v.removeAttribute('src'); });
  const c=$('foglio-corpo'); if(c) c.innerHTML=''; ov.style.display='none'; }
/* ── ⇄ CAMBIA L'ESERCIZIO (B8, 02/12/2026). Lo decide il coach (Marco): la riga ha la pill «⇄ Cambia» nel sommario solo se
      il coach ha dato delle alternative (scheda collegata: extra.alt per riga; scheda da file: alt nella riga). Il pannello
      le elenca col video; scelta una, la riga mostra quella «al posto di» quello della scheda e si registra come
      l'esercizio fatto: il PC la riceve nel campo `sost` e la salva così nello Storico. La scelta vale per tutte le righe
      dello stesso esercizio nello stesso giorno. Il peso riparte dai kg scritti dal coach per quell'alternativa (Marco,
      02/12: «esercizi diversi hanno carichi diversi»), altrimenti dall'ultima volta di quello scelto; le ripetizioni da
      quelle del coach, altrimenti restano quelle della riga; le serie restano; il RIR si svuota. Tornando all'originale i
      campi tornano com'erano (`piano`). I valori del coach arrivano per riga e per nome: extra.altv[uid] (scheda
      collegata) o altv nella riga (scheda da file), mentre i nomi restano stringhe in alt.
      L'ALTERNATIVA COMPLETA (Marco, 02/12 sera: «completamente customizzabile come il principale»): il coach può scrivere
      per ogni alternativa e per ogni set serie, ripetizioni, kg, RIR, recupero e note. Scelta l'alternativa: serie,
      ripetizioni e recupero vuoti restano quelli della riga, kg vuoti partono dall'ultima volta, RIR vuoto si svuota, note
      vuote restano quelle della riga (nella scheda collegata il campo Note; nella scheda da file la nota del coach). ── */
function altDiRiga(w){ if(!w || w.custom) return [];
  const ex=SCHEDA && SCHEDA.extra && SCHEDA.extra.alt, l=(ex && w.uid && Array.isArray(ex[w.uid]))? ex[w.uid] : (Array.isArray(w.alt)? w.alt : []);
  const io=String(w.esercizio||'').trim(), o=[];
  l.forEach(x=>{ const n=String((x && typeof x==='object')? (x.n==null? '' : x.n) : (x==null? '' : x)).trim(); if(n && n!==io && o.indexOf(n)<0) o.push(n); });
  return o; }
/* i campi scritti dal coach per l'alternativa `nome` di questa riga: {serie, rip, kg, rir, rest, note} coi soli campi
   scritti (puliti come sul PC), o null */
function altValDi(w, nome){ if(!w) return null;
  const ex=SCHEDA && SCHEDA.extra && SCHEDA.extra.altv, m=(ex && w.uid && ex[w.uid] && typeof ex[w.uid]==='object')? ex[w.uid] : ((w.altv && typeof w.altv==='object')? w.altv : null);
  const v=m && m[nome]; if(!v || typeof v!=='object') return null;
  const num=(x, lo, hi, passo)=>{ if(x==null || x==='' || typeof x==='boolean') return null; const y=Math.round(+x/passo)*passo; return (isFinite(y) && y>=lo && y<=hi)? Math.round(y*100)/100 : null; };
  const o={}, metti=(k, x)=>{ if(x!=null) o[k]=x; };
  metti('serie', num(v.serie, 1, 50, 1)); metti('rip', num(v.rip, 1, 200, 1));
  metti('kg', (v.kg==null || v.kg==='' || typeof v.kg==='boolean' || !isFinite(+v.kg) || +v.kg<0 || +v.kg>1000)? null : +v.kg);
  metti('rir', num(v.rir, 0, 10, 0.5));
  metti('rest', ((typeof v.rest==='string' || typeof v.rest==='number') && restSec(v.rest)>0)? String(v.rest).trim() : null);
  metti('note', (typeof v.note==='string' && v.note.trim())? v.note.trim().slice(0, 200) : null);
  return Object.keys(o).length? o : null; }
/* in una riga: «3 × 10 × 24 kg · RIR 2 · rest 1:30 · presa stretta»; senza le serie: «24 kg × 10», «× 10» */
function altValTesto(v){ if(!v) return ''; const c=k=>v[k]!=null && v[k]!=='';
  const s=c('serie') && c('rip')? v.serie+' × '+v.rip+(c('kg')? ' × '+palN(v.kg)+' kg' : '') :
    [c('serie')? v.serie+' '+tt('serie') : '', (c('kg')? palN(v.kg)+' kg' : '')+(c('rip')? (c('kg')? ' × ' : '× ')+v.rip : '')].filter(Boolean).join(' · ');
  return [s, c('rir')? 'RIR '+palN(v.rir) : '', c('rest')? 'rest '+v.rest : '', c('note')? v.note : ''].filter(Boolean).join(' · '); }
/* l'esercizio che si fa davvero: quello scelto al posto di quello della scheda, o quello della scheda */
function nomeFatto(w){ const s=String((w && w.sost)||'').trim(), e=String((w && w.esercizio)||''); return (s && s!==e)? s : e; }
/* il file del video di un esercizio (scheda collegata: la mappa degli extra) */
function videoDiNome(nome){ const m=(SCHEDA && ((SCHEDA.extra && SCHEDA.extra.videoDi) || SCHEDA.videoDi))||{}; return String(m[nome]||''); }
/* le scelte del pannello: le alternative del coach e, se il coach nel frattempo l'ha tolta, quella già fatta (per tornare indietro) */
function sostScelte(w){ const l=altDiRiga(w), f=nomeFatto(w); if(w && f!==w.esercizio && l.indexOf(f)<0) l.push(f); return l; }
function sostApri(rid){
  const r=rowById(rid); if(!r) return false; const alt=sostScelte(r); if(!alt.length) return false;
  const att=nomeFatto(r);
  const voce=(nome, orig)=>{ const u=ultimaDi(nome), v=videoDiNome(nome), ha=!!(v && SCHEDA.video && SCHEDA.video[v]), cv=orig? null : altValDi(r, nome);
    /* quello che il coach ha scritto per l'alternativa («24 kg × 10»), poi l'ultima volta */
    const meta=[orig? esc(tt('l’esercizio della scheda')) : '', cv? '<b data-sost-val>'+esc(altValTesto(cv))+'</b>' : '', u? esc(tt('ultima volta:')+' '+(+u.peso||0)+' kg × '+(+u.rip||0)) : ''].filter(Boolean).join(' · ');
    return '<div class="day-card"><button type="button" class="day-l" data-sost="'+esc(orig? '' : nome)+'"'+(nome===att?' aria-current="true"':'')+'><span class="day-name">'+esc(nome)+'</span>'+
      (meta?'<span class="day-meta">'+meta+'</span>':'')+'</button>'+
      (ha? '<button type="button" class="mini solo" data-sost-v="'+esc(v)+'" aria-label="'+esc(tt('Guarda il video'))+'">'+ico('play','p')+'</button>' : '')+
      '<span class="day-done">'+(nome===att? SPUNTA : '')+'</span></div>'; };
  return foglioApri('<h3>'+esc(tt('Cambia esercizio'))+'</h3><p class="info-abs">'+esc(tt('Il coach ti ha lasciato queste alternative: se oggi non puoi fare l’esercizio della scheda, tocca quello che fai al suo posto e scrivi serie, ripetizioni e kg di quello. Puoi tornare all’esercizio della scheda da qui.'))+'</p>'+
    '<div id="foglio-video"></div><div id="foglio-alt">'+voce(r.esercizio, true)+alt.map(n=>voce(n, false)).join('')+'</div>', c=>{
    c.querySelectorAll('[data-sost]').forEach(b=>{ b.onclick=()=>{ sostScegli(rid, b.getAttribute('data-sost')); }; });
    /* il video si guarda dentro il pannello (niente pannello sopra un pannello); toccandolo di nuovo si chiude */
    c.querySelectorAll('[data-sost-v]').forEach(b=>{ b.onclick=()=>{ const box=$('foglio-video'), f=b.getAttribute('data-sost-v'); if(!box) return;
      const v0=box.querySelector('video'); if(v0){ try{ v0.pause(); }catch(e){} v0.removeAttribute('src'); box.innerHTML=''; if(v0.dataset.f===f) return; }
      const v=document.createElement('video'); v.controls=true; v.setAttribute('playsinline',''); v.dataset.f=f; v.src=(SCHEDA.video||{})[f]||''; box.appendChild(v);
      try{ const p=v.play(); if(p && p.catch) p.catch(()=>{}); }catch(e){} }; }); }); }
/* sceglie `nome` (vuoto = l'esercizio della scheda) per la riga rid e per le altre dello stesso esercizio nel giorno */
function sostScegli(rid, nome){
  const r=rowById(rid); if(!r) return false;
  nome=String(nome||'').trim(); const orig=r.esercizio, torna=!nome || nome===orig;
  if(!torna && sostScelte(r).indexOf(nome)<0) return false;
  const u=torna? null : ultimaDi(nome), campi=['s-','r-','p-','rir-'];
  WROWS.filter(w=>w.giorno===r.giorno && w.esercizio===orig).forEach(w=>{ const id=w.rid, el=px=>$(px+id);
    if(torna){ if(!w.sost) return;
      const p=w.piano;
      if(p && p.v){ campi.forEach(px=>{ const e=el(px); if(e) e.value=(p.v[px]==null? '' : p.v[px]); if((p.t||[]).indexOf(px)>=0) TOCCATI.add(px+id); else TOCCATI.delete(px+id); });
        w.serie=+p.v['s-']||0; w.rip=+p.v['r-']||0; w.peso=+p.v['p-']||0; w.rir=(p.v['rir-']===''||p.v['rir-']==null)? null : +p.v['rir-'];
        /* recupero e note della riga (piani salvati prima della 5.15 non li hanno: restano come sono) */
        if('rest' in p) w.rest=p.rest||''; if('note' in p) w.note=p.note||''; }
      w.sost=''; w.piano=null; return; }
    if(w.sost===nome) return;
    /* la prima volta si tengono i campi dell'esercizio della scheda, per tornarci */
    if(!w.sost) w.piano={v:{'s-':el('s-')? el('s-').value : '', 'r-':el('r-')? el('r-').value : '', 'p-':el('p-')? el('p-').value : '', 'rir-':el('rir-')? el('rir-').value : '',
      'n-':el('n-')? el('n-').value : null}, t:campi.filter(px=>TOCCATI.has(px+id)), rest:w.rest||'', note:w.note||''};
    w.sost=nome;
    /* i campi del coach per questa alternativa (in questo set), se li ha scritti; altrimenti: serie, ripetizioni, recupero
       e note quelli della riga (dell'esercizio della scheda, anche passando da un'altra alternativa), il peso dell'ultima
       volta, il RIR vuoto */
    const cv=altValDi(w, nome)||{}, pv=(w.piano && w.piano.v)||{}, prima=(px, x)=>(x!=null? String(x) : (pv[px]!=null? String(pv[px]) : (el(px)? el(px).value : '')));
    const kg=(cv.kg!=null)? (cv.kg>0? String(cv.kg) : '') : ((u && +u.peso>0)? String(+u.peso) : '');
    const ser=prima('s-', cv.serie), rip=prima('r-', cv.rip), rir=(cv.rir!=null)? String(cv.rir) : '';
    if(el('s-')) el('s-').value=ser; if(el('p-')) el('p-').value=kg; if(el('r-')) el('r-').value=rip; if(el('rir-')) el('rir-').value=rir;
    w.serie=+ser||0; w.peso=+kg||0; w.rip=+rip||0; w.rir=rir===''? null : +rir;
    w.rest=cv.rest!=null? cv.rest : (w.piano? w.piano.rest||'' : (w.rest||''));
    w.note=cv.note!=null? cv.note : (w.piano? w.piano.note||'' : (w.note||''));   /* la nota del personal; il campo «Note» è del cliente e resta */
    campi.forEach(px=>TOCCATI.delete(px+id)); TOCCATI.delete('ok-'+id); });
  foglioChiudi();
  const y=(typeof window.scrollY==='number')? window.scrollY : 0;
  salvaBozza(); colRidisegna(); aggiornaStato();
  try{ window.scrollTo(0, y); }catch(e){}   /* si resta dov'eri nella pagina del giorno */
  return true; }
/* ── catalogo del coach: arriva nel file (scheda modificabile, dal TMS v1.1.15). Se c'è, il
   nome di un esercizio aggiunto DEVE stare lì dentro: nel suo TMS il coach può importare
   solo quelli, tutto il resto arriverebbe senza muscoli né fattore. Senza elenco (file
   vecchi) resta il testo libero di prima. ── */
function catalogoCoach(){ const c=SCHEDA&&SCHEDA.catalogo; return Array.isArray(c)&&c.length? c : null; }
function nelCatalogo(nome){ const c=catalogoCoach(); if(!c) return true;
  const n=String(nome||'').trim().toLowerCase(); return c.some(e=>String(e.n||'').trim().toLowerCase()===n); }
/* ricerca a parole, come nel TMS: tutte le parole digitate, in qualunque ordine, nel nome o nel gruppo */
function cercaCatalogo(q){ const c=catalogoCoach(); if(!c) return [];
  const toks=String(q||'').trim().toLowerCase().split(/\s+/).filter(Boolean); if(!toks.length) return [];
  return c.filter(e=>{ const h=(String(e.n||'')+' '+String(e.g||'')).toLowerCase(); return toks.every(t=>h.includes(t)); }).slice(0,14); }
function suggerisci(rid){
  const inp=$('ename-'+rid), box=$('sugg-'+rid); if(!inp||!box) return;
  const q=inp.value.trim();
  if(q.length<2){ box.innerHTML='<div class="sugg-hint">'+tt('Cerca fra i')+' '+catalogoCoach().length+' '+tt('esercizi del catalogo del coach')+' — '+tt('scrivi almeno 2 lettere')+'</div>'; return; }
  if(nelCatalogo(q)){ box.innerHTML=''; return; }   /* già scelto: niente da suggerire */
  const hit=cercaCatalogo(q);
  box.innerHTML= hit.length? hit.map(e=>'<button type="button" data-pick="'+esc(e.n)+'">'+esc(e.n)+(e.g?'<span class="g">'+esc(e.g)+'</span>':'')+'</button>').join('')
    : '<div class="sugg-hint">'+tt('Nessun esercizio corrisponde: prova con meno parole.')+'</div>';
  box.querySelectorAll('[data-pick]').forEach(b=>{ b.onclick=()=>{ inp.value=b.getAttribute('data-pick'); box.innerHTML=''; const er=$('eerr-'+rid); if(er) er.hidden=true; }; });
}
function openEdit(rid){
  const r=rowById(rid), box=$('edit-'+rid); if(!r||!box) return;
  const opts=GIORNI.map(g=>'<option value="'+esc(g)+'"'+(g===r.giorno?' selected':'')+'>'+esc(g)+'</option>').join('');
  const conCat=!!catalogoCoach();
  box.innerHTML='<div class="f note"><label>'+tt('Nome dell’esercizio')+'</label><input class="nome" id="ename-'+rid+'" type="text" value="'+esc(r.esercizio)+'"'+(conCat?' autocomplete="off" placeholder="'+esc(tt('scrivi almeno 2 lettere'))+'"':'')+'></div>'+
    (conCat?'<div class="sugg" id="sugg-'+rid+'"></div>':'')+
    '<div class="ex-err" id="eerr-'+rid+'" hidden></div>'+
    '<div class="f note"><label>'+tt('Giorno')+'</label><select class="giorno" id="eday-'+rid+'">'+opts+'</select></div>'+
    '<div class="f"><label>'+tt('Serie')+'</label><input id="eser-'+rid+'" type="number" inputmode="numeric" min="0" step="1" value="'+(+r.serie||'')+'"></div>'+
    '<div class="f"><label>'+tt('Ripetizioni')+'</label><input id="erip-'+rid+'" type="number" inputmode="numeric" min="0" step="1" value="'+(+r.rip||'')+'"></div>'+
    '<div class="f"><label>'+tt('Peso (kg)')+'</label><input id="epeso-'+rid+'" type="number" inputmode="decimal" min="0" step="0.5" value="'+(+r.peso||'')+'"></div>'+
    '<div class="f"><label>RIR</label><input id="erir-'+rid+'" type="number" inputmode="numeric" min="0" max="9" step="1" value="'+(r.rir==null?'':r.rir)+'" placeholder="–"></div>'+
    '<div class="f"><label>'+tt('Rest (min:sec)')+'</label><input id="erest-'+rid+'" type="text" value="'+esc(r.rest||'')+'" placeholder="1:30" style="width:82px;text-align:center"></div>'+
    '<div class="ex-actions"><button type="button" class="mini rec" id="savedit-'+rid+'">'+ico('check','p')+tt('Salva')+'</button>'+
      '<button type="button" class="mini" id="canceledit-'+rid+'">'+tt('Annulla')+'</button></div>';
  box.hidden=false;
  if(conCat){ const inp=$('ename-'+rid); inp.oninput=()=>suggerisci(rid); suggerisci(rid); }
  $('savedit-'+rid).onclick=()=>saveEdit(rid);
  $('canceledit-'+rid).onclick=()=>{ box.hidden=true; box.innerHTML=''; };
}
function saveEdit(rid){
  const r=rowById(rid); if(!r) return;
  const gv=id=>{ const el=$(id); return el?el.value:''; };
  const nome=String(gv('ename-'+rid)||'').trim();
  if(nome && !nelCatalogo(nome)){
    const er=$('eerr-'+rid); if(er){ er.textContent=tt('Scegli un esercizio dall’elenco del coach: nel suo TMS può importare solo quelli.'); er.hidden=false; }
    suggerisci(rid); return; }
  /* si salva il nome ESATTO del catalogo (maiuscole comprese): è la chiave dei dati del coach */
  { const c=catalogoCoach(); const hit=c&&c.find(e=>String(e.n||'').trim().toLowerCase()===nome.toLowerCase()), prima=r.esercizio; r.esercizio=hit?hit.n:nome;
    if(r.esercizio!==prima){ r.sost=''; r.piano=null; r.alt=null; } }   /* un altro esercizio: le alternative e il cambio di quello di prima non valgono più (B8) */
  const nd=String(gv('eday-'+rid)||r.giorno); if(GIORNI.indexOf(nd)>=0) r.giorno=nd;
  r.serie=+gv('eser-'+rid)||0; r.rip=+gv('erip-'+rid)||0; r.peso=+gv('epeso-'+rid)||0;
  const rr=gv('erir-'+rid); r.rir=(rr===''?null:+rr);
  r.rest=String(gv('erest-'+rid)||'').trim();
  if(colCollegata()) [['s-',r.serie],['r-',r.rip],['p-',r.peso],['rir-',r.rir]].forEach(([px,v])=>{ const el=$(px+rid); if(el) el.value=(v==null||(px!=='rir-'&&!v))? '' : String(v); });
  const gi=giornoIndex(r.giorno);
  salvaBozza(); renderScheda(); mostra('day-'+gi); mostraFase(gi,'e');
}

/* ── timer di recupero: legge il Rest della scheda (formato m:ss, o secondi, o «1m30s») ── */
function restSec(v){ v=String(v==null?'':v).trim(); if(!v) return 0;
  if(/^\d+$/.test(v)) return +v;
  const m=v.match(/^(\d+):([0-5]?\d)$/); if(m) return (+m[1])*60+(+m[2]);
  const mm=v.match(/(\d+)\s*m/i), ss=v.match(/(\d+)\s*s/i);
  if(mm||ss) return (mm?(+mm[1])*60:0)+(ss?(+ss[1]):0);
  const n=parseInt(v,10); return isNaN(n)?0:n; }
function fmtSec(s){ s=Math.max(0,Math.round(s)); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }
/* il tempo si conta dall'ORA DI FINE, non a scatti di un secondo: con l'app in secondo piano o lo
   schermo spento Android rallenta (o ferma) i timer della pagina, e il conto a scatti restava
   indietro (segnalato da Marco il 25/11/2026). Tornando nell'app il tempo è quello giusto; nell'APK,
   se intanto il recupero finisce, suona la notifica «Recupero finito» (programmata quando l'app va in
   secondo piano, tolta quando torna davanti). */
let timerId=null, timerFine=0, timerLeft=0, timerPaused=false, timerAudio=null, timerChiesto=false;
function timerResta(){ return (timerPaused||!timerFine)? timerLeft : Math.max(0, Math.ceil((timerFine-Date.now())/1000)); }
function timerBeep(){
  try{ timerAudio=timerAudio||new (window.AudioContext||window.webkitAudioContext)();
    const a=timerAudio, o=a.createOscillator(), g=a.createGain(); o.type='sine'; o.frequency.value=880;
    o.connect(g); g.connect(a.destination); const t0=a.currentTime;
    g.gain.setValueAtTime(.0001,t0); g.gain.exponentialRampToValueAtTime(.4,t0+.02);
    g.gain.setValueAtTime(.4,t0+1.0); g.gain.exponentialRampToValueAtTime(.0001,t0+1.25);
    o.start(); o.stop(t0+1.3); }catch(e){}
  try{ if(navigator.vibrate) navigator.vibrate([400,140,400,140,400]); }catch(e){}
}
function timerTick(){
  if(timerPaused || !timerFine) return;
  timerLeft=timerResta(); $('t-time').textContent=fmtSec(timerLeft);
  if(timerLeft>0) return;
  clearInterval(timerId); timerId=null; timerFine=0;
  $('tbar').classList.add('done'); natPip();
  if(!document.hidden){ timerBeep(); timerAvvisoVia(); }   /* in secondo piano ci pensa la notifica */
}
function timerRun(){ clearInterval(timerId); timerId=setInterval(timerTick, 250); }
function startTimer(nome,sec){ sec=+sec||0; if(sec<=0) sec=90; sedAttivita(); if(nome) SED.es=nome;
  const bar=$('tbar'); if(!bar) return;
  timerPaused=false; timerLeft=sec; timerFine=Date.now()+sec*1000; $('t-ex').textContent=nome||'';
  bar.classList.remove('done'); bar.classList.add('show'); document.body.classList.add('timer-su'); $('t-pause').innerHTML=ico('pausa'); $('t-time').textContent=fmtSec(timerLeft);
  try{ if(!timerAudio) timerAudio=new (window.AudioContext||window.webkitAudioContext)(); if(timerAudio&&timerAudio.resume) timerAudio.resume(); }catch(e){}
  timerPermesso();
  timerRun(); natPip(); vbRecupero();
}
function timerAdjust(delta){ const bar=$('tbar'); if(!bar||!bar.classList.contains('show')) return;
  timerLeft=Math.max(0, timerResta()+delta);
  if(!timerPaused) timerFine=(timerLeft>0 || timerId)? Date.now()+timerLeft*1000 : 0;
  $('t-time').textContent=fmtSec(timerLeft);
  if(timerLeft>0){ bar.classList.remove('done'); if(!timerId&&!timerPaused) timerRun(); } natPip(); vbRecupero(); }
function timerToggle(){ const bar=$('tbar'); if(!bar||!bar.classList.contains('show')||timerResta()<=0) return;
  if(!timerPaused){ timerLeft=timerResta(); timerPaused=true; timerFine=0; }
  else { timerPaused=false; timerFine=Date.now()+timerLeft*1000; if(!timerId) timerRun(); }
  $('t-pause').innerHTML=ico(timerPaused?'play':'pausa'); $('t-time').textContent=fmtSec(timerLeft); natPip(); vbRecupero(); }
function timerClose(){ clearInterval(timerId); timerId=null; timerPaused=false; timerFine=0; timerLeft=0; timerAvvisoVia();
  const bar=$('tbar'); if(bar) bar.classList.remove('show','done'); document.body.classList.remove('timer-su'); natPip(); vbRecupero(); }
/* notifica di fine recupero (solo nell'APK: window.tmsAvvisi, in nativo.js) */
function timerAvvisoMetti(){
  if(!timerFine || timerPaused || !window.tmsAvvisi || !window.tmsAvvisi.recupero) return;
  const nome=(($('t-ex')||{}).textContent||'').trim();
  window.tmsAvvisi.recupero(new Date(timerFine).toISOString(), tt('⏱ Recupero finito'),
    nome? nome+' · '+tt('tocca alla prossima serie') : tt('Tocca alla prossima serie.')).catch(()=>{}); }
function timerAvvisoVia(){ try{ if(window.tmsAvvisi && window.tmsAvvisi.recuperoVia) window.tmsAvvisi.recuperoVia().catch(()=>{}); }catch(e){} }
/* la prima volta che parte il timer l'APK chiede di poter mandare notifiche (una volta sola) */
function timerPermesso(){
  if(timerChiesto || !window.tmsAvvisi) return; timerChiesto=true;
  try{ if(localStorage.getItem('tms-timer-chiesto')) return; localStorage.setItem('tms-timer-chiesto','1'); }catch(e){ return; }
  window.tmsAvvisi.permesso(true).catch(()=>{}); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden) timerAvvisoMetti(); else { timerAvvisoVia(); timerTick(); } });
function chiudiVideo(){ const ov=$('vov'), v=ov.querySelector('video'); try{ v.pause(); }catch(e){} v.removeAttribute('src'); ov.style.display='none'; }
$('vclose').onclick=chiudiVideo;
/* pannello QR «By Wander» (Instagram / YouTube / GitHub), come nel TMS desktop */
$('qr-btn').onclick=()=>{ $('qrov').style.display='flex'; };
$('qrclose').onclick=()=>{ $('qrov').style.display='none'; };
$('infoclose').onclick=infoChiudi;
$('infov').onclick=e=>{ if(e.target===$('infov')) infoChiudi(); };
$('fogliochiudi').onclick=foglioChiudi;
$('fogliov').onclick=e=>{ if(e.target===$('fogliov')) foglioChiudi(); };
$('qrov').onclick=e=>{ if(e.target===$('qrov')) $('qrov').style.display='none'; };
/* bilancia: riprova, un'altra bilancia */
$('bil-riprova').onclick=()=>{ bilEsci(); bilAvvia(); };
$('bil-dimentica').onclick=()=>{ try{ localStorage.removeItem(BIL_KEY_ID); }catch(e){} bilEsci(); renderBil(); bilAvvia(); };
/* app in secondo piano: il Bluetooth si ferma; tornando sulla pagina Bilancia riparte */
document.addEventListener('visibilitychange',()=>{ fcVisibilita(document.hidden); if(document.hidden){ bilEsci(); if(!$('cam').hidden){ camFerma(); } } else { if(!$('bil').hidden) bilAvvia(); if(!$('cam').hidden) camAvviaFlusso().catch(()=>{}); } });
/* barra della vista esercizio a schermo pieno */
/* controlli fissi della barra timer di recupero */
$('t-pause').onclick=timerToggle;
$('t-p15').onclick=()=>timerAdjust(15);
$('t-m15').onclick=()=>timerAdjust(-15);
$('t-x').onclick=timerClose;
{ const fi=$('foto-file'); if(fi) fi.onchange=e=>{ const f=e.target.files&&e.target.files[0]; e.target.value=''; if(f&&fotoVistaAttesa) fotoAggiungi(fotoVistaAttesa,f); }; }
/* autosalvataggio: solo sui campi «fatto» del cliente (non sui campi del pannello Modifica) */
document.addEventListener('input',e=>{ const id=e.target&&e.target.id;
  if(id && /^(s|r|p|rir|n|rpe|min|fatto|nd)-\d+$/.test(id)){ TOCCATI.add(id); azioneSegna(); salvaBozza();
    FESTA_MODO=/^fatto-/.test(id)? 'subito' : /^(rpe|min)-/.test(id)? 'attendi' : ''; try{ aggiornaStato(); } finally { FESTA_MODO=''; } sedAttivita();
    const m=/^(s|r|p|rir|n)-(\d+)$/.exec(id), rw=m? rowById(+m[2]) : null; if(rw && rw.esercizio) SED.es=nomeFatto(rw); } });

/* fatica e durata della Fine: la festa (nuova lega, serie) parte quando il campo si lascia, non a metà numero */
document.addEventListener('change',e=>{ const id=e.target&&e.target.id;
  if(id && /^(rpe|min)-\d+$/.test(id)){ FESTA_MODO='subito'; try{ aggiornaStato(); } finally { FESTA_MODO=''; } } });

