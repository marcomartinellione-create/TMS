/* ── GPS DELLE ATTIVITÀ ALL'APERTO (APK 1.9.0, 27/11/2026, Marco: «per le attività di cardio all'aperto inserire il
      gps, calcolo del percorso, dislivello, tempo, essenzialmente come Strava»). Le posizioni le prende il SERVIZIO
      Android (TmsSedutaService: GPS del telefono una volta al secondo e, se c'è, il barometro), anche a schermo spento;
      la pagina le legge ogni 2 secondi (tmsSeduta.posizioni) e fa i conti qui, scritti da zero sul modello delle app
      libere (OpenTracks, Apache-2.0, github.com/OpenTracksApp/OpenTracks; nessun codice copiato):
      · un punto con precisione peggiore di GPS_PREC metri non si usa (all'inizio si aspetta il segnale buono);
      · la DISTANZA cresce solo quando ci si è spostati di almeno max(4 m, metà della precisione) dall'ultimo punto
        tenuto: così il rumore del GPS da fermi non diventa strada; un salto impossibile per lo sport si scarta;
      · il TEMPO IN MOVIMENTO somma i tratti fra punti tenuti a meno di 20 s l'uno dall'altro (una sosta non conta);
      · il DISLIVELLO usa il BAROMETRO del telefono se c'è (quota dalla pressione, soglia 3 m), altrimenti la quota del
        GPS (soglia 8 m), con la media degli ultimi 5 valori: la salita conta solo i dislivelli che superano la soglia;
      · PARZIALI ogni chilometro; il percorso va al PC semplificato (Douglas-Peucker, al massimo 400 punti).
      Nel browser (senza APK) le posizioni arrivano da navigator.geolocation. Il percorso è disegnato dalla pagina sopra
      la MAPPA di OpenStreetMap (gpsDisegna, mapTessere: da internet solo le tessere della zona); le posizioni restano sul
      telefono e vanno, cifrate, solo al PC del personal. ── */
const GPS={timer:null, ultimo:0, watch:null, stato:'', acc:null, concesso:null, acceso:null, barometro:false, ricevuti:0};
const GPS_PREC=25, GPS_PUNTI_PC=400;
const GPS_VMAX={Corsa:12, Camminata:6, Bici:30, Nuoto:4, Vogatore:8, 'Sci di fondo':15, Altro:30};
function gpsTraccia(){ return {pts:[], dist:0, salita:0, discesa:0, mov:0, hRif:null, hBuf:[], km:[], baro:null}; }
const gpsRad=x=>x*Math.PI/180;
function gpsDist(a1, o1, a2, o2){ const dA=gpsRad(a2-a1), dO=gpsRad(o2-o1);
  const s=Math.sin(dA/2)*Math.sin(dA/2)+Math.cos(gpsRad(a1))*Math.cos(gpsRad(a2))*Math.sin(dO/2)*Math.sin(dO/2);
  return 2*6371008.8*Math.asin(Math.min(1, Math.sqrt(s))); }
function gpsQuotaBaro(hPa){ return 44330*(1-Math.pow(hPa/1013.25, 1/5.255)); }
/* un punto del servizio: [ora ms, lat, lon, quota m, precisione m, velocità m/s, pressione hPa]; true se tenuto */
function gpsPunto(tr, p, disc, vivo){
  const t=+p[0], lat=+p[1], lon=+p[2], acc=(p[4]==null || !isFinite(+p[4]))? 99 : +p[4];
  if(!(t>0) || !isFinite(lat) || !isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180 || (lat===0 && lon===0)) return false;
  if(vivo!==false){ GPS.acc=acc; GPS.ricevuti++; }
  if(acc>GPS_PREC) return false;
  if(tr.baro==null) tr.baro=(+p[6]>0);
  let h=tr.baro? ((+p[6]>0)? gpsQuotaBaro(+p[6]) : null) : ((p[3]!=null && isFinite(+p[3]))? +p[3] : null);
  if(h!=null){ tr.hBuf.push(h); if(tr.hBuf.length>5) tr.hBuf.shift(); h=tr.hBuf.reduce((a,b)=>a+b, 0)/tr.hBuf.length; }
  const hq=(h==null)? null : Math.round(h*10)/10, u=tr.pts[tr.pts.length-1];
  if(!u){ tr.pts.push([t, lat, lon, hq]); gpsQuota(tr, h); return true; }
  if(t<=u[0]) return false;
  const d=gpsDist(u[1], u[2], lat, lon), dt=(t-u[0])/1000;
  if(d/dt>(GPS_VMAX[disc]||30)) return false;                         /* salto impossibile per lo sport */
  if(d<Math.max(4, acc*0.5)){ gpsQuota(tr, h); return false; }          /* fermo, o rumore del GPS */
  const prima=tr.dist;
  tr.pts.push([t, lat, lon, hq]); tr.dist+=d;
  if(dt<=20) tr.mov+=dt;                                               /* un buco più lungo è una sosta */
  for(let k=Math.floor(prima/1000)+1; k<=Math.floor(tr.dist/1000); k++) tr.km.push(Math.round(u[0]+(t-u[0])*(k*1000-prima)/d));
  gpsQuota(tr, h); return true; }
function gpsQuota(tr, h){
  if(h==null) return; const soglia=tr.baro? 3 : 8;
  if(tr.hRif==null){ tr.hRif=h; return; }
  if(h-tr.hRif>=soglia){ tr.salita+=h-tr.hRif; tr.hRif=h; }
  else if(tr.hRif-h>=soglia){ tr.discesa+=tr.hRif-h; tr.hRif=h; } }
/* permesso della posizione (una volta; lo chiede Android) */
async function gpsPermesso(){
  const ts=window.tmsSeduta;
  if(ts && ts.permessoPosizione){
    try{ const r=await ts.permessoPosizione(); GPS.concesso=!!(r && r.concesso); GPS.acceso=r? r.acceso!==false : null; GPS.barometro=!!(r && r.barometro); }
    catch(e){ GPS.concesso=false; }
    return GPS.concesso; }
  return !!(navigator.geolocation);   /* nel browser lo chiede watchPosition */ }
function gpsAvvia(){
  gpsFerma(); GPS.stato=''; GPS.ultimo=FC.reg? FC.reg.inizio-1 : 0;
  const ts=window.tmsSeduta;
  if(ts && ts.posizioni){ GPS.timer=setInterval(()=>{ gpsLeggi().then(()=>{ fcAggiornaGps(); gpsDisegna(); }); }, 2000); return; }
  if(navigator.geolocation && navigator.geolocation.watchPosition){
    GPS.watch=navigator.geolocation.watchPosition(pos=>{ const c=pos.coords||{};
        if(FC.reg && FC.reg.gps){ const p=[pos.timestamp||Date.now(), c.latitude, c.longitude, c.altitude, c.accuracy, c.speed, null]; fcFix(FC.reg, p); gpsPunto(FC.reg.gps, p, FC.reg.disc); }
        GPS.concesso=true; fcAggiornaGps(); gpsDisegna(); },
      err=>{ GPS.stato=(err && err.code===1)? 'negato' : 'errore'; gpsStatoTesto(); },
      {enableHighAccuracy:true, maximumAge:0, timeout:30000}); } }
async function gpsLeggi(){
  const r=FC.reg, ts=window.tmsSeduta; if(!r || !r.gps || !ts || !ts.posizioni) return;
  let x=null; try{ x=await ts.posizioni({da:GPS.ultimo}); }catch(e){ return; }
  if(!x) return;
  if(x.acceso!=null) GPS.acceso=x.acceso!==false; if(x.concesso!=null) GPS.concesso=!!x.concesso; GPS.barometro=!!x.barometro;
  let n=0;
  (x.punti||[]).forEach(p=>{ if(+p[0]>GPS.ultimo) GPS.ultimo=+p[0]; if(FC.reg===r){ fcFix(r, p); if(gpsPunto(r.gps, p, r.disc)) n++; } });
  if(n) fcSalvaBozza(false); }
function gpsFerma(){ clearInterval(GPS.timer); GPS.timer=null;
  if(GPS.watch!=null && navigator.geolocation){ try{ navigator.geolocation.clearWatch(GPS.watch); }catch(e){} }
  GPS.watch=null; GPS.acc=null; GPS.ricevuti=0; }
/* Douglas-Peucker sui metri (proiezione locale): al massimo «max» punti */
function gpsSemplifica(pts, max){
  if(pts.length<=max) return pts.slice();
  const lat0=pts[0][1], kx=Math.cos(gpsRad(lat0))*111320, ky=110540;
  const xy=pts.map(p=>[p[2]*kx, p[1]*ky]);
  const dpl=(p, a, b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], l=dx*dx+dy*dy; if(!l) return Math.hypot(p[0]-a[0], p[1]-a[1]);
    let u=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l; u=Math.max(0, Math.min(1, u)); return Math.hypot(p[0]-a[0]-u*dx, p[1]-a[1]-u*dy); };
  let toll=3, tieni=null;
  for(let giro=0; giro<30; giro++){
    tieni=new Uint8Array(pts.length); tieni[0]=tieni[pts.length-1]=1;
    const pila=[[0, pts.length-1]];
    while(pila.length){ const [a, b]=pila.pop(); let m=0, im=-1;
      for(let i=a+1;i<b;i++){ const d=dpl(xy[i], xy[a], xy[b]); if(d>m){ m=d; im=i; } }
      if(im>=0 && m>toll){ tieni[im]=1; pila.push([a, im], [im, b]); } }
    if(tieni.reduce((s,x)=>s+x, 0)<=max) break; toll*=1.6; }
  return pts.filter((p,i)=>tieni[i]); }
/* i MIGLIORI TEMPI dentro la seduta (leghe della corsa, 05/12/2026): per 5 km, 10 km, mezza e maratona il tratto più veloce
   lungo esattamente quella distanza, ovunque cominci (come i «best effort» degli orologi). Sui punti tenuti della traccia:
   distanza cumulata, per ogni punto d'arrivo il punto di partenza interpolato a d metri prima. [[metri, secondi]…]; si
   calcola dal grezzo come gli altri valori, non si salva. Stessa funzione sul PC (sgMigliori, 06c-sedute-grezze.js). */
const GPS_MIGLIORI=[5000, 10000, 21097.5, 42195];
function gpsMigliori(pts){
  const out=[]; if(!pts || pts.length<2) return out;
  const cum=[0]; for(let i=1;i<pts.length;i++) cum.push(cum[i-1]+gpsDist(pts[i-1][1], pts[i-1][2], pts[i][1], pts[i][2]));
  const tot=cum[cum.length-1];
  GPS_MIGLIORI.forEach(d=>{ if(tot<d) return; let i=0, best=Infinity;
    for(let j=1;j<pts.length;j++){ if(cum[j]<d) continue; const s=cum[j]-d;
      while(i+1<j && cum[i+1]<=s) i++;
      const seg=cum[i+1]-cum[i], ts=pts[i][0]+(seg>0? (pts[i+1][0]-pts[i][0])*(s-cum[i])/seg : 0), t=(pts[j][0]-ts)/1000;
      if(t<best) best=t; }
    if(isFinite(best) && best>0) out.push([d, Math.round(best)]); });
  return out; }
/* quello che va nella seduta (e al PC): distanza km, salita e discesa m, tempo in movimento s, parziali s, percorso */
function gpsRiassunto(tr, inizio){
  const o={distanza:Math.round(tr.dist/10)/100, quota:Math.round(tr.salita), discesa:Math.round(tr.discesa), tempoMov:Math.round(tr.mov)};
  const km=[]; let prima=+inizio||((tr.pts[0]||[])[0]||0); tr.km.forEach(t=>{ km.push(Math.max(1, Math.round((t-prima)/1000))); prima=t; });
  if(km.length) o.parziali=km;
  const mg=gpsMigliori(tr.pts); if(mg.length) o.migliori=mg;
  if(tr.pts.length>1) o.percorso=gpsSemplifica(tr.pts, GPS_PUNTI_PC).map(p=>[Math.round(p[1]*1e5)/1e5, Math.round(p[2]*1e5)/1e5, p[3]==null? null : Math.round(p[3])]);
  return o; }
function gpsStatoTesto(){
  const e=$('fc-gps-st'); if(!e) return;
  const r=FC.reg; let a='';
  if(!r) a=FC.chiudi? '' : tt('il GPS si accende con «Avvia»');
  else if(GPS.stato==='negato' || GPS.concesso===false) a=tt('senza il permesso della posizione: niente percorso');
  else if(GPS.acceso===false) a=tt('Posizione del telefono spenta: accendila');
  else if(GPS.acc==null) a=tt('cerco il segnale GPS…');
  else a=(GPS.acc<=GPS_PREC? tt('GPS ok') : tt('segnale debole'))+' · ±'+Math.round(GPS.acc)+' m'+(r.gps && r.gps.baro? ' · '+tt('barometro') : '');
  e.textContent=a; }
function fcRenderGps(){
  const box=$('fc-gps'); if(!box) return;
  const r=FC.reg, c=FC.chiudi, sel=!r && !c && fcVarDi(fcDiscCorrente())[2];
  const negato=r && !r.gps && fcVarDi(r.disc||'')[2] && GPS.stato==='negato';
  if(!((r && r.gps) || (c && c.percorso) || (c && c.distanza!=null) || sel || negato)){ box.innerHTML=''; return; }
  box.innerHTML='<div class="box fc-perc"><div class="pick-title">'+ico('posizione')+'<span>'+esc(tt('Percorso'))+'</span><small id="fc-gps-st"></small></div>'+
    '<div id="fc-mappa"></div><div id="fc-prof"></div><div id="fc-km"></div></div>';
  if(negato) $('fc-gps-st').textContent=tt('senza il permesso della posizione: niente percorso');
  gpsDisegna(); gpsStatoTesto(); }
/* — MAPPA sotto il percorso (27/11/2026, Marco: «sì, aggiungi la mappa»): le tessere di OpenStreetMap
     (tile.openstreetmap.org, © collaboratori di OpenStreetMap, dati ODbL; regole d'uso: attribuzione visibile e poco
     traffico) disegnate DENTRO lo stesso SVG del percorso, nella proiezione delle tessere (Web Mercator), allo zoom più
     grande che fa stare tutto il percorso nel riquadro; tessere dello zoom dopo a mezza misura, così sullo schermo del
     telefono restano nitide. Nessuna libreria. Da internet si scaricano solo le tessere della zona guardata (a
     OpenStreetMap non va il percorso né niente di personale); senza internet resta il percorso su fondo chiaro. Colori
     della mappa ammorbiditi verso la carta dell'app (filtro CSS su .fc-tess). Durante la registrazione le tessere si
     rifanno solo quando cambia la vista (data-v), il resto a ogni giro. — */
const MAPPA_URL='https://tile.openstreetmap.org/';
function mapX(lon, z){ return (lon+180)/360*256*Math.pow(2, z); }
function mapY(lat, z){ const r=Math.max(-85, Math.min(85, lat))*Math.PI/180; return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256*Math.pow(2, z); }
/* la vista per un riquadro W×H col margine P: zoom (fino a 17) e angolo in alto a sinistra in pixel del mondo */
function mapVista(pts, W, H, P){
  const la=pts.map(p=>p[0]), lo=pts.map(p=>p[1]), a0=Math.min(...la), a1=Math.max(...la), o0=Math.min(...lo), o1=Math.max(...lo);
  let z=17;
  for(; z>2; z--) if(mapX(o1, z)-mapX(o0, z)<=W-2*P && mapY(a0, z)-mapY(a1, z)<=H-2*P) break;
  const cx=(mapX(o0, z)+mapX(o1, z))/2, cy=(mapY(a0, z)+mapY(a1, z))/2;
  return {z:z, ox:cx-W/2, oy:cy-H/2, W:W, H:H}; }
/* le tessere che coprono la vista (zoom +1 a mezza misura) come <image> dell'SVG */
function mapTessere(v){
  const zz=Math.min(19, v.z+1), n=Math.pow(2, zz), ox=v.ox*2, oy=v.oy*2;
  let h='';
  for(let ty=Math.max(0, Math.floor(oy/256)); ty<=Math.min(n-1, Math.floor((oy+v.H*2)/256)); ty++)
    for(let tx=Math.floor(ox/256); tx<=Math.floor((ox+v.W*2)/256); tx++)
      h+='<image href="'+MAPPA_URL+zz+'/'+(((tx%n)+n)%n)+'/'+ty+'.png" x="'+((tx*256-ox)/2).toFixed(1)+'" y="'+((ty*256-oy)/2).toFixed(1)+'" width="128" height="128" preserveAspectRatio="none"/>';
  return h; }
/* metri per unità della vista a quella latitudine e scala tonda (20 m … 50 km, al massimo un terzo del riquadro) */
function mapScala(v, lat){ const mpp=156543.03392*Math.cos(lat*Math.PI/180)/Math.pow(2, v.z);
  const bar=[20,50,100,200,500,1000,2000,5000,10000,20000,50000].filter(x=>x/mpp<=v.W/3).pop()||20; return {bar:bar, px:bar/mpp}; }
/* percorso sulla mappa: strada, partenza (verde) e punto d'arrivo, scala, attribuzione; profilo della quota; parziali */
function gpsDisegna(){
  const m=$('fc-mappa'); if(!m) return;
  const r=FC.reg, c=FC.chiudi;
  const pts=(r && r.gps)? r.gps.pts.map(p=>[p[1], p[2], p[3]]) : (c && c.percorso)? c.percorso : [];
  const disc=r? r.disc : c? c.disc : fcDiscCorrente();
  if(!pts.length){ m.innerHTML='<div class="fc-mappa-vuota">'+ico('posizione')+'<span>'+esc(tt(r? 'Il percorso compare qui appena il GPS trova il segnale.' : 'Qui vedrai il percorso sulla mappa, la distanza, il dislivello e il passo.'))+'</span></div>';
    const p=$('fc-prof'); if(p) p.innerHTML=''; const k=$('fc-km'); if(k) k.innerHTML=''; return; }
  const W=320, H=200, P=16, v=mapVista(pts, W, H, P);
  const X=i=>(mapX(pts[i][1], v.z)-v.ox).toFixed(1), Y=i=>(mapY(pts[i][0], v.z)-v.oy).toFixed(1);
  const d=pts.map((p,i)=>(i? 'L' : 'M')+X(i)+' '+Y(i)).join('');
  const sc=mapScala(v, pts[0][0]);
  const traccia=(pts.length>1? '<path class="fc-strada-o" d="'+d+'"/><path class="fc-strada" d="'+d+'"/><circle class="fc-via" cx="'+X(0)+'" cy="'+Y(0)+'" r="5"/>' : '')+
    '<circle class="fc-qui'+(r? ' viva' : '')+'" cx="'+X(pts.length-1)+'" cy="'+Y(pts.length-1)+'" r="5.5"/>'+
    '<rect class="fc-scala-f" x="'+(W-P-sc.px-4).toFixed(1)+'" y="'+(H-27)+'" width="'+(sc.px+8).toFixed(1)+'" height="21" rx="4"/>'+
    '<path class="fc-scala" d="M'+(W-P-sc.px).toFixed(1)+' '+(H-10)+'h'+sc.px.toFixed(1)+'"/><text class="fc-scala-t" x="'+(W-P).toFixed(1)+'" y="'+(H-14)+'" text-anchor="end">'+(sc.bar>=1000? (sc.bar/1000)+' km' : sc.bar+' m')+'</text>';
  const chiave=v.z+'|'+Math.round(v.ox)+'|'+Math.round(v.oy), svg=m.querySelector('svg.fc-svg');
  if(svg && svg.getAttribute('data-v')===chiave){ const g=svg.querySelector('.fc-trac'); if(g) g.innerHTML=traccia; }
  else m.innerHTML='<svg class="fc-svg" data-v="'+chiave+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tt('Percorso'))+'">'+
    '<rect class="fc-mappa-f" x="0" y="0" width="'+W+'" height="'+H+'"/><g class="fc-tess">'+mapTessere(v)+'</g><g class="fc-trac">'+traccia+'</g>'+
    '<text class="fc-attr" x="5" y="'+(H-5)+'">'+esc(tt('© collaboratori di OpenStreetMap'))+'</text></svg>';
  /* profilo della quota sulla distanza */
  const pr=$('fc-prof');
  if(pr){ const hs=pts.map(p=>p[2]), ok=(pts.length>1)? hs.filter(v=>v!=null) : [];
    if(ok.length>2 && Math.max(...ok)-Math.min(...ok)>=2){
      const dist=[0]; for(let i=1;i<pts.length;i++) dist.push(dist[i-1]+gpsDist(pts[i-1][0], pts[i-1][1], pts[i][0], pts[i][1]));
      const PW=320, PH=64, h0=Math.min(...ok), h1=Math.max(...ok), tot=dist[dist.length-1]||1;
      const px=i=>(dist[i]/tot*PW).toFixed(1), py=v=>(PH-4-(v-h0)/(h1-h0)*(PH-14)).toFixed(1);
      const linea=pts.map((p,i)=>p[2]==null? '' : (i? 'L' : 'M')+px(i)+' '+py(p[2])).join('').replace(/^L/, 'M');
      pr.innerHTML='<div class="fc-prof-t"><span>'+esc(tt('Quota'))+'</span><span>'+Math.round(h0)+'–'+Math.round(h1)+' m</span></div>'+
        '<svg class="fc-svg fc-prof-svg" viewBox="0 0 '+PW+' '+PH+'" preserveAspectRatio="none"><path class="fc-prof-a" d="'+linea+'L'+PW+' '+PH+'L0 '+PH+'Z"/><path class="fc-prof-l" d="'+linea+'"/></svg>'; }
    else pr.innerHTML=''; }
  /* parziali al chilometro, col passo (o la velocità) di ciascuno */
  const kb=$('fc-km');
  if(kb){ const tr=r && r.gps, km=tr? (()=>{ const o=[]; let p0=r.inizio; tr.km.forEach(t=>{ o.push(Math.round((t-p0)/1000)); p0=t; }); return o; })() : (c && c.parziali) || [];
    kb.innerHTML=km.length? '<div class="fc-km">'+km.map((s,i)=>'<div class="bil-row"><span class="bil-g"><b>'+(i+1)+' km</b></span><span>'+esc(fcDur(s))+'</span><span class="fc-km-r">'+fcFmtRitmo(disc, 1000, s)+'</span></div>').join('')+'</div>' : ''; } }
/* ── PAGINA CARDIO come un giorno della scheda (27/11/2026, Marco: «unifica visivamente la sezione cardio alla
      sezione palestra»): la FASCIA SCURA in alto (seconda riga della barra, come la zona della seduta coi pesi)
      tiene battito, tempo, «Avvia», «Fine», «annulla registrazione» e, a fine registrazione, la fatica (RPE 1–10)
      con «Salva la seduta»; sotto, le linguette «Attività | Le tue sedute»; l'attività è una SCHEDA A RIQUADRI
      come gli esercizi: disciplina, le SOLE sottocategorie di quella disciplina, tempo, battito, FC media, picco
      e, all'aperto, distanza, passo o velocità, dislivello e tempo in movimento; sotto, il percorso. ── */
function fcRitmo(disc){ return (disc==='Bici' || disc==='Sci di fondo' || disc==='Altro')? 'velocita' : (disc==='Nuoto' || disc==='Vogatore')? 'passo100' : 'passo'; }
function fcFmtRitmo(disc, m, sec){   /* m metri in sec secondi → «5:32 /km», «24,6 km/h», «2:05 /100 m» */
  if(!(m>0 && sec>0)) return '—';
  const r=fcRitmo(disc);
  if(r==='velocita') return String((m/sec*3.6).toFixed(1)).replace('.', LANGP==='en'? '.' : ',')+'<small> km/h</small>';
  const s=Math.round(sec/(m/(r==='passo100'? 100 : 1000)));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'<small> '+(r==='passo100'? '/100 m' : '/km')+'</small>'; }
function fcFmtKm(m){ return m==null? '—' : String((m/1000).toFixed(2)).replace('.', LANGP==='en'? '.' : ',')+'<small> km</small>'; }
function fcRitmoLab(disc){ return tt(fcRitmo(disc)==='velocita'? 'Velocità' : 'Passo'); }
/* i riquadri della scheda dell'attività: si aggiornano da soli ogni secondo */
function fcAggiornaTempo(){
  const r=FC.reg; if(!r) return;
  const sec=(Date.now()-r.inizio)/1000, t=fcDur(sec);
  ['fc-t','fc-t2'].forEach(id=>{ const e=$(id); if(e) e.textContent=t; });
  const m=fcMediaReg(r), md=$('fc-m'), pk=$('fc-p'); if(md) md.textContent=m||'—'; if(pk) pk.textContent=r.picco||'—';
  fcAggiornaGps(); }
function fcAggiornaGps(){
  const r=FC.reg, c=FC.chiudi, tr=r && r.gps; if(!tr && !(c && c.distanza!=null)) return;
  const disc=r? r.disc : c.disc, dist=tr? tr.dist : c.distanza*1000, mov=tr? tr.mov : c.tempoMov, sal=tr? tr.salita : c.quota;
  const set=(id,h)=>{ const e=$(id); if(e) e.innerHTML=h; };
  set('fc-d', fcFmtKm(dist)); set('fc-v', fcFmtRitmo(disc, dist, mov)); set('fc-q', sal!=null? Math.round(sal)+'<small> m</small>' : '—');
  set('fc-mv', mov? esc(fcDur(mov)) : '—');
  if(tr) gpsStatoTesto(); }
function fcTicReg(on){ clearInterval(FC.tReg); FC.tReg=(on && FC.reg)? setInterval(()=>{ if(!FC.reg){ fcTicReg(false); return; } fcAggiornaTempo(); }, 1000) : null; sedTimer(); }
/* ── ANDATURE DI CORSA (C20, 02/12/2026; valori da confermare con Marco). Il coach scrive sul PC una gara o un test di Cooper
      (Cardio › Forma e andature) e, se accende le andature in Profilo › Modifica parametri, la prova più recente arriva con la
      scheda in SCHEDA.corpo.andature = {data, tipo:'gara'|'cooper', m, sec}. Qui si calcolano VDOT (Daniels e Gilbert), VO2max
      (Cooper per il test di Cooper) e le andature con le STESSE formule del PC (src/app/06i-forma-cardio.js: cfVdot, cfCooper,
      cfAndature; le prove controllano che diano gli stessi numeri). Niente si salva. Il riquadro si vede nella pagina Cardio
      quando la disciplina è la corsa. ── */
const AND_TIPI=['gara','cooper'];
const AND_LISTA=[{k:'E', n:'Facile', f:[0.74, 0.59]}, {k:'M', n:'Maratona'}, {k:'T', n:'Soglia', f:0.88}, {k:'I', n:'Intervalli', f:0.975}, {k:'R', n:'Ripetute', f:1.05}];
function andVO2(v){ return -4.60+0.182258*v+0.000104*v*v; }
function andPct(tm){ return 0.8+0.1894393*Math.exp(-0.012778*tm)+0.2989558*Math.exp(-0.1932605*tm); }
function andVdot(m, sec){ m=+m; sec=+sec; if(!(m>0 && sec>0)) return null;
  const tm=sec/60; if(tm<3.5 || tm>300) return null;
  const v=andVO2(m/tm)/andPct(tm); return (v>=15 && v<=90)? v : null; }
function andCooper(m){ m=+m; return (m>=1000 && m<=5000)? (m-504.9)/44.73 : null; }
function andVel(o){ return (-0.182258+Math.sqrt(0.182258*0.182258+4*0.000104*(4.60+o)))/(2*0.000104); }
function andPassoSec(v){ return v>0? 1000/v*60 : null; }
function andPrevisione(V, m){ if(!(V>0) || !(m>0)) return null;
  let lo=m/1000, hi=m/20;
  for(let i=0;i<70;i++){ const mid=(lo+hi)/2, x=andVO2(m/mid)/andPct(mid); if(x>V) lo=mid; else hi=mid; }
  return (lo+hi)/2*60; }
function andAndature(V){ const out={};
  AND_LISTA.forEach(a=>{ if(a.k==='M') out.M=andPrevisione(V, 42195)/42.195;
    else if(Array.isArray(a.f)) out[a.k]=a.f.map(f=>andPassoSec(andVel(f*V)));
    else out[a.k]=andPassoSec(andVel(a.f*V)); });
  return out; }
/* la prova arrivata col PC, controllata; null se non c'è o non va */
function andProva(){ const x=((SCHEDA && SCHEDA.corpo)||{}).andature;
  if(!x || typeof x!=='object' || !AND_TIPI.includes(x.tipo) || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.data||''))) return null;
  const m=Math.round(+x.m), sec=x.tipo==='cooper'? 720 : Math.round(+x.sec);
  if(x.tipo==='cooper'? andCooper(m)==null : (m<1500 || m>42200)) return null;
  const V=andVdot(m, sec); if(V==null) return null;
  return {data:String(x.data), tipo:x.tipo, m:m, sec:sec, vdot:V, vo2max:x.tipo==='cooper'? andCooper(m) : V, andature:andAndature(V)}; }
const andPasso=sec=>{ if(sec==null || !isFinite(sec)) return '—'; const t=Math.round(sec); return Math.floor(t/60)+':'+String(t%60).padStart(2,'0'); };
function andHtml(){
  const p=andProva(); if(!p) return '';
  const a=p.andature, val=k=>Array.isArray(a[k])? andPasso(a[k][0])+'–'+andPasso(a[k][1]) : andPasso(a[k]);
  const da=p.tipo==='cooper'? tt('test di Cooper')+' '+p.m+' m' : tt('gara')+' '+nfP(p.m/1000, p.m%1000? 2 : 0)+' km '+tt('in')+' '+fcDur(p.sec);
  return '<div class="box"><div class="pick-title"><svg class="ic"><use href="#i-timer"/></svg><span>'+esc(tt('Le tue andature'))+'</span><small>/km</small>'+infoBtn('cardio-forma')+'</div>'+
    '<div class="sal-kc-leg">'+AND_LISTA.map(d=>'<span>'+esc(tt(d.n))+' <small>('+d.k+')</small></span><b>'+esc(val(d.k))+'</b>').join('')+'</div>'+
    '<div class="sal-kc-nota">'+esc(tt('Dalla prova del'))+' '+esc(giornoBreve(p.data))+': '+esc(da)+' · '+esc(tt('VO2max stimato'))+' '+nfP(p.vo2max, 1)+'</div></div>'; }
function fcRenderAndature(){ const box=$('fc-and'); if(!box) return;
  box.innerHTML=(fcDiscCorrente()==='Corsa' && vistaOn('andature'))? andHtml() : ''; }
function fcRenderReg(soloTempo){
  if(soloTempo){ fcAggiornaTempo(); return; }
  const box=$('fc-reg'); if(!box) return;
  box.innerHTML='';   /* i comandi e gli avvisi stanno nella fascia scura in alto (fcZonaRender) */ }
function fcRenderCard(){
  const box=$('fc-card'); if(!box) return;
  const disc=fcDiscCorrente(), d=fcDiscOgg(disc), r=FC.reg, c=FC.chiudi;
  const v=r? [r.variante||'', r.tipo, r.gps? 1 : 0] : c? [c.variante||'', c.tipo, c.distanza!=null? 1 : 0] : fcVarDi(disc);
  const gps=!!v[2], scegli=!r && !c && d.v.length>1;
  const riq=(lab, id, val, cls)=>'<div class="fld'+(cls? ' '+cls : '')+'"><label>'+esc(lab)+'</label><b id="'+id+'">'+(val||'—')+'</b></div>';
  let h='<div class="ex-hd"><span class="ex-nm">'+(r? '<i class="fc-rec"></i> ' : '')+esc(tt(d.n))+'</span>'+
    (gps? '<span class="ex-tag fc-tag-gps">'+ico('posizione','p')+'GPS</span>' : '')+'</div>';
  if(v[0] && v[0]!==d.n) h+='<div class="ex-sub">'+esc(tt(v[0]))+(r? ' · '+esc(tt('registrazione in corso')) : c? ' · '+esc(tt('da salvare')) : '')+'</div>';
  if(scegli) h+='<div class="fc-sporti" id="fc-var">'+d.v.map((x,k)=>'<button type="button" class="mini'+(x[0]===v[0]? ' on' : '')+'" data-fcvar="'+k+'">'+
    (x[2]? ico('posizione','p') : '')+esc(tt(x[0]))+'</button>').join('')+'</div>';
  const tempo=r? fcDur((Date.now()-r.inizio)/1000) : c? fcDur(c.durataSec) : '0:00';
  h+='<div class="fc-riq">'+riq(tt('Tempo'), 'fc-t2', esc(tempo))+riq(tt('Battito'), 'fc-bpm', '', 'fc-fld-bpm')+
    riq(tt('FC media'), 'fc-m', c? (c.fcMedia||'') : '')+riq(tt('Picco'), 'fc-p', c? (c.fcPicco||'') : '')+
    (gps? riq(tt('Distanza'), 'fc-d')+riq(fcRitmoLab(disc), 'fc-v')+riq(tt('Dislivello +'), 'fc-q')+riq(tt('In movimento'), 'fc-mv') : '')+'</div>'+
    '<div class="fc-zona" id="fc-zona"></div><div class="fc-zone" id="fc-zone"></div><div id="fc-conn"></div>';
  if(!r && !c && window.tmsBLE && !FC.id) h+='<div class="fine" style="margin:6px 0 0">'+tt('Senza fascia registro solo il tempo.')+'</div>';
  box.innerHTML=h;
  box.classList.toggle('fc-in-reg', !!r);
  box.querySelectorAll('[data-fcvar]').forEach(b=>{ b.onclick=()=>{ fcVarScegli(d.n, +b.getAttribute('data-fcvar')); renderFc(); }; });
  fcMostraBattito(); fcAggiornaGps(); }
/* la fascia scura in alto sulla pagina Cardio (come la zona della seduta coi pesi) */
function fcZonaRender(z){
  const r=FC.reg, c=FC.chiudi, disc=fcDiscCorrente(), v=r? [r.variante] : c? [c.variante] : fcVarDi(disc);
  const cosa=tt(disc)+(v[0] && v[0]!==disc? ' · '+tt(v[0]) : '');
  let h=sedBattitoHtml();
  if(r){
    const libera=!FC.annulla;
    h+='<div class="sed-tempo"><b id="fc-t">'+esc(fcDur((Date.now()-r.inizio)/1000))+'</b><span>'+esc(cosa)+' · '+esc(tt('in corso'))+'</span>'+
      (libera? '<button type="button" class="sed-link" id="fc-annulla-s">'+esc(tt('annulla registrazione'))+'</button>' : '')+'</div>';
    if(libera) h+='<button type="button" class="sed-btn" id="fc-fine">'+esc(tt('Fine'))+'</button>';
    else h+='<div class="sed-riga"><p>'+esc(tt('Annullo la registrazione? Non si salva niente.'))+'</p>'+
      '<button type="button" class="sed-btn" id="fc-annulla-si">'+esc(tt('Sì, annulla la registrazione'))+'</button><button type="button" class="sed-btn" id="fc-annulla-no">'+esc(tt('No, continua'))+'</button></div>';
  } else if(c){
    const kmCampo=fcChiediKm(c)? '<div class="sed-km"><label for="fc-km">'+esc(tt('Distanza dal display'))+'</label><input id="fc-km" type="number" inputmode="decimal" min="0" step="0.001" placeholder="–" value="'+esc(FC.km||'')+'"><span>'+esc(FC_KM_METRI.includes(fcDiscDi(c))? tt('km o metri') : 'km')+'</span></div>' : '';
    h+='<div class="sed-tempo"><b>'+esc(fcDur(c.durataSec))+'</b><span>'+esc(cosa)+' · '+esc(tt('finita'))+'</span></div>';
    h+=FC.scarta? '<div class="sed-riga"><p>'+esc(tt('Buttare via questa registrazione?'))+'</p><button type="button" class="sed-btn" id="fc-scarta-si">'+esc(tt('Sì, butta via'))+'</button><button type="button" class="sed-btn" id="fc-scarta-no">'+esc(tt('No'))+'</button></div>'
      : '<div class="sed-riga"><p>'+esc(tt('Durata'))+' <b>'+esc(fcDur(c.durataSec))+'</b> · '+esc(tt('Fatica (RPE)'))+'</p>'+
        '<div class="sed-rpe">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button type="button" data-fcrpe="'+n+'"'+(FC.rpe===n? ' class="on"' : '')+'>'+n+'</button>').join('')+'</div>'+kmCampo+
        '<button type="button" class="sed-btn ok" id="fc-salva">'+esc(tt('Salva la seduta'))+'</button><button type="button" class="sed-btn" id="fc-scarta">'+esc(tt('Butta via'))+'</button></div>';
  } else if(SED.s){
    h+='<div class="sed-riga"><p>'+esc(tt('C’è una seduta coi pesi aperta: chiudila per registrare il cardio.'))+'</p></div>';
  } else {
    h+='<div class="sed-tempo"><b>–</b><span>'+esc(cosa)+'</span></div><button type="button" class="sed-btn ok" id="fc-avvia"'+(FC.avvio? ' disabled' : '')+'>'+esc(tt('Avvia'))+'</button>';
  }
  z.innerHTML=h;
  const on=(id,f)=>{ const b=$(id); if(b) b.onclick=f; };
  on('sed-fc', ()=>{ if(!FC.id && !(SEMPRE.st && SEMPRE.st.collegato)) fcCollegaDa(); });
  on('fc-avvia', ()=>{ fcRegistra(); });
  on('fc-fine', ()=>{ fcFine(); });
  on('fc-annulla-s', ()=>{ FC.annulla=true; sedZona(); });
  on('fc-annulla-si', ()=>{ fcAnnullaReg(); });
  on('fc-annulla-no', ()=>{ FC.annulla=false; sedZona(); });
  on('fc-salva', ()=>{ fcSalvaSeduta(); });
  on('fc-scarta', ()=>{ FC.scarta=true; sedZona(); });
  on('fc-scarta-si', ()=>{ fcScartaSeduta(); });
  on('fc-scarta-no', ()=>{ FC.scarta=false; sedZona(); });
  z.querySelectorAll('[data-fcrpe]').forEach(b=>{ b.onclick=()=>{ const n=+b.getAttribute('data-fcrpe'); FC.rpe=(FC.rpe===n)? null : n; sedZona(); }; });
  const kmIn=$('fc-km'); if(kmIn) kmIn.oninput=()=>{ FC.km=kmIn.value; }; }
/* linguette «Attività | Le tue sedute» */
function fcFasi(l){ if(l) FC.lato=l; const s=(FC.lato==='s');
  const a=$('fc-att'), b=$('fc-sed'); if(a) a.hidden=s; if(b) b.hidden=!s;
  document.querySelectorAll('#fc-fasi [data-ff]').forEach(x=>{ x.classList.toggle('on', x.dataset.ff===(s? 's' : 'a')); }); }
/* ── ALLENAMENTO (27/11/2026, Marco: «la sezione cardio sta dentro allenamento: aperto allenamento si può scegliere
      palestra o gli sport del cardio»): due linguette, Palestra (i giorni della scheda) e Cardio (gli sport del tab
      Cardio del TMS più «Altro»). Toccando uno sport si apre la pagina Cardio con quello sport scelto: lì si avvia la
      registrazione. Con una registrazione cardio in corso si parte dalla linguetta Cardio. ── */
let HOME_LATO='';
function homeLato(l){ HOME_LATO=l; const c=(l==='c');
  const hp=$('home-p'), hc=$('home-c'); if(hp) hp.hidden=c; if(hc) hc.hidden=!c;
  document.querySelectorAll('#home-fasi [data-hf]').forEach(b=>{ b.classList.toggle('on', b.dataset.hf===l); }); }
/* Allenamento › Cardio: le DISCIPLINE (come i giorni della Palestra), con le sedute della settimana o le sottocategorie */
function homeSport(){
  notifAggiorna();
  const box=$('home-sport'); if(!box) return;
  const sett=lunediDi(dataLoc(new Date()));
  box.innerHTML=FC_DISC.map(d=>{ const n=SEDUTE_FC.filter(z=>fcDiscDi(z)===d.n && lunediDi(z.data)===sett).length;
    const meta=(FC.reg && FC.reg.disc===d.n)? tt('registrazione in corso') : n? n+' '+(n===1? tt('seduta questa settimana') : tt('sedute questa settimana'))
      : (d.v.length>1? d.v.map(x=>tt(x[0])).join(' · ') : '');
    const gps=d.v.some(x=>x[2]);
    return '<button type="button" class="day-card" data-fcvai="'+esc(d.n)+'"><span class="day-l"><span class="day-name">'+esc(tt(d.n))+'</span>'+
      (meta? '<span class="day-meta">'+esc(meta)+'</span>' : '')+'</span><span class="day-r">'+(gps? '<span class="fc-gps-seg" title="GPS">'+ico('posizione','p')+'</span>' : '')+'<span class="chev">'+ico('avanti')+'</span></span></button>'; }).join('');
  box.querySelectorAll('[data-fcvai]').forEach(b=>{ b.onclick=()=>{ if(allenBloccato({disc:b.getAttribute('data-fcvai')})) return; if(!FC.reg && !FC.chiudi){ FC.disc=b.getAttribute('data-fcvai'); try{ localStorage.setItem('tms-fc-disc', FC.disc); }catch(e){} } FC.lato='a'; fcApri(); }; });
  homeLato(HOME_LATO || (FC.reg? 'c' : 'p')); }
function fcAggiornaMenu(){
  try{ homeSport(); }catch(e){}
  const mb=$('meta-fc');
  if(mb){ const sett=lunediDi(dataLoc(new Date())), n=SEDUTE_FC.filter(s=>lunediDi(s.data)===sett).length;
    mb.textContent=FC.reg? tt('registrazione in corso') : (FC.id && FC.bpm)? FC.bpm+' bpm · '+tt('collegata')
      : n? n+' '+(n===1? tt('seduta questa settimana') : tt('sedute questa settimana')) : tt('scegli lo sport e registra'); }
  fcChip(); }
/* il battito nella barra in alto, su tutte le schermate (tocca → pagina Cardio) */
function fcChip(){
  const c=$('fc-chip'); if(!c) return;
  const z=$('sed-zona');
  c.hidden=!(FC.id || FC.reg) || !!(z && !z.hidden);
  const v=$('fc-chip-v'); if(v) v.textContent=(FC.id && FC.bpm)? String(FC.bpm) : '—';
  c.classList.toggle('rec', !!FC.reg); }
/* solo il riquadro del battito della zona della seduta (arriva ogni secondo: il resto non si ridisegna) */
function sedZonaFc(){
  const z=$('sed-zona'), b=$('sed-fc'); if(!z || z.hidden || !b) return;
  const t=document.createElement('div'); t.innerHTML=sedBattitoHtml(); const n=t.firstChild; if(!n) return;
  b.replaceWith(n); n.onclick=()=>{ if(!FC.id && !(SEMPRE.st && SEMPRE.st.collegato)) fcCollegaDa(); }; }
function fcApri(){ if(!SCHEDA) return; navEntra(); mostra('fc'); renderFc(); if(window.tmsBLE && fcIdNoto() && !FC.id) fcAvvia(); }
function renderFc(){
  fcAggiornaMenu();
  const chi=$('fc-chi'); if(!chi) return;
  const m=fcMaxScheda(), nome=((SCHEDA&&SCHEDA.profilo)||{}).nome||'';
  chi.innerHTML=tt('Battito di')+' <b>'+esc(nome)+'</b>'+(m? ' · '+tt('FC max')+' '+m.v+' bpm '+(m.da==='profilo'? tt('(dal Profilo)') : tt('(stimata dall’età)'))
    : '<span class="bil-avv">'+tt('La scheda non porta né la FC max né l’età: vedi il battito, ma non le zone.')+'</span>');
  fcRenderCard(); fcRenderAndature();
  fcStato(FC.stato, undefined);
  fcRenderReg(); fcRenderGps(); fcFasi(); sedZona();
  const lista=$('fc-lista');
  if(lista){
    const ord=SEDUTE_FC.slice().sort((a,b)=>(b.data+b.ora).localeCompare(a.data+a.ora));
    lista.innerHTML=ord.length? ord.slice(0,20).map(s=> FC.togli===s.id?
        '<div class="bil-row"><span class="bil-g">'+tt('Togli la seduta di')+' '+esc(giornoBreve(s.data))+' '+esc(String(s.ora||'').slice(0,5))+'?</span>'+
        '<button type="button" class="mini del" data-fcok="'+esc(s.id)+'">'+tt('Togli')+'</button><button type="button" class="mini" data-fcno="1">'+tt('No')+'</button></div>'
      : '<div class="bil-row"><span class="bil-g">'+esc(giornoBreve(s.data))+' '+esc(String(s.ora||'').slice(0,5))+' · <b>'+esc(tt(fcDiscDi(s)))+'</b>'+(s.variante && s.variante!==fcDiscDi(s)? ' '+esc(tt(s.variante)) : '')+' · '+(+s.durata||0)+' min'+
        (s.distanza? ' · '+String(s.distanza).replace('.', LANGP==='en'? '.' : ',')+' km'+(s.quota? ' · +'+s.quota+' m' : '') : '')+
        (s.fcMedia? ' · '+tt('FC media')+' '+s.fcMedia+(s.fcPicco? ' · '+tt('picco')+' '+s.fcPicco : '') : '')+colSegnoPesata(s)+'</span>'+
        '<button type="button" class="mini del solo" data-fcx="'+esc(s.id)+'" title="'+esc(tt('Togli questa seduta'))+'" aria-label="'+esc(tt('Togli questa seduta'))+'">'+ico('cestino')+'</button></div>').join('')
      : '<div class="fine" style="margin:4px 0">'+tt('Ancora nessuna seduta registrata.')+'</div>';
    lista.querySelectorAll('[data-fcx]').forEach(b=>{ b.onclick=()=>{ FC.togli=b.getAttribute('data-fcx'); renderFc(); }; });
    lista.querySelectorAll('[data-fcno]').forEach(b=>{ b.onclick=()=>{ FC.togli=''; renderFc(); }; });
    lista.querySelectorAll('[data-fcok]').forEach(b=>{ b.onclick=async()=>{ const id=b.getAttribute('data-fcok');
      SEDUTE_FC=SEDUTE_FC.filter(s=>s.id!==id); FC.togli=''; await fcSalva(); await fcScriviKv(fcGrezzoKey(id), null); renderFc(); }; }); }
  const dim=$('fc-dimentica'); if(dim) dim.hidden=!(fcIdNoto() && !FC.reg);
}
/* ── SEDUTA IN CORSO (richiesta di Marco, 26/11/2026: «quando vado sulla scheda automaticamente fa partire una
      sessione che devo chiudere, e durante la sessione in una zona dedicata mostra costantemente il battito»).
      Aprire un giorno della scheda CHIEDE se iniziare la seduta (27/11/2026, Marco: «chiedi la conferma di avvio,
      posso aprire la scheda anche solo per controllarla»): «Inizia» la avvia e ne salva l'inizio (IndexedDB, per
      profilo: resiste a un'app chiusa); «Solo guardare» lascia consultare la scheda, con «Inizia la seduta» sempre
      a portata nella zona, e per quel giorno di calendario non lo richiede più. Uscire e rientrare non fa ripartire
      una seduta aperta; resta aperta finché non si chiude o si ANNULLA («annulla seduta», con conferma: avviata per
      sbaglio, non si salva niente, né durata né fatica né battito). Una sola seduta aperta alla volta; un giorno già
      chiuso in settimana (fatica+durata o «Giorno completato») non chiede niente.
      La ZONA DELLA SEDUTA è una seconda riga della barra in alto, sempre visibile sulle pagine dei giorni:
      battito (colorato per zona, o «nessuna fascia» con il tasto per collegarla), tempo trascorso, «Fine seduta».
      «Fine seduta» compila da sola la DURATA e chiede la FATICA (RPE) nei campi di fine giornata che esistono
      già (rpe-N / min-N; senza RPE la casella «Giorno completato»): arrivano al PC come sempre, con la scheda
      collegata. Il battito della seduta (con la fascia collegata si registra da solo) va al PC come evento
      tms-seduta-fc: FC media, picco, traccia ogni 5 s e dispositivo, legati a quel giorno della scheda; sul PC
      NON va nel tab Cardio né nel carico dei pesi.
      Seduta DIMENTICATA aperta: dopo 3 ore senza attività (un campo scritto, un timer, un giorno aperto) l'app
      chiede se chiuderla, con la durata fino all'ultima attività. Mentre una seduta coi pesi è aperta la pagina
      «Fascia cardio» non avvia una registrazione a parte (il battito va già con la seduta). ── */
const SED_DIMENTICATA=3*3600000;
const SED={s:null, chiudi:false, fineAt:0, rpe:null, dimenticata:false, timer:null, bozzaT:0, chiedi:'', annulla:false};
/* i giorni aperti «solo per guardare» oggi: non si richiede di iniziare (si azzera il giorno dopo) */
function sedGuardoLeggi(){ try{ const o=JSON.parse(localStorage.getItem('tms-sed-guardo')||'{}'); return (o && o.data===dataLoc(new Date()) && Array.isArray(o.giorni))? o.giorni : []; }catch(e){ return []; } }
function sedGuardo(g){ const l=sedGuardoLeggi(); if(l.indexOf(g)<0) l.push(g);
  try{ localStorage.setItem('tms-sed-guardo', JSON.stringify({data:dataLoc(new Date()), giorni:l})); }catch(e){} }
let SEDUTE_PESI_FC=[];
function sedKey(){ return 'tms-seduta-'+fcSlug(); }
function fcpKey(){ return 'tms-fcp-'+fcSlug(); }
function sedSalva(subito){
  const ora=Date.now(); if(!subito && ora-SED.bozzaT<FC_BOZZA_OGNI) return Promise.resolve();
  SED.bozzaT=ora; return fcScriviKv(sedKey(), SED.s); }
function fcpSalva(){ return fcScriviKv(fcpKey(), SEDUTE_PESI_FC.slice(-100)); }
async function sedCarica(){
  const slug=fcSlug(); let s=null, l=null;
  try{ s=await fcLeggiKv(sedKey()); l=await fcLeggiKv(fcpKey()); }catch(e){}
  if(slug!==fcSlug()) return;
  SEDUTE_PESI_FC=Array.isArray(l)? l : [];
  SEDUTE_PESI_FC.forEach(x=>{ if(x && x.hr) fcAttacca(x, fcDaGrezzo(x, {hr:x.hr})); });   /* FC media e picco dal grezzo */
  if(s && s.inizio && s.giorno!=null && !SED.s){ SED.s=s; if(!s.secchi) s.secchi={}; if(!Array.isArray(s.hr)) s.hr=[]; sedTimer(); }
  sedControlla(); sedZona(); natAggiorna(); }
function sedGi(){ return SED.s? GIORNI.indexOf(SED.s.giorno) : -1; }
function sedGiornoVisibile(){ const p=[...document.querySelectorAll('.day-page')].find(x=>!x.hidden); return p? +String(p.id).slice(4) : -1; }
/* aprendo un giorno: parte la seduta, se non ce n'è già una aperta e quel giorno non è già chiuso */
function sedApri(gi){
  if(GIORNI[gi]==null) return;
  if(SED.s){ SED.chiedi=''; sedControlla(); if(!SED.dimenticata) sedAttivita(); sedZona(); return; }
  SED.chiedi=(FC.reg || giornoCompletato(gi) || sedGuardoLeggi().indexOf(GIORNI[gi])>=0)? '' : GIORNI[gi];
  sedZona(); }
function sedInizia(g){
  if(FC.reg) return;   /* niente doppioni: c'è una registrazione cardio in corso */
  notifAggiorna();
  const ora=Date.now();
  SED.s={giorno:g, settimana:+(((SCHEDA&&SCHEDA.sync)||{}).settimana)||0, inizio:ora, ultima:ora, picco:0, secchi:{}, hr:[]};
  SED.chiudi=false; SED.dimenticata=false; SED.rpe=null; SED.chiedi=''; SED.annulla=false;
  sedSalva(true); sedTimer(); sedZona(); natAggiorna(); }
/* «annulla seduta»: avviata per sbaglio, non si salva niente (né durata, né fatica, né battito) */
async function sedAnnulla(){
  const s=SED.s; if(!s) return;
  SED.s=null; SED.chiudi=false; SED.fineAt=0; SED.rpe=null; SED.dimenticata=false; SED.annulla=false; SED.chiedi=''; sedTimer();
  sedGuardo(s.giorno);   /* resta aperto da guardare: «Inizia la seduta» è lì se serve */
  await fcScriviKv(sedKey(), null);
  sedZona(); sedAvvisoMenu(); fcAggiornaMenu(); natAggiorna(); }
/* qualcosa fatto nella seduta: sposta «l'ultima attività» (serve a riconoscere una seduta dimenticata) */
function sedAttivita(){ if(!SED.s || SED.dimenticata) return; SED.s.ultima=Date.now(); sedSalva(false); }
function sedControlla(){ if(SED.s && !SED.chiudi && Date.now()-(+SED.s.ultima||+SED.s.inizio)>SED_DIMENTICATA) SED.dimenticata=true; sedAvvisoMenu(); }
function sedCampione(ora, bpm){
  const s=SED.s; if(!s) return;
  const k=Math.floor((ora-s.inizio)/1000/FC_PASSO); if(k<0) return;
  const x=s.secchi[k]||(s.secchi[k]=[0,0]); x[0]+=bpm; x[1]++;
  if(!Array.isArray(s.hr)) s.hr=[]; s.hr[Math.floor((ora-s.inizio)/1000)]=bpm;   /* il grezzo: un battito al secondo */
  if(bpm>(s.picco||0)) s.picco=bpm;
  if(FC.nome) s.nome=FC.nome;
  sedSalva(false); }
function sedTimer(){ clearInterval(SED.timer); SED.pollN=0; SED.timer=(SED.s || FC.reg)? setInterval(()=>{ sedTempo(); if(((++SED.pollN)%8)===0) sedPollBand(); }, 1000) : null; }
/* ogni 8 s, col solo bracciale come sorgente (niente fascia nella pagina): prende i battiti dal servizio
   — così riempiono la traccia a mano a mano — e aggiorna la zona col battito del bracciale */
async function sedPollBand(){
  const ts=window.tmsSeduta; if(!ts) return;
  if(FC.id || !(SED.s || FC.reg) || !sedutaDispositivo()) return;   /* bracciale o fascia tenuti dal servizio (11/12/2026: prima solo il bracciale) */
  try{ if(ts.stato){ const st=await ts.stato(); if(st) SEMPRE.st=st; } }catch(e){}
  try{ await natRecupera(); }catch(e){}
  if(!(SED.chiudi || SED.annulla || SED.dimenticata)){ try{ sedZona(); }catch(e){} } }
/* «Fine seduta»: si apre la riga per chiudere (durata già compilata, fatica da scegliere) */
function sedFineApri(fineAt){ if(!SED.s) return; SED.chiudi=true; SED.fineAt=fineAt||0; SED.rpe=null; sedZona(); }
function sedCampo(id, v){ const el=$(id); if(!el) return;
  if(el.type==='checkbox') el.checked=!!v; else el.value=String(v);
  try{ el.dispatchEvent(new Event('input', {bubbles:true})); }catch(e){} }
async function sedChiudi(){
  const s=SED.s; if(!s) return;
  azioneSegna();
  await natRecupera();   /* i battiti presi dal servizio a schermo spento entrano prima di chiudere */
  const fine=SED.fineAt||Date.now(), gi=sedGi(), min=Math.max(1, Math.round((fine-s.inizio)/60000));
  if(gi>=0){ if(useRpeScheda()){ sedCampo('min-'+gi, min); if(SED.rpe!=null) sedCampo('rpe-'+gi, SED.rpe); } else sedCampo('fatto-'+gi, true); }
  const c=fcComponi({inizio:s.inizio, secchi:s.secchi||{}, picco:s.picco||0, hr:Array.isArray(s.hr)? s.hr : null}, fine, s.nome||sedutaNome());
  if(c.fcMedia){
    const id='p|'+new Date(s.inizio).toISOString();
    if(!SEDUTE_PESI_FC.some(x=>x.id===id)){
      const x={id:id, giorno:s.giorno, settimana:+s.settimana||0, data:c.data, ora:c.ora, durataSec:c.durataSec, dispositivo:c.dispositivo, rpe:(SED.rpe==null? '' : SED.rpe)};
      if(c.hr){ x.inizio=s.inizio; x.hr=c.hr; fcAttacca(x, fcDaGrezzo(x, {hr:c.hr})); }   /* 1.10.0: il grezzo; FC media e picco si calcolano */
      else Object.assign(x, {fcMedia:c.fcMedia, fcPicco:c.fcPicco, fc:c.fc, fcPasso:c.passo});
      SEDUTE_PESI_FC.push(x); }
    await fcpSalva(); }
  SED.s=null; SED.chiudi=false; SED.fineAt=0; SED.rpe=null; SED.dimenticata=false; sedTimer();
  await fcScriviKv(sedKey(), null);
  try{ if(navigator.vibrate) navigator.vibrate(80); }catch(e){}
  sedZona(); sedAvvisoMenu(); fcAggiornaMenu(); colPresto(); natAggiorna(); }
/* la seduta dimenticata era ancora in corso: si riparte a contare l'attività da adesso */
function sedContinua(){ if(!SED.s) return; SED.dimenticata=false; SED.chiudi=false; SED.s.ultima=Date.now(); sedSalva(true); sedZona(); sedAvvisoMenu(); }
function sedBattitoHtml(){
  if(!window.tmsBLE) return '';
  const v=salBpm(), z=v? fcZona(v) : null;   /* la fascia della pagina o, se non c'è, il bracciale del «sempre collegato» */
  if(v) return '<button type="button" class="sed-fc" id="sed-fc">'+ico('cuore')+'<b>'+v+'</b><span>'+(z&&z.n? esc(tt(FC_ZONE[z.n-1][1])) : 'bpm')+'</span>'+(z&&z.n? '<i class="z'+z.n+'"></i>' : '')+'</button>';
  const st=SEMPRE.st, bracc=((sempreDispositivo()||{}).tipo==='bracciale'), servizio=!!(st && st.seduta && natAttiva() && sedutaDispositivo()),
    atteso=FC.id || FC.collegando || FC.cercando || (bracc && st && st.collegato) || servizio;
  if(atteso) return '<button type="button" class="sed-fc" id="sed-fc">'+ico('cuore')+'<b>…</b><span>'+esc(tt((FC.id || (bracc && st && st.collegato) || servizio)? 'aspetto il battito' : 'cerco la fascia'))+'</span></button>';
  return '<button type="button" class="sed-fc sed-no" id="sed-fc">'+ico('cuore')+'<span class="sed-due"><span>'+esc(tt('nessuna fascia'))+'</span><u>'+esc(tt('Collega'))+'</u></span></button>'; }
function sedTempo(){
  const t0=$('sed-t'); if(!t0) return;
  if(SED.s) t0.textContent=fcDur((((SED.chiudi && SED.fineAt) || Date.now())-SED.s.inizio)/1000);
  else if(FC.reg) t0.textContent=fcDur((Date.now()-FC.reg.inizio)/1000); }
/* ── UN ALLENAMENTO ALLA VOLTA (27/11/2026, Marco: «se ho avviato un allenamento non mi fa aprire altri allenamenti fino a
      che non ho finito quello avviato»; scelta: bloccare). Con una seduta coi pesi o una registrazione cardio aperta, gli
      altri giorni e le altre discipline non si aprono: un avviso e si torna a quello in corso. ── */
function allenAttivo(){ return SED.s? {tipo:'pesi', giorno:SED.s.giorno} : FC.reg? {tipo:'cardio', disc:FC.reg.disc||fcDiscDi(FC.reg)} : null; }
function allenTorna(){ const a=allenAttivo(); if(!a) return;
  navLivelli=0; mostra('menu'); navEntra();
  if(a.tipo==='pesi'){ const gi=GIORNI.indexOf(a.giorno); if(gi>=0) apriGiorno(gi); }
  else { FC.lato='a'; mostra('fc'); renderFc(); } }
function allenBloccato(cosa){
  const a=allenAttivo(); if(!a) return false;
  if(a.tipo==='pesi' && cosa.giorno!=null && cosa.giorno===a.giorno) return false;
  if(a.tipo==='cardio' && cosa.disc && cosa.disc===a.disc) return false;
  try{ alert(tt('C’è un allenamento in corso')+' ('+natTitolo()+'). '+tt('Chiudilo con «Fine» o annullalo, prima di aprirne un altro.')); }catch(e){}
  allenTorna(); return true; }
/* la zona della seduta (seconda riga della barra in alto): visibile sulle pagine dei giorni */
function sedZona(){
  const z=$('sed-zona'); if(!z) return;
  /* sulla pagina Cardio la fascia scura è quella della registrazione (come la seduta coi pesi) */
  if(SCHEDA && $('fc') && !$('fc').hidden){ z.hidden=false; document.body.classList.add('con-seduta'); fcChip(); fcZonaRender(z); return; }
  const gi=sedGiornoVisibile(), vis=!!SCHEDA && gi>=0;
  /* fuori dalla pagina dell'allenamento (menu, Salute, Alimentazione…) i suoi dettagli restano in alto, col tasto per tornarci
     (27/11/2026, Marco: «quando avviato un allenamento se si naviga nell'app in altro restano i dettagli») */
  if(!vis && SCHEDA && allenAttivo()){
    z.hidden=false; document.body.classList.add('con-seduta'); fcChip();
    z.innerHTML=sedBattitoHtml()+'<div class="sed-tempo"><b id="sed-t">0:00</b><span>'+esc(natTitolo())+' · '+esc(tt('in corso'))+'</span></div>'+
      '<button type="button" class="sed-btn" id="sed-torna">'+esc(tt('Torna all’allenamento'))+'</button>';
    sedTempo(); const tb=$('sed-torna'); if(tb) tb.onclick=allenTorna; const fb=$('sed-fc'); if(fb) fb.onclick=()=>{ if(!FC.id && !(SEMPRE.st && SEMPRE.st.collegato)) fcCollegaDa(); };
    return; }
  z.hidden=!vis; document.body.classList.toggle('con-seduta', vis);
  fcChip();
  if(!vis) return;
  const s=SED.s, altro=s && GIORNI.indexOf(s.giorno)!==gi;
  let h=sedBattitoHtml();
  if(s){
    const libera=!SED.chiudi && !SED.dimenticata && !SED.annulla;
    h+='<div class="sed-tempo"><b id="sed-t">0:00</b><span>'+esc(altro? tt('seduta di')+' '+s.giorno : tt('seduta in corso'))+'</span>'+
      (libera? '<button type="button" class="sed-link" id="sed-annulla-s">'+esc(tt('annulla seduta'))+'</button>' : '')+'</div>';
    if(libera) h+='<button type="button" class="sed-btn" id="sed-fine">'+esc(tt('Fine seduta'))+'</button>';
    if(SED.annulla) h+='<div class="sed-riga"><p>'+esc(tt('Annullo la seduta? Non si salva niente: né durata, né fatica, né battito.'))+'</p>'+
      '<button type="button" class="sed-btn" id="sed-annulla-si">'+esc(tt('Sì, annulla la seduta'))+'</button><button type="button" class="sed-btn" id="sed-annulla-no">'+esc(tt('No, continua'))+'</button></div>';
    if(SED.dimenticata && !SED.chiudi){
      const minU=Math.max(1, Math.round(((+s.ultima||+s.inizio)-s.inizio)/60000));
      h+='<div class="sed-riga"><p>'+esc(tt('Questa seduta è aperta da molte ore.'))+' '+esc(tt('La chiudo con'))+' <b>'+minU+' min</b> '+esc(tt('(fino all’ultima cosa che hai segnato)?'))+'</p>'+
        '<button type="button" class="sed-btn ok" id="sed-dim-chiudi">'+esc(tt('Chiudi la seduta'))+'</button><button type="button" class="sed-btn" id="sed-dim-continua">'+esc(tt('È ancora in corso'))+'</button></div>'; }
    if(SED.chiudi){
      const min=Math.max(1, Math.round(((SED.fineAt||Date.now())-s.inizio)/60000));
      h+='<div class="sed-riga"><p>'+esc(tt('Durata'))+' <b>'+min+' min</b>'+(useRpeScheda()? ' · '+esc(tt('Fatica della seduta (RPE)')) : '')+'</p>'+
        (useRpeScheda()? '<div class="sed-rpe">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button type="button" data-sedrpe="'+n+'"'+(SED.rpe===n?' class="on"':'')+'>'+n+'</button>').join('')+'</div>' : '')+
        '<button type="button" class="sed-btn ok" id="sed-ok">'+esc(tt('Chiudi la seduta'))+'</button><button type="button" class="sed-btn" id="sed-annulla">'+esc(tt('Annulla'))+'</button></div>'; }
  } else if(SED.chiedi===GIORNI[gi]){
    h+='<div class="sed-riga"><p>'+esc(tt('Inizio la seduta di oggi?'))+'</p>'+
      '<button type="button" class="sed-btn ok" id="sed-inizia">'+esc(tt('Inizia'))+'</button><button type="button" class="sed-btn" id="sed-guardo">'+esc(tt('Solo guardare'))+'</button></div>';
  } else {
    const chiusa=giornoCompletato(gi);
    h+='<div class="sed-tempo"><b>'+(chiusa? ico('check') : '–')+'</b><span>'+esc(tt(chiusa? 'seduta chiusa' : 'solo da guardare'))+'</span></div>'+
      (FC.reg? '<div class="sed-riga"><p>'+esc(tt('C’è una registrazione cardio in corso: chiudila per iniziare la seduta coi pesi.'))+'</p></div>'
        : '<button type="button" class="sed-btn'+(chiusa? '' : ' ok')+'" id="sed-nuova">'+esc(tt(chiusa? 'Nuova seduta' : 'Inizia la seduta'))+'</button>'); }
  z.innerHTML=h; sedTempo();
  const on=(id,f)=>{ const b=$(id); if(b) b.onclick=f; };
  on('sed-fc', ()=>{ if(!FC.id && !(SEMPRE.st && SEMPRE.st.collegato)) fcCollegaDa(); });
  on('sed-fine', ()=>sedFineApri(0));
  on('sed-ok', ()=>{ sedChiudi(); });
  on('sed-annulla', ()=>{ SED.chiudi=false; SED.fineAt=0; SED.rpe=null; sedZona(); });
  on('sed-dim-chiudi', ()=>{ SED.dimenticata=false; sedFineApri(+SED.s.ultima||+SED.s.inizio); });
  on('sed-dim-continua', ()=>sedContinua());
  on('sed-nuova', ()=>{ if(!SED.s) sedInizia(GIORNI[gi]); });
  on('sed-inizia', ()=>{ if(!SED.s) sedInizia(GIORNI[gi]); });
  on('sed-guardo', ()=>{ sedGuardo(GIORNI[gi]); SED.chiedi=''; sedZona(); });
  on('sed-annulla-s', ()=>{ SED.annulla=true; sedZona(); });
  on('sed-annulla-si', ()=>{ sedAnnulla(); });
  on('sed-annulla-no', ()=>{ SED.annulla=false; sedZona(); });
  z.querySelectorAll('[data-sedrpe]').forEach(b=>{ b.onclick=()=>{ SED.rpe=+b.getAttribute('data-sedrpe'); sedZona(); }; }); }
/* al menu: la riga c'è solo per una seduta dimenticata di un giorno che non è più nella scheda (qui è l'unico modo di
   chiuderla); negli altri casi bastano il pallino blu su «Allenamento» e la fascia in alto con «Torna all'allenamento»
   (spazio avvisi del menu, regola R1: niente doppioni, 02/12/2026) */
function sedAvvisoMenu(){
  notifAggiorna();
  const box=$('sed-avviso'); if(!box) return;
  if(!(SED.s && SED.dimenticata && sedGi()<0)){ box.innerHTML=''; return; }
  const s=SED.s, d=new Date(s.inizio);
  box.innerHTML='<div class="box sed-avv"><div class="pick-title">'+ico('attenzione')+'<span>'+esc(tt('Seduta ancora aperta'))+'</span></div>'+
    '<p>'+esc(tt('La seduta di'))+' <b>'+esc(s.giorno)+'</b> '+esc(tt('è aperta da'))+' '+esc(giornoBreve(dataLoc(d)))+' '+esc(oraLoc(d).slice(0,5))+'.</p>'+
    '<button type="button" class="btn-big" id="sed-avv-apri">'+esc(tt('Chiudila'))+'</button></div>';
  const b=$('sed-avv-apri'); if(b) b.onclick=()=>{ const gi=sedGi(); if(gi>=0){ navEntra(); apriGiorno(gi); } else { SED.dimenticata=false; sedFineApri(+s.ultima||+s.inizio); sedChiudi(); } }; }
