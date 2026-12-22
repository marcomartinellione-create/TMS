/* ════ PISOLINI (S1, 06/12/2026; studio, fonti e decisioni di Marco in Doc/coordinamento/PISOLINI.md) ════
   Da dove arrivano: i sonnellini dei dispositivi (dentro le notti: bracciale tipo 72, Health Connect), le «notti» che in
   realtà sono pisolini (sonEPisolino: cominciano e finiscono fra le 9 e le 20 e durano meno di 3 ore; vale per ogni fonte)
   e quelli SCRITTI qui (Salute › Pisolini › «＋ Pisolino»: inizio e fine; si modificano e si tolgono). Gli scritti stanno sul
   telefono (chiave per profilo, come i giorni della dieta: giorni = {data: [{inizio, fine}]}, mod/ev/pc come la dieta) e ogni
   giorno cambiato va al PC con l'ora del cambio: tipo 'tms-pisolini', la lista intera del giorno (vuota se tolti tutti),
   vince il cambio più recente. Contano per intero nel debito di sonno (scelta A di Marco), insieme alla notte dello stesso
   giorno; la notte resta la notte (punteggio, fasi, ipnogramma). Il pallino giallo «aspetta prima di allenarti» si accende
   per mezz'ora dopo un pisolino di più di 30 minuti.
   REGOLA DEI DATI GREZZI: si salvano solo inizio e fine; durata, sonno delle 24 ore e debito si calcolano ogni volta.
   Gli stessi calcoli del PC (src/app/09m-pisolini.js): sonEPisolino = notteEPisolino, sonPisoliniGiorni = pisoliniGiorni. */
const PIS_MIN=5, PIS_MAX=180, PIS_DA='09:00', PIS_A='20:00', PIS_LUNGO=30, PIS_ATTESA=30;
function pisKey(){ return 'tms-pisolini-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
function pisLeggi(){
  try{ const o=JSON.parse(localStorage.getItem(pisKey())||'null');
    if(o && typeof o==='object' && o.giorni && typeof o.giorni==='object'){ const mappa=x=>(x && typeof x==='object' && !Array.isArray(x))? x : {};
      return {giorni:o.giorni, mod:mappa(o.mod), ev:mappa(o.ev), pc:mappa(o.pc)}; } }catch(e){}
  return {giorni:{}, mod:{}, ev:{}, pc:{}}; }
function pisScrivi(o){ try{ localStorage.setItem(pisKey(), JSON.stringify(o)); }catch(e){} }
function pisId(d, mod){ return 'pisolini|'+d+'|'+(Date.parse(mod)||0).toString(36); }
const pisMs=s=>new Date(s).getTime();
function pisMinuti(p){ return Math.round((pisMs(p.fine)-pisMs(p.inizio))/60000); }
/* una «notte» che è un pisolino: comincia e finisce lo stesso giorno fra le 9 e le 20 e dura meno di 3 ore */
function sonEPisolino(n){
  if(!n || !n.inizio || !n.fine) return false;
  const a=String(n.inizio), b=String(n.fine), m=pisMinuti(n);
  return a.slice(0,10)===b.slice(0,10) && a.slice(11,16)>=PIS_DA && b.slice(11,16)<=PIS_A && m>0 && m<PIS_MAX; }
function sonNottiVere(){ return ZPD? Object.keys(ZPD.notti).map(k=>ZPD.notti[k]).filter(n=>n && n.id && n.inizio && n.fine && !sonEPisolino(n)) : []; }
/* i pisolini per giorno (quello dell'inizio): {giorno: {lista:[{inizio, fine, min, scritto}], min}}. scritti = [{inizio, fine, …}].
   In elenco gli scritti e quelli dei dispositivi che non ne toccano uno scritto; nei minuti l'unione di tutti (mai contati due
   volte); due sonnellini dei dispositivi che si toccano valgono uno (il più lungo) */
function sonPisoliniGiorni(notti, scritti){
  const tocca=(x, y)=>pisMs(x.inizio)<pisMs(y.fine) && pisMs(y.inizio)<pisMs(x.fine), disp=[], sc=[];
  (notti||[]).forEach(n=>{ if(!n) return; const l=(n.sonnellini||[]).slice(); if(sonEPisolino(n)) l.push({inizio:n.inizio, fine:n.fine});
    l.forEach(z=>{ if(z && z.inizio && z.fine && pisMinuti(z)>0) disp.push({inizio:String(z.inizio).slice(0,16), fine:String(z.fine).slice(0,16), scritto:false}); }); });
  (scritti||[]).forEach(z=>{ if(z && z.inizio && z.fine && pisMinuti(z)>0) sc.push(Object.assign({}, z, {scritto:true})); });
  const dsp=[]; disp.sort((a,b)=>pisMinuti(b)-pisMinuti(a)).forEach(z=>{ if(!dsp.some(y=>tocca(y, z))) dsp.push(z); });
  const G={}, voce=d=>G[d]||(G[d]={lista:[], tutti:[], min:0});
  dsp.forEach(z=>{ const g=voce(z.inizio.slice(0,10)); g.tutti.push(z); if(!sc.some(y=>tocca(y, z))) g.lista.push(z); });
  sc.forEach(z=>{ const g=voce(String(z.inizio).slice(0,10)); g.tutti.push(z); g.lista.push(z); });
  Object.keys(G).forEach(d=>{ const g=G[d]; g.lista.sort((a,b)=>a.inizio<b.inizio? -1 : 1).forEach(z=>{ z.min=pisMinuti(z); });
    let tot=0, a=null, b=null;
    g.tutti.map(z=>[pisMs(z.inizio), pisMs(z.fine)]).sort((x,y)=>x[0]-y[0]).forEach(x=>{ if(a==null || x[0]>b){ if(a!=null) tot+=b-a; a=x[0]; b=x[1]; } else b=Math.max(b, x[1]); });
    if(a!=null) tot+=b-a; g.min=Math.round(tot/60000); delete g.tutti; });
  return G; }
/* gli scritti in fila, col loro giorno e posto (per modificarli) */
function pisScrittiPiatti(o){ o=o||pisLeggi(); const l=[];
  Object.keys(o.giorni).forEach(d=>{ (Array.isArray(o.giorni[d])? o.giorni[d] : []).forEach((z,i)=>{ if(z && z.inizio && z.fine) l.push({inizio:z.inizio, fine:z.fine, d:d, i:i}); }); });
  return l; }
function pisGiorniTel(){ return sonPisoliniGiorni(ZPD? Object.keys(ZPD.notti).map(k=>ZPD.notti[k]) : [], pisScrittiPiatti()); }
/* il pisolino scritto: null se va bene, se no il motivo (da tradurre) */
function pisControlla(d, da, a, altri, adesso){
  if(!/^\d{4}-\d\d-\d\d$/.test(String(d||'')) || !/^\d\d:\d\d$/.test(String(da||'')) || !/^\d\d:\d\d$/.test(String(a||''))) return 'Scrivi l’ora d’inizio e quella di fine.';
  const z={inizio:d+'T'+da, fine:d+'T'+a}, m=pisMinuti(z);
  if(!(m>0)) return 'La fine deve venire dopo l’inizio.';
  if(m<PIS_MIN || m>PIS_MAX) return 'Un pisolino dura da 5 minuti a 3 ore.';
  if(pisMs(z.fine)>(adesso||Date.now())+60000) return 'Non può finire più tardi di adesso.';
  if((altri||[]).some(y=>pisMs(y.inizio)<pisMs(z.fine) && pisMs(z.inizio)<pisMs(y.fine))) return 'Si sovrappone a un altro pisolino scritto.';
  return null; }
/* la lista nuova di un giorno: si salva, parte al PC al prossimo giro; i giorni vecchi già arrivati al PC si dimenticano */
function pisSalvaGiorno(d, lista){
  azioneSegna();
  const o=pisLeggi();
  if(lista.length) o.giorni[d]=lista.map(z=>({inizio:z.inizio, fine:z.fine})).sort((a,b)=>a.inizio<b.inizio? -1 : 1); else delete o.giorni[d];
  o.mod[d]=new Date().toISOString(); delete o.ev[d];
  const vecchio=dataLoc(new Date(Date.now()-70*86400000));
  Object.keys(o.mod).forEach(x=>{ if(x<vecchio && o.pc[x]===o.mod[x]){ delete o.giorni[x]; delete o.mod[x]; delete o.ev[x]; delete o.pc[x]; } });
  pisScrivi(o); colPresto(); }
/* un pisolino di più di 30 minuti finito da meno di mezz'ora (per il consiglio e il pallino giallo), o null */
/* c'è un dispositivo che registra il sonno? Il bracciale con la chiave, o Health Connect con almeno una notte arrivata
   (non tutti gli orologi gli passano il sonno). Senza, il sonno non si registra: niente riquadro dei pisolini né «＋ Pisolino»
   (Marco, 06/12/2026: «se non si ha un dispositivo che monitora il sonno il sonno in generale non viene registrato») */
function pisSensore(){ const f=salFonte(); return f==='zepp' || ((f==='hc' || f==='apple') && sonNottiVere().length>0); }
function pisAppenaFinito(adesso){
  if(!pisSensore()) return null;
  adesso=adesso||new Date(); const g=pisGiorniTel()[dataLoc(adesso)], ora=adesso.getTime(); if(!g) return null;
  return g.lista.filter(z=>z.min>PIS_LUNGO && pisMs(z.fine)<=ora && ora-pisMs(z.fine)<PIS_ATTESA*60000).pop()||null; }
function salHtmlPisolini(){
  const adesso=new Date(), oggi=dataLoc(adesso), ieri=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-1));
  const G=pisGiorniTel(), notti={}, ora=x=>String(x||'').slice(11,16); sonNottiVere().forEach(n=>{ notti[n.id]=n; });
  let h=pisAppenaFinito(adesso)? '<div class="sal-pis-avv">'+ico('attenzione')+'<span>'+esc(tt('Pisolino finito da poco: prima di allenarti aspetta almeno mezz’ora.'))+'</span></div>' : '';
  let righe='';
  [oggi, ieri].forEach(d=>{ const g=G[d]; if(!g || !g.lista.length) return; const n=notti[d];
    righe+='<div class="sal-pis-g"><b>'+esc(tt(d===oggi? 'Oggi' : 'Ieri'))+' · '+esc(giornoBreve(d))+'</b>'+
      g.lista.map(z=>'<div class="sal-pis-r"><span>'+esc(ora(z.inizio))+' → '+esc(ora(z.fine))+'</span><small>'+esc(sonDurata(z.min))+'</small>'+
        (z.scritto? '<button type="button" class="mini solo" data-pismod="'+esc(z.d+'|'+z.i)+'" title="'+esc(tt('Modifica'))+'" aria-label="'+esc(tt('Modifica'))+'">'+ico('matita')+'</button>'
          : '<small class="sal-pis-dsp">'+esc(tt('dal dispositivo'))+'</small>')+'</div>').join('')+
      '<div class="sal-pis-24">'+(n? esc(tt('sonno delle 24 ore'))+' <b>'+esc(sonDurata(sonDormito(n)+g.min))+'</b> · ' : '')+esc(tt('pisolini'))+' <b>'+esc(sonDurata(g.min))+'</b></div></div>'; });
  h+=righe || '<div class="bil-stato">'+esc(tt('Nessun pisolino oggi o ieri.'))+'</div>';
  if(!SAL.pis) h+='<button type="button" class="btn-lite" id="sal-pis-nuovo">'+ico('piu')+'<span>'+esc(tt('Pisolino'))+'</span></button>';
  return h; }
function salHtmlPisForm(){
  const f=SAL.pis, adesso=new Date(), oggi=dataLoc(adesso), ieri=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-1));
  return '<div class="cal-mod" id="sal-pis-mod"><div class="cal-mod-t">'+ico(f.i>=0? 'matita' : 'piu')+'<span>'+esc(tt(f.i>=0? 'Modifica il pisolino' : 'Nuovo pisolino'))+'</span>'+
      '<button type="button" class="mini solo" data-pisx="1" aria-label="'+esc(tt('Chiudi'))+'">'+ico('x')+'</button></div>'+
    '<div class="sal-obi-sc">'+[[oggi, 'Oggi'], [ieri, 'Ieri']].map(x=>'<button type="button" class="mini'+(f.d===x[0]? ' on' : '')+'" data-pisd="'+x[0]+'">'+esc(tt(x[1]))+'</button>').join('')+'</div>'+
    '<label class="col-riga"><span>'+esc(tt('Dalle'))+'</span><input type="time" id="sal-pis-da" value="'+esc(f.da)+'"></label>'+
    '<label class="col-riga"><span>'+esc(tt('Alle'))+'</span><input type="time" id="sal-pis-a" value="'+esc(f.a)+'"></label>'+
    (f.err? '<div class="bil-stato sal-pis-err">'+esc(tt(f.err))+'</div>' : '')+
    '<button type="button" class="btn-big" id="sal-pis-ok">'+ico('check')+'<span>'+esc(tt('Salva'))+'</span></button>'+
    (f.i>=0? '<button type="button" class="btn-lite quieto" id="sal-pis-via">'+ico('cestino')+'<span>'+esc(tt('Togli il pisolino'))+'</span></button>' : '')+'</div>'; }
/* il riquadro; col modulo aperto non si ridisegna da solo (Salute si ridisegna spesso), solo dopo un tocco */
function salRenderPis(forza){
  const b=$('sal-pis'); if(!b) return;
  const box=b.closest('.box'), si=pisSensore(); if(box) box.hidden=!si;
  if(!si){ SAL.pis=null; b.innerHTML=''; return; }
  if(!forza && SAL.pis && b.querySelector('#sal-pis-mod')) return;
  b.innerHTML=salHtmlPisolini()+(SAL.pis? salHtmlPisForm() : '');
  const z=n=>String(n).padStart(2,'0'), hm=d=>z(d.getHours())+':'+z(d.getMinutes()), leggi=()=>{ const f=SAL.pis, da=$('sal-pis-da'), a=$('sal-pis-a'); if(f && da && a){ f.da=da.value; f.a=a.value; } };
  const nu=$('sal-pis-nuovo'); if(nu) nu.onclick=()=>{ const d=new Date(), p=new Date(d.getTime()-30*60000);
    SAL.pis={d:dataLoc(d), d0:null, i:-1, da:dataLoc(p)===dataLoc(d)? hm(p) : '00:00', a:hm(d), err:''}; salRenderPis(true); };
  b.querySelectorAll('[data-pismod]').forEach(x=>{ x.onclick=()=>{ const k=x.getAttribute('data-pismod').split('|'), d=k[0], i=+k[1], l=pisLeggi().giorni[d]||[], p=l[i];
    if(!p) return; SAL.pis={d:d, d0:d, i:i, da:String(p.inizio).slice(11,16), a:String(p.fine).slice(11,16), err:''}; salRenderPis(true); }; });
  b.querySelectorAll('[data-pisx]').forEach(x=>{ x.onclick=()=>{ SAL.pis=null; salRenderPis(true); }; });
  b.querySelectorAll('[data-pisd]').forEach(x=>{ x.onclick=()=>{ leggi(); SAL.pis.d=x.getAttribute('data-pisd'); salRenderPis(true); }; });
  const ok=$('sal-pis-ok'); if(ok) ok.onclick=()=>{ leggi(); const f=SAL.pis, o=pisLeggi();
    const altri=(o.giorni[f.d]||[]).filter((p,i)=>!(f.d===f.d0 && i===f.i));
    const err=pisControlla(f.d, f.da, f.a, altri, Date.now()); if(err){ f.err=err; salRenderPis(true); return; }
    if(f.d0 && f.d0!==f.d) pisSalvaGiorno(f.d0, (o.giorni[f.d0]||[]).filter((p,i)=>i!==f.i));
    pisSalvaGiorno(f.d, altri.concat([{inizio:f.d+'T'+f.da, fine:f.d+'T'+f.a}]));
    SAL.pis=null; salRenderPis(true); renderSal(); };
  const via=$('sal-pis-via'); if(via) via.onclick=async()=>{ const f=SAL.pis; if(!f || f.i<0) return;
    if(!confirm(tt('Vuoi togliere questo pisolino?'))) return;
    pisSalvaGiorno(f.d0, (pisLeggi().giorni[f.d0]||[]).filter((p,i)=>i!==f.i)); SAL.pis=null; salRenderPis(true); renderSal(); }; }
function salHtmlBisogno(){ return '<div class="fine sal-bisogno" style="margin:8px 0 0">'+esc(sonRigaTel())+' '+infoBtn('br-sonno-bisogno')+'</div>'; }
function salHtmlRiposo(){
  if(!salFonte()) return '<div class="bil-stato">'+esc(tt('Per il sonno collega il tuo dispositivo.'))+'</div>'+
    '<button type="button" class="btn-lite" id="sal-chiave"><svg class="ic"><use href="#i-lucchetto"/></svg><span>'+esc(tt('Vai alle Impostazioni'))+'</span></button>';
  const r=salUltimoRiposo();
  if(!r) return '<div class="bil-stato">'+esc(tt('Nessun riposo scaricato: tocca «Aggiorna».'))+'</div>';
  const ora=x=>String(x||'').slice(11,16);
  const n=r.notte, fasi=n.fasi||[], tot=Math.max(1, (new Date(n.fine)-new Date(n.inizio))/60000);
  const dorm=fasi.filter(f=>f[2]!=='sveglio').reduce((a,f)=>a+(f[1]-f[0]), 0) || tot;
  const v=zpNotteValori(n), g=zpGiornoValori(n.id)||{}, p=n.punteggio;
  const st=p==null? ['st-n', ''] : p>=80? ['st-ok', tt('buono')] : p>=60? ['st-mez', tt('discreto')] : ['st-ko', tt('scarso')];
  const testa='<div class="sal-sonno-t"><div class="sal-punt '+st[0]+'">'+salAnello(p==null? 0 : p/100, st[0], 62)+'<b>'+(p!=null? p : '—')+'</b></div>'+
    '<div><b>'+esc(tt('Notte'))+' · '+esc(salDurata(dorm))+'</b><span>'+esc(giornoBreve(n.id))+' · '+esc(ora(n.inizio))+' → '+esc(ora(n.fine))+'</span>'+
    (st[1]? '<span class="sal-mis-s '+st[0]+'"><i></i><span>'+esc(tt('punteggio'))+' '+esc(st[1])+'</span></span>' : '')+'</div></div>';
  const ipno=fasi.length? salIpnogramma(fasi, tot, ora(n.inizio), ora(n.fine))+
    '<div class="sal-fasi-tot">'+['profondo','rem','leggero','sveglio'].map(k=>{ const m=fasi.filter(f=>f[2]===k).reduce((a,f)=>a+(f[1]-f[0]), 0);
      return '<div><span><i class="f-'+k+'"></i>'+esc(tt(SAL_FASI[k]))+'</span><b>'+esc(salDurata(m).replace(' min','′'))+'</b><small>'+Math.round(100*m/tot)+' %</small>'+
        '<em><u class="f-'+k+'" style="width:'+Math.round(100*m/tot)+'%"></u></em></div>'; }).join('')+'</div>' : '';
  return testa+ipno+
    '<div class="fc-tre sal-notte3"><div><b>'+esc(salDurata(dorm))+'</b><span>'+esc(tt('dormito'))+'</span></div>'+
    '<div><b>'+(v.hrv!=null? v.hrv+'<small> ms</small>' : '—')+'</b><span>'+esc(tt('HRV della notte'))+'</span></div>'+
    '<div><b>'+(g.fcRiposo!=null? g.fcRiposo+'<small> bpm</small>' : '—')+'</b><span>'+esc(tt('Battito a riposo'))+'</span></div></div>'+salHtmlBisogno(); }
/* passi degli ultimi 7 giorni contro l'obiettivo */
function salHtmlSett(){
  const obi=salObiettivo(), d=new Date(), giorni=[];
  for(let i=6;i>=0;i--){ const x=new Date(d); x.setDate(d.getDate()-i); const k=dataLoc(x);
    const v=(i===0)? salPassiOggi().v : (ZPD? ZPD.passi[k] : null); giorni.push({k:k, v:v, oggi:i===0}); }
  if(!giorni.some(x=>x.v!=null)) return '<div class="bil-stato">'+esc(tt('Ancora nessun passo scaricato dal bracciale.'))+'</div>';
  const max=Math.max(obi*1.15, ...giorni.map(x=>x.v||0)), W=320, H=118, base=H-20, alto=base-12, bw=30, gap=(W-7*bw)/7;
  const yObi=(base-obi/max*alto).toFixed(1);
  let h='<svg class="sal-bar" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
  giorni.forEach((g,i)=>{ const x=gap/2+i*(bw+gap), v=g.v||0, hh=Math.max(v? 2 : 0, v/max*alto), cls=v>=obi? 'st-ok' : v>=obi*0.7? 'st-mez' : 'st-n';
    h+='<rect class="'+cls+(g.oggi? ' oggi' : '')+'" x="'+x.toFixed(1)+'" y="'+(base-hh).toFixed(1)+'" width="'+bw+'" height="'+hh.toFixed(1)+'" rx="5"/>'+
      '<text class="sal-bar-g'+(g.oggi? ' oggi' : '')+'" x="'+(x+bw/2).toFixed(1)+'" y="'+(H-5)+'" text-anchor="middle">'+esc(giornoBreve(g.k).slice(0,3))+'</text>'+
      (v? '<text class="sal-bar-v" x="'+(x+bw/2).toFixed(1)+'" y="'+(base-hh-4).toFixed(1)+'" text-anchor="middle">'+(v>=1000? salDec(v/1000, 1)+'k' : v)+'</text>' : ''); });
  h+='<line class="sal-obi-l" x1="0" x2="'+W+'" y1="'+yObi+'" y2="'+yObi+'"/></svg>';
  const fatti=giorni.filter(x=>(x.v||0)>=obi).length, val=giorni.filter(x=>x.v!=null), media=val.length? Math.round(val.reduce((a,x)=>a+x.v, 0)/val.length) : 0;
  return h+'<div class="sal-sett-r"><span>'+esc(tt('media'))+' <b>'+salNum(media)+'</b></span><span>'+esc(tt('obiettivo raggiunto'))+' <b>'+fatti+'/7</b></span></div>'; }
/* battito di oggi, minuto per minuto, dalle registrazioni del bracciale (tipo 1) */
function salHtmlFc(){
  const d0=new Date(); d0.setHours(0,0,0,0); const t0=d0.getTime();
  const p=((ZPD && ZPD.s[1])||[]).filter(v=>v[0]>=t0 && v[2]>0).sort((a,b)=>a[0]-b[0]);
  if(p.length<5) return '';
  const W=320, H=110, ys=p.map(v=>v[2]), y0=Math.min(...ys)-5, y1=Math.max(...ys)+5;
  const X=t=>((t-t0)/86400000*W).toFixed(1), Y=v=>(H-16-(v-y0)/(y1-y0)*(H-24)).toFixed(1);
  let d=''; p.forEach((v,i)=>{ d+=((i && v[0]-p[i-1][0]<=5*60000)? 'L' : 'M')+X(v[0])+' '+Y(v[2]); });
  const rip=(zpGiornoValori(dataLoc(d0))||{}).fcRiposo;
  let h='<svg class="sal-linea" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
  [0,6,12,18,24].forEach(o=>{ const x=(o/24*W).toFixed(1); h+='<line class="sal-asse" x1="'+x+'" x2="'+x+'" y1="4" y2="'+(H-16)+'"/><text class="sal-bar-g" x="'+Math.min(W-8, Math.max(8, +x))+'" y="'+(H-3)+'" text-anchor="middle">'+o+'</text>'; });
  if(rip) h+='<line class="sal-rip" x1="0" x2="'+W+'" y1="'+Y(rip)+'" y2="'+Y(rip)+'"/>';
  h+='<path class="sal-fc-l" d="'+d+'"/></svg>';
  const media=Math.round(ys.reduce((a,b)=>a+b, 0)/ys.length);
  return h+'<div class="sal-sett-r"><span>'+esc(tt('minimo'))+' <b>'+Math.min(...ys)+'</b></span><span>'+esc(tt('media'))+' <b>'+media+'</b></span><span>'+esc(tt('massimo'))+' <b>'+Math.max(...ys)+'</b></span>'+(rip? '<span>'+esc(tt('a riposo'))+' <b>'+rip+'</b></span>' : '')+'</div>'; }
/* stress di oggi, a mezz'ore, coi colori dei livelli del bracciale */
function salHtmlStress(){
  const d0=new Date(); d0.setHours(0,0,0,0); const t0=d0.getTime();
  const p=((ZPD && ZPD.s[19])||[]).filter(v=>v[0]>=t0 && v[1]>0 && v[1]<=100);
  if(p.length<3) return '';
  const sec={}; p.forEach(v=>{ const k=Math.floor((v[0]-t0)/1800000); (sec[k]=sec[k]||[]).push(v[1]); });
  const W=320, H=96, bw=W/48;
  let h='<svg class="sal-bar" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
  Object.keys(sec).forEach(k=>{ const m=sec[k].reduce((a,b)=>a+b, 0)/sec[k].length, hh=Math.max(2, m/100*(H-22)), cls=m<40? 'st-rel' : m<60? 'st-ok' : m<80? 'st-mez' : 'st-ko';
    h+='<rect class="'+cls+'" x="'+(+k*bw+0.6).toFixed(1)+'" y="'+(H-16-hh).toFixed(1)+'" width="'+(bw-1.2).toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="1.5"/>'; });
  [0,6,12,18,24].forEach(o=>{ h+='<text class="sal-bar-g" x="'+Math.min(W-8, Math.max(8, o/24*W)).toFixed(1)+'" y="'+(H-3)+'" text-anchor="middle">'+o+'</text>'; });
  h+='</svg>';
  const tutti=p.map(v=>v[1]), lv=[[0,40,'st-rel','rilassato'],[40,60,'st-ok','normale'],[60,80,'st-mez','medio'],[80,101,'st-ko','alto']];
  return h+'<div class="sal-leg-st">'+lv.map(l=>{ const q=tutti.filter(v=>v>=l[0] && v<l[1]).length;
    return '<span class="'+l[2]+'"><i></i>'+esc(tt(l[3]))+' '+Math.round(100*q/tutti.length)+' %</span>'; }).join('')+'</div>'; }
/* — la parte che cambia ogni secondo (battito, collegamento, batteria, passi in diretta) — */
function salVivo(){
  const pg=$('sal'); if(!pg || pg.hidden) return;
  const st=SEMPRE.st||{}, bpm=salBpm(), z=bpm? fcZona(bpm) : null, oggi=dataLoc(new Date());
  const conn=$('sal-conn');
  if(conn){ const coll=(FC.id && FC.bpm) || st.collegato, cosa=sempreDispositivo();
    conn.textContent=coll? (cosa && cosa.tipo==='fascia'? tt('Fascia collegata') : tt('Bracciale collegato'))
      : (st.attivo || FC.cercando || FC.collegando)? tt('in ricerca…') : tt('nessun bracciale collegato');
    conn.classList.toggle('si', !!coll); }
  const b=$('sal-bpm'); if(b){ b.innerHTML=bpm? bpm+'<small>bpm</small>' : '—'; b.className='fc-bpm'+(z && z.n? ' z'+z.n : ''); }
  const zn=$('sal-zona'); if(zn) zn.textContent=(z && z.n)? tt(FC_ZONE[z.n-1][1])+' · '+tt(FC_ZONE[z.n-1][2]) : (bpm? '' : tt('battito adesso'));
  const zb=$('sal-zone'); if(zb) zb.innerHTML=fcMaxScheda()? FC_ZONE.map((x,k)=>'<i class="z'+(k+1)+(z && z.n===k+1? ' on' : '')+'"></i>').join('') : '';
  const batt=(st.batteria>=0)? st.batteria : (ZP.batteria!=null? ZP.batteria : (ZPD && ZPD.batt[oggi]!=null? ZPD.batt[oggi] : null));
  const bt=$('sal-batt'); if(bt) bt.textContent=batt!=null? tt('batteria')+' '+batt+' %' : '';
  const p=salPassiOggi(), obi=salObiettivo(), f=p.v!=null? p.v/obi : 0, cls=f>=1? 'st-ok' : f>=0.7? 'st-mez' : 'st-acc';
  const tre=$('sal-tre');
  if(tre){ const firma=[p.v, p.live, obi, p.t].join('|');
    if(tre.dataset.f!==firma){ tre.dataset.f=firma;
      tre.innerHTML='<div class="sal-passi-a">'+salAnello(f, cls, 128)+'<div class="sal-passi-c">'+ico('passi')+'<b>'+(p.v!=null? salNum(p.v) : '—')+'</b>'+
        '<span>'+esc(tt('di'))+' '+salNum(obi)+'</span></div></div>'+
        '<div class="sal-passi-t">'+esc(tt('passi oggi'))+(p.v!=null? ' · '+Math.round(f*100)+' %' : '')+'</div>'+
        '<div class="sal-passi-q">'+(p.live? '<i class="sal-live"></i>'+esc(tt('in diretta')) : p.t? esc(tt('aggiornati alle'))+' '+esc(salQuando(p.t)) : '')+
        (p.live && p.dist? ' · '+salDec(p.dist/1000, 2)+' km' : '')+(p.live && p.kcal? ' · '+p.kcal+' kcal' : '')+'</div>'; } }
  salZoomVivo();
  widgetAggiorna(); }
function salRenderObi(){
  const o=$('sal-obi'); if(!o) return;
  const obi=salObiettivo();
  o.innerHTML=SAL.obi? '<div class="sal-obi-sc">'+SAL_OBI_SCELTE.map(v=>'<button type="button" class="mini'+(v===obi? ' on' : '')+'" data-salobi="'+v+'">'+salNum(v)+'</button>').join('')+'</div>'
    : '<button type="button" class="btn-lite quieto sal-obi-b" id="sal-obi-b">'+ico('matita','p')+'<span>'+esc(tt('Obiettivo'))+': '+salNum(obi)+' '+esc(tt('passi'))+'</span></button>';
  const ob=$('sal-obi-b'); if(ob) ob.onclick=()=>{ SAL.obi=true; salRenderObi(); };
  o.querySelectorAll('[data-salobi]').forEach(b=>{ b.onclick=()=>{ try{ localStorage.setItem(SAL_OBI_KEY, b.getAttribute('data-salobi')); }catch(e){} SAL.obi=false; renderSal(); salAggiornaMenu(); }; }); }
function renderSal(){
  notifAggiorna();
  const pg=$('sal'); if(!pg || pg.hidden) return;
  const tre=$('sal-tre'); if(tre) tre.dataset.f='';
  salVivo(); salRenderObi();
  const av=$('sal-avviso'); if(av) av.innerHTML=salHtmlMalattia();   /* C14: l'avviso di possibile malattia, in cima */
  const sm=$('sal-misure-box'); if(sm) sm.hidden=!vistaOn('stato');   /* Cosa vedi */
  const sett=$('sal-sett'); if(sett) sett.innerHTML=salHtmlSett();
  const kc=$('sal-kcal'); if(kc) kc.innerHTML=salHtmlKcal();
  const mis=$('sal-misure');
  if(mis){ mis.innerHTML=salHtmlMisure();
    const tocca=e=>{ const t=e.target; if(!t || !t.closest || t.closest('[data-info]')) return; const x=t.closest('[data-salzoom]'); if(x) salZoomApri(x.getAttribute('data-salzoom')); };
    mis.onclick=tocca; mis.onkeydown=e=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); tocca(e); } }; }
  const rn=$('sal-rec-n'); if(rn) rn.textContent=(mis && mis.querySelector('[data-salzoom]'))? tt('tocca un valore per ingrandirlo') : '';
  salZoomVivo(true);
  const so=$('sal-sonno'); if(so) so.innerHTML=salHtmlRiposo();
  salRenderPis();
  const fc=salHtmlFc(), fb=$('sal-fc-box'), fe=$('sal-fc'); if(fb) fb.hidden=!fc; if(fe) fe.innerHTML=fc;
  const sh=salHtmlStress(), sb=$('sal-st-box'), se=$('sal-st'); if(sb) sb.hidden=!sh; if(se) se.innerHTML=sh;
  const ch=$('sal-chiave'); if(ch) ch.onclick=salVaiChiave;
  const ag=$('sal-aggiorna'); if(ag){ ag.hidden=!salFonte(); ag.disabled=(ZP.inCorso || HC.inCorso) && !SAL_LIVE.on; }
  const ss=$('sal-stato');
  if(ss) ss.textContent=salFonte()==='hc'? hcTestoStato() : (ZP.inCorso && !SAL_LIVE.on)? tt('Scarico sonno e dati del giorno…') : (ZP.stato==='errore'? tt(ZP_TESTI[ZP.motivo]||ZP_TESTI.errore) : zpSincTesto()); }
function salVaiChiave(){ colApri('sens'); const zb=$(apPuo()? 'ap-box' : 'disp-box'); if(zb){ try{ zb.scrollIntoView({block:'start'}); }catch(e){} } }
async function salApri(){
  navEntra(); mostra('sal');
  if(!ZP.inCorso){ ZPD=null; try{ await zpdCarica(); }catch(e){} }
  /* il battito in diretta: dal servizio se tiene il bracciale, altrimenti la fascia salvata si collega qui */
  if(!(SEMPRE.st && SEMPRE.st.collegato) && fcIdNoto() && !FC.id) fcAvvia();
  renderSal();
  clearInterval(SAL.timer); SAL.giri=0;
  SAL.timer=setInterval(()=>{
    if($('sal').hidden){ clearInterval(SAL.timer); SAL.timer=null; salLiveFerma(); return; }
    if(++SAL.giri%5===0 && window.tmsSeduta && window.tmsSeduta.stato){ Promise.resolve(window.tmsSeduta.stato()).then(r=>{ if(r) SEMPRE.st=r; }).catch(()=>{}); }
    if(SAL_LIVE.on && Date.now()-SAL_LIVE.lockT>60000){ SAL_LIVE.lockT=Date.now(); zpLock(true); }
    salVivo(); }, 1000);
  setTimeout(()=>{ if(!$('sal').hidden) salLiveAvvia(); }, 400); }
async function salAggiorna(){
  if(salFonte()==='apple'){ apAvvia(); return; }
  if(salFonte()==='hc'){ await hcSincronizza(true); ZPD=null; try{ await zpdCarica(); }catch(e){} renderSal(); salAggiornaMenu(); return; }
  if(!ZP.chiave) return;
  await salLiveFerma();
  if(ZP.inCorso) return;
  const p=zpSincronizza(true); renderSal();
  await p; ZPD=null; try{ await zpdCarica(); }catch(e){} renderSal(); salAggiornaMenu();
  if(!$('sal').hidden) salLiveAvvia(); }
/* — passi in diretta (solo con la Salute aperta, la chiave e nessuna seduta o sincronizzazione in corso) — */
function salLiveRecord(r){
  if(!r || r.length<5) return;
  const u32=i=>zpLeggi32(r, i), f=r[0]; let o=5;
  SAL_LIVE.passi=u32(1); SAL_LIVE.t=Date.now();
  if(f&1) o+=4; if(f&2) o+=4;
  if((f&12) && r.length>=o+8){ SAL_LIVE.dist=u32(o); SAL_LIVE.kcal=u32(o+4); }
  salVivo(); salAggiornaMenu(); }
async function salLiveAvvia(){
  if(SAL_LIVE.on || !ZP.chiave || ZP.inCorso || zpLockPreso() || FC.reg || SED.s || !zpHaBle()) return;
  SAL_LIVE.on=true; ZP.inCorso=true; zpLock(true); SAL_LIVE.lockT=Date.now();
  zpDiagInizia('Passi in diretta (Salute)');
  try{
    const c=await zpApri(); SAL_LIVE.c=c;
    if(!SAL_LIVE.on){ await salLiveFerma(); return; }
    c.S.ascolta={0x0016:p=>{ if(p[0]===0x07) salLiveRecord(p.slice(1)); }};
    await zpManda(c.S, 0x0016, [0x03]);
    const r=await zpAspetta(c.S, 0x0016, ZP_ATTESA.info*2, p=>p[0]===0x04);
    zpDiag('passi in diretta: '+zpHex(r, 12));
    if(r[1]===0x01) salLiveRecord(r.slice(2));
    await zpManda(c.S, 0x0016, [0x05, 0x01]);
    zpDiag('aggiornamenti dei passi accesi');
  }catch(e){ zpDiag('passi in diretta: '+((e && (e.motivo||e.message)) || e)); await salLiveFerma(); }
  zpDiagSalva(); }
async function salLiveFerma(){
  if(!SAL_LIVE.on) return;
  const c=SAL_LIVE.c; SAL_LIVE.c=null; SAL_LIVE.on=false;
  if(c && c.S){ try{ await zpManda(c.S, 0x0016, [0x05, 0x00]); }catch(e){} }
  try{ await zpChiudi(c); }catch(e){}
  ZP.inCorso=false; zpLock(false); }
