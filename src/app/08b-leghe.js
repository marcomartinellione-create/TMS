/* ════════════════ LEGHE DEI RECORD E SERIE DI COSTANZA (G34) ════════════════
   Le stesse regole della pagina del telefono (app-android/web/index.html, blocchi «LEGHE» e «SERIE DI COSTANZA»).
   Il modello della popolazione sta in dati/06-leghe.js (LEGHE_MOD, GENERATO da tools/leghe/genera.js; metodo in
   tools/leghe/LEGGIMI.md). Regola dei dati grezzi: non si salva niente; lega, punteggio e serie si ricalcolano ogni
   volta dalle serie dello Storico, dal peso del corpo e dai giorni della scheda segnati fatti sul telefono. */
const LEGHE_NOMI=['Legno','Bronzo','Argento','Oro','Platino','Diamante','Campione','Titano','Olimpico'];
/* l'alzata del modello per un esercizio del catalogo (nome esatto, senza badare alle maiuscole), o null */
function legaAlzata(nome){ const n=String(nome||'').trim().toLowerCase(); if(!n || typeof LEGHE_MOD==='undefined') return null;
  return Object.keys(LEGHE_MOD.alz).find(id=>LEGHE_MOD.alz[id].nomi.some(x=>x.toLowerCase()===n))||null; }
/* funzione di ripartizione della normale (erfc di Numerical Recipes, errore < 1,2e-7) */
function legaErfc(x){ const z=Math.abs(x), k=1/(1+0.5*z);
  const r=k*Math.exp(-z*z-1.26551223+k*(1.00002368+k*(0.37409196+k*(0.09678418+k*(-0.18628806+k*(0.27886807+k*(-1.13520398+k*(1.48851587+k*(-0.82215223+k*0.17087277)))))))));
  return x>=0? r : 2-r; }
function legaPhi(x){ return 0.5*legaErfc(-x/Math.SQRT2); }
/* quota degli adulti (stesso sesso, stesso peso) che con quell'alzata sollevano MENO di kg: miscela di non allenati
   (per fasce d'età), allenati in palestra e powerlifter da gara */
function legaQuota(alz, sesso, peso, kg){
  const T=(typeof LEGHE_MOD!=='undefined') && LEGHE_MOD.alz[alz] && LEGHE_MOD.alz[alz][sesso]; if(!T || !(kg>0) || !(peso>0)) return null;
  const w=LEGHE_MOD.pesi[sesso], x=Math.log(Math.min(T.b[1], Math.max(T.b[0], peso))), lx=Math.log(kg), m=F=>F[0]+F[1]*x+F[2]*x*x;
  const mG=m(T.G); let fN=0; LEGHE_MOD.eta[sesso].forEach(([pw,d,s])=>{ fN+=pw*legaPhi((lx-mG-d)/s); });
  return w.N*fN + w.G*legaPhi((lx-mG)/T.G[3]) + w.P*legaPhi((lx-m(T.P))/T.P[3]); }
/* lega e punteggio (1-1000): dentro la lega il punteggio cresce col logaritmo della rarità */
function legaDi(q){ const S=LEGHE_MOD.soglie, L=v=>Math.log10(1/Math.max(1-v, 1e-9)); let i=S.length-1; while(i>0 && q<S[i]) i--;
  const lo=S[i], hi=i<S.length-1? S[i+1] : 0.99999, f=Math.min(1, Math.max(0, (L(q)-L(lo))/(L(hi)-L(lo))));
  return {i:i, f:f, punti:Math.min(1000, Math.round((i? 100*(i+1) : 1)+(i? 99 : 198)*f+((i===S.length-1 && f>=1)? 1 : 0)))}; }
/* i kg di massimale che servono per arrivare alla quota q (bisezione sul logaritmo) */
function legaKgPer(alz, sesso, peso, q){ let lo=1, hi=1500; for(let k=0;k<50;k++){ const m=Math.sqrt(lo*hi); if(legaQuota(alz, sesso, peso, m)<q) lo=m; else hi=m; } return hi; }
/* la lega del record di un esercizio su tutto il percorso (come le card dei record): la serie dello Storico col massimale
   stimato più alto sul carico vero (sRM: corpo dell'epoca + zavorra per trazioni e dip), confrontata con gli adulti
   del peso del corpo di quella settimana. Torna {no:'esercizio'|'dati'|'sesso'|'peso'} se la lega non si può dare.
   Con «fino» (codice di una settimana) conta solo lo Storico fino a quella settimana: la lega di allora, ricalcolata.
   Con «visto» ({m, r} di legaVistaBest, o null) la lega di quella serie invece della migliore dello Storico.
   Con «modo» 'max' (recModo) conta il carico più alto davvero sollevato (carico vero, con qualunque numero di ripetizioni;
   a parità di carico la serie con più ripetizioni) invece del massimale stimato: allora m è quel carico. */
function legaMassimale(nome, fino, modo){ let best=null; const max=modo==='max';
  (DOC.storico||[]).forEach(r=>{ if(!r || r.esercizio!==nome || !candidatoRecord(r) || (fino && +r.scheda>fino) || (max && !(+r.rip>0))) return;
    const m=max? caricoEff(r) : sRM(r); if(m>0 && (!best || m>best.m || (max && m===best.m && +r.rip>+best.r.rip))) best={m:m, r:r}; });
  return best; }
function legaRecord(nome, nomeCatalogo, fino, visto, modo){
  const alz=legaAlzata(nome)||legaAlzata(nomeCatalogo); if(!alz) return {no:'esercizio'};
  const best=visto!==undefined? visto : legaMassimale(nome, fino, modo); if(!best) return {no:'dati'};
  const sx=DOC.dati_utente&&DOC.dati_utente.sesso, sesso=(sx==='M'||sx==='F')? sx : '';
  if(!sesso) return {no:'sesso', m:best.m};
  const peso=pesoCorpoScheda(best.r.scheda); if(!(peso>0)) return {no:'peso', m:best.m};
  const q=legaQuota(alz, sesso, peso, best.m); if(q==null) return {no:'esercizio'};
  const L=legaDi(q), prossima=L.i<LEGHE_NOMI.length-1? legaKgPer(alz, sesso, peso, LEGHE_MOD.soglie[L.i+1]) : 0;
  return {alz:alz, sesso:sesso, peso:peso, m:best.m, scheda:+best.r.scheda||0, q:q, i:L.i, f:L.f, punti:L.punti, prossima:prossima, modo:modo==='max'? 'max' : 'rm'}; }
/* ── LA COPPA della lega (stessa funzione nella pagina del telefono). Marco, 03/12/2026: i disegni rifatti con Gemini, uno
      per lega (più la lega è alta, più la coppa è ricca: Legno senza manici, dal Bronzo i manici, dal Platino la stella, dal
      Campione l'alloro, Olimpico anche i raggi). Sono in LEGHE_IMG.coppe (src/dati/06-leghe.js): li scontorna e li porta alla
      stessa misura tools/leghe/immagini.py, li mette nell'app tools/leghe/genera.js. i < 0 = coppa vuota tratteggiata
      (nessuna lega), disegnata qui coi colori della tavolozza. ── */
function coppaHtml(i){
  if(i>=0 && LEGHE_IMG.coppe[i]) return '<img class="coppa l'+i+'" src="'+LEGHE_IMG.coppe[i]+'" alt="" draggable="false">';
  return '<svg class="coppa vuota" viewBox="2.5 2.8 51 51" aria-hidden="true">'+
    '<path class="cp-c" d="M16.5 9H39.5V14C39.5 25.5 34.5 31.5 28 31.5C21.5 31.5 16.5 25.5 16.5 14Z"/><rect class="cp-c" x="15" y="6" width="26" height="3.4" rx="1.7"/>'+
    '<path class="cp-c" d="M25.2 31H30.8L30 38H26Z"/><rect class="cp-c" x="23" y="37.5" width="10" height="2.6" rx="1.2"/>'+
    '<path class="cp-b" d="M19 41H37L38.5 47H17.5Z"/><rect class="cp-b" x="16" y="47" width="24" height="5" rx="1.2"/></svg>'; }
/* «più forte di 87 adulti su 100 (uomini di 80 kg)», oltre il 99 % «solo 1 adulto su 400 solleva di più» */
function legaPopTesto(L){
  const chi=t(L.sesso==='F'? 'donne' : 'uomini')+' '+t('di')+' '+nf(L.peso, 0)+' kg';
  if(L.q<0.99) return t('più forte di')+' '+Math.floor(L.q*100)+' '+t('adulti su 100')+' ('+chi+')';
  const n=1/(1-L.q), g=n>=1000? 100 : 10;
  return t('solo 1 adulto su')+' '+nf(n>=1e5? 1e5 : Math.round(n/g)*g, 0)+(n>=1e5? '+' : '')+' '+t('solleva di più')+' ('+chi+')'; }
/* la casella colorata sotto il record; senza lega una riga discreta col motivo nel suggerimento */
function legaChip(L){
  if(!L || L.no==='esercizio' || L.no==='dati') return '';
  if(L.no){ const perche=L.no==='sesso'? t('Per la lega serve il sesso nei parametri del profilo.') : t('Per la lega serve il peso del corpo: una misura nello Storico misure o il peso nei parametri del profilo.');
    return `<div class="lega-pc nd" title="${esc(perche)}">${t('senza lega')}</div>`; }
  const tit=t(L.modo==='max'? 'Carico più alto' : 'Massimale stimato')+' '+nf(L.m, 1)+' kg · '+legaPopTesto(L)+
    (L.prossima? ' · '+t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+nf(L.prossima, 0)+' kg '+t('di massimale') : '');
  return `<div class="lega-pc l${L.i}" title="${esc(tit)}">${esc(t(LEGHE_NOMI[L.i]))}<b>${L.punti}</b></div>`; }

/* ── COME SI CONTA IL RECORD (Marco, 03/12/2026: «voglio che i record possano essere calcolati o con 1rm o con il massimale
      effettivo, massimo peso sollevato. si cambia la visualizzazione con un toggle»). «1RM stimato» (rm, di serie): il numero
      grande della riga è il massimale stimato della serie migliore e la lega viene da lì, come sempre. «Massimale effettivo»
      (max): il numero grande è il carico più alto sollevato e la lega viene dal carico vero di quella serie (corpo + zavorra per
      trazioni e dip), qualunque siano le ripetizioni. Seguono la scelta la coppa, la casella col punteggio, la barra, la lega
      dopo e la coppa nascosta (un segno per modo: «profilo|esercizio» e «profilo|esercizio|max»). Solo sul PC. È una scelta
      di visualizzazione, come il tema: localStorage tms-rec-modo, uguale per tutti i profili. ── */
const REC_MODO_K='tms-rec-modo';
function recModo(){ try{ return localStorage.getItem(REC_MODO_K)==='max'? 'max' : 'rm'; }catch(e){ return 'rm'; } }
function recModoScrivi(m){ try{ localStorage.setItem(REC_MODO_K, m==='max'? 'max' : 'rm'); }catch(e){} }
/* ── IL RIQUADRO DEI FONDAMENTALI (Progressi › Forza e record; Marco, 03/12/2026: «per le leghe creiamo delle coppe… e
      ristrutturiamo la sezione con i fondamentali»). Una riga per alzata: la coppa della lega, il carico più alto (in zavorra
      per le trazioni, come prima), il massimale stimato, la lega col punteggio, quanto manca alla lega dopo. I record non
      seguono il filtro (un massimale è un massimale); un clic porta l'esercizio nel grafico della progressione accanto. ── */
/* ── LE LEGHE NUOVE (Marco, 03/12/2026: «su pc quando si passa di coppa nella sezione Fondamentali · record e lega, si vede
      una piccola notifica con la coppa nascosta, all'apertura avvia l'animazione di passaggio di lega con il reveal della
      nuova lega»). Per ogni fondamentale si ricorda la serie record già vista (localStorage tms-leghe-viste:
      «profilo|esercizio» → la copia della serie com'è scritta nello Storico: settimana, kg, ripetizioni, RIR; {} se allora
      non c'era nessuna serie). È un segno dell'interfaccia, come il tema, fatto di dati scritti e non di risultati: la lega
      di quella serie si RICALCOLA ogni volta (legaRecord con «visto»). Se adesso la lega è più alta, che sia per una
      settimana nuova o per una serie corretta nella stessa settimana (Marco, 03/12/2026: «sto provando con un profilo di
      prova ma non vedo il trofeo nascosto»), la riga mostra la coppa nascosta e «Nuova lega» (e il titolo del riquadro
      quante sono) finché non la si apre; aprendola parte il passaggio di lega e la serie vista diventa quella di adesso.
      Senza segno (la prima volta) si ricorda la serie di adesso, senza notifiche: un fondamentale ancora senza serie parte
      da {}, e la sua prima lega si scopre con la coppa nascosta. Il segno di prima (il codice di una settimana) vale come
      la serie migliore fino a quella settimana. ── */
const LEGHE_VISTE_K='tms-leghe-viste', SERIE_VISTE={};
function legheViste(){ try{ const v=JSON.parse(localStorage.getItem(LEGHE_VISTE_K)||'{}'); return (v && typeof v==='object')? v : {}; }catch(e){ return {}; } }
function legheVisteScrivi(V){ try{ localStorage.setItem(LEGHE_VISTE_K, JSON.stringify(V)); }catch(e){} }
/* la copia da ricordare di una serie dello Storico, coi campi come sono scritti ({} senza serie) */
function legaVistaCopia(r){ return r? {s:+r.scheda||0, peso:+r.peso||0, rip:+r.rip||0, rir:(r.rir==null || r.rir==='')? null : +r.rir} : {}; }
/* la serie vista di nuovo come riga dello Storico, col massimale ricalcolato ({m, r}; nel modo 'max' m è il carico vero), o
   null se allora non c'era */
function legaVistaBest(nome, v, modo){
  if(typeof v==='number') return v>0? legaMassimale(nome, v, modo) : null;
  if(!v || typeof v!=='object') return null;
  const r={esercizio:nome, scheda:+v.s||0, peso:+v.peso||0, rip:+v.rip||0, rir:v.rir}, m=!candidatoRecord(r)? 0 : modo==='max'? (r.rip>0? caricoEff(r) : 0) : sRM(r);
  return m>0? {m:m, r:r} : null; }
/* l'effetto cresce con la lega (Marco, 03/12/2026: «vorrei che ci fosse una differenziazione per le diverse coppe»; uguale
   nella pagina del telefono): s stelline, r strati di raggi, a anelli che si allargano, k scintille sulla coppa, l passaggi
   del riflesso, x la scossa all'arrivo. Il colore di raggi, alone e anelli è quello della lega (classi lv0…lv8). */
const LEGA_FX=[{s:0,r:0,a:0,k:0,l:0,x:0}, {s:5,r:0,a:0,k:0,l:1,x:0}, {s:7,r:1,a:0,k:0,l:1,x:0}, {s:10,r:1,a:1,k:0,l:1,x:0}, {s:12,r:1,a:1,k:2,l:1,x:0},
  {s:12,r:1,a:2,k:4,l:1,x:0}, {s:14,r:2,a:2,k:3,l:1,x:1}, {s:16,r:2,a:3,k:4,l:2,x:1}, {s:20,r:2,a:3,k:5,l:2,x:1}];
function fxLega(i){ return LEGA_FX[Math.max(0, Math.min(LEGA_FX.length-1, +i||0))]; }
function fxAnelli(n, rit){ let h=''; for(let i=0;i<n;i++) h+=`<span class="fx-anello" style="animation-delay:${rit+i*170}ms"></span>`; return h; }
function fxScintille(n, rit){ const P=[[26,30],[70,24],[60,62],[32,66],[50,14]]; let h='';
  for(let i=0;i<Math.min(n, P.length);i++) h+=`<span class="fx-scint" style="left:${P[i][0]}%;top:${P[i][1]}%;animation-delay:${rit+i*230}ms">✦</span>`;
  return h; }
/* LA RIGA APERTA (Marco, 03/12/2026: «quando si clicca su un record… espande il trofeo con i dettagli del record ed una piccola
   animazione»). Un clic sulla riga di un fondamentale col record la apre, un altro la chiude (e porta comunque l'esercizio
   nel grafico della progressione). Aperta, la coppa diventa grande, in una vetrina coi raggi, e accanto compaiono i dettagli:
   quanti adulti sollevano meno, il massimale stimato con la serie da cui viene, il carico più alto, la barra verso la lega
   dopo. Subito dopo il clic (FOND_ANIMA, una volta sola) la coppa cresce dalla misura della riga (fondVola) con gli effetti
   della sua lega e il punteggio conta; sulla riga con la lega nuova parte invece il passaggio di lega (FOND_ANIMA.svela =
   la lega di prima). Con «riduci animazioni» niente movimento. In memoria, non si salva. Lo stesso per le righe della corsa
   (08c-leghe-corsa.js) nel pannello del Cardio: fondVola riceve il pannello. */
let FOND_APERTO='', FOND_ANIMA=null, FOND_NASCOSTE={};
function fondFermo(){ try{ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function fondStelle(n, rit){ let h='';
  for(let i=0;i<n;i++){ const a=(360/n)*i+(i%2? 12 : -6), d=Math.round(66*(i%3===0? 1.15 : i%3===1? 0.85 : 1));
    h+=`<span class="fv-stella" style="--a:${a.toFixed(1)}deg;--d:${d}px;font-size:${i%2? 10 : 13}px;animation-duration:${900+(i%3)*120}ms;animation-delay:${rit+(i%4)*40}ms">✦</span>`; }
  return h; }
/* la coppa grande della riga aperta: la vetrina con l'alone e i raggi nel colore della lega; appena aperta riflesso, scintille,
   anelli e stelline secondo la lega (LEGA_FX). Nel passaggio di lega (svela) la coppa nascosta trema e si scioglie in un
   lampo, poi compare quella nuova. */
function fondCoppaGrande(i, an, svela){
  const src=i>=0? LEGHE_IMG.coppe[i] : '', fx=fxLega(i), fa=an && !!src, sv=fa && svela!=null, t0=sv? 1100 : 0;
  const vetro=`<span class="fv-vetro">${src && i>0? '<span class="fv-alone"></span>' : ''}${src && fx.r? '<span class="fv-raggi"></span>' : ''}${src && fx.r>=2? '<span class="fv-raggi b"></span>' : ''}</span>`;
  const mistero=sv? `<span class="fv-mistero"><span class="fv-mw fv-trema"><span class="fv-mw fv-via">${coppaHtml(i)}<span class="fv-q">?</span></span></span></span><span class="fv-lampo"></span>` : '';
  return vetro+mistero+`<span class="fv-volo${sv? ' fv-rivela' : ''}">${coppaHtml(i)}`+
    (fa && fx.l? `<span class="fv-lucido" style="-webkit-mask-image:url(${src});mask-image:url(${src});animation-delay:${t0+650}ms;animation-iteration-count:${fx.l}"></span>` : '')+(fa? fxScintille(fx.k, t0+900) : '')+'</span>'+
    (fa? fxAnelli(fx.a, sv? t0+30 : 450) : '')+(fa && fx.s? `<span class="fv-stelle">${fondStelle(fx.s, sv? t0+40 : 480)}</span>` : ''); }
/* i dettagli del record sotto la riga aperta; nel passaggio di lega in cima «Nuova lega» con la lega di prima e quella nuova */
function fondVetrina(n, r, L, svela){
  const con=!!(L && !L.no), best=legaMassimale(n), kg=v=>nf(v, v%1? 1 : 0), sett=c=>+c? t('settimana del')+' '+schedaLabel(c) : '';
  const fatti=[];
  if(best) fatti.push(`<div class="fv-f"><span class="fv-k">${t('Massimale stimato')}</span><span class="fv-v">${nf(best.m, 1)} <small>kg</small></span><span class="fv-s">${esc(t('da')+' '+kg(pesoMostrato(best.r))+' kg × '+(+best.r.rip||0)+(sett(best.r.scheda)? ' · '+sett(best.r.scheda) : ''))}</span></div>`);
  if(r) fatti.push(`<div class="fv-f"><span class="fv-k">${t('Carico più alto')}</span><span class="fv-v">${kg(r.peso)} <small>kg × ${nf(r.rip, 0)}</small></span><span class="fv-s">${esc(sett(r.scheda))}</span></div>`);
  if(L && L.modo==='max') fatti.reverse();   /* prima il dato da cui viene la lega */
  let h='';
  if(con && svela!=null) h+=`<div class="fv-kicker">✦ ${esc(t('Nuova lega'))} ✦ <span>${svela>=0? esc(t(LEGHE_NOMI[svela]))+' → ' : ''}<b>${esc(t(LEGHE_NOMI[L.i]))}</b></span></div>`;
  if(con) h+=`<div class="fv-pop">${esc(legaPopTesto(L))}</div>`;
  else if(L && (L.no==='sesso' || L.no==='peso')) h+=`<div class="fv-pop fv-pop--nd">${esc(L.no==='sesso'? t('Per la lega serve il sesso nei parametri del profilo.') : t('Per la lega serve il peso del corpo: una misura nello Storico misure o il peso nei parametri del profilo.'))}</div>`;
  h+=`<div class="fv-fatti">${fatti.join('')}</div>`;
  if(con && L.prossima){ const base=L.i>0? legaKgPer(L.alz, L.sesso, L.peso, LEGHE_MOD.soglie[L.i]) : 0, quota=Math.min(1, Math.max(0.04, (L.m-base)/((L.prossima-base)||1)));
    h+=`<div class="fv-barra"><div class="fv-barra-r"><span>${esc(t(LEGHE_NOMI[L.i]))}${L.i>0? ` <b>${nf(base, 0)}</b> kg` : ''}</span><span>${esc(t('mancano'))} <b>${nf(Math.max(0.5, L.prossima-L.m), 1)}</b> kg</span><span>${esc(t(LEGHE_NOMI[L.i+1]))} <b>${nf(L.prossima, 0)}</b> kg</span></div>`+
      `<div class="fond-barra fv-traccia l${L.i}"><span style="--a2:${Math.round(quota*100)}%"></span></div></div>`; }
  else if(con) h+=`<div class="fv-pop">${esc(t('la lega più alta'))}</div>`;
  return `<div class="fond-vetrina">${h}</div>`; }
/* dopo il clic che apre la riga: la coppa (o quella nascosta, nel passaggio di lega) cresce dal punto e dalla misura che aveva
   nella riga, il punteggio conta */
function fondVola(da, pan){
  const riga=document.querySelector((pan||'#panel-progressi')+' .fond-riga.aperta.anima'), sv=!!(riga && riga.classList.contains('svela')), v=riga && riga.querySelector(sv? '.fv-mistero' : '.fv-volo');
  if(!v || typeof v.animate!=='function') return;
  const q=v.getBoundingClientRect(), molla={duration:520, easing:'cubic-bezier(.3,1.3,.5,1)'};
  if(da && q.width) v.animate([{transform:`translate(${(da.x-q.left-q.width/2).toFixed(1)}px,${(da.y-q.top-q.height/2).toFixed(1)}px) scale(${(da.w/q.width).toFixed(3)})`}, {transform:'none'}], molla);
  else v.animate([{opacity:0, transform:'scale(.4)'}, {opacity:1, transform:'none'}], molla);
  const pt=riga.querySelector('.fond-d .lega-pc b'); if(!pt || !window.requestAnimationFrame) return;
  const fine=+pt.textContent||0, t0=performance.now()+(sv? 1150 : 300);
  const passo=ora=>{ if(!pt.isConnected) return; const f=Math.min(1, Math.max(0, (ora-t0)/700)); pt.textContent=Math.round(fine*(1-Math.pow(1-f, 3))); if(f<1) requestAnimationFrame(passo); };
  pt.textContent='0'; requestAnimationFrame(passo); }
/* il clic sulla riga di un fondamentale (08-progressi.js): la riga con la lega nuova si apre col passaggio di lega e la
   lega si segna come vista; le altre si aprono o si chiudono. Torna dove partiva la coppa, per fondVola. */
function fondClic(c){
  const fo=c.dataset.recFond; if(!fo) return null;
  const k=activeProfile+'|'+fo, cp=c.querySelector('.fond-coppa .coppa'), q=cp? cp.getBoundingClientRect() : null;
  if(FOND_NASCOSTE[k]!=null){ const modo=recModo(), V=legheViste(), b=legaMassimale(fo, 0, modo); V[k+(modo==='max'? '|max' : '')]=legaVistaCopia(b && b.r); legheVisteScrivi(V);
    FOND_APERTO=k; FOND_ANIMA={k:k, svela:FOND_NASCOSTE[k]}; }
  else { FOND_APERTO= FOND_APERTO===k? '' : k; FOND_ANIMA= FOND_APERTO? {k:k, svela:null} : null; }
  return (q && q.width)? {x:q.left+q.width/2, y:q.top+q.height/2, w:q.width} : null; }
function recFondamentali(exs, filtrato){
  const A=FOND_ANIMA; FOND_ANIMA=null; FOND_NASCOSTE={};
  const V=legheViste(), modo=recModo(); let cambia=false;
  const righe=MAINLIFTS.map(F=>{ const n=nomeAttuale(F.nome), r=realMax(n), vai=exs.includes(n), L=legaRecord(n, F.nome, 0, undefined, modo), conLega=!!(L && !L.no), kv=activeProfile+'|'+n, ora=conLega? L.i : -1;
    /* la lega nuova da scoprire: quella di adesso sopra quella della serie record vista l'ultima volta (un segno per modo) */
    const mk=kv+(modo==='max'? '|max' : ''), bOra=legaMassimale(n, 0, modo), copia=legaVistaCopia(bOra && bOra.r);
    let prima=-1, nasc=false;
    if(V[mk]!=null && conLega){ const Lp=legaRecord(n, F.nome, 0, legaVistaBest(n, V[mk], modo), modo); prima=(Lp && !Lp.no)? Lp.i : -1; nasc=L.i>prima; }
    if(!nasc && JSON.stringify(V[mk])!==JSON.stringify(copia)){ V[mk]=copia; cambia=true; }
    if(nasc) FOND_NASCOSTE[kv]=prima;
    const aperta=!!r && !nasc && FOND_APERTO===kv, mio=!!(A && A.k===kv), an=aperta && mio && !fondFermo(), svela=(aperta && mio && A.svela!=null)? A.svela : null, sv=an && svela!=null, fx=fxLega(ora);
    const tit=nasc? t('Nuova lega! Clicca per scoprirla') : !r? t('Mostra la progressione di questo esercizio nel grafico qui sotto') : vai? t('Apre i dettagli del record e mostra la progressione nel grafico qui sotto') : t('Apre i dettagli del record (nessuna serie di questo esercizio nei dati scelti)');
    const att=(vai || r)? ` role="button" tabindex="0"${r? ` aria-expanded="${aperta}" data-rec-fond="${esc(n)}"` : ''}${vai? ` data-rec-ex="${esc(n)}"` : ''} title="${esc(tit)}"` : '';
    /* il numero grande: col «1RM stimato» il massimale stimato della serie migliore (per trazioni e dip quello in zavorra,
       rmMostrato), col «Massimale effettivo» il carico più alto, come lo scrivi (in zavorra per trazioni e dip) */
    const b1=modo==='max'? legaMassimale(n) : bOra, pe=b1? pesoMostrato(b1.r) : 0;
    const val=(modo==='rm' && b1)? rmMostrato(b1.r) : r? r.peso : null;
    const sub=!r? t('nessun dato') : (modo==='rm' && b1)? '1RM '+t('da')+' '+nf(pe, pe%1? 1 : 0)+' kg ×'+nf(+b1.r.rip||0, 0)
      : t('record')+(r.rip? ' ×'+nf(r.rip,0) : '')+(b1? ' · 1RM '+nf(b1.m,0)+' kg' : '');
    const pross=(!conLega || nasc)? '' : L.prossima? `<div class="fond-pross" title="${esc(t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+nf(L.prossima,1)+' kg '+t('di massimale')+' · +'+nf(Math.max(0.5, L.prossima-L.m),1)+' kg')}">${esc(t(LEGHE_NOMI[L.i+1]))} <b>${nf(L.prossima,0)}</b> kg · +${nf(Math.max(0.5, L.prossima-L.m),1)}</div>`
      : `<div class="fond-pross">${esc(t('la lega più alta'))}</div>`;
    const chip=!r? '' : nasc? `<div class="lega-pc fond-notifica"><i></i>${esc(t('Nuova lega'))}</div>`
      : sv? `<span class="fv-chip">${svela>=0? `<div class="lega-pc l${svela} fv-chip-v">${esc(t(LEGHE_NOMI[svela]))}</div>` : ''}<span class="fv-chip-n">${legaChip(L)}</span></span>` : legaChip(L);
    const coppa=aperta? fondCoppaGrande(ora, an, svela) : nasc? `${coppaHtml(ora)}<span class="fv-q">?</span>` : coppaHtml(ora);
    return `<div class="card pr-card fond-riga${vai?' pr-card--vai':''}${vai&&n===progEx?' is-sel':''}${aperta?' aperta':''}${an?' anima':''}${sv?' svela':''}${nasc?' nascosta':''}"${att}>
      <span class="fond-coppa lv${Math.max(0, ora)}${an && fx.x? ' fx-scossa' : ''}"${an && fx.x? ` style="animation-delay:${sv? 1330 : 470}ms"` : ''}${conLega && !nasc? ` title="${esc(legaPopTesto(L))}"` : ''}>${coppa}</span>
      <div class="fond-c"><div class="pr-ex">${esc(t(F.label))}</div>
        <div class="fond-num"><span class="pr-val">${val!=null? nf(val,0) : '—'}<span>kg</span></span><span class="pr-sub">${sub}</span></div>
        ${conLega && !nasc? `<div class="fond-barra l${L.i}"><span style="width:${Math.round(Math.min(1, Math.max(0.04, L.f))*100)}%"></span></div>` : ''}</div>
      <div class="fond-d">${chip}${pross}</div>${aperta? fondVetrina(n, r, L, svela) : ''}</div>`; });
  if(cambia) legheVisteScrivi(V);
  const k=Object.keys(FOND_NASCOSTE).length;
  const mb=(m, lab, tit)=>`<button type="button" class="btn btn--sm${modo===m? ' is-on' : ''}" data-rec-modo="${m}" aria-pressed="${modo===m}" title="${esc(t(tit))}">${esc(t(lab))}</button>`;
  const scelta=`<span class="gruppo fond-modo no-print" role="group" aria-label="${esc(t('Come si conta il record'))}">${mb('rm', '1RM stimato', 'Record e lega dal massimale stimato (1RM) della serie migliore')}${mb('max', 'Massimale effettivo', 'Record e lega dal carico più alto davvero sollevato, con qualunque numero di ripetizioni')}</span>`;
  return `<div class="chart-box rec-box"><h4>${t('Fondamentali · record e lega')}${k? `<span class="fond-notif" title="${esc(t('Nuova lega! Clicca per scoprirla'))}"><i></i>${k===1? t('1 nuova lega') : k+' '+t('nuove leghe')}</span>` : ''}${filtrato?`<span class="pill muted" style="text-transform:none">${t('su tutto il percorso')}</span>`:''}${spiegaBtn('record-leghe', null, true)}${scelta}</h4><div class="rec-fond">${righe.join('')}</div></div>`;
}

/* ── SERIE DI COSTANZA, in settimane (Marco: «settimane complete»; 03/12/2026: «andiamo in settimane e non giorni… per il
      mio profilo usare lo storico vecchio degli allenamenti»). Conta le settimane di calendario complete di fila: una
      settimana è completa se sul telefono ha tutti i giorni della scheda segnati fatti (DOC.scheda.fatti, 15c-telefono.js);
      se quella settimana il telefono non ha segnato niente, vale lo Storico (la settimana salvata). La settimana in corso
      non la rompe finché non è finita. Le settimane dello Storico sono quelle della storia che va al telefono
      (storiaPerTelefono), così PC e telefono contano uguale. Si ricalcola ogni volta, non si salva. ── */
const SERIE_TAPPE=[1,4,13,26,52];   /* settimane: la prima, un mese, tre mesi, sei mesi, un anno */
function serieData(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function serieLunedi(d){ const x=new Date(d+'T12:00:00'); x.setDate(x.getDate()-(x.getDay()+6)%7); return serieData(x); }
function seriePiu(d, n){ const x=new Date(d+'T12:00:00'); x.setDate(x.getDate()+n); return serieData(x); }
/* il lunedì della settimana ISO di un codice dello Storico (202648 → 2026-11-23) */
function serieLunediCodice(c){ const a=Math.floor(+c/100), s=+c%100, j=new Date(Date.UTC(a,0,4));
  j.setUTCDate(j.getUTCDate()-(j.getUTCDay()+6)%7+(s-1)*7); return j.toISOString().slice(0,10); }
/* le settimane dello Storico (i loro lunedì), dalla stessa storia che va al telefono */
function serieStoricoLunedi(storia){ const s=new Set();
  Object.values(storia||storiaPerTelefono()).forEach(L=>(L||[]).forEach(v=>{ if(+v[0]>0) s.add(serieLunediCodice(v[0])); })); return [...s].sort(); }
function serieCostanza(fatti, oggi, storico){
  oggi=oggi||serieData(new Date());
  const sett={};
  Object.values(fatti||{}).forEach(x=>{ if(!x || !x.v || !/^\d{4}-\d\d-\d\d$/.test(String(x.d)) || x.d>oggi) return; const w=serieLunedi(x.d);
    const s=sett[w]=sett[w]||{g:new Set(), p:0}; s.g.add(x.g); s.p=Math.max(s.p, +x.p||0); });
  const st=new Set((storico||[]).filter(w=>w<=oggi));
  /* completa: col telefono tutti i giorni della scheda; senza niente segnato sul telefono, la settimana salvata nello Storico */
  const completa=w=>{ const s=sett[w]; return s? (s.p>0 && s.g.size>=s.p) : st.has(w); };
  const w0=serieLunedi(oggi);
  let w=completa(w0)? w0 : (completa(seriePiu(w0, -7))? seriePiu(w0, -7) : null);
  if(!w) return {settimane:0, dal:''};
  let n=1; while(completa(seriePiu(w, -7))){ w=seriePiu(w, -7); n++; }
  return {settimane:n, dal:w};
}
/* il manubrio della serie: sei disegni (LEGHE_IMG.manubrio), dal grigio all'oro che brilla, uno per tappa: grigio finché non
   c'è una settimana, poi sempre più dorato a 1, 4, 13 e 26 settimane, e a 52 brilla (uguale sul telefono) */
function serieImg(n){ return LEGHE_IMG.manubrio[SERIE_TAPPE.filter(x=>n>=x).length]; }
/* il riquadro del Profilo (pannello del profilo aperto); compare se il profilo ha giorni segnati dal telefono o uno Storico */
function serieProfiloHtml(){
  const fatti=(DOC.scheda&&DOC.scheda.fatti)||{}, storico=serieStoricoLunedi();
  if(!Object.keys(fatti).length && !storico.length) return '';
  const S=serieCostanza(fatti, null, storico), n=S.settimane, prossima=SERIE_TAPPE.find(x=>x>n);
  const sale=SERIE_VISTE[activeProfile]!=null && n>SERIE_VISTE[activeProfile]; SERIE_VISTE[activeProfile]=n;   /* salita mentre l'app è aperta: il manubrio fa un «curl» */
  const sett=k=>k+' '+t(k===1? 'settimana' : 'settimane');
  const sotto=n? (t('dal')+' '+esc(S.dal.split('-').reverse().join('/'))+(prossima? ' · '+t('prossima tappa')+' '+sett(prossima) : ''))
    : t('completa tutti i giorni della settimana per cominciarla');
  return `<div class="serie-pc${n>=SERIE_TAPPE[0]?' oro':''}${sale?' sale':''}">
    <span class="serie-pc__ico"><img class="serie-img" src="${serieImg(n)}" alt="" draggable="false"><b>${n}</b></span>
    <span class="serie-pc__l"><span class="serie-pc__t">${t('Serie di costanza')} ${spiegaBtn('costanza', null, true)}</span>
      <span class="serie-pc__n">${sett(n)}</span><span class="serie-pc__s">${sotto}</span></span></div>`;
}
