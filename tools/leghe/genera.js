'use strict';
/* tools/leghe/genera.js — modello delle leghe dei record (G34).
   Legge SOLO i dati di dati/ e scrive:
   - la tabella LEGHE_MOD dentro app-android/web/index.html (fra i segni LEGHE:INIZIO e LEGHE:FINE) e in src/dati/06-leghe.js;
   - accanto, LEGHE_IMG: le coppe delle leghe e i manubri della serie, dalle immagini di immagini/ (le prepara immagini.py
     dai disegni di Gemini), come WebP dentro la pagina;
   - tools/leghe/MODELLO.md (parametri, bontà dell'adattamento, prove a campione, sensibilità).
   Il metodo è spiegato in LEGGIMI.md. Uso: node tools/leghe/genera.js [--verifica]
   (--verifica non scrive nulla: esce con errore se la pagina non ha la tabella di adesso). */
const fs = require('fs'), path = require('path');
const QUI = __dirname, DATI = path.join(QUI, 'dati'), RADICE = path.join(QUI, '..', '..');
const PAGINA = path.join(RADICE, 'app-android', 'web', 'index.html');
const DATI_PC = path.join(RADICE, 'src', 'dati', '06-leghe.js');
const VERIFICA = process.argv.includes('--verifica');

/* ---------- matematica ---------- */
// funzione di ripartizione della normale (erfc di Numerical Recipes, errore relativo < 1,2e-7 anche nelle code)
function erfc(x){ const z = Math.abs(x), t = 1/(1+0.5*z);
  const r = t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(0.37409196+t*(0.09678418+t*(-0.18628806+t*(0.27886807+t*(-1.13520398+t*(1.48851587+t*(-0.82215223+t*0.17087277)))))))));
  return x >= 0 ? r : 2-r; }
const Phi = x => 0.5*erfc(-x/Math.SQRT2);
// inversa della normale (Acklam), basta per i percentili tabulati
function probit(p){
  const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.3577518672690,-30.66479806614716,2.506628277459239],
        b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572],
        c=[-0.007784894002430293,-0.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783],
        d=[0.007784695709041462,0.3224671290700398,2.445134137142996,3.754408661907416];
  const pl=0.02425; let q, r;
  if(p<pl){ q=Math.sqrt(-2*Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if(p>1-pl){ q=Math.sqrt(-2*Math.log(1-p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  q=p-0.5; r=q*q; return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}
// retta dei minimi quadrati pesati: y = a + b·x
function retta(xs, ys, ws){
  ws = ws || xs.map(() => 1);
  let W=0, X=0, Y=0; xs.forEach((x,i) => { W+=ws[i]; X+=ws[i]*x; Y+=ws[i]*ys[i]; });
  const mx=X/W, my=Y/W; let sxx=0, sxy=0, syy=0;
  xs.forEach((x,i) => { sxx+=ws[i]*(x-mx)**2; sxy+=ws[i]*(x-mx)*(ys[i]-my); syy+=ws[i]*(ys[i]-my)**2; });
  const b = sxy/sxx, a = my-b*mx, r2 = syy>0 ? (sxy*sxy)/(sxx*syy) : 1;
  return { a, b, r2 };
}
const media = (v, w) => { let s=0, W=0; v.forEach((x,i) => { s+=x*w[i]; W+=w[i]; }); return s/W; };
const arr = (x, n) => Math.round(x*10**n)/10**n;

/* ---------- dati ---------- */
function leggiCsv(f){
  const righe = fs.readFileSync(path.join(DATI, f), 'utf8').trim().split(/\r?\n/);
  const testa = righe.shift().split(',');
  return righe.map(r => { const v = r.split(','), o = {}; testa.forEach((k,i) => o[k] = v[i]); return o; });
}
const FV = leggiCsv('fitnessvolt-percentili.csv');
const COOPER = leggiCsv('cooper-panca.csv');
const POP = JSON.parse(fs.readFileSync(path.join(DATI, 'popolazione.json'), 'utf8'));

// le 14 alzate di FitnessVolt; rif = alzata da powerlifting da cui si ricava il gruppo dei powerlifter (P)
// quando l'alzata non è di gara. nomi = esercizi del catalogo TMS che le corrispondono.
const ALZATE = {
  'squat':               { rif:'squat',       it:'Squat',                    en:'Back squat',          nomi:['Squat con bilanciere','Squat completo con bilanciere','Squat olimpico','Squat a stance larga con bilanciere','Squat a stance stretta'] },
  'bench-press':         { rif:'bench-press', it:'Panca piana',              en:'Bench press',         nomi:['Panca piana con bilanciere - presa media','Panca piana - powerlifting','Panca piana presa larga con bilanciere'] },
  'deadlift':            { rif:'deadlift',    it:'Stacco da terra',          en:'Deadlift',            nomi:['Stacco da terra con bilanciere'] },
  'front-squat':         { rif:'squat',       it:'Front squat',              en:'Front squat',         nomi:['Front squat con bilanciere','Front squat (presa da girata)'] },
  'sumo-deadlift':       { rif:'deadlift',    it:'Stacco sumo',              en:'Sumo deadlift',       nomi:['Stacco sumo'] },
  'power-clean':         { rif:'deadlift',    it:'Girata',                   en:'Power clean',         nomi:['Girata (clean)'] },
  'incline-bench-press': { rif:'bench-press', it:'Panca inclinata',          en:'Incline bench press', nomi:['Panca inclinata con bilanciere - presa media'] },
  'overhead-press':      { rif:'bench-press', it:'Military press',           en:'Overhead press',      nomi:['Military press in piedi','Lento avanti con bilanciere'] },
  'push-press':          { rif:'bench-press', it:'Push press',               en:'Push press',          nomi:['Push press'] },
  'snatch-press':        { rif:'bench-press', it:'Lento dietro',             en:'Snatch press',        nomi:['Lento dietro il collo in piedi con bilanciere'] },
  'dip':                 { rif:'bench-press', it:'Dip',                      en:'Dip',                 nomi:['Dip alle parallele','Dip alle parallele - versione petto','Dip alle parallele - versione tricipiti'] },
  'chin-up':             { rif:'deadlift',    it:'Trazioni supine',          en:'Chin-up',             nomi:['Trazioni presa supina (chin-up)'] },
  'pull-up':             { rif:'deadlift',    it:'Trazioni prone',           en:'Pull-up',             nomi:['Trazioni alla sbarra (pull-up)','Trazioni alla sbarra con peso'] },
  'pendlay-row':         { rif:'deadlift',    it:'Rematore con bilanciere',  en:'Barbell row',         nomi:['Rematore con bilanciere busto in avanti'] }
};
const SESSI = { M:'male', F:'female' };

/* ---------- 1. adattamento per classe di peso: ln(kg) = μ + σ·z(p) ---------- */
// parabola dei minimi quadrati pesati: y = a + b·x + c·x²
function parabola(xs, ys, ws){
  const S = [[0,0,0],[0,0,0],[0,0,0]], T = [0,0,0];
  xs.forEach((x,i) => { const v = [1, x, x*x]; for(let r=0; r<3; r++){ T[r] += ws[i]*v[r]*ys[i]; for(let k=0; k<3; k++) S[r][k] += ws[i]*v[r]*v[k]; } });
  const M = S.map((r,i) => r.concat(T[i]));
  for(let i=0; i<3; i++){ let p = i; for(let k=i+1; k<3; k++) if(Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]];
    for(let k=0; k<3; k++) if(k!==i){ const f = M[k][i]/M[i][i]; for(let j=i; j<4; j++) M[k][j] -= f*M[i][j]; } }
  const c = [M[0][3]/M[0][0], M[1][3]/M[1][1], M[2][3]/M[2][2]];
  const m = media(ys, ws); let sr = 0, st = 0; xs.forEach((x,i) => { sr += ws[i]*(ys[i]-(c[0]+c[1]*x+c[2]*x*x))**2; st += ws[i]*(ys[i]-m)**2; });
  return { a:c[0], b:c[1], c:c[2], r2:st>0 ? 1-sr/st : 1 };
}
function classi(lift, sesso, coorte){
  const righe = FV.filter(r => r.lift===lift && r.sex===SESSI[sesso] && r.cohort===coorte);
  const per = {};
  righe.forEach(r => { (per[r.weight_class] = per[r.weight_class] || { nome:r.weight_class, lo:+r.lower_kg, hi:r.upper_kg===''?null:+r.upper_kg, n:+r.n, p:[] }).p.push([+r.percentile.slice(1)/100, +r.value_kg]); });
  const L = Object.values(per).sort((a,b) => a.lo-b.lo);
  L.forEach((c,i) => {
    if(c.hi==null) c.b = c.lo + POP.pesi_rappresentativi.aperta_piu;
    else if(i===0){ const nx = L[1]; c.b = c.hi - ((nx && nx.hi!=null ? nx.hi-nx.lo : 6))/2; }
    else c.b = (c.lo+c.hi)/2;
    const f = retta(c.p.map(x => probit(x[0])), c.p.map(x => Math.log(x[1])));
    c.mu = f.a; c.sigma = f.b; c.r2 = f.r2;
  });
  return L;
}
// μ(b) = a + b·x + c·x² con x = ln(peso), pesata col numero di persone della classe; σ = media pesata.
// Le classi aperte (120+ kg, 84+ kg) restano fuori: dentro c'è di tutto (nei dip e nelle trazioni perfino
// carichi totali sotto il peso del corpo) e il loro peso tipico non si conosce.
function adatta(lift, sesso, coorte){
  const tutte = classi(lift, sesso, coorte); if(!tutte.length) return null;
  const L = tutte.filter(c => c.hi!=null);
  // parabola solo con tanti dati (curva che si appiattisce ai pesi alti); con meno di 20.000 persone una retta
  const nTot = L.reduce((s,c) => s+c.n, 0), xs = L.map(c => Math.log(c.b)), ys = L.map(c => c.mu), ws = L.map(c => c.n);
  const f = nTot >= 20000 ? parabola(xs, ys, ws) : Object.assign(retta(xs, ys, ws), { c:0 });
  const sigma = media(L.map(c => c.sigma), L.map(c => c.n));
  const errs = [], errsAlti = [];
  L.forEach(c => c.p.forEach(([p,v]) => { const x = Math.log(c.b), m = Math.exp(f.a + f.b*x + f.c*x*x + sigma*probit(p)), e = Math.abs(m/v-1); errs.push(e); if(p>=0.5) errsAlti.push(e); }));
  const q = (v, k) => { v.sort((a,b) => a-b); return v[Math.min(v.length-1, Math.floor(v.length*k))]; };
  return { a:f.a, b:f.b, c:f.c, sigma, r2:f.r2, errMed:q(errs,0.5), err90:q(errs,0.9), errAlti:q(errsAlti,1), classi:tutte, n:L.reduce((s,c) => s+c.n, 0), bmin:L[0].b, bmax:L[L.length-1].b };
}
const mu = (F, x) => F.a + F.b*x + F.c*x*x;

/* ---------- 2. pesi della mescolanza ---------- */
function pesi(sesso){
  const A = POP.allenati.aree; let num = 0, den = 0;
  Object.values(A).forEach(x => { num += x[sesso]*x.adulti_milioni; den += x.adulti_milioni; });
  const g = num/den/100;
  const P = POP.powerlifter, atleti = P.atleti_anno*(sesso==='F' ? P.quota_donne : 1-P.quota_donne)*P.quota_occidente;
  const p = atleti/(den*1e6/2);
  return { N:1-g, G:g-p, P:p };
}

/* ---------- 3. non allenati (N): norme Cooper della panca, mescolate per età ---------- */
// Per ogni fascia d'età una lognormale del rapporto kg/peso. Il gruppo N di un'alzata qualsiasi è il gruppo
// della palestra della stessa alzata spostato di δ (in logaritmi): δ = mediana Cooper − mediana della palestra
// nella panca, al peso tipico del campione Cooper. Così N ha la stessa forma rispetto al peso della palestra.
const SD_LN_PESO = 0.16;   // dispersione del logaritmo del peso corporeo negli adulti (ipotesi, conta pochissimo)
function nonAllenati(sesso, Gb){
  const eta = POP.eta_adulti[sesso], b0 = POP.peso_medio_cooper[sesso], x0 = Math.log(b0);
  const pend = Gb.b + 2*Gb.c*x0;   // pendenza locale di μ rispetto a ln(peso), al peso b0
  return Object.keys(eta).map(fascia => {
    const r = COOPER.filter(x => x.sesso===sesso && x.eta===fascia);
    const f = retta(r.map(x => probit(+x.percentile/100)), r.map(x => Math.log(+x.rapporto)));
    // nel rapporto kg/peso resta un po' di dispersione dovuta al peso (pendenza ≠ 1): la si toglie
    const s2 = Math.max(f.b*f.b - (1-pend)**2*SD_LN_PESO**2, 0.25*f.b*f.b);
    return { fascia, w:eta[fascia]/100, m:f.a, s:f.b, r2:f.r2, d:f.a + x0 - mu(Gb, x0), sEps:Math.sqrt(s2) };
  });
}

/* ---------- 4. costruzione ---------- */
const MOD = { v:1, pesi:{}, eta:{}, alz:{} };
const DIAG = { G:{}, P:{}, N:{} };
const c4 = F => [arr(F.a,4), arr(F.b,4), arr(F.c,4), arr(F.sigma,4)];
['M','F'].forEach(s => {
  MOD.pesi[s] = pesi(s);
  const Gb = adatta('bench-press', s, 'gym');
  const N = nonAllenati(s, Gb);
  DIAG.N[s] = N;
  const tw = N.reduce((x,y) => x+y.w, 0);
  MOD.eta[s] = N.map(x => [arr(x.w/tw,4), arr(x.d,4), arr(x.sEps,4)]);
  Object.entries(ALZATE).forEach(([id, A]) => {
    const G = adatta(id, s, 'gym'); if(!G) return;
    const Gr = adatta(A.rif, s, 'gym'), Pr = adatta(A.rif, s, 'verified');
    DIAG.G[id+'|'+s] = G; if(id===A.rif) DIAG.P[id+'|'+s] = Pr;
    // P: alzata di gara così com'è; le altre spostate del rapporto (in logaritmi) visto in palestra
    const P = { a:Pr.a + (G.a-Gr.a), b:Pr.b + (G.b-Gr.b), c:Pr.c + (G.c-Gr.c), sigma:Pr.sigma };
    // fuori dalle classi misurate non si estrapola: il peso si ferma al primo e all'ultimo peso tipico
    (MOD.alz[id] = MOD.alz[id] || { it:A.it, en:A.en, nomi:A.nomi })[s] = { G:c4(G), P:c4(P), b:[G.bmin, G.bmax] };
  });
});

/* ---------- 5. dalla percentuale alla lega (la stessa funzione sta nel telefono) ---------- */
const LEGHE = [ ['legno',0], ['bronzo',0.5], ['argento',0.75], ['oro',0.9], ['platino',0.95], ['diamante',0.98], ['campione',0.995], ['titano',0.999], ['olimpico',0.9999] ];
MOD.soglie = LEGHE.map(x => x[1]);
function quota(alz, sesso, peso, kg){
  const T = MOD.alz[alz] && MOD.alz[alz][sesso]; if(!T || !(kg>0) || !(peso>0)) return null;
  const w = MOD.pesi[sesso], lim = T.b, x = Math.log(Math.min(lim[1], Math.max(lim[0], peso))), lx = Math.log(kg);
  const m = F => F[0] + F[1]*x + F[2]*x*x;
  const mG = m(T.G), fG = Phi((lx-mG)/T.G[3]), fP = Phi((lx-m(T.P))/T.P[3]);
  let fN = 0; MOD.eta[sesso].forEach(([pw,d,s]) => { fN += pw*Phi((lx-mG-d)/s); });
  return w.N*fN + w.G*fG + w.P*fP;
}
function punteggio(q){
  const L = q => Math.log10(1/Math.max(1-q, 1e-9));
  const S = MOD.soglie; let i = S.length-1; while(i>0 && q<S[i]) i--;
  const lo = S[i], hi = i<S.length-1 ? S[i+1] : 0.99999;
  const base = i===0 ? 1 : 100*(i+1), ampiezza = i===0 ? 198 : 99;
  const f = Math.min(1, Math.max(0, (L(q)-L(lo))/(L(hi)-L(lo))));
  return { lega:LEGHE[i][0], i, punti:Math.min(1000, Math.round(base + ampiezza*f + (i===S.length-1 && f>=1 ? 1 : 0))) };
}
function kgPer(alz, sesso, peso, q){ let lo = 1, hi = 1000; for(let k=0; k<60; k++){ const m = Math.sqrt(lo*hi); if(quota(alz, sesso, peso, m) < q) lo = m; else hi = m; } return hi; }

/* ---------- 5b. corsa: VO2max della popolazione (registro FRIEND) e VDOT di Daniels ---------- */
// Per ogni sesso e decennio d'età una normale del VO2max misurato (retta fra il valore del percentile e il suo z): la normale
// e non la lognormale perché il VO2max ha un tetto fisiologico (i valori più alti mai misurati stanno intorno a 90-95
// ml/kg/min); con la lognormale 1 adulto su 10.000 starebbe sopra 100, che non esiste. I decenni si mescolano coi pesi
// della popolazione UE27 (18-19 come 20-29, 80+ come 70-79). La lega di una corsa è la quota di adulti dello stesso sesso
// con un VO2max più basso del VDOT di quella corsa (Daniels e Gilbert: il VO2max «efficace» di chi corre).
const FRIEND = leggiCsv('friend-vo2max.csv'), RUNREP = leggiCsv('runrepeat-gare.csv');
const DEC_FRIEND = { '18-29':'20-29', '30-39':'30-39', '40-49':'40-49', '50-59':'50-59', '60-69':'60-69', '70-79':'70-79', '80+':'70-79' };
const DIAG_C = {};
function friendDecenni(sesso, logn){
  const per = {}; FRIEND.filter(r => r.sesso===sesso).forEach(r => { (per[r.eta] = per[r.eta] || { eta:r.eta, n:+r.n, p:[] }).p.push([+r.percentile/100, +r.vo2]); });
  return Object.values(per).map(d => {
    const f = retta(d.p.map(x => probit(x[0])), d.p.map(x => logn ? Math.log(x[1]) : x[1]));
    const val = z => logn ? Math.exp(f.a+f.b*z) : f.a+f.b*z, errs = d.p.map(([p,v]) => Math.abs(val(probit(p))/v-1));
    return Object.assign(d, { mu:f.a, sd:f.b, r2:f.r2, errMax:Math.max(...errs), errAlti:Math.max(...d.p.filter(x => x[0]>=0.5).map(([p,v]) => Math.abs(val(probit(p))/v-1))) });
  });
}
function corsaMix(sesso, logn){
  const dec = friendDecenni(sesso, logn), E = POP.eta_decenni[sesso], tot = Object.values(E).reduce((a,b) => a+b, 0), per = {};
  Object.entries(E).forEach(([fascia, w]) => { const k = DEC_FRIEND[fascia]; per[k] = (per[k]||0) + w/tot; });
  return { dec, mix: dec.map(d => [arr(per[d.eta]||0, 4), arr(d.mu, 3), arr(d.sd, 3)]) };
}
MOD.corsa = {};
['M','F'].forEach(s => { const C = corsaMix(s, false); MOD.corsa[s] = C.mix; DIAG_C[s] = C.dec; });
// VDOT come nel PC e nel telefono (cfVdot / andVdot), senza il limite delle 5 ore: serve solo per le prove a campione qui
const cVO2 = v => -4.60+0.182258*v+0.000104*v*v, cPct = tm => 0.8+0.1894393*Math.exp(-0.012778*tm)+0.2989558*Math.exp(-0.1932605*tm);
const vdot = (m, sec) => { const tm = sec/60; return cVO2(m/tm)/cPct(tm); };
function quotaCorsa(sesso, V, mix){ let f = 0; (mix || MOD.corsa[sesso]).forEach(([w, m, sd]) => { f += w*Phi((V-m)/sd); }); return f; }
function quotaCorsaLog(sesso, V, mix){ let f = 0; mix.forEach(([w, m, sd]) => { f += w*Phi((Math.log(V)-m)/sd); }); return f; }
function vdotPer(sesso, q, fq){ let lo = 5, hi = 120; for(let k=0; k<80; k++){ const m = (lo+hi)/2; if((fq || quotaCorsa)(sesso, m) < q) lo = m; else hi = m; } return hi; }
function tempoPer(m, V){ let lo = 60, hi = 86400; for(let k=0; k<80; k++){ const t = (lo+hi)/2; if(vdot(m, t) > V) lo = t; else hi = t; } return hi; }
const secDi = t => String(t).split(':').reduce((a,b) => a*60 + +b, 0);
/* tempi delle soglie troncati al secondo, come nell'app (corsaSogliaNum): «Oro da 19:04» vuol dire 19:04 o meno */
const hms = s => { s = Math.floor(s); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), r = s%60; return (h ? h+':'+String(m).padStart(2,'0') : m)+':'+String(r).padStart(2,'0'); };

/* ---------- 6. scrittura ---------- */
const json = JSON.stringify(MOD);
// le immagini (Marco, 03/12/2026: coppe e manubri rifatti con Gemini): coppa-0…8 per lega, manubrio-1…6 per tappa della serie
const IMMAGINI = path.join(QUI, 'immagini');
const webp = f => 'data:image/webp;base64,' + fs.readFileSync(path.join(IMMAGINI, f)).toString('base64');
const jsonImg = JSON.stringify({ coppe: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => webp('coppa-' + i + '.webp')),
  manubrio: [1, 2, 3, 4, 5, 6].map(k => webp('manubrio-' + k + '.webp')) });
const blocco = '/*LEGHE:INIZIO — generato da tools/leghe/genera.js, non toccare a mano*/\nconst LEGHE_MOD=' + json + ';\nconst LEGHE_IMG=' + jsonImg + ';\n/*LEGHE:FINE*/';
const pagina = fs.readFileSync(PAGINA, 'utf8');
const re = /\/\*LEGHE:INIZIO[\s\S]*?\/\*LEGHE:FINE\*\//;
if(!re.test(pagina)){ console.error('Nella pagina del telefono mancano i segni /*LEGHE:INIZIO…*/ … /*LEGHE:FINE*/'); process.exit(1); }
const testoPC = '/* Modello delle leghe dei record (G34, Progressi e Profilo): GENERATO da tools/leghe/genera.js, non toccare a mano.\n' +
  '   Metodo in tools/leghe/LEGGIMI.md; la stessa tabella sta nella pagina del telefono. */\n' +
  'const LEGHE_MOD=' + json + ';\n' +
  '/* le coppe delle leghe e i manubri della serie (tools/leghe/immagini.py → immagini/*.webp) */\n' +
  'const LEGHE_IMG=' + jsonImg + ';\n';
if(VERIFICA){
  if(pagina.match(re)[0] !== blocco){ console.error('La tabella LEGHE_MOD della pagina non è quella di adesso: lancia node tools/leghe/genera.js'); process.exit(1); }
  if(!fs.existsSync(DATI_PC) || fs.readFileSync(DATI_PC, 'utf8') !== testoPC){ console.error('src/dati/06-leghe.js non è quello di adesso: lancia node tools/leghe/genera.js'); process.exit(1); }
  console.log('leghe: le tabelle di PC e telefono sono aggiornate'); process.exit(0);
}
fs.writeFileSync(PAGINA, pagina.replace(re, () => blocco), 'utf8');
fs.writeFileSync(DATI_PC, testoPC, 'utf8');

/* ---------- 7. rapporto ---------- */
const pct = x => (100*x).toFixed(1).replace('.', ',');
const n3 = x => x.toFixed(3).replace('.', ',');
let md = '# Modello delle leghe: parametri e controlli\n\n> Generato da `node tools/leghe/genera.js`: non modificare a mano. Il metodo è in `LEGGIMI.md`.\n\n';
md += '## Pesi della mescolanza (adulti occidentali, stesso sesso)\n\n| sesso | non allenati (N) | allenati con sovraccarichi (G) | powerlifter in gara (P) |\n|---|---|---|---|\n';
['M','F'].forEach(s => { const w = MOD.pesi[s]; md += `| ${s} | ${pct(w.N)} % | ${pct(w.G)} % | ${(100*w.P).toFixed(4).replace('.', ',')} % |\n`; });
md += '\n## Non allenati: norme Cooper della panca (kg/peso corporeo), una lognormale per fascia d\'età\n\n| sesso | età | peso nella popolazione | mediana | σ (log) | R² |\n|---|---|---|---|---|---|\n';
['M','F'].forEach(s => DIAG.N[s].forEach(x => { md += `| ${s} | ${x.fascia} | ${pct(x.w)} % | ${n3(Math.exp(x.m))} | ${n3(x.s)} | ${n3(x.r2)} |\n`; }));
md += '\n## Palestra (G) e powerlifter (P): μ(peso) = a + b·x + c·x², con x = ln(peso); σ unica\n\nScarto = differenza fra i percentili pubblicati e il modello, in % del valore, sulle classi chiuse: mediana, 90° percentile e massimo dal 50° percentile in su (la parte che decide le leghe alte). Le classi aperte restano fuori dall\'adattamento.\n\n| alzata | sesso | gruppo | persone | a | b | c | σ | R² di μ | scarto mediano | 90° scarto | massimo da p50 |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n';
const rigaD = (id, s, g, D) => `| ${id} | ${s} | ${g} | ${D.n.toLocaleString('it-IT')} | ${n3(D.a)} | ${n3(D.b)} | ${n3(D.c)} | ${n3(D.sigma)} | ${n3(D.r2)} | ${pct(D.errMed)} % | ${pct(D.err90)} % | ${pct(D.errAlti)} % |\n`;
Object.keys(ALZATE).forEach(id => ['M','F'].forEach(s => { const G = DIAG.G[id+'|'+s]; if(G) md += rigaD(id, s, 'G', G); const P = DIAG.P[id+'|'+s]; if(P) md += rigaD(id, s, 'P', P); }));
md += '\n## Prove a campione: percentuale della popolazione, punteggio e lega\n\n';
const CAMPIONI = [ ['bench-press','M',80,[40,60,80,100,120,140,160,180,200]], ['squat','M',80,[60,80,100,120,140,160,180,200,240]], ['deadlift','M',80,[80,100,120,140,160,180,200,240,280]],
  ['bench-press','F',62,[20,30,40,50,60,70,80,100,120]], ['squat','F',62,[40,50,60,80,100,120,140,160]], ['deadlift','F',62,[50,60,80,100,120,140,160,180]],
  ['pull-up','M',80,[60,70,80,90,100,110,120,140]], ['overhead-press','M',80,[30,40,50,60,70,80,90,100]] ];
CAMPIONI.forEach(([id, s, peso, kgs]) => {
  md += `**${ALZATE[id].it} — ${s === 'M' ? 'uomo' : 'donna'} di ${peso} kg** (1RM; per le trazioni e i dip conta il peso del corpo più la zavorra)\n\n| kg | più forte di | 1 su | punteggio | lega |\n|---|---|---|---|---|\n`;
  kgs.forEach(kg => { const q = quota(id, s, peso, kg), p = punteggio(q); md += `| ${kg} | ${pct(q)} % | ${Math.round(1/(1-q)).toLocaleString('it-IT')} | ${p.punti} | ${p.lega} |\n`; });
  md += '\n';
});
md += '## Dove cominciano le leghe (kg di 1RM)\n\n| alzata | sesso | peso | ' + LEGHE.slice(1).map(x => x[0]).join(' | ') + ' |\n|---|---|---|' + LEGHE.slice(1).map(() => '---|').join('') + '\n';
[['squat','M',80],['bench-press','M',80],['deadlift','M',80],['squat','F',62],['bench-press','F',62],['deadlift','F',62],['bench-press','M',100],['bench-press','M',65]].forEach(([id, s, peso]) => {
  md += `| ${id} | ${s} | ${peso} | ` + MOD.soglie.slice(1).map(q => Math.round(kgPer(id, s, peso, q))).join(' | ') + ' |\n';
});
// controlli di sanità previsti dal metodo: mediana di palestra → argento, p90 di palestra → platino, p99 di palestra → campione, p99 dei powerlifter → olimpico
md += '\n## Controlli del metodo (uomo di 83 kg, panca)\n\n| riferimento | kg | più forte di | lega |\n|---|---|---|---|\n';
const g83 = DIAG.G['bench-press|M'].classi.find(c => c.hi===83), p83 = DIAG.P['bench-press|M'].classi.find(c => c.hi===83);
[['mediana di palestra', g83, 0.5], ['90° di palestra', g83, 0.9], ['99° di palestra', g83, 0.99], ['mediana dei powerlifter', p83, 0.5], ['99° dei powerlifter', p83, 0.99]].forEach(([nome, c, p]) => {
  const kg = c.p.find(x => Math.abs(x[0]-p) < 1e-9)[1], q = quota('bench-press', 'M', 78.5, kg);
  md += `| ${nome} | ${kg} | ${pct(q)} % | ${punteggio(q).lega} |\n`;
});
// sensibilità: quota dei powerlifter ×0,5 e ×2, quota degli allenati ±25 %
md += '\n## Sensibilità (panca, uomo di 80 kg: kg dove comincia la lega)\n\n| variante | ' + LEGHE.slice(1).map(x => x[0]).join(' | ') + ' |\n|---|' + LEGHE.slice(1).map(() => '---|').join('') + '\n';
const orig = JSON.parse(JSON.stringify(MOD.pesi));
[['modello', 1, 1], ['powerlifter ×0,5', 0.5, 1], ['powerlifter ×2', 2, 1], ['allenati −25 %', 1, 0.75], ['allenati +25 %', 1, 1.25]].forEach(([nome, kp, kg]) => {
  const w = orig.M, P = w.P*kp, G = (w.G+w.P)*kg - P; MOD.pesi.M = { N:1-G-P, G, P };
  md += `| ${nome} | ` + MOD.soglie.slice(1).map(q => Math.round(kgPer('bench-press', 'M', 80, q))).join(' | ') + ' |\n';
});
MOD.pesi = orig;

// ---- corsa ----
const DIST = [[5000,'5 km'], [10000,'10 km'], [21097.5,'mezza'], [42195,'maratona']];
md += '\n# Corsa\n\n## VO2max della popolazione: registro FRIEND, una normale per decennio\n\nScarto = differenza fra i percentili pubblicati (5°–95°) e la normale, in % del valore: massimo su tutti e massimo dal 50° in su.\n\n| sesso | età | persone | peso nella popolazione | media | dev. standard | R² | scarto massimo | massimo da p50 |\n|---|---|---|---|---|---|---|---|---|\n';
['M','F'].forEach(s => DIAG_C[s].forEach((d, k) => { md += `| ${s} | ${d.eta} | ${d.n.toLocaleString('it-IT')} | ${pct(MOD.corsa[s][k][0])} % | ${d.mu.toFixed(1).replace('.', ',')} | ${d.sd.toFixed(1).replace('.', ',')} | ${n3(d.r2)} | ${pct(d.errMax)} % | ${pct(d.errAlti)} % |\n`; }));
md += '\n## Dove cominciano le leghe (VDOT e tempi equivalenti di Daniels)\n\n';
['M','F'].forEach(s => {
  md += `**${s === 'M' ? 'Uomini' : 'Donne'}**\n\n| lega | VDOT | ` + DIST.map(d => d[1]).join(' | ') + ' |\n|---|---|' + DIST.map(() => '---|').join('') + '\n';
  MOD.soglie.slice(1).forEach((q, i) => { const V = vdotPer(s, q); md += `| ${LEGHE[i+1][0]} | ${V.toFixed(1).replace('.', ',')} | ` + DIST.map(d => hms(tempoPer(d[0], V))).join(' | ') + ' |\n'; });
  md += '\n';
});
md += '## Controllo con le gare (RunRepeat, 35 milioni di arrivi): dove cadono i tempi di chi gareggia\n\nI percentili sono «più veloci di»: il 10 % dei partecipanti chiude sotto quel tempo.\n\n| sesso | distanza | il più veloce | tempo | VDOT | adulti con VO2max più basso | lega |\n|---|---|---|---|---|---|---|\n';
RUNREP.filter(r => ['1','10','50'].includes(r.percentile_piu_veloci)).forEach(r => { const V = vdot(+r.metri, secDi(r.tempo)), q = quotaCorsa(r.sesso, V);
  md += `| ${r.sesso} | ${(DIST.find(d => d[0]===+r.metri)||[0,r.metri])[1]} | ${r.percentile_piu_veloci} % | ${r.tempo} | ${V.toFixed(1).replace('.', ',')} | ${pct(q)} % | ${punteggio(q).lega} |\n`; });
md += '\n## Sensibilità (uomini, 5 km: tempo dove comincia la lega)\n\n| variante | ' + LEGHE.slice(1).map(x => x[0]).join(' | ') + ' |\n|---|' + LEGHE.slice(1).map(() => '---|').join('') + '\n';
const varC = (nome, fq) => { md += `| ${nome} | ` + MOD.soglie.slice(1).map(q => hms(tempoPer(5000, vdotPer('M', q, fq)))).join(' | ') + ' |\n'; };
varC('modello (normale)', null);
const mixLog = corsaMix('M', true).mix; varC('lognormale per decennio', (s, V) => quotaCorsaLog(s, V, mixLog));
const mixGiu = MOD.corsa.M.map(([w, m, sd]) => [w, m*0.9, sd*0.9]); varC('popolazione meno in forma (VO2max −10 %)', (s, V) => quotaCorsa(s, V, mixGiu));
const mixGiovani = (() => { const t = MOD.corsa.M.slice(0, 3).reduce((a, x) => a+x[0], 0); return MOD.corsa.M.map((x, k) => k<3 ? [x[0]/t, x[1], x[2]] : [0, x[1], x[2]]); })();
varC('solo adulti dai 18 ai 49 anni', (s, V) => quotaCorsa(s, V, mixGiovani));
fs.writeFileSync(path.join(QUI, 'MODELLO.md'), md, 'utf8');
console.log('leghe: tabella scritta nella pagina del telefono (' + json.length + ' caratteri) e MODELLO.md aggiornato');
