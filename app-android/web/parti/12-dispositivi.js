/* ════ ⌚ SMART BAND E OROLOGI (APK 1.12.0, 30/11/2026) ════
   Marco: «strutturiamola in modo che si possa collegare con la maggior parte dei dispositivi in commercio di questo tipo, e
   rendiamolo user friendly. Nella sezione impostazioni facciamo una sotto sezione apposta dedicata alle smart band o
   watches: qui si può scegliere quale abbiamo e parte un tutorial, per ognuno il suo, su come collegarlo per ottenere
   quello che otteniamo ora con l'helio»; sì a Health Connect. Gli allenamenti partono SEMPRE dal TMS (Marco, stesso giorno):
   dai dispositivi si prendono solo battito in diretta, sonno e dati del giorno.
   TRE MODI (verificati il 30/11/2026 su pagine dei produttori, Gadgetbridge e developer.android.com):
   · 'zepp'    COMPLETO E DIRETTO, come l'Helio: la famiglia Zepp OS (Amazfit Helio Strap e Ring, Active, Balance, Bip 5/6,
               Cheetah, GTR 3/4, GTS 3/4, T-Rex 2/3, Falcon, Band 7; Xiaomi Smart Band 7) parla lo stesso protocollo con la
               stessa chiave (Gadgetbridge, Zepp OS). Sonno con fasi e punteggio, minuti, HRV, SpO2, stress, pelle, respiro.
               Provato sul bracciale vero solo l'Helio Strap: gli altri modelli sono da provare.
   · 'battito' BATTITO IN DIRETTA col Bluetooth standard (profilo 0x180D, la «Fascia cardio»): fasce e orologi che
               trasmettono il battito (Garmin, Polar, Coros, Suunto recenti, Huawei, Whoop, Xiaomi Band 10, Helio Strap…).
   · 'hc'      SONNO E DATI DEL GIORNO DA HEALTH CONNECT (Android 14 e successivi): l'app del produttore li scrive, il TMS
               li legge (nativo/TmsSalutePlugin.java, window.tmsSalute) e li mette nello STESSO formato dei campioni
               dell'Helio (ZPD): Salute, widget, calorie e invio al PC non cambiano. Quali dati arrivano dipende dall'app.
   La scelta resta sul telefono (localStorage 'tms-dispositivo' = {m, n}). Senza scelta, chi ha già la chiave salvata
   risulta un Amazfit Helio Strap e chi ha solo una fascia salvata una fascia cardio (come prima della 1.12.0). ── */
const L2=o=>(o && typeof o==='object')? ((LANGP==='en' && o.en) || o.it || '') : String(o||'');
const DISP_KEY='tms-dispositivo';
const DISP_COSA={
  zepp:[{it:'Battito in diretta (se il modello ha «Heart Rate Push»)', en:'Live heart rate (if the model has “Heart Rate Push”)'},
    {it:'Sonno con fasi e punteggio', en:'Sleep with stages and score'}, {it:'Passi e battito minuto per minuto', en:'Steps and heart rate minute by minute'},
    {it:'HRV, SpO2, stress, temperatura della pelle, respirazione', en:'HRV, SpO2, stress, skin temperature, breathing'}],
  battito:[{it:'Battito in diretta durante l’allenamento (zone e calorie della seduta)', en:'Live heart rate during the workout (zones and session calories)'}],
  hc:[{it:'Sonno (con le fasi, se l’app le scrive)', en:'Sleep (with stages, if the app writes them)'}, {it:'Passi e battito del giorno', en:'Steps and heart rate of the day'},
    {it:'HRV, SpO2, respirazione e battito a riposo, se l’app li scrive', en:'HRV, SpO2, breathing and resting heart rate, if the app writes them'}]};
/* il catalogo: marca, app del produttore, frammento del pacchetto Android che scrive in Health Connect (per preferire i suoi
   dati), modelli coi loro modi e, per il battito in diretta, come si accende la trasmissione */
const DISP=[
  {m:'Amazfit', app:'Zepp', hc:'huami', mod:['Helio Strap', 'Helio Ring', 'Active · Active 2 · Active Edge', 'Balance · Balance 2', 'Bip 5 · Bip 6',
    'Cheetah', 'GTR 3 · GTR 4', 'GTS 3 · GTS 4', 'T-Rex 2 · T-Rex 3 · T-Rex Ultra', 'Falcon', 'Band 7'].map(n=>({n:n, modi:n==='Helio Strap'? ['zepp','battito'] : ['zepp']})),
    battito:{it:'Nell’app Zepp: Dispositivo › il tuo Amazfit › Monitoraggio della salute › accendi «Heart Rate Push».', en:'In the Zepp app: Device › your Amazfit › Health Monitoring › turn on “Heart Rate Push”.'}},
  {m:'Xiaomi', app:'Mi Fitness', hc:'mi.health', mod:[{n:'Smart Band 7', modi:['zepp'], app:'Zepp Life'}, {n:'Smart Band 10', modi:['battito','hc']}, {n:'Smart Band 8 · 9 · Redmi', modi:['hc']}],
    battito:{it:'Nell’app Mi Fitness, nelle impostazioni del bracciale, accendi la trasmissione del battito («Heart rate broadcast»).', en:'In the Mi Fitness app, in the band’s settings, turn on heart rate broadcast.'}},
  {m:'Garmin', app:'Garmin Connect', hc:'garmin', hcDati:{s:['fc','passi'], n:['hrv']}, mod:[{n:'Orologi Garmin', modi:['battito','hc']}],
    battito:{it:'Sull’orologio tieni premuto MENU › Sensori e accessori › Cardio da polso › «Broadcast Heart Rate» (il nome italiano può essere diverso) e premi START; sui modelli recenti: Impostazioni orologio › Salute e benessere › Cardio da polso. Per farlo partire da solo, nelle impostazioni dell’attività accendi la trasmissione durante l’attività. Alcuni modelli trasmettono solo in ANT+: il telefono non li vede (guarda il manuale del tuo modello).',
      en:'On the watch hold MENU › Sensors & Accessories › Wrist Heart Rate › “Broadcast Heart Rate” and press START; on recent models: Watch Settings › Health & Wellness › Wrist Heart Rate. To start it by itself, turn on broadcast during activity in the activity settings. Some models broadcast only over ANT+: the phone cannot see them (check your model’s manual).'}},
  {m:'Polar', app:'Polar Flow', hc:'polar', nota:{it:'Polar Flow, secondo la sua pagina, scrive in Health Connect gli allenamenti, le calorie e la distanza: sonno e battito del giorno non sono indicati.', en:'According to its page, Polar Flow writes workouts, calories and distance to Health Connect: sleep and day heart rate are not listed.'}, mod:[{n:'Orologi Polar', modi:['battito','hc']}, {n:'Verity Sense · H10 · H9', modi:['battito'], fascia:true}],
    battito:{it:'Sull’orologio apri la schermata prima dell’allenamento › Impostazioni › Impostazioni sport › Frequenza cardiaca › «Heart rate visible to all» acceso. Vale per quello sport e trasmette solo con l’allenamento aperto sull’orologio: l’allenamento che conta resta quello del TMS.',
      en:'On the watch open the pre-training screen › Settings › Sport settings › Heart rate › “Heart rate visible to all” on. It applies to that sport and broadcasts only while the training is open on the watch: the workout that counts is still the TMS one.'}},
  {m:'Samsung', app:'Samsung Health', hc:'shealth', hcDati:{s:['fc','passi','sonno']}, mod:[{n:'Galaxy Watch', modi:['hc']}],
    nota:{it:'Il Galaxy Watch non trasmette il battito col Bluetooth standard: per il battito in diretta serve una fascia cardio.', en:'The Galaxy Watch does not broadcast heart rate over standard Bluetooth: for live heart rate use a chest strap.'}},
  {m:'Google · Fitbit', app:'Fitbit', hc:'fitbit', hcDati:{s:['fc','passi','sonno']}, mod:[{n:'Google Pixel Watch · Fitbit', modi:['hc','battito']}],
    battito:{it:'Pixel Watch 3 e Fitbit Charge 6: scorri verso il basso sul quadrante e avvia la condivisione del battito. Non tutti i modelli lo fanno.', en:'Pixel Watch 3 and Fitbit Charge 6: swipe down on the clock face and start heart rate sharing. Not every model does it.'}},
  {m:'Coros', app:'Coros', hc:'coros', mod:[{n:'Orologi Coros', modi:['battito','hc']}],
    battito:{it:'Con un’attività aperta sull’orologio: dal quadrante apri Toolbox › «Broadcast HR». Mentre trasmette l’orologio tiene un solo collegamento Bluetooth: scollegalo dall’app Coros.', en:'With an activity open on the watch: from the watch face open Toolbox › “Broadcast HR”. While broadcasting the watch keeps only one Bluetooth link: disconnect it from the Coros app.'}},
  {m:'Suunto', app:'Suunto', hc:'suunto', mod:[{n:'Orologi Suunto', modi:['battito','hc']}],
    battito:{it:'Solo i modelli recenti aggiornati (Race, Race 2, Race S, Vertical 2): nelle impostazioni del modo sport accendi la trasmissione del battito («Heart rate broadcast»).', en:'Only recent updated models (Race, Race 2, Race S, Vertical 2): in the sport mode settings turn on heart rate broadcast.'}},
  {m:'Huawei · Honor', app:'Huawei Health', hc:'', mod:[{n:'Orologi e band Huawei e Honor', modi:['battito']}],
    battito:{it:'Sull’orologio: elenco delle app › Impostazioni › «HR Data Broadcasts» e tocca avvia. Se la voce non c’è, il modello non lo fa. Mentre trasmette l’orologio si scollega da Huawei Health.', en:'On the watch: app list › Settings › “HR Data Broadcasts” and tap start. If the option is missing, the model does not do it. While broadcasting the watch disconnects from Huawei Health.'},
    nota:{it:'Huawei Health non scrive in Health Connect: con Huawei arriva solo il battito in diretta.', en:'Huawei Health does not write to Health Connect: with Huawei you get live heart rate only.'}},
  {m:'Whoop', app:'Whoop', hc:'whoop', hcDati:{s:['sonno','rip','resp','spo2'], n:['passi']}, mod:[{n:'Whoop 4.0 · 5.0', modi:['battito','hc']}],
    battito:{it:'App Whoop › More › Device Settings › «Broadcast Heart Rate» (la luce lampeggia in blu). Un solo collegamento alla volta.', en:'Whoop app › More › Device Settings › “Broadcast Heart Rate” (the light flashes blue). One connection at a time.'}},
  {m:'Oura', app:'Oura', hc:'oura', hcDati:{s:['fc','hrv','sonno','fasi','rip']}, mod:[{n:'Anello Oura', modi:['hc']}],
    nota:{it:'L’anello Oura non trasmette il battito in diretta: per l’allenamento serve una fascia cardio.', en:'The Oura ring does not broadcast live heart rate: for workouts use a chest strap.'}},
  {m:'Withings', app:'Withings', hc:'withings', mod:[{n:'ScanWatch e altri', modi:['hc']}]},
  {m:'Fascia cardio', app:'', hc:'', mod:[{n:'Polar · Garmin HRM · Wahoo TICKR · Coospo · Decathlon…', modi:['battito'], fascia:true}]},
  {m:'Apple Watch', app:'', hc:'', mod:[{n:'Apple Watch', modi:[]}],
    nota:{it:'L’Apple Watch si usa solo con l’iPhone: col telefono Android non si collega. Per il battito in diretta usa una fascia cardio.', en:'The Apple Watch works only with an iPhone: it cannot connect to an Android phone. For live heart rate use a chest strap.'}},
  {m:'Altro', app:'', hc:'', mod:[{n:'Un altro dispositivo', modi:['battito','hc']}],
    battito:{it:'Se il tuo orologio ha una voce come «trasmetti il battito», «Heart rate broadcast» o «HR broadcast», accendila.', en:'If your watch has an option like “broadcast heart rate”, “Heart rate broadcast” or “HR broadcast”, turn it on.'}}];
function dispLegge(){ try{ const o=JSON.parse(localStorage.getItem(DISP_KEY)||'null'); if(o && o.m && o.n) return o; }catch(e){} return null; }
/* il dispositivo scelto, coi suoi modi; senza scelta lo si ricava da quello che c'è già (chiave o fascia salvata) */
function dispScelto(){
  let o=dispLegge();
  if(!o){ if(ZP.chiave) o={m:'Amazfit', n:'Helio Strap', dedotto:true}; else if(fcIdNoto()) o={m:'Fascia cardio', n:DISP.find(x=>x.m==='Fascia cardio').mod[0].n, dedotto:true}; else return null; }
  const M=DISP.find(x=>x.m===o.m); if(!M) return null; const mod=M.mod.find(x=>x.n===o.n); if(!mod) return null;
  return {m:M.m, n:mod.n, modi:mod.modi, app:mod.app||M.app, hc:M.hc, battito:M.battito, nota:M.nota, fascia:!!mod.fascia, dedotto:!!o.dedotto}; }
function dispHa(modo){ const d=dispScelto(); return !!(d && d.modi.indexOf(modo)>=0); }
/* il riquadro di un modo si vede se serve al dispositivo scelto (senza scelta, tutti come prima; il bracciale anche con la chiave) */
function dispVuole(modo){ try{ const d=dispScelto(); return !d || d.modi.indexOf(modo)>=0 || (modo==='zepp' && !!ZP.chiave); }catch(e){ return true; } }   /* anche prima che il catalogo sia pronto */
function dispNome(d){ if(!d) return ''; const n=tt(d.n);
  return (d.m==='Fascia cardio' || d.m==='Altro' || d.m==='Apple Watch' || n.toLowerCase().indexOf(d.m.split(' ')[0].toLowerCase())>=0)? n : d.m+' '+n; }
function dispSalva(m, n){ try{ localStorage.setItem(DISP_KEY, JSON.stringify({m:m, n:n})); }catch(e){} }

/* ── HEALTH CONNECT: lettura (window.tmsSalute, nativo.js → TmsSalutePlugin.java) e conversione nei campioni dell'Helio ── */
const HC={stato:'', motivo:'', inCorso:false, info:null, esito:null};
const HC_FASI={1:'sveglio', 3:'sveglio', 7:'sveglio', 4:'leggero', 5:'profondo', 6:'rem'};   /* stadi di SleepSessionRecord */
function hcPuo(){ return !!(window.tmsSalute && window.tmsSalute.leggi); }
function hcPronto(){ return !!(HC.info && HC.info.ok && HC.info.permessi && HC.info.permessi.battito && HC.info.permessi.sonno && HC.info.permessi.passi); }
async function hcControlla(){ if(!hcPuo()) return null; try{ HC.info=await window.tmsSalute.disponibile(); }catch(e){ HC.info={ok:false, motivo:'errore'}; } hcRender(); return HC.info; }
async function hcConsenti(){
  if(!hcPuo()) return; HC.stato=''; try{ await window.tmsSalute.permessi(); }catch(e){}
  await hcControlla(); if(hcPronto()){ HC.stato='consentito'; hcRender(); hcSincronizza(true); } else { HC.stato='errore'; HC.motivo=(HC.info && !HC.info.ok)? (HC.info.motivo||'android') : 'permessi'; hcRender(); } }
/* fra più app che scrivono lo stesso dato si tiene UNA sola fonte (niente doppioni): quella del produttore scelto, se c'è,
   se no la più presente */
function hcFonte(l, iSrc, pref){
  const c={}; l.forEach(x=>{ const s=String(x[iSrc]||''); c[s]=(c[s]||0)+1; });
  const fonti=Object.keys(c); if(!fonti.length) return null;
  return (pref && fonti.find(s=>s.indexOf(pref)>=0)) || fonti.sort((a,b)=>c[b]-c[a])[0]; }
/* r = {fc:[[t, bpm, fonte]], passi:[[da, a, n, fonte]], sonno:[[da, a, [[da, a, stadio]], fonte]], hrv, spo2, resp, rip:[[t, v, fonte]]};
   la finestra [da, a] si RIFÀ da Health Connect (è lei la fonte): dentro, i campioni di prima si tolgono */
function hcUnisci(r, da, a, pref){
  r=r||{}; const sceglie=(l, i)=>{ l=Array.isArray(l)? l : []; const f=hcFonte(l, i, pref); return f==null? [] : l.filter(x=>String(x[i]||'')===f); };
  const fuori=t=>!(t>=da && t<=a);
  [1, 73, 37, 38, 56, 58].forEach(k=>{ ZPD.s[k]=(ZPD.s[k]||[]).filter(v=>fuori(v[0])); });
  const min={}, M=t=>Math.floor(t/60000)*60000, cella=t=>(min[t]=min[t]||{b:0, n:0, p:0, haP:false});
  sceglie(r.fc, 2).forEach(x=>{ const t=+x[0], b=+x[1]; if(t>=da && t<=a && b>=25 && b<=250){ const c=cella(M(t)); c.b+=b; c.n++; } });
  const passiG={};
  sceglie(r.passi, 3).forEach(x=>{ const s=+x[0], e=Math.max(+x[1], s+1), n=+x[2]; if(!(n>0) || !(s>=da-86400000) || !(s<=a)) return;
    for(let t=M(s); t<e; t+=60000){ const q=(Math.min(e, t+60000)-Math.max(s, t))/(e-s); if(q<=0) continue;
      if(t>=da && t<=a){ const c=cella(t); c.p+=n*q; c.haP=true; }
      const g=dataLoc(new Date(t)); passiG[g]=(passiG[g]||0)+n*q; } });
  Object.keys(min).sort().forEach(t=>{ const c=min[t]; ZPD.s[1].push([+t, Math.round(c.p), c.n? Math.round(c.b/c.n) : 0]); });
  ZPD.s[1].sort((x,y)=>x[0]-y[0]);
  Object.keys(passiG).forEach(g=>{ const g0=new Date(g+'T00:00:00').getTime(); if(g0>=da) ZPD.passi[g]=Math.round(passiG[g]); });   /* solo i giorni letti per intero */
  const notti={}, finestre=[];
  sceglie(r.sonno, 3).forEach(x=>{ const s=+x[0], e=+x[1]; if(!(e>s) || e-s>20*3600000 || e<da || e>a+86400000) return;
    const st=Array.isArray(x[2])? x[2] : [], dett=st.some(f=>f[2]===4 || f[2]===5 || f[2]===6);
    const fasi=dett? st.filter(f=>+f[1]>+f[0]).map(f=>[Math.max(0, Math.round((+f[0]-s)/60000)), Math.round((+f[1]-s)/60000), HC_FASI[f[2]]||'leggero']) : [];
    const id=dataLoc(new Date(e)); finestre.push([s, e]);
    (notti[id]=notti[id]||[]).push({id:id, inizio:zpLoc(s), fine:zpLoc(e), fasi:fasi, _da:s, _a:e}); });
  Object.keys(notti).forEach(id=>{ const l=notti[id].sort((x,y)=>(y._a-y._da)-(x._a-x._da)), n=l[0];
    if(l.length>1) n.sonnellini=l.slice(1).map(z=>({inizio:z.inizio, fine:z.fine}));
    ZPD.notti[id]=n; });
  const metti=(k, l, i)=>{ sceglie(l, i).forEach(x=>{ const t=+x[0], v=+x[1]; if(t>=da && t<=a && isFinite(v)) ZPD.s[k].push([t, v]); }); ZPD.s[k].sort((x,y)=>x[0]-y[0]); };
  metti(73, r.hrv, 2); metti(56, r.resp, 2); metti(58, r.rip, 2); metti(37, r.spo2, 2);
  /* l'SpO2 dentro una notte vale anche come SpO2 della notte (tipo 38, come il bracciale) */
  ZPD.s[37].forEach(v=>{ if(v[0]>=da && v[0]<=a && finestre.some(w=>v[0]>=w[0] && v[0]<=w[1])) ZPD.s[38].push([v[0], v[1]]); });
  ZPD.s[38].sort((x,y)=>x[0]-y[0]);
  ZPD.fonte='hc';
  return {minuti:Object.keys(min).length, notti:Object.keys(notti).length, hrv:(r.hrv||[]).length, spo2:(r.spo2||[]).length}; }
async function hcSincronizza(manuale){
  if(!hcPuo() || HC.inCorso || !dispHa('hc')) return null;
  if(zpLockPreso()){ if(manuale){ HC.stato='errore'; HC.motivo='inCorso'; hcRender(); } return null; }
  HC.inCorso=true; HC.stato='leggo'; hcRender(); zpLock(true);
  let esito=null;
  try{
    ZPD=null; await zpdCarica();
    const a=Date.now(), da=a-((ZPD.fonte==='hc' && ZPD.ultima)? 3 : 7)*86400000;
    const r=await window.tmsSalute.leggi({da:da, a:a});
    if(!r || r.ok===false){ const e=new Error('lettura'); e.motivo=(r && r.motivo) || 'lettura'; throw e; }
    const d=dispScelto(); esito=hcUnisci(r, da, a, d && d.hc);
    zpPota(); esito.nuovi=zpPreparaEventi(); ZPD.ultima=Date.now(); ZPD.esito=esito; await zpdSalva();
    HC.stato='ok'; HC.esito=esito;
  }catch(e){ HC.stato='errore'; HC.motivo=(e && e.motivo) || 'lettura'; }
  finally{ HC.inCorso=false; zpLock(false); hcRender(); }
  if(esito){ colPresto(); widgetAggiorna(true); try{ if(!$('sal').hidden) renderSal(); }catch(e){} }
  return esito; }
async function hcSincAuto(){
  if(!hcPuo() || !dispHa('hc') || HC.inCorso) return;
  if(!HC.info) await hcControlla(); if(!hcPronto()) return;
  await zpdCarica(); if(ZPD.fonte==='hc' && Date.now()-(ZPD.ultima||0)<ZP_SINC_OGNI) return;
  return hcSincronizza(false); }
const HC_TESTI={
  android:{it:'Health Connect è nel sistema da Android 14: su questo telefono non c’è. Il battito in diretta funziona lo stesso.', en:'Health Connect is part of the system from Android 14: this phone does not have it. Live heart rate still works.'},
  assente:{it:'Health Connect non risponde: aggiorna Android o apri Health Connect una volta dalle Impostazioni del telefono.', en:'Health Connect does not respond: update Android or open Health Connect once from the phone settings.'},
  permessi:{it:'Il TMS non ha ancora il permesso di leggere sonno, passi e battito: tocca «Consenti in Health Connect» e accendi tutto.', en:'TMS is not yet allowed to read sleep, steps and heart rate: tap “Allow in Health Connect” and turn everything on.'},
  inCorso:{it:'Sto già leggendo in sottofondo: riprova fra un minuto.', en:'Already reading in the background: try again in a minute.'},
  lettura:{it:'Health Connect non ha dato i dati: riprova; se continua, apri Health Connect e controlla i permessi del TMS.', en:'Health Connect did not return the data: try again; if it goes on, open Health Connect and check TMS’s permissions.'},
  errore:{it:'Health Connect non risponde.', en:'Health Connect does not respond.'}};
function hcTestoStato(){
  if(!hcPuo()) return '';
  if(HC.inCorso) return tt('Leggo da Health Connect…');
  if(HC.stato==='errore') return L2(HC_TESTI[HC.motivo]||HC_TESTI.errore);
  if(HC.info && !HC.info.ok) return L2(HC_TESTI[HC.info.motivo]||HC_TESTI.assente);
  if(HC.info && !hcPronto()) return L2(HC_TESTI.permessi);
  if(HC.stato==='ok' && HC.esito){ const e=HC.esito;
    return tt('Letto da Health Connect')+': '+e.notti+' '+tt(e.notti===1? 'notte' : 'notti')+', '+e.minuti+' '+tt('minuti con passi o battito')+(e.hrv? ', HRV' : '')+(e.spo2? ', SpO2' : '')+'.'; }
  if(hcPronto()) return tt('Permessi dati. Tocca «Leggi adesso».');
  return ''; }
function hcRender(){
  notifAggiorna();
  const box=$('hc-box'); if(!box) return;
  box.hidden=!(hcPuo() && dispHa('hc'));
  const ok=hcPronto();
  const pl=$('hc-pill'); if(pl){ pl.textContent=ok? tt('consentito') : (HC.info && !HC.info.ok)? tt('non disponibile') : tt('da consentire'); pl.classList.toggle('si', ok); }
  impTendina('hc-box', ok);
  const st=$('hc-stato'); if(st) st.textContent=hcTestoStato();
  const c=$('hc-consenti'); if(c){ c.hidden=!!(HC.info && !HC.info.ok); c.disabled=HC.inCorso; }
  const l=$('hc-leggi'); if(l){ l.hidden=!ok; l.disabled=HC.inCorso; }
  const ap=$('hc-apri'); if(ap) ap.hidden=!(HC.info && HC.info.ok); }

/* ════ SALUTE DI APPLE per la web app su iPhone (06/12/2026) ════
   Marco: «e se facessimo una soluzione che si collega all'app di salute di apple, dato che di solito chi ha l'iphone ha
   tutto l'ecosistema?», poi «procediamo» (studio in Doc/coordinamento/IPHONE.md). Una pagina web non legge Salute
   (HealthKit): lo fa il comando «TMS Salute» dell'app Comandi (Doc/coordinamento/IPHONE_COMANDO.md, come si crea).
   Il giro: «Aggiorna da Salute» apre il comando (shortcuts://run-shortcut, col giorno da cui leggere), il comando copia i
   dati negli appunti; tornati qui, «Incolla i dati di Salute» li legge (un tocco: Safari chiede il permesso per gli
   appunti) e li passa a hcUnisci, come quelli di Health Connect su Android: da lì in avanti la strada è la stessa
   (zpPreparaEventi, eventi cifrati verso il PC). I dati non passano mai da un indirizzo web in chiaro.
   Il testo del comando: prima riga «TMS-SALUTE 1», poi una riga per campione «tipo;inizio;fine;valore;unità;fonte»,
   date ISO 8601; tipi fc, rip, passi, sonno (valore = la fase, in inglese o in italiano), spo2, resp, peso, grasso.
   L'HRV di Salute è SDNN, non RMSSD come quella del TMS: non si prende (da decidere con Marco).
   Si salvano solo i campioni come arrivano (regola dei dati grezzi); il peso e il grasso della bilancia vanno nelle
   pesate, come misure del dispositivo. */
const AP_COMANDO='TMS Salute';
const AP_COMANDO_URL='';   /* il link di iCloud del comando, quando Marco l'avrà creato (IPHONE_COMANDO.md) */
const AP_ATTESA_KEY='tms-apple-attesa', AP_BUCO=45*60000, AP_GIORNI=7, AP_GIORNI_DOPO=3;
const AP={stato:'', motivo:'', esito:null, pronto:false, inCorso:false, mano:false};
function apIos(){ try{ const u=navigator.userAgent||''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && (navigator.maxTouchPoints||0)>1); }catch(e){ return false; } }
function apPuo(){ return !window.TMS_APK_VERSIONE && apIos(); }
/* i numeri come li scrive l'iPhone nella lingua del telefono: «72,4» o «72.4»; con tutti e due i segni l'ultimo è la
   virgola dei decimali («1.234,5»); i passi (sempre interi) anche col separatore delle migliaia («1.200», «1,200», «1 200») */
function apNum(s, intero){
  let x=String(s==null? '' : s).replace(/[\s\u00a0\u202f']/g, '');
  if(intero && /^\d{1,3}(?:[.,]\d{3})+(?![.,]?\d)/.test(x)) x=x.replace(/^[\d.,]+/, q=>q.replace(/[.,]/g, ''));
  else { const g=x.match(/^-?\d{1,3}(?:([.,])\d{3})+([.,])\d/); if(g && g[1]!==g[2]) x=x.replace(/^-?[\d.,]+/, q=>{ const d=q.lastIndexOf(g[2]); return q.slice(0, d).replace(/[.,]/g, '')+'.'+q.slice(d+1); }); }
  const m=x.match(/-?\d+(?:[.,]\d+)?/); return m? parseFloat(m[0].replace(',', '.')) : NaN; }
/* le date: solo ISO 8601 con l'ora («2026-12-06T09:00:00+01:00»; anche «+0100»), come le scrive «Formatta data» del comando */
function apData(s){
  const x=String(s||'').trim(); if(!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(x)) return NaN;
  const t=Date.parse(x.replace(' ', 'T').replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return isFinite(t)? t : NaN; }
/* la fase del sonno di Salute → il codice di Health Connect (1 sveglio, 2 sonno senza fase, 4 leggero, 5 profondo, 6 REM);
   «a letto» non è sonno */
const AP_FASI=[[/bed|letto/i, 0], [/awake|svegli/i, 1], [/rem/i, 6], [/deep|profond/i, 5], [/core|principal|light|legger/i, 4], [/asleep|sonno|dorm|unspec|non spec/i, 2]];
function apFase(v){ const s=String(v||''); for(const x of AP_FASI){ if(x[0].test(s)) return x[1]; } return -1; }
function apLeggiTesto(testo){
  const righe=String(testo||'').replace(/\r/g, '').split('\n').map(x=>x.trim()).filter(Boolean);
  if(!righe.length || !/^TMS-SALUTE\b/i.test(righe[0])) return null;
  const r={fc:[], passi:[], sonno:[], rip:[], spo2:[], resp:[]}, fasi={}, pes={}, gra=[]; let lette=0, scartate=0;
  righe.slice(1).forEach(l=>{
    const c=l.split(';'), tipo=String(c[0]||'').trim().toLowerCase(), s=apData(c[1]), e0=apData(c[2]), v=apNum(c[3], tipo==='passi');
    const u=String(c[4]||'').trim().toLowerCase(), f=c.slice(5).join(';').trim()||'Salute', e=isFinite(e0)? e0 : s;
    let ok=isFinite(s);
    if(ok && tipo==='fc') ok=v>=25 && v<=250 && !!r.fc.push([s, v, f]);
    else if(ok && tipo==='rip') ok=v>=25 && v<=150 && !!r.rip.push([s, v, f]);
    else if(ok && tipo==='passi') ok=v>0 && v<100000 && !!r.passi.push([s, Math.max(e, s+1), v, f]);
    else if(ok && tipo==='spo2'){ const p=v<=1? v*100 : v; ok=p>=50 && p<=100 && !!r.spo2.push([s, p, f]); }
    else if(ok && tipo==='resp') ok=v>=4 && v<=60 && !!r.resp.push([s, v, f]);
    else if(ok && tipo==='sonno'){ const k=apFase(c[3]); ok=k>=0 && e>s; if(ok && k>0) (fasi[f]=fasi[f]||[]).push([s, e, k]); }
    else if(ok && tipo==='peso'){ const kg=/lb/.test(u)? v*0.45359237 : v; ok=kg>=10 && kg<=400; if(ok) pes[s]={t:s, peso:kg}; }
    else if(ok && tipo==='grasso'){ const p=v<=1? v*100 : v; ok=p>=1 && p<=75 && !!gra.push([s, p]); }
    else ok=false;
    if(ok) lette++; else scartate++; });
  /* il sonno arriva una fase per riga: le fasi vicine (meno di 45 minuti fra l'una e l'altra) fanno un sonno solo */
  Object.keys(fasi).forEach(f=>{ let cur=null;
    fasi[f].sort((x,y)=>x[0]-y[0]).forEach(x=>{ if(cur && x[0]-cur[1]<=AP_BUCO){ cur[1]=Math.max(cur[1], x[1]); cur[2].push(x); }
      else { if(cur) r.sonno.push([cur[0], cur[1], cur[2], f]); cur=[x[0], x[1], [x]]; } });
    if(cur) r.sonno.push([cur[0], cur[1], cur[2], f]); });
  /* le pesate: col grasso della stessa misura (entro 2 minuti) */
  const pesate=Object.keys(pes).map(k=>{ const p=pes[k], g=gra.find(x=>Math.abs(x[0]-p.t)<=120000), d=new Date(p.t);
    const o={id:'ap|'+new Date(p.t).toISOString(), data:dataLoc(d), ora:d.toTimeString().slice(0, 8), peso:+p.peso.toFixed(2)};
    if(g) o.grasso=+g[1].toFixed(1); return o; });
  return {r:r, pesate:pesate, lette:lette, scartate:scartate}; }
/* da quando leggere: 7 giorni la prima volta, poi gli ultimi 3 (Salute è la fonte: dentro la finestra si rifà tutto) */
function apDa(adesso){ const a=adesso||Date.now(); return a-((ZPD && ZPD.fonte==='apple' && ZPD.ultima)? AP_GIORNI_DOPO : AP_GIORNI)*86400000; }
function apAttesa(){ try{ const o=JSON.parse(localStorage.getItem(AP_ATTESA_KEY)||'null'); return (o && o.da>0 && Date.now()-o.t<30*60000)? o : null; }catch(e){ return null; } }
async function apAvvia(){
  if(!apPuo() || AP.inCorso) return;
  try{ ZPD=null; await zpdCarica(); }catch(e){}
  const a=Date.now(), da=apDa(a);
  try{ localStorage.setItem(AP_ATTESA_KEY, JSON.stringify({da:da, t:a})); }catch(e){}
  AP.pronto=true; AP.stato=''; apRender();
  location.href='shortcuts://run-shortcut?name='+encodeURIComponent(AP_COMANDO)+'&input=text&text='+encodeURIComponent(new Date(da).toISOString()); }
/* tornati dal comando: i dati sono negli appunti */
async function apIncolla(){
  if(!(navigator.clipboard && navigator.clipboard.readText)){ AP.mano=true; apRender(); return; }
  let testo='';
  try{ testo=await navigator.clipboard.readText(); }catch(e){ AP.mano=true; AP.stato='errore'; AP.motivo='appunti'; apRender(); return; }
  return apImporta(testo); }
async function apImporta(testo){
  const L=apLeggiTesto(testo);
  if(!L){ AP.stato='errore'; AP.motivo='formato'; AP.mano=true; apRender(); return null; }
  if(zpLockPreso()){ AP.stato='errore'; AP.motivo='inCorso'; apRender(); return null; }
  AP.inCorso=true; zpLock(true); let esito=null;
  try{
    ZPD=null; await zpdCarica();
    const at=apAttesa(), a=Date.now(), tutti=[].concat(L.r.fc, L.r.passi, L.r.rip, L.r.spo2, L.r.resp).map(x=>x[0]).concat(L.r.sonno.map(x=>x[0]));
    const da=at? at.da : (tutti.length? Math.min.apply(null, tutti) : a);
    esito=hcUnisci(L.r, da, a, null); ZPD.fonte='apple';
    zpPota(); esito.nuovi=zpPreparaEventi(); ZPD.ultima=Date.now(); ZPD.esito=esito; await zpdSalva();
    let np=0; L.pesate.forEach(p=>{ if(!PESATE.some(x=>x.id===p.id)){ PESATE.push(p); np++; } });
    if(np) await pesSalva();
    esito.pesate=np; esito.lette=L.lette; esito.scartate=L.scartate;
    AP.stato='ok'; AP.esito=esito; AP.pronto=false; AP.mano=false; azioneSegna();
    try{ localStorage.removeItem(AP_ATTESA_KEY); }catch(e){}
  }catch(e){ AP.stato='errore'; AP.motivo='lettura'; }
  finally{ AP.inCorso=false; zpLock(false); }
  if(esito){ colPresto(); try{ bilAggiornaMenu(); }catch(e){} try{ if(!$('sal').hidden) renderSal(); }catch(e){} }
  apRender(); return esito; }
const AP_TESTI={formato:{it:'Negli appunti non ci sono i dati del comando «TMS Salute». Riprova «Aggiorna da Salute».', en:'The clipboard does not hold the data of the «TMS Salute» shortcut. Try «Update from Health» again.'},
  appunti:{it:'Il telefono non ha dato gli appunti: incollali qui sotto.', en:'The phone did not give the clipboard: paste the data below.'},
  inCorso:{it:'Un’altra lettura è in corso: riprova fra poco.', en:'Another reading is in progress: try again shortly.'},
  lettura:{it:'Lettura non riuscita: riprova.', en:'Reading failed: try again.'}};
function apTestoStato(){
  if(AP.inCorso) return tt('Leggo i dati di Salute…');
  if(AP.stato==='errore') return L2(AP_TESTI[AP.motivo]||AP_TESTI.lettura);
  if(AP.stato==='ok' && AP.esito){ const e=AP.esito;
    return tt('Letto da Salute')+': '+e.notti+' '+tt(e.notti===1? 'notte' : 'notti')+', '+e.minuti+' '+tt('minuti con passi o battito')+(e.spo2? ', SpO2' : '')+(e.pesate? ', '+e.pesate+' '+tt(e.pesate===1? 'pesata' : 'pesate') : '')+'.'; }
  if(AP.pronto) return tt('Fatto il comando? Tocca «Incolla i dati di Salute».');
  const u=ZPD && ZPD.fonte==='apple' && ZPD.ultima;
  return u? tt('Ultimo aggiornamento')+': '+giornoBreve(dataLoc(new Date(u)))+' '+new Date(u).toTimeString().slice(0, 5) : tt('Non ancora letto: tocca «Aggiorna da Salute».'); }
function apIncollaHtml(){
  if(!AP.pronto && !AP.mano) return '';
  return (AP.pronto? '<button type="button" class="btn-big" data-ap="incolla">'+ico('check')+'<span>'+esc(tt('Incolla i dati di Salute'))+'</span></button>' : '')+
    (AP.mano? '<label class="col-lab">'+esc(tt('Incolla qui i dati del comando'))+'</label><textarea class="col-in" data-ap="testo" rows="3"></textarea>'+
      '<button type="button" class="btn-lite" data-ap="usa">'+ico('check')+'<span>'+esc(tt('Usa questi dati'))+'</span></button>' : ''); }
function apAggancia(box){ if(!box) return;
  box.querySelectorAll('[data-ap="incolla"]').forEach(b=>{ b.onclick=()=>{ apIncolla(); }; });
  box.querySelectorAll('[data-ap="usa"]').forEach(b=>{ b.onclick=()=>{ const t=box.querySelector('[data-ap="testo"]'); apImporta(t? t.value : ''); }; }); }
function apRender(){
  const si=apPuo();
  const box=$('ap-box');
  if(box){ box.hidden=!si;
    const pl=$('ap-pill'), u=ZPD && ZPD.fonte==='apple' && ZPD.ultima; if(pl){ pl.textContent=u? tt('collegato') : tt('da provare'); pl.classList.toggle('si', !!u); }
    const st=$('ap-stato'); if(st) st.textContent=si? apTestoStato() : '';
    const cm=$('ap-comando'); if(cm){ cm.hidden=!AP_COMANDO_URL; cm.onclick=()=>{ try{ window.open(AP_COMANDO_URL, '_blank'); }catch(e){} }; }
    const sl=$('ap-senza-link'); if(sl) sl.hidden=!!AP_COMANDO_URL;
    const lg=$('ap-leggi'); if(lg){ lg.disabled=AP.inCorso; lg.onclick=()=>{ apAvvia(); }; }
    const ib=$('ap-incolla-box'); if(ib){ ib.innerHTML=si? apIncollaHtml() : ''; apAggancia(ib); } }
  const sa=$('sal-ap'); if(sa){ sa.innerHTML=si && (AP.pronto || AP.mano || AP.stato)? '<div class="bil-stato">'+esc(apTestoStato())+'</div>'+apIncollaHtml() : ''; apAggancia(sa); } }
/* tornando alla pagina dopo il comando: il tasto per incollare */
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible' && apPuo() && apAttesa()){ AP.pronto=true; apRender(); } });

/* ── la scheda «Il tuo dispositivo» in Impostazioni e quali riquadri mostrare ── */
function dispRender(){
  const box=$('disp-box'); if(!box) return;
  box.hidden=!window.tmsBLE;
  const d=dispScelto();
  const nm=$('disp-nome'); if(nm) nm.textContent=d? dispNome(d) : tt('Nessun dispositivo scelto');
  const so=$('disp-sotto'); if(so) so.textContent=d? (d.modi.length? d.modi.map(x=>tt(DISP_MODO_NOME[x])).join(' · ') : tt('non si collega')) : tt('scegli il tuo e segui il tutorial');
  const co=$('disp-cosa'); if(co) co.innerHTML=d? dispDatiBreveHtml(d) : '';
  const sc=$('disp-scegli'); if(sc){ const t=sc.querySelector('span'); if(t) t.textContent=d? tt('Cambia dispositivo') : tt('Scegli il tuo dispositivo'); }
  const tu=$('disp-tutorial'); if(tu) tu.hidden=!d || !d.modi.length;
  /* i riquadri dei modi: senza scelta si vedono tutti, come prima */
  const si=m=>!d || d.modi.indexOf(m)>=0;
  { const f=$('fc-imp'); if(f) f.hidden=!window.tmsBLE || !si('battito'); }
  zpRender(); sempreRender(); hcRender(); apRender(); }
const DISP_MODO_NOME={zepp:'collegamento completo', battito:'battito in diretta', hc:'Health Connect'};
/* in Impostazioni: categoria, simbolo e i dati che arrivano (solo quelli sì o forse) */
function dispDatiBreveHtml(d){
  const M=DISP.find(x=>x.m===d.m), mod=M && M.mod.find(x=>x.n===d.n); if(!M || !mod) return dispCosaHtml(d);
  const v=dispDatiDi(M, mod), cat=dispCatDi(mod), p=dispPrivDi(mod);
  const l=DISP_DATI.filter(r=>v[r.k]!=='n').map(r=>(v[r.k]==='d'? '◐ ' : '')+L2(r.n));
  return '<div class="disp-testa-cat">'+dispBadge(cat)+(p? dispPrivIco(p, true) : '')+'</div>'+
    (l.length? '<p class="disp-spieg">'+esc(l.join(' · '))+'</p>' : '')+(d.nota? '<div class="disp-nota">'+esc(L2(d.nota))+'</div>' : ''); }
function dispCosaHtml(d){
  const l=[]; d.modi.forEach(m=>(DISP_COSA[m]||[]).forEach(x=>{ const t=L2(x); if(l.indexOf(t)<0) l.push(t); }));
  return (l.length? '<ul class="disp-lista">'+l.map(t=>'<li>'+ico('check')+'<span>'+esc(t)+'</span></li>').join('')+'</ul>' : '')+
    (d.nota? '<div class="disp-nota">'+esc(L2(d.nota))+'</div>' : ''); }

/* ── CATEGORIE, COLORI E SIMBOLI (30/11/2026, Marco: «dai dei codici cromatici e crea una tabella, servono nell'app per far
      capire a chi la utilizza quali dati verranno dati, e metti un simbolo accanto ad ogni dispositivo per chiarire se i dati
      sono completamente offline o comunque verranno inviati al sito del produttore»). Colori della palette dell'app.
   · 1 COMPLETO (verde)          tutto, direttamente dal dispositivo (Zepp OS con la chiave)
   · 2 BATTITO + GIORNO (blu)    battito in diretta col Bluetooth e dati del giorno da Health Connect
   · 3 SOLO GIORNO (viola)       dati del giorno da Health Connect, niente battito in diretta
   · 4 SOLO BATTITO (ocra)       battito in diretta durante l'allenamento, niente sonno né dati del giorno
   · 5 NON SI COLLEGA (grigio)
   SIMBOLO: lucchetto = «solo sul telefono» (i dati vanno dal dispositivo al TMS senza passare dal produttore: fasce cardio;
   Zepp OS con la chiave e l'app Zepp chiusa, che serve solo una volta per abbinare e prendere la chiave); nuvola = «passa
   dal produttore» (il dispositivo si usa con l'app del produttore, che salva i dati sui suoi server). ── */
const DISP_CAT={
  1:{n:{it:'Completo', en:'Complete'}, c:'var(--ok)', d:{it:'tutto, direttamente dal dispositivo', en:'everything, straight from the device'}},
  2:{n:{it:'Battito + giorno', en:'Heart rate + day'}, c:'#2b7a9a', d:{it:'battito in diretta e dati del giorno da Health Connect', en:'live heart rate and day data from Health Connect'}},
  3:{n:{it:'Solo giorno', en:'Day only'}, c:'var(--viola)', d:{it:'dati del giorno da Health Connect, niente battito in diretta', en:'day data from Health Connect, no live heart rate'}},
  4:{n:{it:'Solo battito', en:'Heart rate only'}, c:'var(--ocra)', d:{it:'battito in diretta, niente sonno né dati del giorno', en:'live heart rate, no sleep or day data'}},
  5:{n:{it:'Non si collega', en:'Does not connect'}, c:'var(--ink-4)', d:{it:'con un telefono Android non dà dati', en:'gives no data with an Android phone'}}};
const DISP_PRIV={
  telefono:{n:{it:'Solo sul telefono', en:'Phone only'}, ico:'lucchetto', d:{it:'i dati vanno dal dispositivo al TMS senza passare dal produttore', en:'data go from the device to TMS without going through the maker'}},
  produttore:{n:{it:'Passa dal produttore', en:'Goes through the maker'}, ico:'nuvola', d:{it:'il dispositivo si usa con l’app del produttore, che salva i dati sui suoi server', en:'the device is used with the maker’s app, which stores the data on its servers'}}};
function dispCatDi(mod){ const m=(mod && mod.modi)||[];
  return !m.length? 5 : m.indexOf('zepp')>=0? 1 : (m.indexOf('battito')>=0 && m.indexOf('hc')>=0)? 2 : m.indexOf('hc')>=0? 3 : 4; }
function dispPrivDi(mod){ const m=(mod && mod.modi)||[]; if(!m.length) return '';
  return (m.indexOf('zepp')>=0 || mod.fascia)? 'telefono' : 'produttore'; }
/* le righe della tabella dei dati: per categoria 's' sì, 'd' dipende (dal modello o da cosa scrive l'app), 'n' no */
const DISP_DATI=[
  {k:'live', n:{it:'Battito in diretta (allenamento)', en:'Live heart rate (workout)'}, v:{1:'d', 2:'s', 3:'n', 4:'s', 5:'n'}},
  {k:'sonno', n:{it:'Sonno', en:'Sleep'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'fasi', n:{it:'Fasi del sonno', en:'Sleep stages'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'punteggio', n:{it:'Punteggio del sonno', en:'Sleep score'}, v:{1:'s', 2:'n', 3:'n', 4:'n', 5:'n'}},
  {k:'passi', n:{it:'Passi', en:'Steps'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'fc', n:{it:'Battito del giorno', en:'Heart rate of the day'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'rip', n:{it:'Battito a riposo', en:'Resting heart rate'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'hrv', n:{it:'HRV', en:'HRV'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'spo2', n:{it:'SpO2', en:'SpO2'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'resp', n:{it:'Respirazione', en:'Breathing'}, v:{1:'s', 2:'d', 3:'d', 4:'n', 5:'n'}},
  {k:'stress', n:{it:'Stress', en:'Stress'}, v:{1:'s', 2:'n', 3:'n', 4:'n', 5:'n'}},
  {k:'pelle', n:{it:'Temperatura della pelle', en:'Skin temperature'}, v:{1:'d', 2:'n', 3:'n', 4:'n', 5:'n'}}];
const DISP_SEGNO={s:{c:'si', t:'●'}, d:{c:'forse', t:'◐'}, n:{c:'no', t:'—'}};
/* il segno disegnato (non un carattere: «●» e «◐» hanno grandezze diverse nei caratteri del telefono): pieno = sì,
   mezzo pieno = dipende, trattino = no; nel colore della categoria */
function dispPunto(v, col){ const s=DISP_SEGNO[v]||DISP_SEGNO.n;
  return '<i class="pt pt-'+(v||'n')+'" style="--c:'+(col||'var(--ink-3)')+'" role="img" aria-label="'+esc(tt(v==='s'? 'sì' : v==='d'? 'dipende dal modello o dall’app' : 'no'))+'"></i>'; }
/* i valori di UN dispositivo: quelli della sua categoria, corretti con quello che si sa della sua app (hcDati: s confermati,
   n che non scrive) e coi casi noti (Helio Strap col battito in diretta) */
function dispDatiDi(M, mod){
  const cat=dispCatDi(mod), out={};
  DISP_DATI.forEach(r=>{ let v=r.v[cat];
    if(v==='d' && (cat===2 || cat===3) && M.hcDati && r.k!=='live'){ if((M.hcDati.s||[]).indexOf(r.k)>=0) v='s'; else if((M.hcDati.n||[]).indexOf(r.k)>=0) v='n'; }
    if(r.k==='live' && cat===1 && (mod.modi||[]).indexOf('battito')>=0) v='s';
    if(r.k==='fasi' && v==='s' && (M.hcDati && (M.hcDati.n||[]).indexOf('fasi')>=0)) v='n';
    out[r.k]=v; });
  return out; }
function dispBadge(cat){ const C=DISP_CAT[cat]; if(!C) return '';
  return '<span class="disp-cat" style="color:'+C.c+'"><i style="background:'+C.c+'"></i>'+esc(L2(C.n))+'</span>'; }
function dispPrivIco(p, conTesto){ const P=DISP_PRIV[p]; if(!P) return '';
  return '<span class="disp-priv '+p+'" title="'+esc(L2(P.n))+'">'+ico(P.ico)+(conTesto? '<span>'+esc(L2(P.n))+'</span>' : '')+'</span>'; }
/* la tabella: righe i dati, colonne le cinque categorie; sotto, la legenda e i dispositivi di ogni categoria */
function dispTabellaHtml(){
  const cats=[1,2,3,4,5];
  let h='<p class="disp-spieg">'+esc(tt('Quali dati arrivano al TMS da ogni tipo di dispositivo.'))+'</p>'+
    '<div class="disp-leg">'+cats.map(c=>'<span><b style="color:'+DISP_CAT[c].c+'">'+c+'</b> '+esc(L2(DISP_CAT[c].n))+'</span>').join('')+'</div>'+
    '<div class="disp-tab-w"><table class="disp-tab"><thead><tr><th></th>'+
    cats.map(c=>'<th style="color:'+DISP_CAT[c].c+'"><i style="background:'+DISP_CAT[c].c+'"></i>'+c+'</th>').join('')+'</tr></thead><tbody>'+
    DISP_DATI.map(r=>'<tr><th>'+esc(L2(r.n))+'</th>'+cats.map(c=>'<td class="'+DISP_SEGNO[r.v[c]].c+'">'+dispPunto(r.v[c], DISP_CAT[c].c)+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div>'+
    '<div class="disp-leg"><span>'+dispPunto('s')+esc(tt('sì'))+'</span><span>'+dispPunto('d')+esc(tt('dipende dal modello o dall’app'))+'</span><span>'+dispPunto('n')+esc(tt('no'))+'</span></div>'+
    '<div class="disp-leg">'+Object.keys(DISP_PRIV).map(p=>'<span>'+dispPrivIco(p)+esc(L2(DISP_PRIV[p].n))+': '+esc(L2(DISP_PRIV[p].d))+'</span>').join('')+'</div>';
  cats.forEach(c=>{ const l=[];
    DISP.forEach(M=>M.mod.forEach(x=>{ if(dispCatDi(x)===c && M.m!=='Altro') l.push(dispPrivIco(dispPrivDi(x))+'<span>'+esc(dispNome({m:M.m, n:x.n}))+'</span>'); }));
    if(l.length) h+='<div class="disp-gruppo"><div class="disp-gruppo-t">'+dispBadge(c)+'<small>'+esc(L2(DISP_CAT[c].d))+'</small></div><ul>'+l.map(x=>'<li>'+x+'</li>').join('')+'</ul></div>'; });
  return h; }
/* i dati del dispositivo scelto, coi segni, per il passo «Cosa otterrai» */
function dispDatiHtml(d){
  const M=DISP.find(x=>x.m===d.m), mod=M && M.mod.find(x=>x.n===d.n); if(!M || !mod) return '';
  const v=dispDatiDi(M, mod), cat=dispCatDi(mod), p=dispPrivDi(mod);
  return '<div class="disp-testa-cat">'+dispBadge(cat)+(p? dispPrivIco(p, true) : '')+'</div>'+
    (p? '<p class="disp-spieg">'+esc(L2(DISP_PRIV[p].d))+(mod.modi.indexOf('zepp')>=0? ' '+esc(tt('(l’app del produttore serve una volta, per abbinarlo e prendere la chiave)')) : '')+'.</p>' : '')+
    '<ul class="disp-dati">'+DISP_DATI.map(r=>'<li class="'+DISP_SEGNO[v[r.k]].c+'">'+dispPunto(v[r.k], DISP_CAT[cat].c)+'<span>'+esc(L2(r.n))+'</span></li>').join('')+'</ul>'+
    ((cat===2 || cat===3)? '<p class="disp-spieg">'+dispPunto('d', DISP_CAT[cat].c)+' '+esc(tt('= dipende da cosa l’app del produttore scrive in Health Connect: si vede dopo la prima lettura.'))+'</p>' : ''); }

/* ── QUALE SCEGLIERE (30/11/2026, Marco: «crea un elenco di dispositivi consigliati per prestazioni (analisi super partes
      che prende in considerazione solo la qualità dei sensori del device), privacy e compatibilità con il TMS»).
   · SENSORI: solo studi indipendenti di validazione (abstract verificati su Europe PMC il 30/11/2026); dove non ci sono
     studi il dispositivo non si classifica (non vuol dire che sia scarso). L'Apple Watch non c'è: con Android non va.
   · PRIVACY: account necessario, dati sui server del produttore, e da dove passano i dati che arrivano al TMS (pagine dei
     produttori e Mozilla «Privacy Not Included», novembre 2026).
   · COMPATIBILITÀ: le categorie del TMS (quanti dati arrivano e quanto è provato). ── */
const DISP_CONSIGLI=[
  {t:{it:'Qualità dei sensori', en:'Sensor quality'},
   a:{it:'Solo studi indipendenti, confrontati con l’ECG o con la polisonnografia.', en:'Only independent studies, compared with ECG or polysomnography.'},
   l:[{it:'<b>Fascia cardio da petto (Polar H10)</b>: la più vicina all’ECG durante l’allenamento (concordanza 0,996 per la fascia Polar H7; la H10 rileva correttamente il 99,6 % degli intervalli fra i battiti) e per l’HRV.',
       en:'<b>Chest strap (Polar H10)</b>: the closest to ECG during exercise (agreement 0.996 for the Polar H7 strap; the H10 correctly detects 99.6 % of beat-to-beat intervals) and for HRV.'},
     {it:'<b>Oura</b>: battito e RMSSD della notte accurati rispetto all’ECG; il κ più alto fra i sei dispositivi confrontati nel riconoscere sonno e veglia (0,51).',
       en:'<b>Oura</b>: night heart rate and RMSSD accurate against ECG; the highest κ of six devices compared at telling sleep from wake (0.51).'},
     {it:'<b>Garmin</b>: battito al polso accettabile in allenamento (concordanza 0,81 per il Forerunner 235, dietro Apple Watch e TomTom); sonno sotto la media (κ 0,35).',
       en:'<b>Garmin</b>: acceptable wrist heart rate in exercise (agreement 0.81 for the Forerunner 235, behind Apple Watch and TomTom); below-average sleep (κ 0.35).'},
     {it:'<b>Whoop e orologi Polar</b>: sonno nella media (κ 0,44).', en:'<b>Whoop and Polar watches</b>: average sleep (κ 0.44).'},
     {it:'<b>Samsung e Fitbit</b>: passi accurati in laboratorio; il battito è più variabile e il Fitbit tende a sottostimarlo.', en:'<b>Samsung and Fitbit</b>: accurate steps in the lab; heart rate is more variable and Fitbit tends to underestimate it.'},
     {it:'<b>Xiaomi</b>: sonno poco preciso (Mi Band 5: κ 0,22, riconosce la veglia solo nel 35 % dei casi).', en:'<b>Xiaomi</b>: imprecise sleep (Mi Band 5: κ 0.22, recognises wake only 35 % of the time).'}],
   n:{it:'Amazfit, Huawei, Coros, Suunto e Withings: nessuno studio indipendente trovato, quindi non si classificano. Nessun dispositivo da polso eguaglia la fascia negli sforzi intensi, e nelle fasi del sonno tutti sono solo da scarsi a moderati (κ 0,20–0,52).',
      en:'Amazfit, Huawei, Coros, Suunto and Withings: no independent study found, so they are not ranked. No wrist device matches a chest strap in hard efforts, and at sleep stages all of them are only fair to moderate (κ 0.20–0.52).'}},
  {t:{it:'Privacy', en:'Privacy'},
   a:{it:'Chi vede i tuoi dati oltre a te e al tuo personal.', en:'Who sees your data besides you and your coach.'},
   l:[{it:'<b>Fasce cardio</b> (Polar H10 e H9, Verity Sense, Garmin HRM, Wahoo TICKR): il battito arriva al TMS col Bluetooth standard, senza app né account. Le Polar di serie si fanno leggere da chiunque sia vicino.',
       en:'<b>Heart rate straps</b> (Polar H10 and H9, Verity Sense, Garmin HRM, Wahoo TICKR): heart rate reaches TMS over standard Bluetooth, with no app or account. Polar straps can be read by anyone nearby by default.'},
     {it:'<b>Amazfit (Zepp OS) col TMS</b>: l’account Zepp serve una volta, per abbinarlo e prendere la chiave; poi, con l’app Zepp chiusa, i dati vanno solo al telefono e al tuo personal.',
       en:'<b>Amazfit (Zepp OS) with TMS</b>: the Zepp account is needed once, to pair it and get the key; then, with the Zepp app closed, data go only to the phone and your coach.'},
     {it:'<b>Garmin, orologi Polar, Samsung, Xiaomi, Suunto</b>: usati con l’app del produttore, i dati vanno sui suoi server (Polar e Suunto in Europa); Samsung e Xiaomi lasciano spegnere la sincronizzazione col cloud.',
       en:'<b>Garmin, Polar watches, Samsung, Xiaomi, Suunto</b>: used with the maker’s app, data go to its servers (Polar and Suunto in Europe); Samsung and Xiaomi let you turn cloud sync off.'},
     {it:'<b>Fitbit e Pixel Watch, Huawei, Oura, Whoop</b>: account obbligatorio (Google, HUAWEI ID) o abbonamento; con Oura e Whoop i dati passano per forza dal loro cloud.',
       en:'<b>Fitbit and Pixel Watch, Huawei, Oura, Whoop</b>: mandatory account (Google, HUAWEI ID) or subscription; with Oura and Whoop data always go through their cloud.'}],
   n:{it:'Coros e Withings: non abbiamo trovato informazioni verificate.', en:'Coros and Withings: no verified information found.'}},
  {t:{it:'Compatibilità col TMS', en:'Compatibility with TMS'},
   a:{it:'Quanti dati arrivano al TMS e quanto è provato.', en:'How much data reaches TMS and how well it is tested.'},
   l:[{it:'<b>Amazfit Helio Strap</b>: provato col TMS; tutti i dati, direttamente.', en:'<b>Amazfit Helio Strap</b>: tested with TMS; all data, directly.'},
     {it:'<b>Altri Amazfit Zepp OS</b> (Active, Balance, Bip 5 e 6, Cheetah, GTR e GTS, T-Rex, Band 7) e Xiaomi Smart Band 7: stesso collegamento, ancora da provare.',
       en:'<b>Other Amazfit Zepp OS</b> (Active, Balance, Bip 5 and 6, Cheetah, GTR and GTS, T-Rex, Band 7) and Xiaomi Smart Band 7: same connection, still to be tested.'},
     {it:'<b>Garmin, Whoop, Pixel Watch 3, Coros</b>: battito in diretta e dati del giorno da Health Connect.', en:'<b>Garmin, Whoop, Pixel Watch 3, Coros</b>: live heart rate and day data from Health Connect.'},
     {it:'<b>Oura, Samsung Galaxy Watch</b>: dati del giorno; per gli allenamenti serve una fascia cardio.', en:'<b>Oura, Samsung Galaxy Watch</b>: day data; for workouts a heart rate strap is needed.'},
     {it:'<b>Fasce cardio</b>: solo il battito, ma il più preciso; da sole o insieme a un dispositivo che dà i dati del giorno.', en:'<b>Heart rate straps</b>: heart rate only, but the most accurate; on their own or alongside a device that gives day data.'}]}];
const DISP_FONTI='Gillinov S et al. (2017) Med Sci Sports Exerc 49(8):1697–1703 · Gilgen-Ammann R et al. (2019) Eur J Appl Physiol 119(7):1525–1532 · '+
  'Fuller D et al. (2020) JMIR Mhealth Uhealth 8(9):e18694 · Miller DJ et al. (2022) Sensors 22(16):6317 · Cao R et al. (2022) J Med Internet Res 24(1):e27487 · '+
  'Chinoy ED et al. (2021) Sleep 44(5):zsaa291 · Concheiro-Moscoso P et al. (2023) J Med Internet Res 25:e42073 · Mozilla Foundation, Privacy Not Included; pagine sulla privacy dei produttori.';
function dispConsigliHtml(){
  return '<div class="disp-cons">'+DISP_CONSIGLI.map(s=>'<h4>'+esc(L2(s.t))+'</h4><p class="disp-spieg">'+esc(L2(s.a))+'</p><ol>'+s.l.map(x=>'<li>'+L2(x)+'</li>').join('')+'</ol>'+
    (s.n? '<p class="disp-spieg">'+esc(L2(s.n))+'</p>' : '')).join('')+
    '<p class="disp-spieg">'+esc(tt('L’Apple Watch non è nell’elenco: con un telefono Android non si collega.'))+'</p>'+
    '<div class="disp-fonti"><b>'+esc(tt('Fonti'))+'</b> · '+esc(DISP_FONTI)+'</div></div>'; }

/* ── il pannello: scelta di marca e modello, riepilogo e TUTORIAL a passi ── */
const DT={vista:'', m:null, n:null, passi:[], i:0, posti:[]};
function dispApri(){ DT.vista='marche'; DT.m=null; DT.n=null; dispPanello(); const ov=$('dispov'); if(ov) ov.style.display='flex'; }
function dispChiudi(){ dispRimetti(); const ov=$('dispov'); if(ov) ov.style.display='none'; DT.vista=''; dispRender(); }
/* gli stati in diretta (fascia, bracciale, Health Connect) si SPOSTANO nel passo del tutorial che li usa e tornano al loro
   posto dopo: così restano gli stessi elementi, coi loro comandi, e si aggiornano da soli */
function dispSposta(ids, dove){ ids.forEach(id=>{ const el=$(id); if(!el || !dove) return;
  const seg=document.createComment('posto-'+id); el.parentNode.insertBefore(seg, el); DT.posti.push([el, seg]); dove.appendChild(el); }); }
function dispRimetti(){ DT.posti.forEach(([el, seg])=>{ if(seg.parentNode){ seg.parentNode.insertBefore(el, seg); seg.parentNode.removeChild(seg); } }); DT.posti=[]; }
function dispPasso(t, h, az){ return {t:t, h:h, az:az||''}; }
function dispPassi(d){
  const P=[], app=d.app||'';
  P.push(dispPasso({it:'Cosa otterrai', en:'What you will get'}, {it:'', en:''}, 'cosa'));
  if(!d.modi.length) return P;
  if(d.modi.indexOf('zepp')>=0){
    P.push(dispPasso({it:'Abbinalo con '+app, en:'Pair it with '+app},
      {it:'Installa l’app <b>'+esc(app)+'</b>, abbina il tuo '+esc(d.m+' '+d.n)+' e aggiorna il firmware. Dopo <b>non dissociarlo</b>: dissociandolo (o col ripristino di fabbrica) la chiave cambia.',
       en:'Install the <b>'+esc(app)+'</b> app, pair your '+esc(d.m+' '+d.n)+' and update its firmware. Afterwards <b>do not unpair it</b>: unpairing (or a factory reset) changes the key.'}));
    P.push(dispPasso({it:'Prendi la chiave', en:'Get the key'},
      {it:'La <b>chiave del bracciale</b> (32 lettere e numeri) la dà l’account '+esc(app)+'. Il modo più semplice è da un computer: la guida di Gadgetbridge «Huami/Xiaomi server pairing» spiega come leggerla entrando col tuo account. Se non te la senti, <b>chiedi al tuo personal</b>: te la prepara lui. La chiave resta solo su questo telefono.',
       en:'The <b>band key</b> (32 letters and digits) comes from your '+esc(app)+' account. The easiest way is from a computer: Gadgetbridge’s “Huami/Xiaomi server pairing” guide explains how to read it by signing in with your account. If you are not comfortable with it, <b>ask your coach</b>: they will prepare it. The key stays only on this phone.'}, 'guida-chiave'));
    P.push(dispPasso({it:'Incolla la chiave', en:'Paste the key'}, {it:'Incolla qui la chiave e tocca «Salva la chiave».', en:'Paste the key here and tap “Save the key”.'}, 'chiave'));
    P.push(dispPasso({it:'Battito in diretta', en:'Live heart rate'},
      {it:'Nell’app '+esc(app)+': Dispositivo › il tuo '+esc(d.m)+' › Monitoraggio della salute › accendi <b>«Heart Rate Push»</b>, se il tuo modello ce l’ha. Così il TMS riceve il battito durante gli allenamenti.',
       en:'In the '+esc(app)+' app: Device › your '+esc(d.m)+' › Health Monitoring › turn on <b>“Heart Rate Push”</b>, if your model has it. Then TMS receives the heart rate during workouts.'}));
    P.push(dispPasso({it:'Chiudi '+app, en:'Close '+app},
      {it:'Chiudi l’app '+esc(app)+' (Impostazioni del telefono › App › '+esc(app)+' › <b>Arresto forzato</b>): il bracciale accetta un collegamento alla volta. Riaprila solo per aggiornare il firmware.',
       en:'Close the '+esc(app)+' app (phone Settings › Apps › '+esc(app)+' › <b>Force stop</b>): the band accepts one connection at a time. Open it again only to update the firmware.'}));
    P.push(dispPasso({it:'Prova e sincronizza', en:'Test and sync'}, {it:'Tocca «Prova collegamento», poi «Sincronizza»: arrivano sonno e dati del giorno. Lascia acceso «Tieni sempre collegato»: il telefono li scarica da solo ogni 30 minuti.', en:'Tap “Test connection”, then “Sync”: sleep and day data arrive. Leave “Keep always connected” on: the phone downloads them by itself every 30 minutes.'}, 'zepp'));
  }
  if(d.modi.indexOf('battito')>=0 && d.modi.indexOf('zepp')<0){
    P.push(dispPasso({it:d.fascia? 'Indossala' : 'Accendi la trasmissione del battito', en:d.fascia? 'Put it on' : 'Turn on heart rate broadcast'},
      d.fascia? {it:'Indossala: le fasce da petto con gli elettrodi bagnati. Trasmette da sola, senza app.', en:'Put it on: chest straps with wet electrodes. It broadcasts by itself, no app needed.'} : (d.battito||DISP[DISP.length-1].battito)));
    P.push(dispPasso({it:'Collega', en:'Connect'}, {it:'Tocca «Cerca» e scegli il tuo dispositivo nell’elenco. Si collega da solo anche le volte dopo, all’inizio degli allenamenti.', en:'Tap “Search” and pick your device from the list. It reconnects by itself the next times, when workouts start.'}, 'fascia'));
  }
  if(d.modi.indexOf('hc')>=0){
    P.push(dispPasso({it:'Health Connect', en:'Health Connect'}, {it:'Sonno e dati del giorno arrivano da <b>Health Connect</b>, l’archivio della salute di Android. Serve Android 14 o più recente.', en:'Sleep and day data come from <b>Health Connect</b>, Android’s health store. Android 14 or later is needed.'}, 'hc-controllo'));
    P.push(dispPasso({it:app? 'Collega '+app+' a Health Connect' : 'Collega l’app del dispositivo', en:app? 'Link '+app+' to Health Connect' : 'Link the device’s app'},
      {it:'Installa e apri l’app <b>'+esc(app||'del tuo dispositivo')+'</b> e abbina il dispositivo. Poi nell’app cerca la voce <b>«Health Connect»</b> (di solito in Impostazioni, App collegate, Partner o Integrazioni) e consenti di scrivere tutti i dati. Il nome del menu può cambiare con le versioni dell’app.',
       en:'Install and open the <b>'+esc(app||'device')+'</b> app and pair the device. Then in the app look for <b>“Health Connect”</b> (usually in Settings, Connected apps, Partners or Integrations) and allow it to write all data. The menu name may change between app versions.'}));
    P.push(dispPasso({it:'Consenti al TMS di leggere', en:'Allow TMS to read'}, {it:'Tocca «Consenti in Health Connect» e accendi tutte le voci: il TMS legge soltanto, non scrive niente.', en:'Tap “Allow in Health Connect” and turn on every item: TMS only reads, it writes nothing.'}, 'hc'));
    P.push(dispPasso({it:'Leggi i dati', en:'Read the data'}, {it:'Tocca «Leggi adesso». I dati arrivano quando l’app '+esc(app||'del dispositivo')+' sincronizza: aprila ogni tanto. Il TMS li rilegge da solo quando apri l’app.', en:'Tap “Read now”. Data arrive when the '+esc(app||'device')+' app syncs: open it now and then. TMS reads them again by itself when you open the app.'}, 'hc-leggi'));
  }
  P.push(dispPasso({it:'Fatto', en:'Done'}, {it:'Gli allenamenti si avviano <b>sempre dal TMS</b> (Allenamento › Palestra o Cardio): quelli avviati sull’orologio o nella sua app non entrano. Il dispositivo si cambia da qui, quando vuoi.', en:'Workouts always start <b>from TMS</b> (Training › Gym or Cardio): those started on the watch or in its app do not count. You can change the device from here whenever you like.'}));
  return P; }
function dispPanello(){
  const c=$('disp-corpo'), ind=$('disp-ind'), av=$('disp-av'), tit=$('disp-tit'); if(!c) return;
  dispRimetti();
  if(DT.vista==='marche'){
    tit.textContent=tt('Il tuo dispositivo');
    c.innerHTML='<p class="disp-spieg">'+esc(tt('Scegli la marca: poi il modello, e il TMS ti guida passo per passo.'))+'</p>'+
      '<div class="disp-guide"><button type="button" class="btn-lite" id="disp-vedi-tab">'+ico('strati')+'<span>'+esc(tt('Quali dati dà ogni dispositivo'))+'</span></button>'+
      '<button type="button" class="btn-lite" id="disp-vedi-cons">'+ico('stella')+'<span>'+esc(tt('Quale scegliere?'))+'</span></button></div>'+
      '<div class="disp-marche">'+DISP.map((M,i)=>{ const cats=[...new Set(M.mod.map(dispCatDi))].sort(), pr=[...new Set(M.mod.map(dispPrivDi).filter(Boolean))];
        return '<button type="button" class="disp-marca" data-disp-m="'+i+'"><span class="disp-marca-n">'+esc(tt(M.m))+'</span><span class="disp-marca-s">'+
          cats.map(k=>'<i style="background:'+DISP_CAT[k].c+'" title="'+esc(L2(DISP_CAT[k].n))+'"></i>').join('')+pr.map(p=>dispPrivIco(p)).join('')+'</span></button>'; }).join('')+'</div>';
    ind.hidden=true; av.hidden=true;
    $('disp-vedi-tab').onclick=()=>{ DT.vista='tabella'; dispPanello(); };
    $('disp-vedi-cons').onclick=()=>{ DT.vista='consigli'; dispPanello(); };
    c.querySelectorAll('[data-disp-m]').forEach(b=>{ b.onclick=()=>{ const M=DISP[+b.getAttribute('data-disp-m')]; DT.m=M.m;
      if(M.mod.length===1){ DT.n=M.mod[0].n; dispTutorialInizia(); } else { DT.vista='modelli'; dispPanello(); } }; });
    return; }
  if(DT.vista==='modelli'){
    const M=DISP.find(x=>x.m===DT.m); tit.textContent=tt(M.m);
    c.innerHTML='<div class="disp-modelli">'+M.mod.map((x,i)=>'<button type="button" class="disp-mod" data-disp-n="'+i+'"><span>'+esc(tt(x.n))+'</span>'+
      '<span class="disp-testa-cat">'+dispBadge(dispCatDi(x))+(dispPrivDi(x)? dispPrivIco(dispPrivDi(x), true) : '')+'</span></button>').join('')+'</div>';
    ind.hidden=false; av.hidden=true; ind.onclick=()=>{ DT.vista='marche'; dispPanello(); };
    c.querySelectorAll('[data-disp-n]').forEach(b=>{ b.onclick=()=>{ DT.n=M.mod[+b.getAttribute('data-disp-n')].n; dispTutorialInizia(); }; });
    return; }
  if(DT.vista==='tabella' || DT.vista==='consigli'){
    tit.textContent=DT.vista==='tabella'? tt('Quali dati dà ogni dispositivo') : tt('Quale scegliere?');
    c.innerHTML=DT.vista==='tabella'? dispTabellaHtml() : dispConsigliHtml();
    ind.hidden=false; av.hidden=true; ind.onclick=()=>{ DT.vista='marche'; dispPanello(); };
    try{ c.scrollTop=0; }catch(e){} return; }
  /* tutorial */
  const d=dispScelto(), p=DT.passi[DT.i]; if(!d || !p){ dispChiudi(); return; }
  tit.textContent=dispNome(d);
  let h='<div class="disp-passo"><div class="disp-n">'+esc(tt('Passo'))+' '+(DT.i+1)+' '+esc(tt('di'))+' '+DT.passi.length+'</div><h4>'+esc(L2(p.t))+'</h4>';
  if(p.az==='cosa') h+=dispDatiHtml(d)+(d.nota? '<div class="disp-nota">'+esc(L2(d.nota))+'</div>' : '')+'<p class="disp-spieg">'+esc(tt('Gli allenamenti si avviano sempre dal TMS.'))+'</p>';
  else h+='<p>'+L2(p.h)+'</p>';
  h+='<div class="disp-az" id="disp-az"></div></div>';
  c.innerHTML=h;
  const az=$('disp-az'), bt=(id, testo, icona, fn)=>{ const b=document.createElement('button'); b.type='button'; b.className='btn-big'; b.id=id;
    b.innerHTML=ico(icona)+'<span>'+esc(testo)+'</span>'; b.onclick=fn; az.appendChild(b); return b; };
  if(p.az==='guida-chiave'){ const a=document.createElement('a'); a.className='btn-lite'; a.href='https://gadgetbridge.org/basics/pairing/huami-xiaomi-server/'; a.target='_blank'; a.rel='noopener';
    a.innerHTML=ico('esterno')+'<span>'+esc(tt('Apri la guida di Gadgetbridge'))+'</span>'; az.appendChild(a); }
  if(p.az==='chiave'){ dispSposta(['zp-chiave-stato', 'zp-chiave-box', 'zp-stato'], az); }
  if(p.az==='zepp'){ dispSposta(['zp-stato', 'zp-sotto', 'zp-sinc-stato', 'zp-prova', 'zp-sinc'], az); }
  if(p.az==='fascia'){ bt('disp-cerca', tt('Cerca'), 'ricarica', ()=>fcAvvia()); dispSposta(['fc-stato', 'fc-sotto', 'fc-trovati'], az); }
  if(p.az==='hc-controllo'){ const s=document.createElement('div'); s.className='bil-stato'; s.id='disp-hc-ok'; az.appendChild(s);
    hcControlla().then(i=>{ const el=$('disp-hc-ok'); if(el) el.textContent=!hcPuo()? tt('Health Connect si usa solo nell’app installata (APK).') : (i && i.ok)? tt('Su questo telefono Health Connect c’è.') : L2(HC_TESTI[(i && i.motivo)||'assente']||HC_TESTI.assente); }); }
  if(p.az==='hc'){ dispSposta(['hc-consenti', 'hc-stato'], az); }
  if(p.az==='hc-leggi'){ dispSposta(['hc-leggi', 'hc-stato'], az); hcRender(); }
  ind.hidden=false; av.hidden=false;
  ind.onclick=()=>{ if(DT.i>0){ DT.i--; dispPanello(); } else { DT.vista='marche'; dispPanello(); } };
  av.querySelector('span').textContent=DT.i===DT.passi.length-1? tt('Fine') : tt('Avanti');
  av.onclick=()=>{ if(DT.i<DT.passi.length-1){ DT.i++; dispPanello(); } else dispChiudi(); };
  try{ c.scrollTop=0; }catch(e){} }
function dispTutorialInizia(){
  dispSalva(DT.m, DT.n); const d=dispScelto(); if(!d) return;
  DT.passi=dispPassi(d); DT.i=0; DT.vista='tutorial'; dispPanello(); dispRender();
  if(d.modi.indexOf('hc')>=0) hcControlla(); }
function dispRivedi(){ const d=dispScelto(); if(!d) return dispApri(); DT.m=d.m; DT.n=d.n; DT.passi=dispPassi(d); DT.i=0; DT.vista='tutorial'; dispPanello(); const ov=$('dispov'); if(ov) ov.style.display='flex'; }

