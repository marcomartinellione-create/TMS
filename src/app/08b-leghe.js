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
/* ── LA COPPA della lega (stessa funzione nella pagina del telefono): più la lega è alta, più la coppa è ricca. Legno una
      coppa liscia; dal Bronzo i manici; dal Platino la stella; dal Campione l'alloro; Olimpico anche i raggi. I colori
      vengono dal CSS (.coppa.l0…l8: --cp1 corpo, --cp2 riflesso), così seguono la tavolozza e il tema notte.
      i < 0 = coppa vuota tratteggiata (nessuna lega). ── */
function coppaSvg(i){
  const v=!(i>=0), p=[];
  if(i>=8) for(let k=0;k<12;k++){ const a=k*Math.PI/6, c=Math.cos(a), s=Math.sin(a);
    p.push('<line class="cp-r" x1="'+(28+15*c).toFixed(1)+'" y1="'+(19+15*s).toFixed(1)+'" x2="'+(28+21*c).toFixed(1)+'" y2="'+(19+21*s).toFixed(1)+'"/>'); }
  if(i>=6) for(let k=0;k<6;k++){ const g=130+k*21, a=g*Math.PI/180, x=28+21*Math.cos(a), y=30+21*Math.sin(a), r=g+90-18;
    p.push('<ellipse class="cp-f" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" rx="3.3" ry="1.5" transform="rotate('+r+' '+x.toFixed(1)+' '+y.toFixed(1)+')"/>',
      '<ellipse class="cp-f" cx="'+(56-x).toFixed(1)+'" cy="'+y.toFixed(1)+'" rx="3.3" ry="1.5" transform="rotate('+(180-r)+' '+(56-x).toFixed(1)+' '+y.toFixed(1)+')"/>'); }
  if(i>=1) p.push('<path class="cp-l" d="M16.5 11.5H12.5C10 11.5 9.6 15 11 17.6C12.4 20.3 15 21.8 18 22.6"/><path class="cp-l" d="M39.5 11.5H43.5C46 11.5 46.4 15 45 17.6C43.6 20.3 41 21.8 38 22.6"/>');
  p.push('<path class="cp-c" d="M16.5 9H39.5V14C39.5 25.5 34.5 31.5 28 31.5C21.5 31.5 16.5 25.5 16.5 14Z"/>',
    '<rect class="cp-c" x="15" y="6" width="26" height="3.4" rx="1.7"/>',
    '<path class="cp-c" d="M25.2 31H30.8L30 38H26Z"/>', '<rect class="cp-c" x="23" y="37.5" width="10" height="2.6" rx="1.2"/>');
  if(!v) p.push('<path class="cp-o" d="M25.2 31H30.8L30 38H26Z"/>', '<path class="cp-h" d="M20 12C20 20 21.6 25.5 24.5 28"/>');
  if(i>=4) p.push('<path class="cp-s" d="M28 13.4L29.4 16.7L32.9 17L30.2 19.3L31 22.7L28 20.9L25 22.7L25.8 19.3L23.1 17L26.6 16.7Z"/>');
  p.push('<path class="cp-b" d="M19 41H37L38.5 47H17.5Z"/>', '<rect class="cp-b" x="16" y="47" width="24" height="5" rx="1.2"/>');
  if(!v) p.push('<rect class="cp-c" x="23.5" y="42.6" width="9" height="2.8" rx=".6"/>');
  return '<svg class="coppa '+(v? 'vuota' : 'l'+i)+'" viewBox="0 0 56 56" aria-hidden="true">'+p.join('')+'</svg>'; }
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
function recFondamentali(exs, filtrato){
  const righe=MAINLIFTS.map(F=>{ const n=nomeAttuale(F.nome), r=realMax(n), vai=exs.includes(n), L=legaRecord(n, F.nome), conLega=!!(L && !L.no);
    const att=vai? ` role="button" tabindex="0" data-rec-ex="${esc(n)}" title="${t('Mostra la progressione di questo esercizio nel grafico qui sotto')}"` : (r? ` title="${t('Nessuna serie di questo esercizio nei dati scelti')}"` : '');
    const sub=r? t('record')+(r.rip? ' ×'+nf(r.rip,0) : '')+(L && L.m? ' · 1RM '+nf(L.m,0)+' kg' : '') : t('nessun dato');
    const pross=!conLega? '' : L.prossima? `<div class="fond-pross" title="${esc(t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+nf(L.prossima,1)+' kg '+t('di massimale')+' · +'+nf(Math.max(0.5, L.prossima-L.m),1)+' kg')}">${esc(t(LEGHE_NOMI[L.i+1]))} <b>${nf(L.prossima,0)}</b> kg · +${nf(Math.max(0.5, L.prossima-L.m),1)}</div>`
      : `<div class="fond-pross">${esc(t('la lega più alta'))}</div>`;
    return `<div class="card pr-card fond-riga${vai?' pr-card--vai':''}${vai&&n===progEx?' is-sel':''}"${att}>
      <span class="fond-coppa"${conLega? ` title="${esc(legaPopTesto(L))}"` : ''}>${coppaSvg(conLega? L.i : -1)}</span>
      <div class="fond-c"><div class="pr-ex">${esc(t(F.label))}</div>
        <div class="fond-num"><span class="pr-val">${r?nf(r.peso,0):'—'}<span>kg</span></span><span class="pr-sub">${sub}</span></div>
        ${conLega? `<div class="fond-barra l${L.i}"><span style="width:${Math.round(Math.min(1, Math.max(0.04, L.f))*100)}%"></span></div>` : ''}</div>
      <div class="fond-d">${r? legaChip(L) : ''}${pross}</div></div>`; });
  return `<div class="chart-box rec-box"><h4>${t('Fondamentali · record e lega')}${filtrato?`<span class="pill muted" style="text-transform:none">${t('su tutto il percorso')}</span>`:''}${spiegaBtn('record-leghe', null, true)}</h4><div class="rec-fond">${righe.join('')}</div></div>`;
}

/* ── SERIE DI COSTANZA (Marco: «settimane complete»): continua finché ogni settimana di calendario ha tutti i giorni della
      scheda fatti; la settimana in corso non la rompe finché non è finita. Il numero = giorni dal primo giorno fatto
      della serie a oggi, riposi compresi. I giorni li segna il cliente sul telefono (DOC.scheda.fatti, 15c-telefono.js). ── */
const SERIE_TAPPE=[7,30,90,180,365];
function serieData(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function serieLunedi(d){ const x=new Date(d+'T12:00:00'); x.setDate(x.getDate()-(x.getDay()+6)%7); return serieData(x); }
function seriePiu(d, n){ const x=new Date(d+'T12:00:00'); x.setDate(x.getDate()+n); return serieData(x); }
function serieGiorniFra(a, b){ return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000); }
function serieCostanza(fatti, oggi){
  oggi=oggi||serieData(new Date());
  const sett={};
  Object.values(fatti||{}).forEach(x=>{ if(!x || !x.v || !/^\d{4}-\d\d-\d\d$/.test(String(x.d)) || x.d>oggi) return; const w=serieLunedi(x.d);
    const s=sett[w]=sett[w]||{g:new Set(), p:0, primo:x.d}; s.g.add(x.g); s.p=Math.max(s.p, +x.p||0); if(x.d<s.primo) s.primo=x.d; });
  const completa=w=>{ const s=sett[w]; return !!(s && s.p>0 && s.g.size>=s.p); };
  const w0=serieLunedi(oggi), prima=seriePiu(w0, -7);
  let w=completa(w0)? w0 : (completa(prima)? prima : null);
  if(!w) return sett[w0]? {giorni:serieGiorniFra(sett[w0].primo, oggi)+1, dal:sett[w0].primo} : {giorni:0, dal:''};
  while(completa(seriePiu(w, -7))) w=seriePiu(w, -7);
  return {giorni:serieGiorniFra(sett[w].primo, oggi)+1, dal:sett[w].primo};
}
/* il manubrio diventa via via più dorato, come sul telefono: a 7 giorni un terzo, a 30 metà, a 365 tutto oro */
function serieOro(d){ return d>0? Math.min(1, Math.log(1+d)/Math.log(366)) : 0; }
/* il riquadro del Profilo (pannello del profilo aperto); compare solo se il profilo ha già giorni segnati dal telefono */
function serieProfiloHtml(){
  const fatti=(DOC.scheda&&DOC.scheda.fatti)||{}; if(!Object.keys(fatti).length) return '';
  const S=serieCostanza(fatti), d=S.giorni, prossima=SERIE_TAPPE.find(x=>x>d), oro=Math.round(serieOro(d)*100);
  const sotto=d? (t('dal')+' '+esc(S.dal.split('-').reverse().join('/'))+(prossima? ' · '+t('prossima tappa')+' '+prossima : ''))
    : t('completa tutti i giorni della settimana per cominciarla');
  return `<div class="serie-pc${d>=365?' piena':''}" style="--oro-serie:${oro}%">
    <span class="serie-pc__ico">${ico('manubrio')}<b>${d}</b></span>
    <span class="serie-pc__l"><span class="serie-pc__t">${t('Serie di costanza')} ${spiegaBtn('costanza', null, true)}</span>
      <span class="serie-pc__n">${d} ${t(d===1? 'giorno' : 'giorni')}</span><span class="serie-pc__s">${sotto}</span></span></div>`;
}
