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
   del peso del corpo di quella settimana. Torna {no:'esercizio'|'dati'|'sesso'|'peso'} se la lega non si può dare. */
function legaMassimale(nome){ let best=null;
  (DOC.storico||[]).forEach(r=>{ if(!r || r.esercizio!==nome || !candidatoRecord(r)) return; const m=sRM(r); if(m>0 && (!best || m>best.m)) best={m:m, r:r}; });
  return best; }
function legaRecord(nome, nomeCatalogo){
  const alz=legaAlzata(nome)||legaAlzata(nomeCatalogo); if(!alz) return {no:'esercizio'};
  const best=legaMassimale(nome); if(!best) return {no:'dati'};
  const sx=DOC.dati_utente&&DOC.dati_utente.sesso, sesso=(sx==='M'||sx==='F')? sx : '';
  if(!sesso) return {no:'sesso', m:best.m};
  const peso=pesoCorpoScheda(best.r.scheda); if(!(peso>0)) return {no:'peso', m:best.m};
  const q=legaQuota(alz, sesso, peso, best.m); if(q==null) return {no:'esercizio'};
  const L=legaDi(q), prossima=L.i<LEGHE_NOMI.length-1? legaKgPer(alz, sesso, peso, LEGHE_MOD.soglie[L.i+1]) : 0;
  return {alz:alz, sesso:sesso, peso:peso, m:best.m, scheda:+best.r.scheda||0, q:q, i:L.i, f:L.f, punti:L.punti, prossima:prossima}; }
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
  const tit=t('Massimale stimato')+' '+nf(L.m, 1)+' kg · '+legaPopTesto(L)+
    (L.prossima? ' · '+t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+nf(L.prossima, 0)+' kg '+t('di massimale') : '');
  return `<div class="lega-pc l${L.i}" title="${esc(tit)}">${esc(t(LEGHE_NOMI[L.i]))}<b>${L.punti}</b></div>`; }

/* ── IL RIQUADRO DEI FONDAMENTALI (Progressi › Forza e record; Marco, 03/12/2026: «per le leghe creiamo delle coppe… e
      ristrutturiamo la sezione con i fondamentali»). Una riga per alzata: la coppa della lega, il carico più alto (in zavorra
      per le trazioni, come prima), il massimale stimato, la lega col punteggio, quanto manca alla lega dopo. I record non
      seguono il filtro (un massimale è un massimale); un clic porta l'esercizio nel grafico della progressione accanto. ── */
/* in memoria (non si salva): la lega di ogni fondamentale l'ultima volta che il riquadro è stato disegnato. Se sale mentre
   l'app è aperta (per esempio dopo aver salvato la settimana nello Storico) la coppa gira e diventa quella nuova
   (Marco, 03/12/2026: le animazioni di coppe e serie, versione sobria sul PC). */
const LEGA_VISTE={}, SERIE_VISTE={};
/* LA RIGA APERTA (Marco, 03/12/2026: «quando si clicca su un record… espande il trofeo con i dettagli del record ed una piccola
   animazione»). Un clic sulla riga di un fondamentale col record la apre, un altro la chiude (e porta comunque l'esercizio
   nel grafico della progressione). Aperta, la coppa diventa grande, in una vetrina coi raggi, e accanto compaiono i dettagli:
   quanti adulti sollevano meno, il massimale stimato con la serie da cui viene, il carico più alto, la barra verso la lega
   dopo. Subito dopo il clic (FOND_ANIMA, una volta sola) la coppa cresce dalla misura della riga (fondVola), passa un
   riflesso, escono le stelline, il punteggio conta e la barra si riempie; con «riduci animazioni» niente movimento.
   In memoria, non si salva. */
let FOND_APERTO='', FOND_ANIMA='';
function fondFermo(){ try{ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function fondStelle(){ let h='';
  for(let i=0;i<10;i++){ const a=36*i+(i%2? 12 : -6), d=Math.round(66*(i%3===0? 1.15 : i%3===1? 0.85 : 1));
    h+=`<span class="fv-stella" style="--a:${a}deg;--d:${d}px;font-size:${i%2? 10 : 13}px;animation-duration:${900+(i%3)*120}ms;animation-delay:${480+(i%4)*40}ms">✦</span>`; }
  return h; }
/* la coppa grande della riga aperta: la vetrina coi raggi, la coppa, il riflesso e le stelline (questi due solo appena aperta) */
function fondCoppaGrande(i, an){ const src=i>=0? LEGHE_IMG.coppe[i] : '';
  return `<span class="fv-vetro">${src? '<span class="fv-raggi"></span>' : ''}</span><span class="fv-volo">${coppaHtml(i)}${an && src? `<span class="fv-lucido" style="-webkit-mask-image:url(${src});mask-image:url(${src})"></span>` : ''}</span>${an && src? `<span class="fv-stelle">${fondStelle()}</span>` : ''}`; }
/* i dettagli del record sotto la riga aperta */
function fondVetrina(n, r, L){
  const con=!!(L && !L.no), best=legaMassimale(n), kg=v=>nf(v, v%1? 1 : 0), sett=c=>+c? t('settimana del')+' '+schedaLabel(c) : '';
  const fatti=[];
  if(best) fatti.push(`<div class="fv-f"><span class="fv-k">${t('Massimale stimato')}</span><span class="fv-v">${nf(best.m, 1)} <small>kg</small></span><span class="fv-s">${esc(t('da')+' '+kg(pesoMostrato(best.r))+' kg × '+(+best.r.rip||0)+(sett(best.r.scheda)? ' · '+sett(best.r.scheda) : ''))}</span></div>`);
  if(r) fatti.push(`<div class="fv-f"><span class="fv-k">${t('Carico più alto')}</span><span class="fv-v">${kg(r.peso)} <small>kg × ${nf(r.rip, 0)}</small></span><span class="fv-s">${esc(sett(r.scheda))}</span></div>`);
  let h='';
  if(con) h+=`<div class="fv-pop">${esc(legaPopTesto(L))}</div>`;
  else if(L && (L.no==='sesso' || L.no==='peso')) h+=`<div class="fv-pop fv-pop--nd">${esc(L.no==='sesso'? t('Per la lega serve il sesso nei parametri del profilo.') : t('Per la lega serve il peso del corpo: una misura nello Storico misure o il peso nei parametri del profilo.'))}</div>`;
  h+=`<div class="fv-fatti">${fatti.join('')}</div>`;
  if(con && L.prossima){ const base=L.i>0? legaKgPer(L.alz, L.sesso, L.peso, LEGHE_MOD.soglie[L.i]) : 0, quota=Math.min(1, Math.max(0.04, (L.m-base)/((L.prossima-base)||1)));
    h+=`<div class="fv-barra"><div class="fv-barra-r"><span>${esc(t(LEGHE_NOMI[L.i]))}${L.i>0? ` <b>${nf(base, 0)}</b> kg` : ''}</span><span>${esc(t('mancano'))} <b>${nf(Math.max(0.5, L.prossima-L.m), 1)}</b> kg</span><span>${esc(t(LEGHE_NOMI[L.i+1]))} <b>${nf(L.prossima, 0)}</b> kg</span></div>`+
      `<div class="fond-barra fv-traccia l${L.i}"><span style="--a2:${Math.round(quota*100)}%"></span></div></div>`; }
  else if(con) h+=`<div class="fv-pop">${esc(t('la lega più alta'))}</div>`;
  return `<div class="fond-vetrina">${h}</div>`; }
/* dopo il clic che apre la riga: la coppa cresce dal punto e dalla misura che aveva nella riga, il punteggio conta */
function fondVola(da){
  const riga=document.querySelector('#panel-progressi .fond-riga.aperta.anima'), v=riga && riga.querySelector('.fv-volo');
  if(!v || typeof v.animate!=='function') return;
  const q=v.getBoundingClientRect(), molla={duration:520, easing:'cubic-bezier(.3,1.3,.5,1)'};
  if(da && q.width) v.animate([{transform:`translate(${(da.x-q.left-q.width/2).toFixed(1)}px,${(da.y-q.top-q.height/2).toFixed(1)}px) scale(${(da.w/q.width).toFixed(3)})`}, {transform:'none'}], molla);
  else v.animate([{opacity:0, transform:'scale(.4)'}, {opacity:1, transform:'none'}], molla);
  const pt=riga.querySelector('.fond-d .lega-pc b'); if(!pt || !window.requestAnimationFrame) return;
  const fine=+pt.textContent||0, t0=performance.now()+300;
  const passo=ora=>{ if(!pt.isConnected) return; const f=Math.min(1, Math.max(0, (ora-t0)/700)); pt.textContent=Math.round(fine*(1-Math.pow(1-f, 3))); if(f<1) requestAnimationFrame(passo); };
  pt.textContent='0'; requestAnimationFrame(passo); }
function recFondamentali(exs, filtrato){
  const A=FOND_ANIMA; FOND_ANIMA='';
  const righe=MAINLIFTS.map(F=>{ const n=nomeAttuale(F.nome), r=realMax(n), vai=exs.includes(n), L=legaRecord(n, F.nome), conLega=!!(L && !L.no);
    const kv=activeProfile+'|'+n, prima=LEGA_VISTE[kv], ora=conLega? L.i : -1, aperta=!!r && FOND_APERTO===kv, an=aperta && A===kv && !fondFermo(), sale=!aperta && prima!=null && ora>prima; LEGA_VISTE[kv]=ora;
    const att=(vai || r)? ` role="button" tabindex="0"${r? ` aria-expanded="${aperta}" data-rec-fond="${esc(n)}"` : ''}${vai? ` data-rec-ex="${esc(n)}"` : ''} title="${t(!r? 'Mostra la progressione di questo esercizio nel grafico qui sotto' : vai? 'Apre i dettagli del record e mostra la progressione nel grafico qui sotto' : 'Apre i dettagli del record (nessuna serie di questo esercizio nei dati scelti)')}"` : '';
    const sub=r? t('record')+(r.rip? ' ×'+nf(r.rip,0) : '')+(L && L.m? ' · 1RM '+nf(L.m,0)+' kg' : '') : t('nessun dato');
    const pross=!conLega? '' : L.prossima? `<div class="fond-pross" title="${esc(t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+nf(L.prossima,1)+' kg '+t('di massimale')+' · +'+nf(Math.max(0.5, L.prossima-L.m),1)+' kg')}">${esc(t(LEGHE_NOMI[L.i+1]))} <b>${nf(L.prossima,0)}</b> kg · +${nf(Math.max(0.5, L.prossima-L.m),1)}</div>`
      : `<div class="fond-pross">${esc(t('la lega più alta'))}</div>`;
    return `<div class="card pr-card fond-riga${vai?' pr-card--vai':''}${vai&&n===progEx?' is-sel':''}${sale?' sale':''}${aperta?' aperta':''}${an?' anima':''}"${att}>
      <span class="fond-coppa${sale?' sale':''}"${conLega? ` title="${esc(legaPopTesto(L))}"` : ''}>${aperta? fondCoppaGrande(ora, an) : sale? `<span class="fc-v">${coppaHtml(prima)}</span><span class="fc-n">${coppaHtml(ora)}</span>` : coppaHtml(ora)}</span>
      <div class="fond-c"><div class="pr-ex">${esc(t(F.label))}</div>
        <div class="fond-num"><span class="pr-val">${r?nf(r.peso,0):'—'}<span>kg</span></span><span class="pr-sub">${sub}</span></div>
        ${conLega? `<div class="fond-barra l${L.i}"><span style="width:${Math.round(Math.min(1, Math.max(0.04, L.f))*100)}%"></span></div>` : ''}</div>
      <div class="fond-d">${r? legaChip(L) : ''}${pross}</div>${aperta? fondVetrina(n, r, L) : ''}</div>`; });
  return `<div class="chart-box rec-box"><h4>${t('Fondamentali · record e lega')}${filtrato?`<span class="pill muted" style="text-transform:none">${t('su tutto il percorso')}</span>`:''}${spiegaBtn('record-leghe', null, true)}</h4><div class="rec-fond">${righe.join('')}</div></div>`;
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
