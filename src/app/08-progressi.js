/* ════════════════ RENDER: PROGRESSI ════════════════ */
/* ── Filtro «dati da analizzare» (Training Set): patch al problema noto della
      confrontabilità del carico tra schede molto diverse (es. Palestra vs Casa).
      Le righe salvate portano il campo `set` (dal v1.1.4); quelle più vecchie no e
      compaiono solo in «Tutto il percorso». Il filtro è un PARAMETRO opzionale: i
      chiamanti esistenti (Report, Cruscotto, Analisi, LED) restano invariati. ── */
/* selettore del tab Progressi. Vive nel profilo (dati_utente) come le colonne dei Pesi:
   chi lavora su un Training Set alla volta se lo ritrovava su «Tutto il percorso» a ogni
   riavvio. Si legge SEMPRE dal profilo attivo, senza copie in memoria: una copia non si
   azzerava cambiando profilo, e ogni cliente vedeva il filtro dell'ultimo aperto (bug
   trovato il 2026-09-29). Se il set salvato non esiste più si torna a «tutto». */
function progSetGet(){
  const v=(DOC&&DOC.dati_utente&&DOC.dati_utente.progSet)||'__tutti__';
  return (v!=='__tutti__' && setDiStorico().indexOf(v)<0)? '__tutti__' : v;
}
function progSetSet(v){
  const u=(DOC.dati_utente=DOC.dati_utente||{}); u.progSet=v||'__tutti__'; persist('corpo');
}
function setDiStorico(){ const s=new Set();
  (DOC.storico||[]).forEach(r=>{ const n=String((r&&r.set)||'').trim(); if(n) s.add(n); });
  const sc=DOC.scheda; if(sc&&Array.isArray(sc.setsOrdine)) sc.setsOrdine.forEach(n=>{ if(n) s.add(n); });
  return [...s].sort((a,b)=>String(a).localeCompare(String(b))); }
function senzaEtichetta(){ return (DOC.storico||[]).some(r=>!String((r&&r.set)||'').trim()); }
/* ── FILTRI «PERIODO» E «ALIMENTAZIONE» (2026-11-16, Marco) ────────────────────────────────────
   Oltre al Training Set i grafici si restringono a un periodo (ultime settimane o mesi da oggi,
   oppure da… a…) e a una fase alimentare (tutti i Bulk, i Mantenimenti, i Cut, o un solo periodo).
   Le scelte vivono nel profilo come il Training Set (dati_utente.progPer, progPerDa, progPerA,
   progAlim) e si leggono ogni volta dal profilo attivo, senza copie in memoria. Una settimana
   passa il filtro se tocca l'intervallo di date e cade in un periodo della fase scelta.
   Quando le settimane scelte non sono di seguito perché il filtro ne esclude qualcuna in mezzo
   (due Bulk separati da un Cut) i grafici nel tempo mostrano uno STACCO: spazio fra due linee
   tratteggiate con scritto cosa è stato saltato, e le linee riprendono dopo (lineChart, opts.stacchi).
   Una pausa senza allenamento dentro la fase scelta non è uno stacco. */
const PROG_PERIODI=[['tutto','Tutto'],['4s','Ultime 4 settimane'],['3m','Ultimi 3 mesi'],['6m','Ultimi 6 mesi'],['1a','Ultimo anno'],['date','Da… a…']];
function progPeriodiAlim(){ return ((((DOC||{}).alimentazione)||{}).periodi||[]).filter(p=>p && p.dal && p.fase); }
function progPerGet(){ const v=(DOC&&DOC.dati_utente&&DOC.dati_utente.progPer)||'tutto'; return PROG_PERIODI.some(p=>p[0]===v)? v : 'tutto'; }
function progAlimGet(){ const v=String((DOC&&DOC.dati_utente&&DOC.dati_utente.progAlim)||'tutte');
  if(v.indexOf('p:')===0) return progPeriodiAlim().some(p=>'p:'+p.id===v)? v : 'tutte';
  return ['bulk','mant','cut'].includes(v) && progPeriodiAlim().some(p=>p.fase===v)? v : 'tutte'; }
function progFiltroSalva(k,v){ const u=(DOC.dati_utente=DOC.dati_utente||{}); if(v==null||v==='') delete u[k]; else u[k]=v; persist('corpo'); }
/* intervallo [da, a] (AAAA-MM-GG) del filtro del periodo; null = tutto */
function progIntervallo(){
  const p=progPerGet(); if(p==='tutto') return null;
  const u=DOC.dati_utente||{}, oggi=dataOggi();
  if(p==='date'){ const da=u.progPerDa||'', a=u.progPerA||''; return (da||a)? {da:da||'0000-01-01', a:a||'9999-12-31'} : null; }
  const d=new Date(oggi+'T12:00:00'); if(p==='4s') d.setDate(d.getDate()-27); else d.setMonth(d.getMonth()-({'3m':3,'6m':6,'1a':12})[p]);
  return {da:dataLocale(d), a:oggi};
}
/* il filtro attivo: {passa(codice settimana), fasi: fase di ogni settimana} oppure null */
function progFiltro(){
  const iv=progIntervallo(), al=progAlimGet(); if(!iv && al==='tutte') return null;
  let alim=null;
  if(al!=='tutte'){ alim=new Set(); progPeriodiAlim().filter(p=> al.indexOf('p:')===0? 'p:'+p.id===al : p.fase===al)
    .forEach(p=>settimaneTra(p.dal,periodoFine(p)).forEach(c=>alim.add(+c))); }
  const ymd=ms=>new Date(ms).toISOString().slice(0,10);
  const passa=c=>{ c=+c; if(alim && !alim.has(c)) return false;
    if(iv){ const lun=isoWeekMonday(Math.floor(c/100),c%100).getTime(); if(ymd(lun+6*86400000)<iv.da || ymd(lun)>iv.a) return false; }
    return true; };
  return {passa, iv, alim:al, fasi:periodiPerSettimana()};
}
/* stacco fra due settimane scelte consecutive c1 < c2: c'è se il filtro esclude almeno una
   settimana di calendario in mezzo; dice cosa c'era (fase alimentare) e quante settimane */
function progStacco(f,c1,c2){
  if(!f) return null; const SETT=7*86400000; let n=0; const fasi=[];
  const fine=isoWeekMonday(Math.floor(c2/100),c2%100).getTime();
  for(let m=isoWeekMonday(Math.floor(c1/100),c1%100).getTime()+SETT; m<fine; m+=SETT){
    const d=new Date(m), w=isoWeek(new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())), c=schedaCode(w.anno,w.sett);
    if(f.passa(c)) continue; n++; const fs=f.fasi[c] && f.fasi[c].fase; if(fs && !fasi.includes(fs)) fasi.push(fs); }
  if(!n) return null;
  return {testo: fasi.length? fasi.map(x=>t(FASE_LAB[x]||x)).join(', ') : t('fuori filtro'), sotto: n+' '+t('sett.')};
}
/* per una lista ordinata di settimane scelte: dove riprende un blocco ([{i, testo, sotto}]) */
function progStacchi(f,codes){ const out=[]; if(!f) return out;
  for(let i=1;i<codes.length;i++){ if(+codes[i]===+codes[i-1]) continue; const s=progStacco(f,+codes[i-1],+codes[i]); if(s) out.push(Object.assign({i:i},s)); }
  return out; }
function filtraSet(rows,sf){ if(!sf||sf==='__tutti__') return rows||[];
  return (rows||[]).filter(r=>String((r&&r.set)||'')===sf); }
function storicoSet(sf){ return filtraSet(DOC.storico||[],sf); }
/* minuti di cardio svolti nel RISCALDAMENTO di una settimana → serie equivalenti per il solo
   radar «Volume ed equilibrio» (stesso fattore del tab Cardio, min÷10). Non tocca TL/ACWR/sRPE. */
function riscEquivSets(code,sf){
  const min=filtraSet(DOC.storico_risc||[],sf).reduce((a,r)=>a+((+r.scheda===+code)?(+r.min||0):0),0);
  return Math.round(min*CARDIO_RADAR_PER_MIN*10)/10; }
/* ════ FOSTER 2001 — carico interno (session-RPE) ════
   loadGiorno = RPE × min (AU) · settimanale = somma · monotonia = media7 ÷ SD7 (riposi=0 inclusi) · strain = settimanale × monotonia */
function rpeByWeek(sf){ const m={}; filtraSet(DOC.storico_rpe||[],sf).forEach(r=>{ const s=+r.scheda||0; const ld=(+r.rpe||0)*(+r.min||0);
  if(!m[s])m[s]={day:{},load:0}; m[s].day[r.giorno]=(m[s].day[r.giorno]||0)+ld; m[s].load+=ld; }); return m; }
function fosterWeek(dayMap){
  /* i giorni della settimana senza seduta valgono 0: con giorni numerati («Giorno 1…») o coi nomi
     della settimana dello Storico vecchio il conto è lo stesso, su 7 valori */
  const vals=Object.keys(dayMap||{}).map(g=>+dayMap[g]||0); while(vals.length<7) vals.push(0); const n=vals.length;
  const load=vals.reduce((a,b)=>a+b,0); if(load<=0) return {load:0,monotony:null,strain:null};
  const mean=load/n, sd=Math.sqrt(vals.reduce((a,v)=>a+(v-mean)*(v-mean),0)/n);
  const monotony=sd>0? mean/sd : null, strain=monotony!=null? load*monotony : null;
  return {load,monotony,strain}; }
function schedeAggr(sf){
  const map={};
  storicoSet(sf).forEach(r=>{ if(r.test) return; const s=+r.scheda; if(!map[s])map[s]={scheda:s,tl:0,pctSum:0,pctN:0,grp:{},sets:{},setsD:{},setsI:{},band:{},tonn:0};
    const _t=sTL(r), _p=sPct(r), ser=+r.serie||0; map[s].tl+=_t; if(_p){map[s].pctSum+=_p; map[s].pctN++;}
    const g=macroDi(r)||'Altro'; map[s].grp[g]=(map[s].grp[g]||0)+_t;
    /* le SERIE si contano come nel ⚖ Bilanciamento: piene sui muscoli primari, mezze sui
       secondari (pesi del profilo), tenendo a parte dirette e indirette. Il TL sopra resta
       invece sul solo gruppo dello storico — è un'altra cosa. Se l'esercizio non è più a
       catalogo si ricade sul macro salvato nella riga. */
    accumulaSerie({per:map[s].sets, D:map[s].setsD, I:map[s].setsI}, r.esercizio, ser, g);
    map[s].tonn+=ser*(+r.rip||0)*caricoEff(r);   /* tonnellaggio: conta anche il corpo per trazioni/dip */
    if(_p){ const fb=fascia(_p)[0]; map[s].band[fb]=(map[s].band[fb]||0)+ser; }
  });
  return Object.values(map).sort((a,b)=>a.scheda-b.scheda);
}
/* ── CARICO CRONICO e ACWR (2026-11-11) ──────────────────────────────────────────
   ACWR = carico della settimana ÷ media delle ultime 4 settimane (lei compresa). Prima le
   «ultime 4» erano le ultime 4 settimane SALVATE, qualunque distanza avessero: dopo tre
   settimane di stop il carico cronico restava quello di un mese prima e il rientro a
   pieno regime risultava «in zona», cioè l'esatto contrario di ciò che l'indice serve a
   segnalare (Gabbett 2016: il rischio sta nel salto rispetto a ciò a cui si è abituati).
   Ora le settimane sono di CALENDARIO: una settimana senza registrazioni vale zero.
   Vale solo per chi salva di norma ogni settimana (distanza mediana fra due salvataggi
   = 1): chi registra ogni due settimane o una volta al mese non ha «buchi», ha un altro
   ritmo, e per lui resta il conteggio sulle ultime 4 registrazioni. Lo stesso quando si
   guarda un solo Training Set: le settimane fatte con un altro set non sono riposo. */
function settimaneFra(c1,c2){
  return Math.round((isoWeekMonday(Math.floor(c2/100),c2%100)-isoWeekMonday(Math.floor(c1/100),c1%100))/(7*86400000)); }
function ritmoSettimanale(ag){
  if(!ag||ag.length<2) return true;
  const gap=[]; for(let i=1;i<ag.length;i++){ const d=settimaneFra(ag[i-1].scheda,ag[i].scheda); if(!isFinite(d)||d<1) return false; gap.push(d); }
  gap.sort((a,b)=>a-b); return gap[Math.floor((gap.length-1)/2)]===1;
}
/* per ogni voce di `ag`: {media: carico cronico, acwr}. `calendario` false = sulle ultime
   4 registrazioni (vista filtrata per Training Set). */
function caricoCronico(ag, calendario){
  ag=ag||[]; const cal=calendario!==false && ritmoSettimanale(ag);
  return ag.map((a,i)=>{
    let somma=0, n=0;
    if(cal){
      for(let j=i;j>=0;j--){ if(settimaneFra(ag[j].scheda,a.scheda)>=4) break; somma+=ag[j].tl; }
      n=Math.max(1,Math.min(4, settimaneFra(ag[0].scheda,a.scheda)+1));   /* prima della prima registrazione non c'è storia: non conta come zero */
    } else { const w=ag.slice(Math.max(0,i-3),i+1); somma=w.reduce((s,x)=>s+x.tl,0); n=w.length; }
    const media=somma/n; return {media:media, acwr: media? a.tl/media : null};
  });
}
function acwrUltimo(ag, calendario){ const c=caricoCronico(ag,calendario); return c.length? c[c.length-1].acwr : null; }
/* ── PROGRESSO REALE, a parità di esercizi (2026-11-16, richiesta di Marco) ──────────────────────
   «A volte cambiando scheda il TL diminuisce o aumenta di molto, ma non è indicativo di un
   progresso effettivo.» Due indici a CATENA, base 100 alla prima settimana: ogni settimana salvata
   si confronta con la precedente SOLO sugli esercizi presenti in tutte e due, così aggiungere o
   togliere esercizi e serie non pesa. Per ogni esercizio:
     forza = 1RM stimato migliore della settimana (sRM: non dipende da serie né da ripetizioni);
     TL    = TL dell'esercizio diviso per le sue serie.
   Regole (verificate sullo storico vero di Marco, 39 settimane):
   - meno di PROG_MIN_ES esercizi in comune, o in comune meno di PROG_COPERTURA del TL di una delle
     due settimane = CAMBIO SCHEDA: il passo non conta e l'indice riparte da lì (riaggancio);
   - un esercizio che in una settimana cambia oltre ×PROG_SOGLIA o ÷PROG_SOGLIA è FUORI MISURA (altra
     macchina o variante con lo stesso nome, errore di battitura): in quel passo non conta;
   - media GEOMETRICA pesata sul TL medio dell'esercizio nelle due settimane: quella aritmetica
     sale da sola quando i numeri oscillano (40 settimane di su e giù fanno salire l'indice);
   - le PAUSE contano: il calo dopo uno stop è vero, e toglierlo gonfierebbe il progresso (si
     toglierebbero i cali tenendo tutte le risalite).
   La variazione «al mese» è la pendenza (minimi quadrati sul logaritmo) delle settimane cadute
   negli ultimi PROG_FINESTRA giorni. Tutto calcolato al volo dallo Storico, mai salvato.
   Con un filtro di periodo o di alimentazione (f = progFiltro()) si usano solo le settimane scelte:
   alla RIPRESA dopo uno stacco il passo non si confronta con la settimana prima dello stacco
   (riaggancio, come al cambio scheda, ma senza il cerchietto: lo stacco si vede già). */
const PROG_SOGLIA=1.2, PROG_COPERTURA=0.5, PROG_MIN_ES=3, PROG_FINESTRA=91;
function indiceProgresso(sf,f){
  const agT=schedeAggr(sf), ag=f? agT.filter(a=>f.passa(a.scheda)) : agT; if(ag.length<2) return null;
  const stacchi=progStacchi(f, ag.map(a=>a.scheda)), ripresa=new Set(stacchi.map(s=>s.i));
  const per={};
  storicoSet(sf).forEach(r=>{ if(r.test||!r.esercizio) return; const s=+r.scheda;
    const m=per[s]=per[s]||{}, x=m[r.esercizio]=m[r.esercizio]||{tl:0,serie:0,rm:0};
    x.tl+=sTL(r); x.serie+=(+r.serie||0); x.rm=Math.max(x.rm,sRM(r)); });
  const somma=(o,ks)=>ks.reduce((a,k)=>a+o[k].tl,0);
  const forza=[100], tlp=[100], salti=[]; let esF=0, esT=0, confr=0;
  for(let i=1;i<ag.length;i++){
    if(ripresa.has(i)){ forza.push(forza[i-1]); tlp.push(tlp[i-1]); continue; }
    const A=per[ag[i-1].scheda]||{}, B=per[ag[i].scheda]||{};
    const totA=somma(A,Object.keys(A)), totB=somma(B,Object.keys(B));
    const com=Object.keys(B).filter(e=>{ const a=A[e], b=B[e]; return a && a.tl>0 && b.tl>0 && a.serie>0 && b.serie>0 && a.rm>0 && b.rm>0; });
    const cop=(totA>0&&totB>0)? Math.min(somma(A,com)/totA, somma(B,com)/totB) : 0;
    if(com.length<PROG_MIN_ES || cop<PROG_COPERTURA){ salti.push(i); forza.push(forza[i-1]); tlp.push(tlp[i-1]); continue; }
    confr++;
    const passo=val=>{ let sp=0, sl=0, fuori=0;
      com.forEach(e=>{ const r=val(A[e],B[e]); if(!(r>0) || Math.abs(Math.log(r))>Math.log(PROG_SOGLIA)){ fuori++; return; }
        const p=(A[e].tl+B[e].tl)/2; sp+=p; sl+=p*Math.log(r); });
      return {r: sp>0? Math.exp(sl/sp) : 1, fuori}; };
    const pf=passo((a,b)=>b.rm/a.rm), pt=passo((a,b)=>(b.tl/b.serie)/(a.tl/a.serie));
    esF+=pf.fuori; esT+=pt.fuori;
    forza.push(forza[i-1]*pf.r); tlp.push(tlp[i-1]*pt.r);
  }
  /* TL totale messo anch'esso a 100 sulla prima settimana con TL: è la curva di sempre, coi salti */
  const base=(ag.find(a=>a.tl>0)||{}).tl||0;
  const tot=ag.map(a=>base&&a.tl>0? a.tl/base*100 : null);
  const delta=[]; for(let i=1;i<ag.length;i++) if(ag[i-1].tl>0 && ag[i].tl>0 && !ripresa.has(i)) delta.push((ag[i].tl/ag[i-1].tl-1)*100);
  const giorni=c=>isoWeekMonday(Math.floor(c/100),c%100).getTime()/86400000;
  const ult=giorni(ag[ag.length-1].scheda);
  const mese=serie=>{ const pts=ag.map((a,i)=>[giorni(a.scheda),Math.log(serie[i])]).filter(p=>ult-p[0]<=PROG_FINESTRA);
    if(pts.length<3 || pts[pts.length-1][0]-pts[0][0]<21) return null;
    const reg=regressione(pts.map(p=>p[0]),pts.map(p=>p[1])); return reg? (Math.exp(reg.b*30.44)-1)*100 : null; };
  const fin=a=>a[a.length-1]-100, totV=tot.filter(v=>v!=null);
  return { sett:ag.map(a=>a.scheda), tot, forza, tl:tlp, salti, stacchi, confrontate:confr, esclusiForza:esF, esclusiTL:esT,
    var:{ tot: totV.length>1? totV[totV.length-1]-100 : null, forza:fin(forza), tl:fin(tlp) },
    mese:{ forza:mese(forza), tl:mese(tlp), tutto: ult-giorni(ag[0].scheda)<=PROG_FINESTRA },
    salto:{ min: delta.length? Math.min(...delta) : null, max: delta.length? Math.max(...delta) : null } };
}
function radarChart(items,opts){
  opts=opts||{}; const W=opts.w||380,H=opts.h||300, cx=W/2, cy=H/2+4, R=Math.min(W,H)/2-44, n=items.length;
  if(!n||!items.some(d=>d.value>0)) return `<div class="empty">${t('Nessun dato')}</div>`;
  /* items[i].rif = {min,max,sotto,sopra}: quando OGNI voce ne ha uno, il radar passa a
     scala ASSOLUTA e disegna la fascia di volume utile. La fascia è per asse, non unica:
     gruppi diversi chiedono volumi diversi, quindi l'anello verde è irregolare ed è quella
     la forma da avvicinare — non un poligono regolare. Senza rif il radar resta
     normalizzato sul massimo e dice solo come è distribuito il lavoro. */
  const conRif=items.every(d=>d.rif);
  const mx=conRif? Math.max(...items.map(d=>Math.max(d.value, d.rif.max*1.15)),1) : Math.max(...items.map(d=>d.value),1);
  const ang=i=>(-Math.PI/2)+i*2*Math.PI/n, pt=(i,r)=>[cx+r*Math.cos(ang(i)), cy+r*Math.sin(ang(i))];
  let g='';
  for(let k=1;k<=4;k++){ const rr=R*k/4; let p=''; for(let i=0;i<n;i++){const a=pt(i,rr); p+=(i?'L':'M')+a[0].toFixed(1)+' '+a[1].toFixed(1);} g+=`<path d="${p}Z" fill="none" stroke="var(--paper-3)"/>`; }
  if(conRif){ const anello=k=>{ let p=''; for(let i=0;i<n;i++){ const a=pt(i,R*items[i].rif[k]/mx); p+=(i?'L':'M')+a[0].toFixed(1)+' '+a[1].toFixed(1); } return p+'Z'; };
    /* il contorno serve: il poligono arancione ci passa sopra e il solo riempimento
       tenue sparirebbe proprio dove interessa guardare. Fascia «indicativa» (riferimento
       con poche voci): contorno tratteggiato e riempimento più tenue. Fascia presa dalle
       schede generate da Fable (01b-riferimenti.js): viola invece di verde, sempre tratteggiata */
    const indic=items.some(d=>d.rif.indicativa), col=items.some(d=>d.rif.generata)? 'var(--violet)' : 'var(--ok)';
    g+=`<path d="${anello('max')+anello('min')}" fill="${col}" fill-rule="evenodd" fill-opacity="${indic?'.09':'.16'}" stroke="${col}" stroke-opacity=".55" stroke-width="1"${indic?' stroke-dasharray="4 3"':''}/>`; }
  for(let i=0;i<n;i++){ const a=pt(i,R); g+=`<line x1="${cx}" y1="${cy}" x2="${a[0].toFixed(1)}" y2="${a[1].toFixed(1)}" stroke="var(--border)"/>`; const l=pt(i,R+15);
    const rf=items[i].rif, fuori=conRif && (items[i].value<rf.sotto || items[i].value>rf.sopra);
    g+=`<text class="lbl${fuori?' lbl-fuori':''}" x="${l[0].toFixed(1)}" y="${l[1].toFixed(1)}" text-anchor="middle">${esc(items[i].label)}${items[i].tip?'<title>'+esc(items[i].tip)+'</title>':''}</text>`; }
  let dp=''; for(let i=0;i<n;i++){ const a=pt(i,R*items[i].value/mx); dp+=(i?'L':'M')+a[0].toFixed(1)+' '+a[1].toFixed(1);} 
  g+=`<path d="${dp}Z" fill="rgba(194,80,10,.18)" stroke="var(--orange)" stroke-width="2"/>`;
  for(let i=0;i<n;i++){ const a=pt(i,R*items[i].value/mx); g+=`<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="2.6" fill="var(--orange)"/>`; }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%"${grafFs(opts)}>${g}</svg>`;
}
/* f (facoltativo) = filtro di periodo/alimentazione dei Progressi: solo le settimane che lo passano */
function exerciseList(sf,f){ const s=new Set(); storicoSet(sf).forEach(r=>{ if(r.esercizio && (!f || f.passa(r.scheda))) s.add(r.esercizio); }); return [...s].sort((a,b)=>String(a).localeCompare(String(b))); }
/* alPosto (B8): le settimane in cui l'esercizio è stato fatto al posto di un altro, coi nomi di quelli della scheda */
function exProgression(nome,sf,f){ const mm={}; storicoSet(sf).forEach(r=>{ if(r.esercizio!==nome || (f && !f.passa(r.scheda)))return; const s=+r.scheda; if(!mm[s])mm[s]={rm:0,peso:0,scheda:s,alPosto:[]}; mm[s].rm=Math.max(mm[s].rm,rmMostrato(r)); mm[s].peso=Math.max(mm[s].peso,pesoMostrato(r));
  const a=String(r.alPosto||'').trim(); if(a && mm[s].alPosto.indexOf(a)<0) mm[s].alPosto.push(a); }); return Object.values(mm).sort((a,b)=>a.scheda-b.scheda); }
/* RECORD: per trazioni, dip e leg raise il kg è la ZAVORRA, mai il totale (regola di Marco,
   2026-09-29) — come già la colonna 1RM. Classificare sul totale dava due storture: il
   record cambiava col peso del corpo (prendere 2 kg valeva un «primato» senza sollevare di
   più) e la card mostrava un altro evento rispetto alla zavorra massima vera.
   Per il corpo libero conta anche la zavorra 0: una serie solo a corpo è comunque un
   risultato, e a parità di zavorra vince chi ha fatto più ripetizioni. */
function candidatoRecord(r){ const pe=pesoMostrato(r); return isCorpoLibero(r.esercizio)? pe>=0 : pe>0; }
function batte(pe,rip,best){ return !best || pe>best.peso || (pe===best.peso && rip>best.rip); }
function realMax(nome,sf){ let best=null; storicoSet(sf).forEach(r=>{ if(r.esercizio!==nome||!candidatoRecord(r))return; const pe=pesoMostrato(r), rp=+r.rip||0; if(batte(pe,rp,best)) best={peso:pe,rip:rp,scheda:+r.scheda}; }); return best; }
function prList(sf){ const m={}; storicoSet(sf).forEach(r=>{ if(!r.esercizio||!candidatoRecord(r))return; const pe=pesoMostrato(r), rp=+r.rip||0; if(batte(pe,rp,m[r.esercizio])) m[r.esercizio]={peso:pe,rip:rp,scheda:+r.scheda}; }); return Object.entries(m).map(([nome,v])=>({nome:nome,peso:v.peso,rip:v.rip,scheda:v.scheda})).sort((a,b)=>b.peso-a.peso); }
let progEx=null;
function plateauList(sf){
  const out=[];
  exerciseList(sf).forEach(nome=>{
    const rows=storicoSet(sf).filter(r=>r.esercizio===nome && !r.test && caricoEff(r)>0); if(!rows.length)return;
    const bySch={}; rows.forEach(r=>{ const s=+r.scheda; bySch[s]=(bySch[s]||0)+sTL(r); }); /* TL per scheda (carico+ripetizioni) */
    const schede=Object.keys(bySch).map(Number).sort((a,b)=>a-b); if(schede.length<4)return;
    const maxTL=Math.max(...schede.map(s=>bySch[s]));
    let lastMaxIdx=0; schede.forEach((s,i)=>{ if(bySch[s]>=maxTL-1e-6) lastMaxIdx=i; });
    const since=schede.length-1-lastMaxIdx;
    if(since>=3) out.push({nome:nome, since:since});
  });
  return out.sort((a,b)=>b.since-a.since);
}
/* barra «Dati da analizzare»: Training Set (tutto il percorso o uno solo), periodo e alimentazione */
function barraSetProgressi(){
  const sets=setDiStorico(), per=progPeriodiAlim(), pv=progPerGet(), av=progAlimGet(), u=(DOC&&DOC.dati_utente)||{};
  const sv=progSetGet();
  const nota=(sv!=='__tutti__'&&senzaEtichetta())
    ? `<div class="muted" style="font-size:11.5px;margin:-6px 0 10px">${t('Le settimane salvate prima di questa versione non hanno l\'etichetta del Training Set: si vedono solo in «Tutto il percorso».')}</div>` : '';
  /* menù a tendina dell'app (04-modal.js), come il Training Set dei Pesi: vedi progTendinaCfg */
  const campoSet=sets.length? `<div class="field"><label>${t('Dati da analizzare')}</label>
      ${tendinaPulsante('prog-set', sv, sv==='__tutti__'? t('Tutto il percorso') : sv, sv==='__tutti__'? '' : tsGruppoDi(sv), t('Analizza tutto il percorso oppure un singolo Training Set (es. solo Palestra): utile quando le schede sono molto diverse tra loro'))}</div>` : '';
  const campoPer=`<div class="field"><label>${t('Periodo')}</label><select id="prog-per" title="${t('Mostra solo le settimane di un periodo: le ultime settimane o mesi da oggi, oppure fra due date')}">`+
    PROG_PERIODI.map(p=>`<option value="${p[0]}"${p[0]===pv?' selected':''}>${t(p[1])}</option>`).join('')+`</select></div>`+
    (pv==='date'? `<div class="field"><label>${t('Dal')}</label><input type="date" id="prog-per-da" value="${esc(u.progPerDa||'')}"></div>`+
                  `<div class="field"><label>${t('Al')}</label><input type="date" id="prog-per-a" value="${esc(u.progPerA||'')}"></div>` : '');
  const ggmmaa=s=>{ const p=String(s||'').split('-'); return p.length===3? p[2]+'/'+p[1]+'/'+p[0].slice(2) : String(s||''); };
  const campoAlim=per.length? `<div class="field"><label>${t('Alimentazione')}</label><select id="prog-alim" title="${t('Mostra solo le settimane di una fase alimentare (tutti i suoi periodi) o di un solo periodo')}">`+
    `<option value="tutte"${av==='tutte'?' selected':''}>${t('Tutte le fasi')}</option>`+
    `<optgroup label="${esc(t('Fase'))}">${['bulk','mant','cut'].filter(f=>per.some(p=>p.fase===f)).map(f=>`<option value="${f}"${av===f?' selected':''}>${esc(t(FASE_LAB[f]||f))}</option>`).join('')}</optgroup>`+
    `<optgroup label="${esc(t('Un solo periodo'))}">${per.slice().sort((a,b)=>String(a.dal).localeCompare(String(b.dal))).map(p=>`<option value="p:${esc(p.id)}"${av==='p:'+p.id?' selected':''}>${esc(t(FASE_LAB[p.fase]||p.fase))} · ${ggmmaa(p.dal)} → ${p.al? ggmmaa(p.al) : t('in corso')}</option>`).join('')}</optgroup>`+
    `</select></div>` : '';
  return `<div class="bar no-print prog-filtri">${campoSet}${campoPer}${campoAlim}<div class="spacer"></div></div>${nota}`;
}
/* «Dati da analizzare»: in cima «Tutto il percorso», poi i set divisi per gruppo (06-allenamento.js)
   con le settimane salvate di ognuno. I bottoni dei gruppi restringono solo l'elenco, non i dati; un
   set che c'è solo nello Storico (tolto dalla scheda) sta in «Senza gruppo». */
function progTendinaCfg(){ const sets=setDiStorico(), sett={};
  (DOC.storico||[]).forEach(r=>{ const n=String((r&&r.set)||'').trim(); if(n) (sett[n]=sett[n]||new Set()).add(+r.scheda); });
  return { scelto:progSetGet(), testa:[{v:'__tutti__', lab:t('Tutto il percorso')}], cerca:{ph:t('Cerca un Training Set…')},
    gruppi:()=>tsGruppi().length? {valore:tsFiltroGet('prog'), voci:tsVociFiltro(sets, tsFiltroGet('prog'))} : null,
    onGruppo:v=>{ tsFiltroSet('prog', v); },
    blocchi:q=>tsBlocchiTendina(sets, tsFiltroGet('prog'), q, n=>sett[n]? sett[n].size+' '+t('sett.') : ''),
    vuoto:tsVuotoTendina,
    onScegli:v=>{ progSetSet(v); progEx=null; renderProgressi(); } }; }
/* i comandi della barra (anche nella pagina vuota, così si può cambiare la scelta) */
function bindFiltriProgressi(){
  const q=id=>document.getElementById(id);
  tendinaLega(q('prog-set'), progTendinaCfg);
  if(q('prog-per')) q('prog-per').onchange=e=>{ progFiltroSalva('progPer', e.target.value==='tutto'? null : e.target.value); renderProgressi(); };
  if(q('prog-per-da')) q('prog-per-da').onchange=e=>{ progFiltroSalva('progPerDa', e.target.value); renderProgressi(); };
  if(q('prog-per-a')) q('prog-per-a').onchange=e=>{ progFiltroSalva('progPerA', e.target.value); renderProgressi(); };
  if(q('prog-alim')) q('prog-alim').onchange=e=>{ progFiltroSalva('progAlim', e.target.value==='tutte'? null : e.target.value); progEx=null; renderProgressi(); };
}
/* VISTA COMPATTA (2026-11-16, richiesta di Marco: «una bella vista compatta dei grafici, sempre
   divisa per categoria e logica»). I grafici stanno in una griglia fitta (.chart-grid--compatta:
   tante colonne quante ne entrano, una sola sullo schermo stretto) e si disegnano per quella misura
   (GRAF_C). Le sezioni, in ordine: Segnali · Carico e volume · Carico interno (se c'è il session-RPE)
   · Forza e record · Equilibrio e distribuzione · Cardio. I calcoli sono quelli di sempre. */
const GRAF_C={w:380,h:170,fs:11};
function grafC(o){ return Object.assign({},GRAF_C,o||{}); }
/* percentuale con segno («+64 %», «−1,5 %»): il meno tipografico, non il trattino */
function pctSegno(v,dec){ if(v==null||!isFinite(v)) return '—'; const r=+(+v).toFixed(dec||0);
  return (r>0?'+':r<0?'−':'')+nf(Math.abs(r),dec||0)+' %'; }
/* riquadro GRANDE «Progresso reale» (Marco, 16/11/2026: «mi piace proprio quello che hai fatto,
   con sopra anche i numeri percentuali, bello grande per le varie informazioni che contiene»).
   Sopra tre numeri che fanno anche da legenda (il tratto è quello della linea), sotto le tre curve
   a base 100: il TL di sempre, coi salti; il TL a parità di esercizi; la forza a parità di
   esercizi, la principale. Il cerchietto vuoto segna i cambi scheda saltati. Calcolo in
   indiceProgresso(); il grafico «Δ Variazione TL %» resta dov'è. */
function boxProgressoReale(sf,f){
  const ip=indiceProgresso(sf,f);
  const tit=`<h4>${t('Progresso reale · a parità di esercizi')}${ip?` <span class="muted" style="font-size:11px">(${t('base 100 al')} ${schedaLabel(ip.sett[0])})</span>`:''}${spiegaBtn('progresso-reale')}</h4>`;
  if(!ip) return `<div class="chart-box prog-reale">${tit}<div class="empty">${t('Servono almeno due settimane salvate per misurare il progresso.')}</div></div>`;
  const lab=ip.sett.map(schedaLabel);
  const COL={tot:'var(--ink-3)', tl:'var(--violet)', forza:'var(--orange-b)'};
  /* con meno di tre mesi di dati la pendenza è su tutto il periodo: lo si dice */
  const mese=v=>v==null? `${t('dal')} ${lab[0]}` : (ip.mese.tutto? t('{v} al mese dal {d}').replace('{d}',lab[0]) : t('ultimi 3 mesi: {v} al mese')).replace('{v}',pctSegno(v,1));
  const num=(cl,tratto,col,et,val,sub,tip)=>`<div class="card pr-num pr-num--${cl}" title="${esc(tip)}"><div class="pr-num__et"><span class="pr-campione" style="border-top:3px ${tratto} ${col}"></span>${et}</div><div class="pr-num__val">${val}</div><div class="pr-num__sub">${sub}</div></div>`;
  const numeri=`<div class="pr-nums">`+
    num('tot','dotted',COL.tot,t('TL totale (grezzo)'),pctSegno(ip.var.tot),
      ip.salto.min!=null? t('salti in una settimana fra {a} e {b}').replace('{a}',pctSegno(ip.salto.min)).replace('{b}',pctSegno(ip.salto.max)) : '',
      t('Il TL di sempre, messo a 100 sulla prima settimana: salta a ogni cambio scheda, pausa o settimana incompleta'))+
    num('tl','dashed',COL.tl,t('TL a parità di esercizi'),pctSegno(ip.var.tl),mese(ip.mese.tl),
      t('Solo gli esercizi presenti anche la settimana prima, TL diviso per le serie: aggiungere o togliere esercizi e serie non conta'))+
    num('forza','solid',COL.forza,t('Forza a parità di esercizi'),pctSegno(ip.var.forza),mese(ip.mese.forza),
      t('Solo gli esercizi presenti anche la settimana prima, 1RM stimato: non dipende da quante serie e ripetizioni prevede la scheda'))+
    `</div>`;
  const salto=new Set(ip.salti), notaSalto='○ '+t('cambio scheda: l\'indice riparte da qui');
  const serie=[
    {name:t('TL totale (grezzo)'),color:COL.tot,dash:'2 3',punti:false,data:ip.tot.map((y,i)=>({x:lab[i],y:y}))},
    {name:t('TL a parità di esercizi'),color:COL.tl,dash:'7 4',punti:false,data:ip.tl.map((y,i)=>({x:lab[i],y:y}))},
    {name:t('Forza a parità di esercizi'),color:COL.forza,spess:2.8,data:ip.forza.map((y,i)=>({x:lab[i],y:y,segno:salto.has(i),nota:salto.has(i)?notaSalto:''}))}];
  const op=o=>grafC(Object.assign({labels:lab,senzaLeg:true,rif:100,fmt:x=>nf(x,0),fmtTip:v=>pctSegno(v-100,1),stacchi:ip.stacchi},o));
  const giorni=ip.salti.map(i=>lab[i]);
  const nota=`<div class="graf-nota pr-nota">${ip.confrontate} ${t('settimane confrontate')} · `+
    (giorni.length? `<span class="pr-segno-leg">○</span> ${giorni.length} ${giorni.length===1?t('cambio scheda saltato'):t('cambi scheda saltati')} (${giorni.slice(-3).join(', ')}${giorni.length>3?'…':''})` : t('nessun cambio scheda da saltare'))+
    ` · ${t('confronti di esercizi fuori misura esclusi:')} ${ip.esclusiForza} ${t('forza')}, ${ip.esclusiTL} TL</div>`;
  return `<div class="chart-box prog-reale graf-cont">${tit}${numeri}${grafVarianti(lineChart(serie,op({w:900,h:340})),lineChart(serie,op({w:440,h:260})))}${nota}</div>`;
}
function renderProgressi(){
  const sf=progSetGet(), f=progFiltro();
  const agTutte=schedeAggr(sf);
  /* filtri di periodo e alimentazione: si mostrano solo le settimane scelte (ag); ACWR e media
     mobile restano calcolati su tutta la storia (agTutte), i Segnali e i Record pure */
  const ag=f? agTutte.filter(a=>f.passa(a.scheda)) : agTutte;
  if(!ag.length){ document.getElementById('panel-progressi').innerHTML=barraSetProgressi()+
      `<div class="empty"><span class="empty__ico">${ico('andamento')}</span>${agTutte.length
        ? t('<b>Nessuna settimana salvata nel periodo o nella fase alimentare scelti.</b><br>Cambia il periodo o l\'alimentazione qui sopra.')
        : sf==='__tutti__'
        ?t('<b>Ancora nessun progresso da mostrare.</b><br>I grafici si accendono quando salvi la prima scheda nello Storico: compila la scheda in <b>Pesi</b> e premi «Salva nello Storico».')+
         `<br><button class="btn btn--ember" onclick="showTab('allenamento')">${t('Vai alla scheda Pesi')}</button>`
        :t('<b>Nessuna scheda salvata con questo Training Set.</b><br>Cambia Training Set qui sopra, oppure salva una scheda mentre questo è attivo.')}</div>`;
    bindFiltriProgressi(); return; }
  const labels=ag.map(a=>schedaLabel(a.scheda));
  const stacchi=progStacchi(f, ag.map(a=>a.scheda)), ripresa=new Set(stacchi.map(s=>s.i));
  const gc=o=>grafC(Object.assign({stacchi},o));   /* i grafici nel tempo delle settimane scelte, con gli stacchi */
  const last=ag[ag.length-1];
  /* colori dei gruppi in variabili CSS (02-stili.css, --c-*): di giorno sono quelli di sempre, di notte
     si schiariscono — scritti fissi, sul fondo scuro il rosso di Core e il viola di Spalle sparivano */
  const grpColors={Gambe:'var(--c-arancio)',Pettorali:'var(--c-oro)',Schiena:'var(--c-verde)',Spalle:'var(--c-viola)',Braccia:'var(--c-ocra)',Core:'var(--c-rosso)',Altro:'var(--c-terra)'};
  const cronT=caricoCronico(agTutte, sf==='__tutti__'), cronDi={}; agTutte.forEach((a,i)=>{ cronDi[a.scheda]=cronT[i]; });
  const mavg=ag.map(a=>cronDi[a.scheda].media), acwr=ag.map(a=>cronDi[a.scheda].acwr);
  const lastAcwr=cronT.length? cronT[cronT.length-1].acwr : null;
  const exs=exerciseList(sf,f); if(progEx==null||!exs.includes(progEx)) progEx=exs[0]||'';
  /* i RECORD non seguono il filtro: un massimale è un massimale, in qualunque Training Set
     sia stato fatto (richiesta di Marco). Quando un filtro è attivo lo si dice, per chiarezza.
     Un clic su una riga mette quell'esercizio nel grafico della progressione qui sotto (Marco,
     16/11/2026); si può solo se l'esercizio c'è nei dati scelti, altrimenti il grafico non
     avrebbe niente da mostrare. La riga dell'esercizio nel grafico resta evidenziata.
     Impaginazione della sezione (stessa sera): a sinistra, grande, il Progresso reale; a destra
     i fondamentali (record, coppa e lega) con sotto la progressione dell'esercizio (02-stili.css, .chart-grid--forza). */
  const cards=recFondamentali(exs, sf!=='__tutti__'||!!f);   /* G34: i fondamentali con record, coppa e lega (08b-leghe.js) */
  /* settimane di scarico segnate (A3): fascia chiara nei grafici TL e ACWR, «scarico» al passaggio del mouse */
  const scarSet=scaricoSettimane(), scarIdx=ag.map((a,i)=>scarSet.has(+a.scheda)? i : -1).filter(i=>i>=0);
  const scarNota=a=>scarSet.has(+a.scheda)? t('settimana di scarico') : undefined;
  const scarLeg=scarIdx.length? `<div class="graf-nota">${t('Fascia chiara: settimana di scarico.')}</div>` : '';
  const tlSeries=[{name:'TL',color:'var(--orange-b)',data:ag.map((a,i)=>({x:labels[i],y:a.tl||null,nota:scarNota(a)}))},{name:t('Media mobile 4'),color:'var(--ink-3)',data:ag.map((a,i)=>({x:labels[i],y:mavg[i]}))}];
  const acwrSeries=[{name:'ACWR',color:'var(--violet)',data:ag.map((a,i)=>({x:labels[i],y:acwr[i],nota:scarNota(a)}))}];
  const dSeries=[{name:'Δ TL %',color:'var(--violet)',data:ag.map((a,i)=>({x:labels[i],y:i>0&&!ripresa.has(i)&&ag[i-1].tl?((a.tl/ag[i-1].tl)-1)*100:null}))}];
  const tonnSeries=[{name:t('Tonnellaggio'),color:'var(--gold-2)',data:ag.map((a,i)=>({x:labels[i],y:a.tonn||null}))}];
  /* ragnatela = DISTRIBUZIONE fra i gruppi dei pesi (quote %); il cardio sta nelle barre */
  const rifC=rifCalcola(null, sf==='__tutti__'? null : {set:sf}), radarItems=vociDistribuzione(last.sets,{D:last.setsD,I:last.setsI},rifC);
  const cardioSett=(last.sets.Cardio||0)+cardioEquivSets(last.scheda)+riscEquivSets(last.scheda,sf);
  /* stessa lettura del radar: la barra è rossa quando il gruppo è nettamente fuori dalla
     sua fascia, non quando supera una soglia unica valida per tutti */
  const setsData=GRUPPI.map(g=>{ const v=g==='Cardio'? cardioSett : (last.sets[g]||0), rf=RIF_GRUPPO[g];
    return {x:t(g), y:v, color:(rf&&(v<rf.sotto||v>rf.sopra))?'var(--danger)':grpColors[g]}; });
  const grpSeries=GRUPPI.map(g=>({name:t(g),color:grpColors[g],data:ag.map((a,i)=>({x:labels[i],y:a.grp[g]||null}))}));
  const BANDS=['Forza','Forza+Iper','Ipertrofia','Resistenza','Metabolico'];
  const bcol={'Forza':'var(--c-rosso)','Forza+Iper':'var(--c-arancio)','Ipertrofia':'var(--c-oro)','Resistenza':'var(--c-verde)','Metabolico':'var(--c-viola)'};
  const intData=BANDS.map(b=>({x:t(b),y:last.band[b]||0,color:bcol[b]}));
  const prog=exProgression(progEx,sf,f); const plab=prog.map(p=>schedaLabel(p.scheda)), stProg=progStacchi(f, prog.map(p=>p.scheda));
  /* B8: le settimane in cui l'esercizio è stato fatto al posto di un altro lo dicono al passaggio del mouse, con una riga sotto */
  const altNota=p=>(p.alPosto&&p.alPosto.length)? '⇄ '+t('al posto di')+' '+p.alPosto.map(exName).join(', ') : undefined;
  const exSeries=[{name:t('1RM stimato'),color:'var(--orange-b)',data:prog.map((p,i)=>({x:plab[i],y:p.rm||null,nota:altNota(p)}))},{name:t('Peso max'),color:'var(--violet)',data:prog.map((p,i)=>({x:plab[i],y:p.peso||null}))}];
  const altSett=prog.filter(p=>p.alPosto&&p.alPosto.length);
  const altRiga=altSett.length? `<div class="graf-nota"><span class="pill" style="padding:0 6px;font-size:10px">⇄ ${t('al posto di')} ${esc([...new Set([].concat(...altSett.map(p=>p.alPosto)))].map(exName).join(', '))}</span> ${altSett.length} ${altSett.length===1? t('settimana in cui il cliente l’ha fatto al posto dell’esercizio della scheda.') : t('settimane in cui il cliente l’ha fatto al posto dell’esercizio della scheda.')}</div>` : '';
  const plats=plateauList(sf);
  /* Foster — carico interno settimanale, allineato ai codici-settimana dello storico esterno */
  const rpw=rpeByWeek(sf);
  const foster=ag.map(a=>fosterWeek(rpw[a.scheda]&&rpw[a.scheda].day));
  const hasRpe=useRpeActive() && foster.some(x=>x&&x.load>0);
  const sRpeSeries=[{name:t('Carico interno (sRPE)'),color:'var(--gold-2)',data:ag.map((a,i)=>({x:labels[i],y:foster[i].load||null}))}];
  const monoSeries=[{name:t('Monotonia'),color:'var(--violet)',data:ag.map((a,i)=>({x:labels[i],y:foster[i].monotony}))}];
  const strainSeries=[{name:'Strain',color:'var(--orange-b)',data:ag.map((a,i)=>({x:labels[i],y:foster[i].strain}))}];
  const lf=foster[foster.length-1];
  let fosterSignal='';
  if(hasRpe && lf){
    if(lf.monotony!=null && lf.monotony>2 && lf.load>0) fosterSignal=`<div class="callout" style="background:var(--danger-t);border-color:#e6b8b8">${ico('attenzione','err')}<div>${t('<b>Monotonia alta</b> (')}${nf(lf.monotony,2)}${t('): settimana poco variata. Foster associa <b>monotonia + carico elevati</b> a maggior rischio di sovraccarico/malattia — varia i carichi giornalieri o inserisci un riposo.')}</div></div>`;
    else fosterSignal=`<div class="callout callout--info"><div>${t('Carico interno ultima settimana:')} <b>${nfk(lf.load)} AU</b>${lf.monotony!=null?` · ${t('monotonia')} <b>${nf(lf.monotony,2)}</b>`:''}${lf.strain!=null?` · ${t('strain')} <b>${nfk(lf.strain)}</b>`:''}.</div></div>`;
  }
  let segnali='';
  /* lo scarico ha la sua casa nel riquadro «Stato del carico» dei Pesi (A3): qui solo il rimando */
  if(lastAcwr!=null && lastAcwr>1.5) segnali+=`<div class="callout" style="background:var(--danger-t);border-color:#e6b8b8">${ico('attenzione','err')}<div>${t('<b>Carico molto alto</b> (ACWR')} ${nf(lastAcwr,2)}${t('): il verdetto sullo scarico è nei Pesi, nel riquadro «Stato del carico».')} <button class="btn btn--sm" onclick="showTab('allenamento')">${t('Vai ai Pesi')}</button></div></div>`;
  else if(lastAcwr!=null && lastAcwr<0.8) segnali+=`<div class="callout callout--info">${ico('info')}<div>${t('<b>Carico basso</b> (ACWR')} ${nf(lastAcwr,2)}${t('): fase di scarico/ripresa. Se non voluto, aumenta gradualmente.')}</div></div>`;
  if(plats.length) segnali+=`<div class="callout">${ico('pausa','avv')}<div>${t('<b>In stallo</b> (TL fermo da ≥3 schede):')} ${plats.slice(0,6).map(p=>esc(exName(p.nome))+' <span class="muted">('+p.since+' '+t('sett.')+')</span>').join(' · ')}. ${t('Valuta variazione di carico, volume o esercizio.')}</div></div>`;
  if(!segnali) segnali=`<div class="callout" style="background:var(--ok-t);border-color:#bcdcc6">${ico('check','ok')}<div>${t('Nessun segnale critico: carico e progressione regolari.')}</div></div>`;
  document.getElementById('panel-progressi').innerHTML=`<div class="graf-pagina">`+barraSetProgressi()+`
   <div class="sec">${t('Segnali')}${f?` <span class="sec-nota">· ${t('situazione attuale, su tutto il percorso')}</span>`:''}</div>${segnali}
   <div class="sec">${t('Carico e volume')}</div>
   <div class="chart-grid chart-grid--compatta">
     <div class="chart-box"><h4>${t('TL totale + media mobile')}${spiegaBtn('tl')}</h4>${lineChart(tlSeries,gc({labels,fmt:nfk,scarichi:scarIdx}))}${scarLeg}</div>
     <div class="chart-box"><h4>${t('ACWR (acuto:cronico) · zona 0.8–1.3')}${spiegaBtn('acwr')}</h4>${lineChart(acwrSeries,gc({labels,band:[0.8,1.3,'rgba(47,125,79,.13)'],scarichi:scarIdx}))}${scarLeg}</div>
     <div class="chart-box"><h4>${t('Tonnellaggio per scheda (kg)')}${spiegaBtn('tonnellaggio')}</h4>${lineChart(tonnSeries,gc({labels,fmt:nfk}))}</div>
     <div class="chart-box"><h4>${t('Δ Variazione TL %')}${spiegaBtn('delta-tl')}</h4>${lineChart(dSeries,gc({labels}))}</div>
   </div>
   ${hasRpe?`<div class="sec">${t('Carico interno · session-RPE (Foster 2001)')}</div>
   ${fosterSignal}
   <div class="chart-grid chart-grid--compatta">
     <div class="chart-box"><h4>${t('Carico interno settimanale')} <span class="muted" style="font-size:11px">${t('(sRPE = RPE×min, AU)')}</span>${spiegaBtn('srpe')}</h4>${lineChart(sRpeSeries,gc({labels,fmt:nfk}))}</div>
     <div class="chart-box"><h4>${t('Monotonia')} <span class="muted" style="font-size:11px">${t('(media7÷SD7 · zona ≤2)')}</span>${spiegaBtn('monotonia')}</h4>${lineChart(monoSeries,gc({labels,band:[0,2,'rgba(47,125,79,.10)']}))}</div>
     <div class="chart-box"><h4>${t('Strain')} <span class="muted" style="font-size:11px">${t('(settimanale × monotonia)')}</span>${spiegaBtn('strain')}</h4>${lineChart(strainSeries,gc({labels,fmt:nfk}))}</div>
     <div class="chart-box"><h4>${t('Interno vs esterno')} <span class="muted" style="font-size:11px">${t('(indice, base 100)')}</span>${spiegaBtn('interno-esterno')}</h4>${(()=>{const bI=(ag.map((a,i)=>foster[i].load).find(v=>v>0))||0,bE=(ag.map(a=>a.tl).find(v=>v>0))||0;return lineChart([{name:'sRPE',color:'var(--gold-2)',data:ag.map((a,i)=>({x:labels[i],y:bI&&foster[i].load?foster[i].load/bI*100:null}))},{name:t('TL esterno'),color:'var(--orange-b)',data:ag.map((a,i)=>({x:labels[i],y:bE&&a.tl?a.tl/bE*100:null}))}],gc({labels}))})()}</div>
   </div>`:''}
   <div class="sec">${t('Forza e record')}</div>
   <div class="chart-grid chart-grid--compatta chart-grid--forza">
     ${boxProgressoReale(sf,f)}
     ${cards}
     <div class="chart-box graf-cont graf-prog-ex"><h4>${t('Progressione per esercizio')}${spiegaBtn('progressione')}</h4>
       <div class="graf-scelta"><label for="prog-ex">${t('Esercizio')}</label><select id="prog-ex">${exs.map(e=>`<option value="${esc(e)}"${e===progEx?' selected':''}>${esc(exName(e))}</option>`).join('')}</select></div>
       ${prog.length?grafVarianti(lineChart(exSeries,grafC({labels:plab,w:780,h:175,stacchi:stProg})),lineChart(exSeries,grafC({labels:plab,w:440,h:190,stacchi:stProg})))+altRiga:`<div class="empty">${t('Nessun dato per questo esercizio.')}</div>`}
     </div>
   </div>
   <div class="sec">${t('Equilibrio e distribuzione')}${f?` <span class="sec-nota">· ${t('ultima settimana scelta:')} ${schedaLabel(last.scheda)}</span>`:''}</div>
   <div class="chart-grid chart-grid--compatta">
     <div class="chart-box chart-box--radar"><h4>${t('Equilibrio · distribuzione fra i gruppi')} <span class="muted" style="font-size:11px">${t('(quota di ogni gruppo sul lavoro coi pesi · verde = riferimento scelto)')}</span>${spiegaBtn('distribuzione')}</h4>${radarChart(radarItems,{w:320,h:262,fs:11})}${rifDidascalia(rifC,{dopo:'tab'})}</div>
     <div class="chart-box"><h4>${t('Serie per gruppo · ultima settimana')} <span class="muted" style="font-size:11px">${t('(in rosso chi è fuori dalla sua zona utile · Cardio: min÷10, anche dal riscaldamento)')}</span>${spiegaBtn('serie-gruppo')}</h4>${barChart(setsData,grafC({h:250}))}</div>
     <div class="chart-box"><h4>${t('Distribuzione intensità · ultima (serie per fascia)')}${spiegaBtn('intensita')}</h4>${barChart(intData,grafC({h:270}))}</div>
     <div class="chart-box"><h4>${t('Andamento TL per gruppo')}${spiegaBtn('tl-gruppo')}</h4>${lineChart(grpSeries,gc({labels,fmt:nfk,h:250}))}</div>
   </div>
   ${cardioProgressBlock(f)}
  </div>`;
  const sel=document.getElementById('prog-ex'); if(sel) sel.onchange=e=>{ progEx=e.target.value; renderProgressi(); };
  /* G34: il clic sulla riga di un fondamentale porta l'esercizio nel grafico e apre (o chiude) i dettagli del record con la
     coppa grande (fondClic, 08b-leghe.js; sulla riga con la lega nuova parte il passaggio di lega); appena aperta la coppa
     cresce dalla misura della riga (fondVola) */
  document.querySelectorAll('#panel-progressi [data-rec-ex], #panel-progressi [data-rec-fond]').forEach(c=>{
    const vai=tast=>{ const ex=c.dataset.recEx, fo=c.dataset.recFond, chi=ex||fo, da=fondClic(c);
      if(ex) progEx=ex;
      renderProgressi();
      if(fo && FOND_APERTO) fondVola(da);
      if(tast){ const n=[...document.querySelectorAll('#panel-progressi [data-rec-ex], #panel-progressi [data-rec-fond]')].find(x=>(x.dataset.recEx||x.dataset.recFond)===chi); if(n) n.focus(); } };
    c.onclick=()=>vai(false);
    c.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); vai(true); } }; });
  /* «1RM stimato | Massimale effettivo»: come si contano record e leghe dei fondamentali (recModo, 08b-leghe.js) */
  document.querySelectorAll('#panel-progressi [data-rec-modo]').forEach(b=>{ b.onclick=()=>{ const m=b.dataset.recModo; if(m===recModo()) return;
    recModoScrivi(m); renderProgressi(); const n=document.querySelector('#panel-progressi [data-rec-modo="'+m+'"]'); if(n) n.focus(); }; });
  bindFiltriProgressi();
  bindCardioProgress();
}
