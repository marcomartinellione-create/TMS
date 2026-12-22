/* ── ❤ SALUTE (APK 1.8.1, 27/11/2026; Marco: «una sezione salute dove posso vedere i dati in tempo reale presi dalla
      band, e il sonno solo del giorno stesso, ultimo riposo»). Pagina #sal, voce del menu #vai-sal (solo nell'APK).
      · IN TEMPO REALE: il battito adesso (dalla fascia collegata nella pagina o dal servizio del «sempre collegato»,
        col colore della zona), i passi di oggi, la batteria del bracciale; l'ultimo valore scaricato di stress, SpO2,
        temperatura della pelle e respirazione, ognuno con l'ora della misura; «collegato» o «in ricerca…».
      · SONNO: solo l'ULTIMO RIPOSO (la notte appena passata, o il sonnellino più recente se è più nuovo): orari, tempo
        dormito, punteggio, striscia delle fasi, HRV della notte e battito a riposo. Lo storico sta sul PC (Corpo ›
        Recupero). Senza chiave del bracciale lo dice e porta a Impostazioni › Sensori › Bracciale.
      · «Aggiorna» = una sincronizzazione subito (zpSincronizza). Tutto legge i dati già sul telefono (ZPD); al PC
        continuano ad andare solo gli eventi tms-sonno e tms-giorno. ── */
const SAL={timer:null, giri:0, obi:false, cache:null, zoom:null, zoomF:''};
const SAL_FASI={profondo:'Profondo', leggero:'Leggero', rem:'REM', sveglio:'Sveglio'};
/* — PASSI e OBIETTIVO (27/11/2026, Marco: «aggiungi in salute il contatore dei passi e il target giornaliero»):
     l'anello dei passi di oggi contro l'obiettivo (di serie 8.000, si cambia col tasto «Obiettivo»; resta su questo
     telefono, localStorage «tms-passi-obiettivo»). Con la Salute aperta e la chiave del bracciale i passi arrivano IN
     DIRETTA dal bracciale (endpoint 0x0016 «RealtimeActivity», in chiaro: «03» → «04 01» + record, poi «05 01»
     accende gli aggiornamenti «07» + record a ogni passo; record = flags, passi u32 [, corsa u32] [, camminata u32]
     [, metri u32, kcal u32]; visto sul bracciale vero da unstrap); senza, quelli dell'ultima sincronizzazione. — */
const SAL_LIVE={c:null, on:false, passi:null, t:0, dist:null, kcal:null, lockT:0};
const SAL_OBI_KEY='tms-passi-obiettivo', SAL_OBI_SCELTE=[5000, 6000, 8000, 10000, 12000, 15000];
function salObiettivo(){ try{ const v=+localStorage.getItem(SAL_OBI_KEY); if(v>=1000 && v<=50000) return v; }catch(e){} return 8000; }
const salNum=v=>String(Math.round(+v||0)).replace(/\B(?=(\d{3})+(?!\d))/g, LANGP==='en'? ',' : '.');   /* 8.000 anche a 4 cifre */
const salDec=(v,d)=>String((+v).toFixed(d)).replace('.', LANGP==='en'? '.' : ',');
/* NUMERI ONESTI (06/12/2026, soluzione B scelta da Marco): le calorie stimate si mostrano a 50 kcal, il grasso della
   bilancia in punti interi. STESSA REGOLA del PC (stimaKcal in src/app/02-calcoli.js; le prove controllano che diano lo
   stesso numero). Si arrotonda solo quando si mostra: i calcoli restano a piena precisione e non si salva niente. */
const STIMA_KCAL_PASSO=50;
function stimaKcal(v){ return (v===''||v==null||isNaN(v))? null : Math.round(Math.abs(+v)/STIMA_KCAL_PASSO)*STIMA_KCAL_PASSO*(+v<0? -1 : 1) || 0; }
const salKcal=v=>salNum(stimaKcal(v)), salK10=v=>salNum(Math.round((+v||0)/10)*10);
function salBpm(){
  if(FC.id && FC.bpm) return FC.bpm;
  /* il servizio: il dispositivo del «sempre collegato» o, durante una seduta, quello che il servizio tiene per la seduta
     (una fascia salvata col «sempre collegato» spento: prima la zona diceva «nessuna fascia» mentre la traccia si riempiva) */
  const st=SEMPRE.st; return (st && (st.collegato || st.seduta) && st.bpm>0)? st.bpm : null; }
function salAggiornaMenu(){
  notifAggiorna();
  const v=$('vai-sal'); if(v) v.hidden=!((window.tmsBLE || apPuo()) && SCHEDA);
  try{ malMenu(); }catch(e){}   /* C14: la riga nello spazio avvisi del menu */
  try{ privMenu(); }catch(e){}   /* l'informativa privacy da firmare */
  try{ repcliMenu(); }catch(e){}   /* il report chiesto dal personal */
  const m=$('meta-sal'); if(!m) return;
  const b=salBpm(), p=salPassiOggi();
  m.textContent=(b || p.v!=null)? [b? '♥ '+b+' bpm' : '', p.v!=null? salNum(p.v)+' '+tt('passi') : ''].filter(Boolean).join(' · ') : tt('battito, passi e ultimo riposo'); }
/* l'ultimo campione di uno o più tipi dello storico: [ora ms, valore] */
function salUltimo(tipi){ let u=null;
  tipi.forEach(t=>{ ((ZPD && ZPD.s[t])||[]).forEach(v=>{ if(!u || v[0]>u[0]) u=v; }); }); return u; }
function salQuando(t){ const d=new Date(t); return (dataLoc(d)===dataLoc(new Date())? '' : giornoBreve(dataLoc(d))+' ')+oraLoc(d).slice(0,5); }
function salDurata(min){ min=Math.max(0, Math.round(min)); return Math.floor(min/60)+' h '+String(min%60).padStart(2,'0')+' min'; }
/* l'ultimo riposo: la notte più recente (una «notte» che è un pisolino non conta: sta nel riquadro «Pisolini») */
function salUltimoRiposo(){
  if(!ZPD) return null;
  const notti=sonNottiVere().sort((a,b)=>String(a.fine).localeCompare(String(b.fine)));
  const n=notti[notti.length-1]||null;
  return n? {notte:n} : null; }
/* passi di oggi: in diretta dal bracciale (Salute aperta) o dall'ultima sincronizzazione */
function salPassiOggi(){
  const oggi=dataLoc(new Date());
  if(SAL_LIVE.passi!=null && dataLoc(new Date(SAL_LIVE.t))===oggi) return {v:SAL_LIVE.passi, live:true, t:SAL_LIVE.t, dist:SAL_LIVE.dist, kcal:SAL_LIVE.kcal};
  const v=ZPD? ZPD.passi[oggi] : null, t=(ZPD && ZPD.cursori[1]>new Date(oggi+'T00:00:00').getTime())? ZPD.cursori[1]-1000 : null;
  return {v:(v==null? null : v), live:false, t:t}; }
/* un anello (frazione 0–1) nei colori dell'app */
function salAnello(frac, cls, dim){
  const r=dim/2-6, C=2*Math.PI*r, f=Math.max(0, Math.min(1, +frac||0)), c=dim/2;
  return '<svg class="sal-anello" viewBox="0 0 '+dim+' '+dim+'" aria-hidden="true"><circle class="sal-an-f" cx="'+c+'" cy="'+c+'" r="'+r+'"/>'+
    (f>0? '<circle class="sal-an-v '+cls+'" cx="'+c+'" cy="'+c+'" r="'+r+'" stroke-dasharray="'+(C*f).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 '+c+' '+c+')"/>' : '')+'</svg>'; }
/* — STATI A COLORI: ogni misura confrontata col SOLITO della persona (media e deviazione standard dei 14 giorni prima
     del valore mostrato, servono almeno 4 giorni), come fanno le app professionali; dove conta il valore assoluto
     (SpO2, stress sulla scala 0–100 del bracciale, punteggio del sonno) soglie fisse. Verde nella norma, ocra da tenere
     d'occhio, rosso lontano dal solito; grigio quando non c'è ancora abbastanza storia. — */
const SAL_MIS=[
  {k:'rmssd', n:'HRV', u:'ms', d:0, info:'br-hrv'},
  {k:'fcRiposo', n:'Battito a riposo', u:'bpm', d:0, info:'br-fc-riposo'},
  {k:'spo2Med', n:'SpO2', u:'%', d:0, info:'br-spo2'},
  {k:'tempPelle', n:'Temperatura pelle', u:'°C', d:1, scarto:true, info:'br-pelle'},
  {k:'resp', n:'Respirazione', u:'/min', d:1, info:'br-resp'},
  {k:'stressMed', n:'Stress', u:'', d:0, info:'br-stress'}];
function salStato(k, v, b){
  if(v==null) return ['st-n', ''];
  const poca=!b || b.n<4, z=(!poca && b.sd>0)? (v-b.m)/b.sd : 0, d=poca? 0 : v-b.m;
  if(k==='spo2Med') return v>=95? ['st-ok', tt('buona')] : v>=92? ['st-mez', tt('un po’ bassa')] : ['st-ko', tt('bassa')];
  if(k==='stressMed') return v<40? ['st-ok', tt('rilassato')] : v<60? ['st-ok', tt('normale')] : v<80? ['st-mez', tt('medio')] : ['st-ko', tt('alto')];
  if(poca){ if(k==='resp') return (v>=10 && v<=20)? ['st-ok', tt('nella norma')] : ['st-mez', tt('da tenere d’occhio')];
    return ['st-n', tt('serve qualche giorno')]; }
  if(k==='rmssd') return z>=-0.5? ['st-ok', z>0.7? tt('sopra il solito') : tt('nella norma')] : z>=-1.5? ['st-mez', tt('un po’ basso')] : ['st-ko', tt('basso')];
  if(k==='fcRiposo') return d<=2? ['st-ok', tt('nella norma')] : d<=5? ['st-mez', tt('un po’ alto')] : ['st-ko', tt('alto')];
  if(k==='tempPelle') return Math.abs(d)<=0.5? ['st-ok', tt('nella norma')] : Math.abs(d)<=1? ['st-mez', tt('diversa dal solito')] : ['st-ko', tt('lontana dal solito')];
  if(k==='resp') return Math.abs(d)<=1? ['st-ok', tt('nella norma')] : Math.abs(d)<=2? ['st-mez', tt('diversa dal solito')] : ['st-ko', tt('lontana dal solito')];
  return ['st-n', '']; }
/* i giorni degli ultimi 21 (riassunti di zpGiornoValori), ricalcolati solo quando i dati cambiano */
function salGiorni(){
  const chiave=(ZPD && ZPD.ultima)+'|'+dataLoc(new Date());
  if(SAL.cache && SAL.cache.k===chiave) return SAL.cache.g;
  const g=[], d=new Date(); d.setHours(12, 0, 0, 0);
  for(let i=20;i>=0;i--){ const x=new Date(d); x.setDate(d.getDate()-i); const k=dataLoc(x); g.push({data:k, v:(ZPD && zpGiornoValori(k))||{}}); }
  SAL.cache={k:chiave, g:g}; return g; }
function salBase(g, i, k){ const v=g.slice(Math.max(0, i-14), i).map(x=>x.v[k]).filter(x=>x!=null && isFinite(x));
  if(!v.length) return {n:0}; const m=v.reduce((a,b)=>a+b, 0)/v.length, sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m), 0)/v.length);
  return {n:v.length, m:m, sd:sd}; }
/* una piccola linea degli ultimi 14 giorni, col punto finale nel colore dello stato */
function salLinea(vals, cls){
  const p=vals.map((v,i)=>[i, v]).filter(x=>x[1]!=null); if(p.length<2) return '';
  const W=96, H=26, ys=p.map(x=>x[1]), y0=Math.min(...ys), y1=Math.max(...ys), n=vals.length-1;
  const X=i=>(2+i/n*(W-6)).toFixed(1), Y=v=>(y1===y0? H/2 : (H-3-(v-y0)/(y1-y0)*(H-6))).toFixed(1);
  const u=p[p.length-1];
  return '<svg class="sal-spark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="'+p.map((x,j)=>(j? 'L' : 'M')+X(x[0])+' '+Y(x[1])).join('')+'"/>'+
    '<circle class="'+cls+'" cx="'+X(u[0])+'" cy="'+Y(u[1])+'" r="3"/></svg>'; }
function salHtmlMisure(){
  if(!ZPD) return '';
  const g=salGiorni(), oggi=g.length-1;
  const riq=SAL_MIS.map(m=>{
    let i=-1; for(let j=oggi;j>=oggi-3;j--) if(g[j] && g[j].v[m.k]!=null){ i=j; break; }
    const v=(i>=0)? g[i].v[m.k] : null, b=(i>=0)? salBase(g, i, m.k) : {n:0}, st=salStato(m.k, v, b), val=salValTesto(m, v, b);
    const quando=(i>=0 && i<oggi)? (i===oggi-1? tt('ieri') : giornoBreve(g[i].data)) : '';
    const serie=g.slice(-14).map(x=>x.v[m.k]!=null? x.v[m.k] : null);
    return '<div class="sal-mis '+st[0]+'" data-salzoom="'+m.k+'" role="button" tabindex="0"><div class="sal-mis-t"><span>'+esc(tt(m.n))+'</span>'+(quando? '<small>'+esc(quando)+'</small>' : '')+infoBtn(m.info)+'</div>'+
      '<b>'+val+'</b><div class="sal-mis-s"><i></i><span>'+esc(st[1]||'—')+'</span></div>'+salLinea(serie, st[0])+'</div>'; }).join('');
  return '<div class="sal-griglia">'+riq+'</div>'+
    (salFonte()? '' : '<div class="bil-stato">'+esc(tt('Collega il tuo dispositivo (Impostazioni › Smart band e orologi) per sonno, HRV, SpO2 e gli altri valori.'))+'</div>'); }
/* il valore come lo mostra il riquadro: la pelle come scarto dal solito (con almeno 4 giorni di storia) */
function salValTesto(m, v, b){
  if(v==null) return '—';
  if(m.scarto && b && b.n>=4){ const d=v-b.m; return (d>=0.05? '+' : d<=-0.05? '−' : '±')+salDec(Math.abs(d), 1)+'<small> °C</small>'; }
  return salDec(v, m.d)+(m.u? '<small> '+esc(tt(m.u))+'</small>' : ''); }
/* ── STATO: IL GRAFICO GRANDE (pagina 5.14, 02/12/2026, Marco: «la parte denominata Recupero fosse chiamata "Stato" e i
      valori cliccabili: alla pressione l'ingrandimento dei grafici con il valore in tempo reale»). Toccando un riquadro
      si apre il pannello generico (#fogliov): il valore del riquadro col suo stato, l'ultima misura del bracciale con
      l'ora (nel battito a riposo anche il battito adesso, in diretta), il grafico delle ultime 24 ore coi campioni del
      bracciale (nel battito a riposo il battito del giorno con la linea del riposo) e quello dei 14 giorni con la fascia
      del tuo solito (media ± deviazione standard dei 14 giorni prima, come i colori). HRV, SpO2, pelle, respirazione e
      stress il bracciale li misura a intervalli e arrivano quando scarica: il pannello si rifà da solo quando arrivano
      dati nuovi (e ogni minuto, per far scorrere le 24 ore); il battito adesso cambia ogni secondo. Niente si salva. ── */
const SAL_ZOOM_TIPI={rmssd:{t:[73], lo:1, hi:400}, fcRiposo:{t:[58], lo:25, hi:150}, spo2Med:{t:[37], lo:50, hi:100},
  tempPelle:{t:[46], lo:25, hi:42}, resp:{t:[56], lo:4, hi:40}, stressMed:{t:[19, 18], lo:1, hi:100}};
/* i campioni del bracciale di una misura fra due istanti: [[ora ms, valore]], in ordine */
function salZoomCampioni(k, da, a){
  const z=SAL_ZOOM_TIPI[k]; if(!z || !ZPD) return [];
  for(const t of z.t){ const l=(ZPD.s[t]||[]).filter(v=>v[0]>=da && v[0]<=a && isFinite(v[1]) && +v[1]>=z.lo && +v[1]<=z.hi);
    if(l.length) return l.map(v=>[v[0], +v[1]]).sort((x,y)=>x[0]-y[0]); }
  return []; }
/* le tacche delle ore (00, 06, 12, 18) dentro la finestra */
function salZoomTacche24(da, a){
  const out=[], d=new Date(da); d.setMinutes(0, 0, 0); if(d.getTime()<da) d.setHours(d.getHours()+1);
  for(let n=0; n<30 && d.getTime()<=a; n++){ if(d.getHours()%6===0) out.push([d.getTime(), String(d.getHours()).padStart(2, '0')]); d.setHours(d.getHours()+1); }
  return out; }
/* il grafico grande: punti [[x, valore]] fra x0 e x1, tacche [[x, testo]]; o = {cls, fascia:[da, a], rif, dec, punti, salto,
   media: [[x, valore]] (C13: la linea della media di 7 giorni dell'HRV)} */
function salZoomSvg(p, x0, x1, tacche, o){
  const W=320, H=150, L=32, R=8, T=8, B=18, vs=p.map(x=>x[1]);
  let ys=vs.slice(); if(o.fascia) ys=ys.concat(o.fascia); if(o.rif!=null) ys.push(o.rif); if(o.media) ys=ys.concat(o.media.map(x=>x[1]));
  let y0=Math.min(...ys), y1=Math.max(...ys); const pad=(y1-y0)*0.12 || Math.max(1, Math.abs(y1)*0.04); y0-=pad; y1+=pad;
  const X=x=>L+(x-x0)/((x1-x0)||1)*(W-L-R), Y=v=>T+(y1-v)/(y1-y0)*(H-T-B), f=n=>n.toFixed(1);
  let h='<svg class="sal-linea sal-zoom-g" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
  if(o.fascia) h+='<rect class="sal-zoom-f" x="'+L+'" width="'+(W-L-R)+'" y="'+f(Y(o.fascia[1]))+'" height="'+f(Math.max(1, Y(o.fascia[0])-Y(o.fascia[1])))+'"/>';
  tacche.forEach(tc=>{ const x=X(tc[0]); h+='<line class="sal-asse" x1="'+f(x)+'" x2="'+f(x)+'" y1="'+T+'" y2="'+(H-B)+'"/>'+
    '<text class="sal-bar-g" x="'+f(Math.min(W-R-8, Math.max(L+8, x)))+'" y="'+(H-4)+'" text-anchor="middle">'+esc(tc[1])+'</text>'; });
  const mx=Math.max(...vs), mn=Math.min(...vs);
  h+='<text class="sal-bar-g" x="'+(L-5)+'" y="'+f(Y(mx)+3)+'" text-anchor="end">'+salDec(mx, o.dec)+'</text>';
  if(mn!==mx) h+='<text class="sal-bar-g" x="'+(L-5)+'" y="'+f(Y(mn)+3)+'" text-anchor="end">'+salDec(mn, o.dec)+'</text>';
  if(o.rif!=null) h+='<line class="sal-rip" x1="'+L+'" x2="'+(W-R)+'" y1="'+f(Y(o.rif))+'" y2="'+f(Y(o.rif))+'"/>';
  let d=''; p.forEach((x,i)=>{ d+=((i && x[0]-p[i-1][0]<=o.salto)? 'L' : 'M')+f(X(x[0]))+' '+f(Y(x[1])); });
  h+='<path class="'+(o.cls||'sal-zoom-l')+'" d="'+d+'"/>';
  if(o.media && o.media.length>1){ let dm=''; o.media.forEach((x,i)=>{ dm+=((i && x[0]-o.media[i-1][0]<=o.salto)? 'L' : 'M')+f(X(x[0]))+' '+f(Y(x[1])); }); h+='<path class="sal-zoom-m" d="'+dm+'"/>'; }
  if(o.punti) p.forEach(x=>{ h+='<circle class="sal-zoom-p" cx="'+f(X(x[0]))+'" cy="'+f(Y(x[1]))+'" r="2.2"/>'; });
  const u=p[p.length-1]; if(u) h+='<circle class="sal-zoom-u" cx="'+f(X(u[0]))+'" cy="'+f(Y(u[1]))+'" r="4"/>';
  return h+'</svg>'; }
function salZoomRiga(vs, dec, extra){
  const m=vs.reduce((a,b)=>a+b, 0)/vs.length;
  return '<div class="sal-sett-r"><span>'+esc(tt('minimo'))+' <b>'+salDec(Math.min(...vs), dec)+'</b></span><span>'+esc(tt('media'))+' <b>'+salDec(m, dec)+'</b></span>'+
    '<span>'+esc(tt('massimo'))+' <b>'+salDec(Math.max(...vs), dec)+'</b></span>'+(extra||'')+'</div>'; }
/* ── HRV DELLA SETTIMANA (C13, 02/12/2026; lo stesso calcolo del PC, 09l-hrv-settimana.js): una notte sola dice poco,
      gli studi sugli atleti (Plews 2013, Buchheit 2014) guardano la media di 7 giorni del logaritmo dell'RMSSD (riportata
      in ms) con la sua fascia, la media ± 0,5 deviazioni standard dei 30 giorni prima della settimana, e quanto salta
      dentro la settimana (variabilità, CV). Almeno 3 notti nei 7 giorni e 14 giorni per la fascia. Niente si salva. ── */
const HRV7_GIORNI=7, HRV7_MIN=3, HRV7_BASE=30, HRV7_BASE_MIN=14, HRV7_SWC=0.5;
function hrv7Stat(v){ const n=v.length; if(!n) return null; const m=v.reduce((a,b)=>a+b,0)/n;
  return {n:n, m:m, ds:n>1? Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m),0)/(n-1)) : 0}; }
function hrvSettimana(val, piu, data){
  const ln=[]; for(let i=0;i<HRV7_GIORNI;i++){ const v=val(piu(data,-i)); if(v!=null && isFinite(v) && v>0) ln.push(Math.log(v)); }
  if(ln.length<HRV7_MIN) return null;
  const s=hrv7Stat(ln), r={n:s.n, ln:s.m, ms:Math.exp(s.m), cv:s.m>0? 100*s.ds/s.m : null, sol:null, stato:null};
  const base=[]; for(let i=HRV7_GIORNI;i<HRV7_GIORNI+HRV7_BASE;i++){ const v=val(piu(data,-i)); if(v!=null && isFinite(v) && v>0) base.push(Math.log(v)); }
  if(base.length>=HRV7_BASE_MIN){ const b=hrv7Stat(base), lo=b.m-HRV7_SWC*b.ds, hi=b.m+HRV7_SWC*b.ds;
    r.sol={lo:Math.exp(lo), hi:Math.exp(hi), n:b.n}; r.stato=s.m<lo? 'sotto' : s.m>hi? 'sopra' : 'nel'; }
  return r; }
function hrv7Piu(d, k){ const x=new Date(String(d)+'T12:00:00'); x.setDate(x.getDate()+k); return dataLoc(x); }
/* l'HRV di un giorno per la media di 7 giorni (S1, 06/12/2026, decisione di Marco): quella della NOTTE che finisce quel giorno
   (i campioni dentro la notte, come negli studi: Plews, Buchheit), non la media del giorno di calendario, che mescola pezzi di
   due notti, il giorno e i pisolini; la media del giorno solo se la notte non c'è o non ha campioni. Come il PC (htmlRecupero) */
function hrvNotteTel(k){ if(!ZPD) return null;
  const n=ZPD.notti[k]; if(n && !sonEPisolino(n) && n._da && n._a){ const h=zpNotteValori(n).hrv; if(h!=null) return h; }
  const g=zpGiornoValori(k); return (g && g.rmssd!=null)? g.rmssd : null; }
/* l'RMSSD dei giorni che servono (14 del grafico, 6 prima, 30 della fascia), una volta sola per dati e giorno */
function hrv7Val(){
  const chiave=(ZPD && ZPD.ultima)+'|'+dataLoc(new Date());
  if(!(SAL.h7 && SAL.h7.k===chiave)){ const m={}, d=new Date(); d.setHours(12, 0, 0, 0);
    for(let i=0;i<14+HRV7_GIORNI+HRV7_BASE;i++){ const x=new Date(d); x.setDate(d.getDate()-i); const k=dataLoc(x), v=hrvNotteTel(k); if(v!=null && isFinite(v)) m[k]=+v; }
    SAL.h7={k:chiave, m:m}; }
  const m=SAL.h7.m; return d=>(m[d]==null? null : m[d]); }
/* «media 7 giorni 52 ms, nel tuo solito (48–56) · variabilità 6,1 %» */
function hrv7Riga(h){
  if(!h) return esc(tt('la media di 7 giorni con almeno 3 notti'));
  const fascia=h.sol? ' ('+Math.round(h.sol.lo)+'–'+Math.round(h.sol.hi)+')' : '';
  const stato=!h.sol? ' · '+esc(tt('il tuo solito dopo 14 giorni')) : ', '+esc(tt(h.stato==='nel'? 'nel tuo solito' : h.stato==='sotto'? 'sotto il tuo solito' : 'sopra il tuo solito'))+fascia;
  return esc(tt('media 7 giorni'))+' <b>'+Math.round(h.ms)+' ms</b>'+stato+(h.cv!=null? ' · '+esc(tt('variabilità'))+' <b>'+palN(Math.round(h.cv*10)/10)+' %</b>' : ''); }
/* il battito adesso (dalla fascia o dal bracciale collegati), per il battito a riposo */
function salZoomOra(){ const b=salBpm(); return esc(tt('battito adesso'))+': '+(b? '<i class="sal-live"></i><b>'+b+'</b> bpm' : '—'); }
function salHtmlZoom(k){
  const m=SAL_MIS.find(x=>x.k===k); if(!m || !ZPD) return '';
  const g=salGiorni(), oggi=g.length-1, ora=Date.now(), da=ora-86400000, dec=k==='tempPelle'? 1 : m.d, un=m.u? ' '+tt(m.u) : '';
  let i=-1; for(let j=oggi;j>=oggi-3;j--) if(g[j] && g[j].v[k]!=null){ i=j; break; }
  const v=i>=0? g[i].v[k] : null, b=i>=0? salBase(g, i, k) : {n:0}, st=salStato(k, v, b);
  const quando=i<0? '' : i===oggi? tt('oggi') : i===oggi-1? tt('ieri') : giornoBreve(g[i].data), u=salZoomCampioni(k, 0, ora).pop();
  let h='<div id="sal-zoom" class="'+st[0]+'" data-k="'+esc(k)+'"><h3>'+esc(tt(m.n))+'</h3>'+
    '<div class="sal-zoom-v"><b>'+salValTesto(m, v, b)+'</b><div class="sal-mis-s"><i></i><span>'+esc(st[1]||'—')+'</span></div></div>'+
    '<div class="sal-zoom-q">'+(quando? esc(tt('valore del giorno'))+': '+esc(quando) : esc(tt('nessun valore negli ultimi giorni')))+'</div>';
  if(k==='fcRiposo') h+='<div class="sal-zoom-q" id="sal-zoom-ora">'+salZoomOra()+'</div>';
  h+='<div class="sal-zoom-q">'+esc(tt('ultima misura del bracciale'))+': '+(u? '<b>'+salDec(u[1], dec)+'</b>'+esc(un)+' · '+esc(salQuando(u[0])) : '—')+'</div>';
  h+='<h4>'+esc(tt('Ultime 24 ore'))+'</h4>';
  const tac=salZoomTacche24(da, ora);
  if(k==='fcRiposo'){
    const p=((ZPD.s[1])||[]).filter(x=>x[0]>=da && x[0]<=ora && x[2]>0).map(x=>[x[0], +x[2]]).sort((a,c)=>a[0]-c[0]);
    h+=p.length>=2? salZoomSvg(p, da, ora, tac, {cls:'sal-fc-l', rif:v, dec:0, salto:5*60000})+
      salZoomRiga(p.map(x=>x[1]), 0, v!=null? '<span>'+esc(tt('a riposo'))+' <b>'+v+'</b></span>' : '') : '<div class="sal-zoom-q">'+esc(tt('nessuna misura nelle ultime 24 ore'))+'</div>'; }
  else { const p=salZoomCampioni(k, da, ora);
    h+=p.length? salZoomSvg(p, da, ora, tac, {dec:dec, punti:p.length<=60, salto:90*60000})+salZoomRiga(p.map(x=>x[1]), dec) : '<div class="sal-zoom-q">'+esc(tt('nessuna misura nelle ultime 24 ore'))+'</div>'; }
  const s14=g.slice(-14), p14=s14.map((x,j)=>[j, x.v[k]]).filter(x=>x[1]!=null);
  h+='<h4>'+esc(tt('Ultimi 14 giorni'))+'</h4>';
  /* C13: nell'HRV la media di 7 giorni, linea viola nel grafico e una riga sotto */
  const h7v=k==='rmssd'? hrv7Val() : null, m14=h7v? s14.map((x,j)=>{ const w=hrvSettimana(h7v, hrv7Piu, x.data); return [j, w? w.ms : null]; }).filter(x=>x[1]!=null) : null;
  if(p14.length){ const fascia=b.n>=4? [b.m-b.sd, b.m+b.sd] : null, gg=j=>s14[j].data.slice(8,10)+'/'+s14[j].data.slice(5,7);
    h+=salZoomSvg(p14, 0, s14.length-1, [[0, gg(0)], [7, gg(7)], [s14.length-1, gg(s14.length-1)]], {fascia:fascia, dec:dec, punti:true, salto:1, media:m14})+
      salZoomRiga(p14.map(x=>x[1]), dec, fascia? '<span>'+esc(tt('il tuo solito'))+' <b>'+salDec(fascia[0], dec)+'–'+salDec(fascia[1], dec)+'</b></span>' : ''); }
  else h+='<div class="sal-zoom-q">'+esc(tt('nessun valore negli ultimi giorni'))+'</div>';
  if(h7v) h+='<div class="sal-zoom-q" id="sal-zoom-h7"><i class="sal-zoom-mk"></i>'+hrv7Riga(i>=0? hrvSettimana(h7v, hrv7Piu, g[i].data) : null)+'</div>';
  return h+'</div>'; }
/* aperto, si rifà quando cambiano i dati (o il minuto); il battito adesso ogni secondo */
function salZoomFirma(k){ const z=SAL_ZOOM_TIPI[k]||{t:[]};
  return [ZPD && ZPD.ultima, Math.floor(Date.now()/60000)].concat(z.t.concat(k==='fcRiposo'? [1] : []).map(t=>((ZPD && ZPD.s[t])||[]).length)).join('|'); }
function salZoomApri(k){ if(!SAL_ZOOM_TIPI[k] || !ZPD) return; SAL.zoom=k; SAL.zoomF=salZoomFirma(k); foglioApri(salHtmlZoom(k)); }
function salZoomVivo(forza){
  const k=SAL.zoom; if(!k) return;
  const ov=$('fogliov'), c=$('foglio-corpo'), z=$('sal-zoom');
  if(!ov || !c || ov.style.display!=='flex' || !z || z.getAttribute('data-k')!==k || !ZPD){ SAL.zoom=null; return; }
  const f=salZoomFirma(k);
  if(forza || f!==SAL.zoomF){ SAL.zoomF=f; const p=ov.querySelector('.info-panel'), y=p? p.scrollTop : 0; c.innerHTML=salHtmlZoom(k); if(p) p.scrollTop=y; return; }
  const o=$('sal-zoom-ora'); if(o) o.innerHTML=salZoomOra(); }
/* da dove arrivano sonno e dati del giorno: il bracciale con la chiave (Zepp OS) o Health Connect */
function salFonte(){ return ZP.chiave? 'zepp' : (dispHa('hc') && hcPuo())? 'hc' : apPuo()? 'apple' : ''; }
/* il sonno, nei 4 livelli come le app professionali (ipnogramma): sveglio in alto, profondo in basso */
function salIpnogramma(fasi, tot, inizio, fine){
  const W=320, rh=17, top=2, H=top+4*rh+2, riga={sveglio:0, rem:1, leggero:2, profondo:3};
  let h='<svg class="sal-ipno" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">';
  [0,1,2,3].forEach(i=>{ const y=(top+i*rh+rh/2).toFixed(1); h+='<line class="sal-ipno-g" x1="0" x2="'+W+'" y1="'+y+'" y2="'+y+'"/>'; });
  fasi.forEach(f=>{ const x=W*f[0]/tot, w=Math.max(1.2, W*(f[1]-f[0])/tot), y=top+riga[f[2]]*rh+2;
    h+='<rect class="f-'+esc(f[2])+'" x="'+x.toFixed(1)+'" y="'+y+'" width="'+w.toFixed(1)+'" height="'+(rh-4)+'" rx="2"/>'; });
  return h+'</svg><div class="sal-ipno-ore"><span>'+esc(inizio)+'</span><span>'+esc(fine)+'</span></div>'; }
/* ── C14 · AVVISO DI POSSIBILE MALATTIA (02/12/2026; valori da confermare con Marco). STESSI CALCOLI DEL PC
      (src/app/09j-malattia.js: malattiaSegnale, con recValore e recSolito di 09e-recupero.js; le prove controllano che
      diano lo stesso risultato): battito a riposo, temperatura della pelle e respirazione SOPRA il solito e HRV SOTTO,
      sull'ultimo giorno con dati o su quello prima; il solito = media ± 1,5 deviazioni standard dei 30 giorni prima (almeno
      7 valori). Un valore che manca non conta (l'avviso lo dice); con meno di due valori niente. Solo se l'ultimo dato è di
      oggi, ieri o l'altro ieri. Mai una diagnosi; niente notifica (da decidere con Marco). Niente si salva. ── */
const MAL_SEGNALI=[
  {k:'fcRiposo', verso:1, nome:'battito a riposo', unita:'bpm', dec:0},
  {k:'tempPelle', verso:1, nome:'temperatura della pelle', unita:'°C', dec:1},
  {k:'resp', verso:1, nome:'respirazione', unita:'/min', dec:1},
  {k:'rmssd', verso:-1, nome:'HRV', unita:'ms', dec:0}];
const MAL_MIN_SEGNALI=2, MAL_RECENTE=2, MAL_FASCIA=1.5, MAL_GIORNI=30, MAL_MIN_SOLITO=7;
function malPiuGiorni(data,n){ const d=new Date(data+'T12:00:00'); d.setDate(d.getDate()+n); return dataLoc(d); }
/* i giorni del bracciale come li vede il PC (recMappa): riassunto del giorno e notte che finisce quel giorno */
function malMappa(fino){
  const M={}; if(!ZPD) return M;
  for(let i=0;i<=MAL_GIORNI+2;i++){ const d=malPiuGiorni(fino, -i), g=zpGiornoValori(d), n=ZPD.notti[d];
    if(g || n) M[d]={g:g||{}, n:n? zpNotteValori(n) : null}; }
  return M; }
function malValore(x,k){
  if(!x) return null;
  const g=x.g||{}, n=x.n, P=(a,b)=>(a!=null&&a!=='')? a : b;
  const v= k==='rmssd'? P(g.rmssd, n&&n.hrv) : k==='resp'? P(g.resp, n&&n.resp) : g[k];
  return (v==null||v===''||!isFinite(+v))? null : +v; }
function malSolito(M,k,data){
  const v=[]; for(let i=1;i<=MAL_GIORNI;i++){ const y=malValore(M[malPiuGiorni(data,-i)],k); if(y!=null) v.push(y); }
  if(v.length<MAL_MIN_SOLITO) return null;
  const m=v.reduce((a,b)=>a+b,0)/v.length, ds=Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m),0)/(v.length-1)), amp=MAL_FASCIA*ds;
  return {media:m, ds:ds, lo:m-amp, hi:m+amp, n:v.length}; }
function malSegnale(M, ultimo, oggi){
  if(!M || !ultimo) return null;
  const giorni=[malPiuGiorni(ultimo,-1), ultimo], segnali=[], mancano=[];
  MAL_SEGNALI.forEach(s=>{
    let disp=false, fuori=null;
    giorni.forEach(d=>{ const v=malValore(M[d], s.k), sol=v==null? null : malSolito(M, s.k, d); if(v==null || !sol) return;
      disp=true;
      if(s.verso>0? v>sol.hi : v<sol.lo) fuori={k:s.k, v:v, media:sol.media, scarto:v-sol.media, giorno:d}; });
    if(!disp) mancano.push(s.k); else segnali.push(fuori||{k:s.k, dentro:true}); });
  if(segnali.length<MAL_MIN_SEGNALI) return {acceso:false, pochi:true, giorni:giorni, segnali:segnali, mancano:mancano};
  const fa=Math.round((new Date(oggi+'T12:00:00')-new Date(ultimo+'T12:00:00'))/86400000);
  return {acceso:segnali.every(x=>!x.dentro), recente:fa<=MAL_RECENTE, giorni:giorni, segnali:segnali, mancano:mancano}; }
/* l'ultimo giorno coi dati del bracciale e il segnale; ricalcolato solo quando i dati cambiano */
const MAL={cache:null};
function malTel(){
  if(!ZPD || !vistaOn('malattia')) return null;   /* Cosa vedi: spento, niente avviso né pallino */
  const oggi=dataLoc(new Date()), chiave=(ZPD.ultima)+'|'+oggi;
  if(MAL.cache && MAL.cache.k===chiave) return MAL.cache.v;
  const M=malMappa(oggi), date=Object.keys(M).filter(d=>{ const x=M[d]; return Object.keys(x.g).length>1 || x.n; }).sort();
  const v=date.length? malSegnale(M, date[date.length-1], oggi) : null;
  MAL.cache={k:chiave, v:v}; return v; }
function malDataBreve(d){ return d.slice(8,10)+'/'+d.slice(5,7); }
function malRagioni(r){
  return r.segnali.filter(x=>!x.dentro).map(x=>{ const s=MAL_SEGNALI.find(y=>y.k===x.k);
    return tt(s.nome)+' '+(x.scarto>=0? '+' : '−')+nfP(Math.abs(x.scarto), s.dec)+' '+tt(s.unita)+' '+tt('sul suo solito')+' ('+malDataBreve(x.giorno)+')'; }).join(', '); }
function malMancano(r){
  return r.mancano.length? tt('Senza')+' '+r.mancano.map(k=>tt(MAL_SEGNALI.find(y=>y.k===k).nome)).join(', ')+': '+tt('il bracciale non l’ha mandato o manca la storia di 7 giorni.') : ''; }
/* in cima a Salute */
function salHtmlMalattia(){
  const r=malTel(); if(!r || !r.acceso || !r.recente) return '';
  return '<div class="avviso col-avviso sal-malattia">'+ico('attenzione')+'<span><b>'+esc(tt('Possibile inizio di malattia'))+'</b> · '+esc(malRagioni(r))+' '+infoBtn('br-malattia')+
    '<br><small>'+esc(tt('Non è una diagnosi e l’app non è un dispositivo medico: sono segnali del bracciale fuori dal tuo solito tutti insieme. Se non ti senti bene, riposa e sentilo col tuo personal; se stai male, senti il medico.'))+(malMancano(r)? ' '+esc(malMancano(r)) : '')+'</small></span></div>'; }
/* una riga nello spazio avvisi del menu, che porta a Salute */
function malMenu(){
  const box=$('sal-avviso-menu'); if(!box) return;
  let r=null; try{ r=(window.tmsBLE && SCHEDA)? malTel() : null; }catch(e){ r=null; }
  if(!r || !r.acceso || !r.recente){ box.innerHTML=''; return; }
  box.innerHTML='<div class="avviso col-avviso">'+ico('attenzione')+'<span>'+esc(tt('Possibile inizio di malattia: i dati del bracciale di'))+' '+esc(r.giorni.map(malDataBreve).join(' – '))+'</span><button type="button" data-salmal="1">'+esc(tt('Salute'))+'</button></div>';
  const b=box.querySelector('[data-salmal]'); if(b) b.onclick=()=>{ salApri(); }; }
/* ── INFORMATIVA PRIVACY DA FIRMARE (06/12/2026). Il PC manda in SCHEDA.corpo.consenso l'informativa e il consenso del
      cliente come li ha registrati il personal nel profilo (data della firma, scritta o messa caricando il foglio firmato;
      {mio:true} per il profilo del personal); null = non ancora. Finché è null una riga in cima al menu, col pallino blu
      «Da fare», ricorda al cliente di firmarli e riportarli al personal: si spegne da sola quando il personal li registra
      (il PC manda la scheda nuova). Senza la chiave (scheda di un TMS più vecchio) non si dice niente. ── */
function privDaFirmare(){ const c=SCHEDA && SCHEDA.corpo; return !!(c && typeof c==='object' && ('consenso' in c) && !c.consenso); }
function privMenu(){
  const box=$('privacy-avviso'); if(!box) return;
  const h=privDaFirmare()? '<div class="avviso col-avviso" id="privacy-riga">'+ico('lucchetto')+'<span>'+esc(tt('Firma l\'informativa privacy e il consenso che ti ha dato il tuo personal e riportaglieli: questo promemoria resta finché non li registra nel suo TMS.'))+'</span></div>' : '';
  if(box.getAttribute('data-h')===h) return;   /* uguale: non si tocca (il pallino resta dov'è) */
  box.innerHTML=h; box.setAttribute('data-h', h); notifAggiorna(); }
/* ── REPORT DEL CLIENTE (07/12/2026, Marco: «il report del cliente viene chiesto dal coach, sia una tantum che in automatico,
      magari il coach non vuole il report dal cliente»). Con la scheda collegata il PC manda in SCHEDA.corpo.reportCliente
      quello che chiede il personal: {giorno} = ogni settimana in quel giorno (1 lunedì … 7 domenica) a partire da `dal`,
      {chiesto} = una volta (l'ora della richiesta, finché al PC non arriva un report che la porta), {ultimo} = la data
      dell'ultimo report arrivato al PC. null o senza la chiave (personal che non lo chiede, TMS più vecchio): niente.
      Finché c'è un report da fare una riga in cima al menu, col pallino blu «Da fare», e coi promemoria accesi una notifica
      all'ora della sera. Il report: energia, fame, sonno e stress da 1 a 5 (ognuno facoltativo) e una riga per il personal;
      parte al PC come le pesate (un file cifrato sull'hub, rimandato finché il PC non conferma). Dati scritti dal cliente,
      con la loro data: il PC li salva così (regola dei dati grezzi). ── */
const REPCLI_VOCI=[['energia','Energia','a terra','al massimo'], ['fame','Fame','per niente','tantissima'], ['sonno','Sonno','pessimo','ottimo'], ['stress','Stress','per niente','tantissimo']];
function repcliConf(){ const r=colCollegata() && SCHEDA.corpo && SCHEDA.corpo.reportCliente; return (r && typeof r==='object')? r : null; }
function repcliKey(){ return 'tms-repcli-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
function repcliLeggi(){ try{ const o=JSON.parse(localStorage.getItem(repcliKey())||'null'); if(o && typeof o==='object' && Array.isArray(o.lista)) return o; }catch(e){} return {lista:[]}; }
function repcliScrivi(o){ o.lista=o.lista.slice(-12); try{ localStorage.setItem(repcliKey(), JSON.stringify(o)); }catch(e){} }
/* cosa chiede adesso il personal: una = la richiesta di una volta senza risposta; auto = la data del giorno della settimana
   più recente (da `dal` in poi) senza un report da quel giorno. null = niente da fare */
function repcliDovuto(adesso){
  const r=repcliConf(); if(!r) return null;
  adesso=adesso||new Date(); const l=repcliLeggi().lista, g=+r.giorno;
  const una=!!(r.chiesto && !l.some(x=>x.chiesto===String(r.chiesto)));
  let auto='';
  if(g>=1 && g<=7){ const dow=(adesso.getDay()+6)%7+1, d=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-((dow-g+7)%7)));
    if(!(r.dal && d<String(r.dal)) && !l.some(x=>String(x.data||'')>=d) && !(r.ultimo && String(r.ultimo)>=d)) auto=d; }
  return (una || auto)? {una:una, auto:auto} : null; }
function repcliMenu(){
  const box=$('repcli-avviso'); if(!box) return;
  const h=repcliDovuto()? '<div class="avviso col-avviso" id="repcli-riga">'+ico('matita')+'<span>'+esc(tt('Il tuo personal ti chiede un report: come stai andando?'))+'</span><button type="button" data-repcli="1">'+esc(tt('Rispondi'))+'</button></div>' : '';
  if(box.getAttribute('data-h')!==h){ box.innerHTML=h; box.setAttribute('data-h', h); notifAggiorna(); }
  const b=box.querySelector('[data-repcli]'); if(b) b.onclick=()=>{ repcliApri(); }; }
function repcliApri(){
  const scelte={};
  const voce=v=>'<div class="repcli-voce"><div class="repcli-t"><b>'+esc(tt(v[1]))+'</b><span>1 '+esc(tt(v[2]))+' · 5 '+esc(tt(v[3]))+'</span></div>'+
    '<div class="repcli-scala" role="group" aria-label="'+esc(tt(v[1]))+'">'+[1,2,3,4,5].map(n=>'<button type="button" data-repcli-k="'+v[0]+'" data-repcli-v="'+n+'" aria-pressed="false">'+n+'</button>').join('')+'</div></div>';
  return foglioApri('<h3>'+esc(tt('Report per il tuo personal'))+'</h3><p class="info-abs">'+esc(tt('Come stai andando? Tocca un numero per ogni voce e, se vuoi, scrivi qualcosa: arriva solo al tuo personal.'))+'</p>'+
    REPCLI_VOCI.map(voce).join('')+
    '<div class="fld wide repcli-testo"><label for="repcli-testo">'+esc(tt('Vuoi dire qualcosa al tuo personal?'))+'</label><input id="repcli-testo" type="text" maxlength="500" placeholder="'+esc(tt('facoltativo'))+'"></div>'+
    '<p class="repcli-err" id="repcli-err" hidden>'+esc(tt('Tocca almeno un numero o scrivi qualcosa.'))+'</p>'+
    '<button type="button" class="btn-big" id="repcli-manda">'+ico('check')+esc(tt('Manda al personal'))+'</button>', c=>{
    c.querySelectorAll('[data-repcli-k]').forEach(b=>{ b.onclick=()=>{ const k=b.getAttribute('data-repcli-k'), v=+b.getAttribute('data-repcli-v');
      scelte[k]=(scelte[k]===v)? null : v;   /* toccato di nuovo: si toglie */
      c.querySelectorAll('[data-repcli-k="'+k+'"]').forEach(x=>{ const on=+x.getAttribute('data-repcli-v')===scelte[k]; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on? 'true' : 'false'); }); }; });
    const m=$('repcli-manda'); if(m) m.onclick=()=>{ const tx=$('repcli-testo');
      if(!repcliManda(scelte, tx? tx.value : '')){ const e=$('repcli-err'); if(e) e.hidden=false; return; }
      foglioChiudi(); }; }); }
/* il report scritto: si tiene qui (gli ultimi 12) finché il PC non lo conferma, e parte al prossimo giro */
function repcliManda(scelte, testo, adesso){
  testo=String(testo||'').trim().slice(0, 500);
  const vals={}; let qualcosa=!!testo;
  REPCLI_VOCI.forEach(v=>{ const n=+((scelte||{})[v[0]]); if(n>=1 && n<=5 && n%1===0){ vals[v[0]]=n; qualcosa=true; } else vals[v[0]]=null; });
  if(!qualcosa) return false;
  adesso=adesso||new Date(); const r=repcliConf()||{}, dov=repcliDovuto(adesso), o=repcliLeggi();
  o.lista.push(Object.assign({id:'rc'+adesso.getTime().toString(36)+Math.random().toString(36).slice(2,6), ora:adesso.toISOString(), data:dataLoc(adesso),
    chiesto:(dov && dov.una)? String(r.chiesto) : ''}, vals, {testo:testo}));
  repcliScrivi(o); azioneSegna(); repcliMenu(); avvPianifica(); colPresto();
  colAvvisoMenu(tt('Report mandato al tuo personal: grazie!'));
  return true; }
/* ── E21 · CONSUMO REALE DAL PESO E DALLA DIETA (02/12/2026; valori da confermare con Marco). STESSI CALCOLI DEL PC
      (src/app/09k-consumo-peso.js: consumoDalPeso, consumoRiga, consumoKcalKg, consumoLambertW; le prove controllano che
      diano lo stesso testo e gli stessi numeri):
      consumo = media delle kcal del piano nei giorni segnati «seguita» − ritmo del peso (E23) ÷ 7 × energia per kg, sui 28
      giorni fino all'ultima pesata; servono i giorni «seguita» (con un periodo che li copre) in almeno l'80 % della
      finestra. Energia per kg dal modello di Hall (Int J Obes 2008): grasso 39,5 MJ/kg, massa magra 7,6 MJ/kg, quota di
      magra dall'equazione di Forbes modificata da Hall (funzione W di Lambert) con la massa grassa dell'ultima pesata (se
      no quella del profilo mandata dal PC) e il cambio di peso dei 28 giorni; senza la massa grassa 7.700 kcal per kg. I
      periodi coi totali del piano li manda il PC (SCHEDA.diete, ultimi 60 giorni); i giorni segnati sono quelli di questo
      telefono. Niente si salva. ── */
const CP_SOGLIA=0.8, CP_RHO_F=39.5, CP_RHO_L=7.6, CP_FORBES=10.4, CP_KJ=4.184;
function cpLambertW(x){
  let w=x>3? Math.log(x)-Math.log(Math.log(x)) : Math.log(1+x);
  for(let i=0;i<60;i++){ const e=Math.exp(w), f=w*e-x, dw=f/(e*(w+1)-(w+2)*f/(2*w+2)); w-=dw; if(Math.abs(dw)<1e-13*(1+Math.abs(w))) break; }
  return w; }
function cpKcalKg(grassoKg, dPeso){
  const F=+grassoKg, D=+dPeso; if(!(F>0) || !isFinite(D)) return null;
  let r;
  if(Math.abs(D)<0.01) r=CP_FORBES/(F+CP_FORBES);
  else { const Gf=CP_FORBES*cpLambertW(F/CP_FORBES*Math.exp((F+D)/CP_FORBES)); r=1-(Gf-F)/D; }
  return (CP_RHO_F+(CP_RHO_L-CP_RHO_F)*r)*1000/CP_KJ; }
function cpConsumo(ritmo, giorni, corpo){
  giorni=giorni||[];
  const si=giorni.filter(g=>g && g.v==='si' && +g.kcal>0), r={giorni:giorni.length, segnati:si.length};
  if(ritmo==null || !isFinite(ritmo)){ r.manca='pesate'; return r; }
  r.servono=Math.ceil(CP_SOGLIA*giorni.length);
  if(!giorni.length || si.length<r.servono){ r.manca='dieta'; return r; }
  r.mangiato=si.reduce((a,g)=>a+(+g.kcal), 0)/si.length;
  const P=+(corpo && corpo.peso), G=corpo && corpo.grasso!=null? +corpo.grasso : NaN;
  const kk=(P>=30 && P<=300 && G>=3 && G<=70)? cpKcalKg(P*G/100, -ritmo*giorni.length/7) : null;
  r.hall=!!kk; r.kcalKg=kk || DS_KCAL_KG;
  r.kcal=Math.round((r.mangiato-ritmo/7*r.kcalKg)/10)*10;
  return r; }
function cpRiga(c){
  const a=tt('consumo dal peso')+': ';
  if(c.manca==='pesate') return a+tt('servono pesate in almeno 2 settimane, l’ultima negli ultimi 28 giorni');
  if(c.manca==='dieta') return a+tt('servono')+' '+c.servono+' '+tt('giorni su')+' '+c.giorni+' '+tt('con la dieta segnata «seguita»')+' ('+tt('finora')+' '+c.segnati+')';
  return a+salKcal(c.kcal)+' kcal ('+c.segnati+' '+tt('giorni segnati su')+' '+c.giorni+'; '+salNum(Math.round(c.kcalKg/10)*10)+' '+tt('kcal per kg')+(c.hall? '' : ', '+tt('senza la massa grassa'))+')'; }
/* il piano del periodo che copre un giorno (l'ultimo, come sul PC), coi totali mandati dal PC */
function cpPianoDi(data){
  const L=SCHEDA && SCHEDA.diete; if(!Array.isArray(L)) return null;
  const oggi=dataLoc(new Date()); let p=null;
  L.forEach(x=>{ if(x && x.dal && x.dal<=data && data<=(x.al||oggi) && +x.kcal>0) p=x; });
  return p? +p.kcal : null; }
/* il corpo alla fine della finestra: il peso dell'ultimo punto della tendenza (pesate del PC e di questo telefono), il
   grasso % dell'ultima pesata del telefono che l'ha, se no quello del profilo mandato dal PC */
function cpCorpo(ultima){
  const pp=pesPuntiTendenza().filter(p=>p.data<=ultima).sort((a,b)=>a.data<b.data? -1 : a.data>b.data? 1 : 0), ul=pp[pp.length-1];
  const l=(typeof PESATE!=='undefined' && Array.isArray(PESATE))? PESATE.filter(p=>p && +p.peso>0 && String(p.data)<=ultima && p.grasso!=null && isFinite(+p.grasso)) : [];
  const cg=l.sort((a,b)=>String(a.data+' '+(a.ora||'')).localeCompare(String(b.data+' '+(b.ora||'')))).pop(), c=(SCHEDA && SCHEDA.corpo)||{};
  return {peso:(ul? +ul.peso : 0) || (+c.peso||0), grasso:cg? +cg.grasso : (+c.massa_grassa>0? +c.massa_grassa*100 : null)}; }
function cpTel(){
  const r=pesRitmo(pesTendenza(pesPuntiTendenza()), 0, dataLoc(new Date())), segni=dietaLeggi().giorni||{}, giorni=[];
  if(r.settimana!=null) for(let i=PES_FINESTRA-1;i>=0;i--){ const d=pesDataPiu(r.ultima, -i); giorni.push({data:d, kcal:cpPianoDi(d), v:segni[d]||''}); }
  return cpConsumo(r.settimana, giorni, r.settimana!=null? cpCorpo(r.ultima) : null); }
/* ── C17 · BISOGNO E DEBITO DI SONNO (02/12/2026; valori da confermare con Marco). STESSI CALCOLI DEL PC
      (src/app/09i-sonno-bisogno.js: sonnoBisogno, sonnoDebito, sonnoRiga e notteDormito di 09e-recupero.js; le prove
      controllano che diano lo stesso testo): bisogno dalle raccomandazioni per età (centro della fascia NSF) o quello
      scritto dal coach (scheda › corpo.sonno_bisogno); debito = somma di (bisogno − dormito) delle notti dei 7 giorni
      fino all'ultima, mai sotto zero. Niente si salva. ── */
const SON_ETA=[[14,10],[18,9],[65,8],[Infinity,7.5]], SON_GIORNI=7, SON_MIN=4, SON_MAX=12, SON_ADULTI=8;
function sonBisogno(eta, scritto){
  const s=+scritto; if(s>=SON_MIN && s<=SON_MAX) return {ore:s, fonte:'coach'};
  const e=+eta; if(!(e>0)) return {ore:SON_ADULTI, fonte:'adulti'};
  return {ore:SON_ETA.find(x=>e<x[0])[1], fonte:'eta'}; }
function sonDebito(notti, ore){
  const l=(notti||[]).filter(n=>n && /^\d{4}-\d{2}-\d{2}$/.test(String(n.id||'')) && n.min>=0).sort((a,b)=>a.id<b.id? -1 : 1);
  if(!l.length) return null;
  const fine=l[l.length-1].id, d=new Date(fine+'T12:00:00'); d.setDate(d.getDate()-(SON_GIORNI-1));
  const da=dataLoc(d), sett=l.filter(n=>n.id>=da);
  const saldo=Math.round(sett.reduce((a,n)=>a+ore*60-n.min, 0)), pis=Math.round(sett.reduce((a,n)=>a+(+n.pis>0? +n.pis : 0), 0));
  return {min:Math.max(0, saldo), saldo:saldo, notti:sett.length, fine:fine, pis:pis}; }
function sonDurata(min){ min=Math.round(min||0); const h=Math.floor(min/60), m=min%60; return h? h+' h'+(m? ' '+String(m).padStart(2,'0') : '') : m+' min'; }
/* il tempo dormito di una notte come il PC (notteDormito): profondo + leggero + REM; senza fasi il tempo a letto meno lo sveglio */
function sonDormito(n){
  const m={profondo:0, leggero:0, rem:0, sveglio:0}; (n.fasi||[]).forEach(f=>{ if(m[f[2]]!=null) m[f[2]]+=Math.max(0, f[1]-f[0]); });
  const s=m.profondo+m.leggero+m.rem; if(s>0) return s;
  const ult=(n.fasi||[]).reduce((a,f)=>Math.max(a, f[1]), 0), letto=Math.max(Math.round((new Date(n.fine)-new Date(n.inizio))/60000)||0, ult);
  return Math.max(0, letto-m.sveglio); }
function sonRiga(b, d){
  const fonte=b.fonte==='coach'? tt('scritto dal coach') : b.fonte==='eta'? tt('per l’età') : tt('adulti, senza data di nascita');
  const bis=tt('bisogno')+' '+sonDurata(b.ore*60)+' ('+fonte+')';
  if(!d) return bis;
  return bis+' · '+(d.min>0? tt('debito degli ultimi 7 giorni')+' '+sonDurata(d.min) : tt('nessun debito negli ultimi 7 giorni'))+
    (d.notti<SON_GIORNI? ' ('+d.notti+' '+tt(d.notti===1? 'notte' : 'notti')+')' : '')+(d.pis>0? ', '+tt('pisolini compresi')+' ('+sonDurata(d.pis)+')' : ''); }
function sonRigaTel(){
  const c=(SCHEDA&&SCHEDA.corpo)||{}, b=sonBisogno(c.eta, c.sonno_bisogno);
  const G=pisGiorniTel(), notti=sonNottiVere().map(n=>{ const p=G[n.id]? G[n.id].min : 0; return {id:n.id, min:sonDormito(n)+p, pis:p}; });
  return sonRiga(b, sonDebito(notti, b.ore)); }
