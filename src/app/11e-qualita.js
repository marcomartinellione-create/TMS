/* ════════════════ QUALITÀ DEGLI ALIMENTI E DEL PIANO (E26, 02/12/2026) ════════════════
   Marco (30/11) ha scelto l'idea E26 «NOVA, Nutri-Score, allergeni»; il 02/12: «per il resto procediamo».
   La banca alimenti del TMS (USAV svizzera, Ciqual) non ha NOVA, Nutri-Score né allergeni: niente rete, niente
   banche dati di prodotti di marca (Open Food Facts è di marche e ha la licenza ODbL, che contagerebbe la banca
   dati). Qui tutto si CALCOLA a ogni vista dai valori per 100 g, dal nome e dalla categoria: non si salva niente
   (regola dei dati grezzi).
   1. PUNTEGGIO A–E con l'algoritmo pubblico del Nutri-Score, versione in vigore: aggiornamento 2022 per gli
      alimenti e per «grassi, oli, frutta a guscio e semi» (Scientific Committee of the Nutri-Score, Update report
      2022, «Algorithm modifications – recap», pp. 130–135) e 2023 per le bevande (Second update report 2023,
      pp. 72–75). Non è l'etichetta del prodotto che si compra: niente logo né colori del Nutri-Score (R9).
      Ricontrollato il 06/12/2026 con la fig. 1 di Merz et al. (Nature Food 2024), il riassunto dell'aggiornamento 2023:
      soglie, punti massimi, eccezioni (formaggi, carne rossa, acqua, edulcoranti) e lettere sono le stesse. Oli e frutta a
      guscio non contano più come frutta, verdura e legumi negli alimenti; fra i grassi gli oli della lista degli
      ingredienti sì (nota b della figura): per questo l'olio d'oliva conta 100 % (qnFvl) e viene B.
        punti A (sfavorevoli) = energia + zuccheri + saturi + sale      (grassi: energia dai saturi e saturi/grassi;
                                                                         bevande: + 4 se c'è un edulcorante)
        punti C (favorevoli)  = proteine + fibre + frutta, verdura e legumi
        alimenti: A ≥ 11 (non formaggi) → punteggio = A − (fibre + FVL), se no A − C; carni rosse: proteine al massimo 2
        grassi:   A ≥ 7  → A − (fibre + FVL), se no A − C
        bevande:  sempre A − C; solo l'acqua è A
      La quota di frutta, verdura e legumi (FVL) la banca dati non la dice: 100 % per frutta, verdura, legumi, funghi
      e alghe semplici, 60 % se sciroppati o zuccherati, 0 per i piatti composti (che così possono uscire un po'
      peggio del vero); succhi dal nome («60 % succo», nettare 50 %); per le ricette personali dagli ingredienti.
   2. NOVA (Monteiro 2019): 1 freschi o poco lavorati, 2 ingredienti da cucina, 3 trasformati, 4 ultra-processati;
      stimato dalla categoria e dal nome (la banca dati non ha ingredienti né additivi). Ricette personali: il gruppo
      più alto fra gli ingredienti; nel piano la loro energia si divide fra gli ingredienti.
   3. ALLERGENI POSSIBILI fra i 14 del Reg. UE 1169/2011, allegato II, dal nome e dalla categoria; per i piatti
      composti «da controllare». Non sostituisce l'etichetta. */
const QN_SALE=[0.2,0.4,0.6,0.8,1,1.2,1.4,1.6,1.8,2,2.2,2.4,2.6,2.8,3,3.2,3.4,3.6,3.8,4];
const QN_ALIM={kj:[335,670,1005,1340,1675,2010,2345,2680,3015,3350], zuc:[3.4,6.8,10,14,17,20,24,27,31,34,37,41,44,48,51],
  sat:[1,2,3,4,5,6,7,8,9,10], sale:QN_SALE, prot:[2.4,4.8,7.2,9.6,12,14,17], fib:[3,4.1,5.2,6.3,7.4]};
const QN_GRASSI={kjsat:[120,240,360,480,600,720,840,960,1080,1200], rapporto:[10,16,22,28,34,40,46,52,58,64]};
const QN_BEV={kj:[30,90,150,210,240,270,300,330,360,390], zuc:[0.5,2,3.5,5,6,7,8,9,10,11], prot:[1.2,1.5,1.8,2.1,2.4,2.7,3.0]};
/* punti = quante soglie il valore supera (soglie con «>») */
function qnSopra(v, soglie){ let p=0; for(let i=0;i<soglie.length;i++){ if(v>soglie[i]) p=i+1; else break; } return p; }
/* saturi/grassi: 0 sotto il 10 %, 1 da 10 a meno di 16 … 10 da 64 in su (soglie con «≥») */
function qnAlmeno(v, soglie){ let p=0; for(let i=0;i<soglie.length;i++){ if(v>=soglie[i]) p=i+1; else break; } return p; }
function qnFvlPunti(pct, bevanda){ return bevanda? (pct>80?6: pct>60?4: pct>40?2: 0) : (pct>80?5: pct>60?2: pct>40?1: 0); }
function qnLow(s){ return String(s==null?'':s).toLowerCase(); }

/* ── quale algoritmo: escluso (con il perché), acqua, bevande, grassi, formaggi o alimenti ── */
const QN_ESCLUSI={alcol:'bevanda alcolica: il punteggio non si calcola', infanzia:'alimento per l’infanzia: il punteggio non si calcola',
  integratore:'integratore: il punteggio non si calcola', erbe:'erbe, spezie, sale, aceto e lievito: il punteggio non si calcola',
  dieta:'sostituto del pasto: il punteggio non si calcola', dolcificante:'dolcificante da tavola: il punteggio non si calcola'};
function qnAlgoritmo(fo){
  const c=qnLow(fo.categoria), c0=c.split(';')[0], n=qnLow(fo.nome);
  if(fo.tipo==='I' || /^integratori|^alimenti speciali\/supplementi/.test(c0)) return {esc:'integratore'};
  if(/^alimenti per l’infanzia|per neonati|infantile/.test(c0+' '+n)) return {esc:'infanzia'};
  if(/alimenti per diete particolari|sostituto del pasto/.test(c0+' '+n)) return {esc:'dieta'};
  if(/dolcificante/.test(n)) return {esc:'dolcificante'};
  if(/erbe aromatiche|\/spezie|\/sali$|sale, spezie e aromi|gelificanti|lievito/.test(c0) || /^(sale|aceto|lievito)\b/.test(n)) return {esc:'erbe'};
  if((/bevande alcoliche/.test(c) && !/analcolic/.test(n)) || /calimocho|liquore/.test(n)) return {esc:'alcol'};
  if(/^acque e bevande\/acque|^bevande analcoliche\/acqua potabile/.test(c) && !/aromatizzat|zuccher|edulcor|tonica/.test(n)) return {k:'acqua'};
  const polvere=/polvere/.test(n) && !/preparat|ricostituit/.test(n);
  const bevanda=!polvere && !/condensat/.test(n) && (/^acque e bevande\/bevande analcoliche|^bevande analcoliche\/|^frutta\/succhi|bevande a base vegetale|^latte e derivati\/latte$|^latte e prodotti di latte\/latte$|^latte e prodotti di latte\/bevande a base di latte|bevande a base di latte e yogurt|^bevande alcoliche/.test(c)
    || (/latticini freschi/.test(c) && /da bere/.test(n)) || (/^(acqua di cocco|bevanda|succo|spremuta|nettare|limonata|t[eè] freddo|smoothie)\b/.test(n) && !/concentrat/.test(n)));
  if(bevanda) return {k:'bevande'};
  const noci=/frutta a guscio e semi oleosi|^noci, semi e frutti oleosi|snack salati\/noci e semi salati/.test(c) && !/castagn|marron/.test(n);
  if((/^grassi e oli\//.test(c) && !/maionese|salse per insalate/.test(c)) || /^latte e derivati\/panna/.test(c) || noci
     || /^burro\b|^purea di (mandorl|nocciol|arachid|anacard)|tahin/.test(n)) return {k:'grassi'};
  if(/formagg/.test(c)) return {k:'formaggi'};
  return {k:'generale'};
}
/* carni rosse (regola delle proteine al massimo 2): manzo, vitello, maiale, agnello, selvaggina, cavallo, capra… */
const QN_ROSSA=/manzo|bovin|vitell|maial|suin|agnell|pecor|montone|capra|capretto|cavall|asin|cervo|capriol|cinghial|selvaggin|lepre|camoscio|bisonte|prosciutt|salam|mortadell|pancett|speck|bresaola|coppa|salsicc|w[uü]rstel|wienerli|lardo|guancial|cotechin|zampon|bacon|chorizo|cervelat|cervelas|landj[aä]ger|sch[uü]blig|fleischk[aä]se|kebab|burger|carne rossa|carne tritata|spezzatino|costolett|insaccat|salum|affettat|sanguinacc/;
const QN_BIANCA=/pollo|pollame|tacchino|anatra|\boca\b|faraona|coniglio|vegan|vegetal|soia|seitan|tofu|pesce|tonno|salmone|mycoprotein/;
function qnCarneRossa(fo){ const c=qnLow(fo.categoria), n=qnLow(fo.nome);
  return /^(carne e frattaglie|carne, uova, pesce\/(carni|salumi|altri prodotti a base di carne)|prodotti carnei)/.test(c) && QN_ROSSA.test(n+' '+c) && !QN_BIANCA.test(n); }
/* quota di frutta, verdura e legumi (%) */
function qnFvl(fo, k){
  const c=qnLow(fo.categoria), n=qnLow(fo.nome);
  if(k==='grassi') return (/^grassi e oli/.test(c) && /oliv|avocado/.test(n))? 100 : 0;
  if(k==='bevande'){ const m=n.match(/(\d+)\s*%\s*(di\s*)?succo/); if(m) return Math.min(100, +m[1]);
    if(/nettare/.test(n)) return 50;
    if(/succo|spremuta|centrifugat|smoothie/.test(n) && !/bevanda|limonata|sciroppo/.test(n)) return 100;
    return 0; }
  if(/^(frutta, verdura, legumi e frutta a guscio\/(frutta|verdura|legumi)$|frutta\/|verdure\/(?!erbe)|prodotti a base di cereali, legumi e patate\/legumi|ingredienti e aiuti di cucina\/alghe)/.test(c))
    return /sciroppat|zuccherat|con zucchero|candit|chips|alla panna|in salsa/.test(n)? 60 : 100;
  return 0;
}
/* valori per 100 g (per le bevande per 100 mL con la densità, se c'è). Zuccheri o saturi mancanti valgono 0 solo
   quando carboidrati o grassi sono 0; proteine e fibre mancanti valgono 0 (lo si dice). */
function qnValori(fo, k){
  const p=fo.per100||{}, f=(k==='bevande' && +fo.densita>0)? +fo.densita : 1, v=x=>p[x]==null? null : +p[x]*f;
  const zuc=v('zucch')!=null? v('zucch') : (v('zuccheri')===0? 0 : null), sat=v('saturi')!=null? v('saturi') : (v('grassi')===0? 0 : null);
  return {kj: v('kcal')==null? null : v('kcal')*4.184, zuc:zuc, sat:sat, sale: v('sodio')==null? null : v('sodio')*2.5/1000,
    prot:v('proteine'), fib:v('fibre'), gra:v('grassi'), carbo:v('zuccheri')};
}
const _qnCache=new Map();
/* {lettera, k (algoritmo), A, C, punteggio, voci:[[chiave, valore, unità, punti]], proteine (contate?), manca:[…]}
   oppure {esc:'motivo'} (non si applica) o {manca:[…]} senza lettera (dati mancanti) */
function qnPunteggio(fo){
  if(!fo) return null;
  if(fo.tipo!=='M' && _qnCache.has(fo)) return _qnCache.get(fo);
  const r=fo.tipo==='M'? qnPunteggioRicetta(fo) : qnPunteggioCalcola(fo, qnAlgoritmo(fo), null);
  if(fo.tipo!=='M') _qnCache.set(fo, r);
  return r;
}
function qnPunteggioCalcola(fo, alg, fvlDato){
  if(alg.esc) return {esc:alg.esc};
  if(alg.k==='acqua') return {lettera:'A', k:'acqua', voci:[], A:0, C:0, punteggio:0, manca:[]};
  const k=alg.k, V=qnValori(fo, k), bev=k==='bevande', gr=k==='grassi', mancaPos=[];
  /* zuccheri o saturi non riportati: se anche carboidrati o grassi interi danno 0 punti, i punti sono 0 di sicuro */
  if(V.zuc==null && V.carbo!=null && qnSopra(V.carbo, bev? QN_BEV.zuc : QN_ALIM.zuc)===0){ V.zuc=0; mancaPos.push('zuccheri'); }
  if(V.sat==null && !gr && V.gra!=null && qnSopra(V.gra, QN_ALIM.sat)===0){ V.sat=0; mancaPos.push('saturi'); }
  /* senza nemmeno carboidrati o grassi: l'energia li limita (kcal = 4 × proteine + 4 × carboidrati + 9 × grassi, al più);
     se anche il massimo possibile dà 0 punti (una bibita da 0 kcal), i punti sono 0 */
  if(V.kj!=null){ const kc=V.kj/4.184, P=V.prot||0;
    if(V.zuc==null && V.carbo==null && qnSopra(Math.max(0, (kc-4*P-9*(V.gra||0))/4), bev? QN_BEV.zuc : QN_ALIM.zuc)===0){ V.zuc=0; mancaPos.push('zuccheri'); }
    if(V.sat==null && !gr && V.gra==null && qnSopra(Math.max(0, (kc-4*P-4*(V.carbo||0))/9), QN_ALIM.sat)===0){ V.sat=0; mancaPos.push('saturi'); } }
  /* sale non riportato in frutta, verdura, legumi e frutta a guscio semplici e non salati: per natura quasi zero */
  if(V.sale==null && fo.tipo==='S' && /^(frutta|verdure|frutta, verdura, legumi e frutta a guscio\/(frutta|verdura|legumi|frutta a guscio)|noci, semi)/.test(qnLow(fo.categoria))
     && !/\bsalat|salamoia|in scatola|conserva|sott'aceto|sott'olio|in salsa/.test(qnLow(fo.nome))){ V.sale=0; mancaPos.push('sale'); }
  const manca=[]; if(V.kj==null) manca.push('energia'); if(V.zuc==null) manca.push('zuccheri'); if(V.sat==null) manca.push('saturi'); if(V.sale==null) manca.push('sale');
  if(manca.length) return {manca:manca, k:k};
  const fvl=fvlDato!=null? fvlDato : qnFvl(fo, k);
  const voci=[];
  if(gr){ const kjs=V.sat*37, rap=V.gra>0? V.sat/V.gra*100 : 0;
    voci.push(['energia dai saturi', kjs, 'kJ', qnSopra(kjs, QN_GRASSI.kjsat)], ['zuccheri', V.zuc, 'g', qnSopra(V.zuc, QN_ALIM.zuc)],
      ['saturi sui grassi', rap, '%', qnAlmeno(rap, QN_GRASSI.rapporto)], ['sale', V.sale, 'g', qnSopra(V.sale, QN_SALE)]); }
  else if(bev){ const ed=/edulcor|aspartam|dolcificant|sucralos|stevia|\blight\b|\bzero\b/.test(qnLow(fo.nome)) || /ridotto contenuto calorico/.test(qnLow(fo.categoria));
    voci.push(['energia', V.kj, 'kJ', qnSopra(V.kj, QN_BEV.kj)], ['zuccheri', V.zuc, 'g', qnSopra(V.zuc, QN_BEV.zuc)],
      ['saturi', V.sat, 'g', qnSopra(V.sat, QN_ALIM.sat)], ['sale', V.sale, 'g', qnSopra(V.sale, QN_SALE)]);
    if(ed) voci.push(['edulcoranti', null, '', 4]); }
  else voci.push(['energia', V.kj, 'kJ', qnSopra(V.kj, QN_ALIM.kj)], ['zuccheri', V.zuc, 'g', qnSopra(V.zuc, QN_ALIM.zuc)],
      ['saturi', V.sat, 'g', qnSopra(V.sat, QN_ALIM.sat)], ['sale', V.sale, 'g', qnSopra(V.sale, QN_SALE)]);
  const A=voci.reduce((s,x)=>s+x[3], 0);
  const rossa=!bev && !gr && k!=='formaggi' && fo.tipo!=='M' && qnCarneRossa(fo);
  let pProt=qnSopra(V.prot||0, bev? QN_BEV.prot : QN_ALIM.prot); if(rossa) pProt=Math.min(2, pProt);
  const pFib=qnSopra(V.fib||0, QN_ALIM.fib), pFvl=qnFvlPunti(fvl, bev);
  const proteine= bev || (gr? A<7 : (k==='formaggi' || A<11));
  const C=(proteine? pProt : 0)+pFib+pFvl;
  voci.push(['proteine', V.prot, 'g', proteine? -pProt : 0], ['fibre', V.fib, 'g', -pFib], ['frutta, verdura e legumi', fvl, '%', -pFvl]);
  const s=A-C;
  const lettera= bev? (s<=2?'B': s<=6?'C': s<=9?'D':'E')
    : gr? (s<=-6?'A': s<=2?'B': s<=10?'C': s<=18?'D':'E')
    : (s<=0?'A': s<=2?'B': s<=10?'C': s<=18?'D':'E');
  if(V.prot==null) mancaPos.push('proteine'); if(V.fib==null) mancaPos.push('fibre');
  return {lettera:lettera, k:k, A:A, C:C, punteggio:s, voci:voci, proteine:proteine, rossa:rossa, manca:mancaPos};
}
/* ricetta personale: valori sommati (foodLookup), algoritmo degli alimenti, FVL = media degli ingredienti pesata sui grammi */
function qnIngredienti(fo){ return ((fo.ricetta||{}).ingredienti||[]).map(x=>({fo:FOODBYNAME[String(x.alimento||'').trim()]||null, g:+x.grammi||0})).filter(x=>x.g>0); }
function qnPunteggioRicetta(fo){
  const ing=qnIngredienti(fo); if(!ing.length) return {manca:['ingredienti'], k:'generale'};
  const tot=ing.reduce((s,x)=>s+x.g, 0), fvl=ing.reduce((s,x)=>{ if(!x.fo) return s; const a=qnAlgoritmo(x.fo); return s+x.g*((a.k && a.k!=='grassi')? qnFvl(x.fo, a.k==='formaggi'?'generale':a.k) : 0); }, 0)/tot;   /* oli e frutta a guscio non contano negli alimenti (2022) */
  return qnPunteggioCalcola(fo, {k:'generale'}, fvl);
}

/* ── NOVA ── */
const QN_NOVA_NOMI={1:'freschi o poco lavorati', 2:'ingredienti da cucina', 3:'trasformati', 4:'ultra-processati'};
function qnNovaBase(fo){
  const c=qnLow(String(fo.categoria||'').split(';')[0]), n=qnLow(fo.nome);
  /* 1. acqua, succhi, caffè e tè senza zucchero */
  if(/^acque e bevande\/acque|acqua potabile|^acqua\b/.test(c+' '+n) && !/aromatizzat|tonica/.test(n)) return 1;
  if(/succo|spremuta/.test(n) && !/nettare|bevanda|sciroppo/.test(n) && !/zuccheri/.test(c)) return 1;
  if(/caff[eè]|\/t[eè]$/.test(c) || /cappuccino|latte macchiato|caffelatte/.test(n)) return /(?<!non )zuccherat/.test(n)? 3 : 1;
  /* 4. edulcoranti, bibite, bevande al cacao */
  if(/edulcor|aspartam|dolcificant|sucralos|stevia/.test(n)) return 4;
  if(/energy drink|bevanda gassata|limonata|\bcola\b|t[eé] freddo|sciroppo(?! d'acero| di agave| di melassa)|tonica|bevanda al malto|bevanda al cacao|cioccolato in polvere|polvere cacaotata|nettare/.test(n)) return 4;
  /* 3. fatto in casa o «preparato» (le ricette della banca svizzera): ingredienti dei gruppi 1–3 */
  if(/fatt[ao] in casa|\bpreparat[oaie]\b/.test(n)) return 3;
  /* fiocchi per la colazione SEMPLICI (06/12/2026): per Monteiro et al. 2019 fiocchi d'avena e corn flakes semplici sono del
     gruppo 1, col zucchero del 3, con aromi o coloranti del 4. Senza la lista degli ingredienti si guardano il nome e quanto
     zucchero e sodio hanno per 100 g: fino a 2 g di zuccheri e 50 mg di sodio il gruppo 1, se no il 3 (zucchero o sale
     aggiunti). Glassati, al cioccolato, alla frutta, croccanti, aromatizzati e arricchiti restano col nome qui sotto. */
  if(/^(cornflakes|corn flakes|fiocchi d(i |')(avena|mais|cereali)|miscela di fiocchi di cereali)/.test(n)
     && !/glassat|zuccherat|cioccolat|frutt|miele|croccant|aromat|arricchit|\bcon |ripien/.test(n.replace(/senza zuccheri aggiunti|non arricchit\w*( di vitamine e minerali)?/g, ''))){
    const p=fo.per100||{}; return (+p.zucch<=2 && !(+p.sodio>50))? 1 : 3; }
  /* muesli senza zucchero aggiunto: 3 (la frutta secca può avere oli o zuccheri) */
  if(/muesli/.test(n) && /senza zucch/.test(n) && !/croccant|cioccolat/.test(n)) return 3;
  /* 4. dal nome */
  if(/nugget|w[uü]rstel|wienerli|knack|hot dog|surimi|bastoncin\w* di pesce|crocchett|fiocchi di patate|purea istantanea|\bdado|isolato di soia|testurizzat|soia estrusa|vegan|mycoprotein|margarin|grasso spalmabile|grasso vegetale solido|formaggio fuso|fleischk[aä]se|cornflakes|corn flakes|cereali soffiati|chips|patatine|popcorn|flips|cracker|salatini|crema da spalmare|nutella|caramell|gomma da masticare|zuccherini|gelato|ghiacciol|sorbetto|barrett|ketchup|maionese|mousse|budino|crema dessert|dessert|aromatizzat|con aromi|all'aroma|sostituto|confezionat|da fast food|fast food|rillettes|tarama|precotto|in cassetta|surgelat\w*, prefritt|prefritt/.test(n)) {
    if(/confezionat|precotto/.test(n) && /^(tofu|tempeh|seitan|pane\b|legumi|verdur)/.test(n) && !/aromatizzat|con aromi/.test(n)) return 3;
    return 4; }
  /* 2. ingredienti da cucina */
  if(/^grassi e oli\/(oli|burri|grassi|altri grassi|oli di pesce|oli e grassi vegetali|panna)|^latte e derivati\/panna/.test(c)) return 2;
  if(/\/zuccheri|zuccheri, mieli|\/sali$|gelificanti|lievito/.test(c) || /^(zucchero|miele|melassa|sciroppo d'acero|sciroppo di agave|aceto|sale\b|fecola|amido|agar|lievito|strutto|lardo grasso|grasso d)/.test(n)) return 2;
  /* dalla categoria */
  if(/^grassi e oli\/(margarine)/.test(c)) return 4;
  if(/^grassi e oli\/(maionese|salse per insalate)/.test(c)) return 4;
  if(/^bevande alcoliche\/spiritosi|^bevande alcoliche\/altre/.test(c) || /acquavite|whisky|vodka|\bgin\b|\brum\b|liquor|grappa|aperitiv|amaro/.test(n)) return 4;
  if(/bevande alcoliche/.test(c)) return 3;
  if(/^bevande analcoliche\/(bevande zuccherate|bevande a ridotto|bevande al cacao|bevande a base d'estratto|sciroppo)|^acque e bevande\/bevande analcoliche/.test(c)) return 4;
  if(/^alimenti per l’infanzia/.test(c)) return /latte|formula|bevanda/.test(n)? 4 : 3;
  if(/^alimenti proteici a base vegetale e alternative ai prodotti animali\/alimenti proteici/.test(c)) return 3;
  if(/^alimenti proteici a base vegetale/.test(c)) return 4;
  if(/^antipasti e piatti pronti|^cereali e derivati\/(impasti|snack)|^snack salati\/(?!noci)|^gelati|^integratori|alimenti per diete|^prodotti dolci\/(barrette|biscotti|cereali per la colazione|cioccolato|dolciumi|prodotti da forno|torte)|^dolciumi\/(altre pasticceri|altri dolciumi|barrette|biscotti|caramelle|cioccolato|creme|dolci|gelati)|spalmabili vegetariani|^ingredienti e aiuti di cucina\/salse|^diversi\/salse|ingredienti per vegetariani|^cibi\/fast food/.test(c)) {
    if(/cacao in polvere|cacao, |fondente/.test(n) && !/zucchero(?! )/.test(n)) return 3;
    if(/artigianal/.test(n)) return 3;
    if(/ingredienti per vegetariani/.test(c) && /tofu/.test(n)) return 3;
    return 4; }
  if(/^cibi\//.test(c)) return 3;
  if(/^prodotti dolci\/confetture|^dolciumi\/confettura/.test(c)) return /crema da spalmare|dulce de leche/.test(n)? 4 : 3;
  if(/^carne, uova, pesce\/salumi/.test(c)) return /vegetal|vegan/.test(n)? 4 : (/crud|bresaola|coppa|speck|lardo|pancett|bacon|guancial|culatell|filetto di bacon/.test(n)? 3 : 4);
  if(/^prodotti carnei e insaccati/.test(c)) return /bresaola|coppa|speck|lardo|pancett|bacon|carne secca|prosciutto crudo|prosciutto arrotolato/.test(n)? 3 : 4;
  if(/^carne, uova, pesce\/altri prodotti/.test(c)) return 4;
  if(/^carne, uova, pesce\/prodotti a base di pesce|^pesce\/prodotti della pesca/.test(c)) return 3;
  if(/^carne|^pesce|^uova|^carne, uova, pesce/.test(c)) return /affumicat|in scatola|sott'olio|marinat|\bsalat[oaie]\b|in salamoia|impanat|fritt|in salsa|cordon bleu|burger|saltimbocca|involtin|polpett|ripien|farcit|salmistrat/.test(n)? 3 : 1;
  if(/^varie/.test(c)) return /castagna|rosmarino|orzo mondo|acqua di cocco|scorza di limone|gamberetto/.test(n)? 1 : (/yogurt.*zuccherat|biscott|ricopert|wienerli/.test(n)? 4 : 3);
  if(/^cereali e derivati\/pane|^pane, fiocchi e cereali per la prima colazione\/pane e prodotti|^pane, fiocchi e cereali per la prima colazione\/pane croccante/.test(c))
    return /cornett|croissant|brioche|viennese|in cassetta|confezionat|con copertura|con miele|ricopert/.test(n)? 4 : 3;
  if(/^pane, fiocchi e cereali per la prima colazione\/mix/.test(c)) return /fiocchi d'avena|muesli, senza zucchero|naturale, senza zucchero/.test(n)? 3 : 4;
  if(/^prodotti a base di cereali, legumi e patate\/paste/.test(c)) return 4;
  if(/^frutta|^verdure|^frutta, verdura|^noci, semi|^prodotti a base di cereali|^cereali e derivati|^pane, fiocchi|^ingredienti e aiuti di cucina\/(alghe|erbe|spezie|aiuti)|^latte e |^latte\b|^varie|^diversi/.test(c)) {
    if(/in scatola|conserva|sciroppat|candit|sott'olio|sott'aceto|in salamoia|\bsalat[oaie]\b|in salsa|alla panna|purea, zuccherata|zuccherat[oa]\b(?!.*senza)|gnocchi/.test(n)) return 3;
    if(/fuso|vegetal|vegan|alternativ|sostituto/.test(n) && /formagg|latte|yogurt/.test(c+' '+n)) return 4;
    if(/formagg|mozzarell|mascarpon|ricott|feta|quark|blanc battu|burro|\bburri\b|grissini|bretzel|liscivia|pane|cialda|latte condensato|zuccherat|alla frutta|con frutta|alla fragola|alle nocciole|ai cereali|cioccolat|alla panna/.test(n) || /formagg|^latte e derivati\/panna/.test(c)) return 3;
    return 1; }
  if(/^ingredienti e aiuti di cucina\/condimenti/.test(c)) return /aceto/.test(n)? 2 : 3;
  return 3;
}
function qnNova(fo){
  if(!fo) return null;
  if(fo.tipo==='M'){ const ing=qnIngredienti(fo).filter(x=>x.fo); if(!ing.length) return null;
    return {g:Math.max.apply(null, ing.map(x=>qnNovaBase(x.fo))), ricetta:true}; }
  if(fo.tipo==='I') return {g:4};
  return {g:qnNovaBase(fo)};
}
/* energia di una riga del piano divisa per gruppo NOVA (le ricette personali fra i loro ingredienti) */
function qnNovaQuote(fo, kcal){
  if(fo && fo.tipo==='M'){ const ing=qnIngredienti(fo).filter(x=>x.fo), e=ing.map(x=>(+x.fo.per100.kcal||0)*x.g/100), et=e.reduce((s,x)=>s+x, 0);
    if(et>0) return ing.map((x,i)=>[qnNovaBase(x.fo), kcal*e[i]/et]); }
  const nv=qnNova(fo); return [[nv? nv.g : 0, kcal]];
}

/* ── ALLERGENI (Reg. UE 1169/2011, allegato II) ── */
const QN_ALLERGENI=['glutine','crostacei','uova','pesce','arachidi','soia','latte','frutta a guscio','sedano','senape','sesamo','solfiti','lupini','molluschi'];
const QN_COMPOSTI=/piatti pronti|panini|pizze|sfogliati|insalate composte|zuppe|^cibi\/|salse|torte|pasticceria|dolci|biscotti|dessert|gelati|prodotti da forno|barrette|cereali per la colazione|snack|sostituti|impasti|creme e budini|spalmabili|altri cibi|sandwich|fast food/;
function qnAllergeniBase(fo){
  /* della categoria conta la sottocategoria («Carne, uova, pesce/Carni crude» → «carni crude»), se no ogni carne
     sarebbe anche uova e pesce */
  const c=qnLow(fo.categoria), sub=c.split(';').map(x=>x.indexOf('/')>=0? x.slice(x.indexOf('/')+1) : x).join(';'), n=qnLow(fo.nome), cn=sub+' '+n, out=[];
  const metti=(k,si)=>{ if(si && out.indexOf(k)<0) out.push(k); };
  const grano=/frumento|\bgrano\b(?! saraceno)|farro|spelta|\borzo|orzotto|segale|kamut|seitan|semola|semolino|bulgur|couscous|malto|birra|\bavena|crusca (di grano|d'avena)|germe di frumento|spätzli|knöpfli|pangrattato|impanat|panat/;
  const forse=/\bpane\b|\bpan\b|panin|\bpasta\b(?! di (acciughe|mandorl|nocciol|olive|sesamo|frutta|arachidi|marroni))|farina|biscott|cracker|grissin|fette biscottate|galletta|pizza|focaccia|piadina|\btorta|crostat|brioche|cornett|croissant|muffin|\bcake|plumcake|wafer|cialda|gnocchi|tortellini|ravioli|lasagn|cannellon|cr[eê]pe|galette|fagottin|sfogli|strudel|sandwich|hamburger|cheeseburger|hot dog|kebab|bastoncin|nugget|cordon bleu|crocchett|muesli|cereali|fiocchi|cornflakes|bretzel|salatini|amarett|lebkuchen|leckerli|linzer|ringli|maccheroni|capuns|flammkuchen|quiche|samosa|involtino|bami|nasi goreng|bombolone|ciambell|chiacchiere|millefoglie|pasticcin|babà|profiterole|choux|biber|wähe|knäckebrot/;
  const senza=/senza glutine|\briso\b|di riso|\bmais\b|polenta|saraceno|quinoa|amaranto|miglio|tapioca|fecola|patat|castagn|marron|ceci|lenticch|soia|cocco|mandorl/;
  const c0=c.split(';')[0];
  metti('glutine', grano.test(n) || (/^cereali e derivati\/(farine|impasti|pane|pasta|snack)|^pane, fiocchi|^prodotti a base di cereali, legumi e patate\/(altri prodotti|farine|pasta|paste)|^prodotti dolci\/(biscotti|prodotti da forno|torte|barrette)|^dolciumi\/(biscotti|dolci|altre pasticceri|barrette)|^snack salati\/(bastonicini|prodotti di pasta sfoglia)/.test(c0) && !senza.test(n)) || (forse.test(n) && !senza.test(n)));
  /* crostacei e molluschi solo dal nome: la sottocategoria «Molluschi e crostacei» li ha tutti e due */
  metti('crostacei', /gamber|scamp|astice|aragost|granch|granseola|crostace|mazzancoll|langust|canocchi|krill|frutti di mare/.test(n));
  metti('molluschi', /cozz|vongol|ostric|capesant|capasant|calamar|totan|seppi|polpo|polpi|lumac|chiocciol|bulot|murice|telline|molluschi|frutti di mare|canestrell/.test(n));
  metti('uova', /^uova|\/uova|\buov|tuorl|albume|maionese|meringa|frittat|omelette|all'uovo|pan di spagna|zabaion|crema pasticcera|tiramis|carbonara|quiche|souffl|cordon bleu|impanat|frittell|amarett|macaron|savoiard|lemon curd|bisquit|millefoglie|choux|profiterole|babà|pasta lievitata|pasta per crêpes|cr[eê]pe|galette|spätzli|knöpfli|torta|\bcake|muffin|brioche|biscott|gelato alla crema|norvégienne|financ|finanziera|budino|flan/.test(cn));
  /* nomi di pesci a inizio parola: «edulcorata» non è un'orata */
  metti('pesce', /\bpesc[ei]\b|\bpesce|\btonn[oi]\b|\bsalmon|\bmerluzz|\bacciug|\balic[ei]\b|\bsardin|\bsgombr|\baring|\btrot[ae]\b|\bbranzin|\bspigol|\borat[ae]\b|\bsogliol|\bplatess|\bpassera\b|\bnasell|\bbaccal|\bstoccafiss|\bhalibut|\bluccio|\bpersico|\bcoregon|\bcarp[ae]\b|\banguill|\bromb[oi]\b|\bdentic|\bcernia|\beglefin|rana pescatrice|\bmahi|\bsurimi|\bbottarga|\btarama|\brollmops|\blavarell|\bpianuzza|\bcolatura|olio di fegato|\bmerlan|\bcefal|\bpagell|\bstorion/.test(cn) && !/caviale di pomodori/.test(n));
  metti('arachidi', /arachid|noccioline|peanut/.test(n));
  metti('soia', /soia|tofu|tempeh|edamame|\bmiso\b|tamari|natto|okara/.test(n));
  const latteNo=/vegetal|vegan|a base di (soia|avena|riso|mandorl|cocco|anacard)|sostituto|latte di cocco|burro di (cacao|arachidi|karit)|olio o burro di|acqua di cocco|bevanda a base di/;
  metti('latte', ((/^latte|latticini|formagg|yogurt|\/panna|burri|gelati a base di latte|^gelati|bevande a base di latte/.test(c) && !latteNo.test(n))
    || /\blatte\b|latticin|formagg|mozzarell|ricott|mascarpon|parmigian|\bgrana\b|pecorin|\bfeta\b|brie|camembert|emmental|gruy|groviera|fontina|gorgonzola|provolon|scamorz|stracchin|quark|blanc battu|skyr|kefir|yogurt|yoghurt|panna|\bburro\b|besciamell|gelato|budino|cappuccino|caffelatte|macchiato|cioccolato al latte|cioccolato bianco|siero di latte|latticello|\bghee\b|cheese|croque|carbonara|lasagn|gratin|quiche|cordon bleu|dulce de leche|panna cotta|tiramis|mousse|tzatziki|ktipiti|purea di patate|semolino, preparato|riso al latte|pappa d'avena|cornett|croissant|brioche|crème|creme|crema(?! di (prugne|marroni|castagne|pomodor|nocciole e cioccolato))/.test(n)
    || (/pizza/.test(n) && !/pasta per pizza/.test(n))) && !latteNo.test(n));
  /* «snocciolata», «senza nocciolo» e la patata «nocciola» non sono frutta a guscio */
  metti('frutta a guscio', /\bmandorl|\bnocciol(?!o\b)|\bnoc[ei]\b(?! di cocco| moscata)|\bnoci\b(?! di cocco)|\banacard|\bpecan|\bbrasil|\bpistacch|\bmacadami|gianduia|gianduja|nougat|torrone|marzapane|pralin|amarett|frangipan|\bpesto|nutella|florentin|brunsli|leckerli|engadinese|paris-brest|financ|finanziera|linzer/.test(n) && !/patata nocciola|, noce\b|noce di cocco|pesca noce/.test(n));
  metti('sedano', /sedano|celery/.test(n));
  metti('senape', /senape|mostard|remoulade|rémoulade|salsa per insalata francese/.test(n));
  metti('sesamo', /sesam|tahin|hummus|halva|gomasio/.test(n) && !/senza sesamo/.test(n));
  metti('solfiti', /\bvino\b|champagne|spumante|prosecco|sherry|\bporto\b|marsala|vermut|sidro|\baceto\b(?! di mele)|balsamic|candit|calimocho|birra/.test(n) || (/^frutta|frutta/.test(c) && /secch[ei]|secca|essiccat|disidratat/.test(n) && !/frutta a guscio|noc|mandorl|nocciol|arachid/.test(n+' '+c)));
  metti('lupini', /lupin/.test(n));
  return {k:out, incerto: fo.tipo==='R' && QN_COMPOSTI.test(c)};
}
const _qnAllCache=new WeakMap();
function qnAllergeni(fo){
  if(!fo) return {k:[], incerto:false};
  if(fo.tipo!=='M'){ let a=_qnAllCache.get(fo); if(!a){ a=qnAllergeniBase(fo); a.k=QN_ALLERGENI.filter(y=>a.k.indexOf(y)>=0); _qnAllCache.set(fo, a); } return a; }
  const ing=qnIngredienti(fo), k=[]; let incerto=false;
  ing.forEach(x=>{ if(!x.fo){ incerto=true; return; } const a=qnAllergeni(x.fo); a.k.forEach(y=>{ if(k.indexOf(y)<0) k.push(y); }); if(a.incerto) incerto=true; });
  return {k:QN_ALLERGENI.filter(y=>k.indexOf(y)>=0), incerto:incerto};
}

/* ── come si mostra ── */
const QN_COL={A:'var(--ok)', B:'var(--ok-b)', C:'var(--gold)', D:'var(--orange-b)', E:'var(--danger)', '-':'var(--ink-4)'};
const QN_NOVA_COL={1:'var(--ok)', 2:'var(--ink-4)', 3:'var(--gold)', 4:'var(--danger)', 0:'var(--border)'};
function qnLettera(fo){ const s=qnPunteggio(fo); return s && s.lettera || null; }
/* pill nel selettore degli alimenti: lettera, NOVA 4, allergeni (al massimo 3) */
function qnPillsHtml(fo){
  if(!fo) return '';
  const s=qnPunteggio(fo), nv=qnNova(fo), al=qnAllergeni(fo);
  let h='';
  if(s && s.lettera) h+=` <span class="pill qn-l qn-${s.lettera}" title="${esc(t('punteggio nutrizionale')+' '+s.lettera+(s.k==='acqua'?'':' ('+nf(s.punteggio,0)+' '+t('punti')+')'))}">${s.lettera}</span>`;
  if(nv && nv.g===4) h+=` <span class="pill qn-n4" title="${esc('NOVA 4 · '+t(QN_NOVA_NOMI[4])+(nv.ricetta?' · '+t('almeno un ingrediente'):''))}">NOVA 4</span>`;
  if(al.k.length || al.incerto){ const nomi=al.k.map(x=>t(x)), vis=nomi.slice(0,3).join(' · ')+(nomi.length>3?' +'+(nomi.length-3):'')+(al.incerto?(nomi.length?' ':'')+'?':'');
    h+=` <span class="pill qn-al" title="${esc(t('allergeni possibili')+': '+(nomi.join(', ')||'—')+(al.incerto?' · '+t('alimento composto: controlla la ricetta o l’etichetta'):''))}">${esc(vis)}</span>`; }
  return h;
}
/* nel dettaglio di una riga del piano: punteggio coi punti, NOVA, allergeni */
function qnDettaglioHtml(fo){
  if(!fo) return '';
  const s=qnPunteggio(fo), nv=qnNova(fo), al=qnAllergeni(fo);
  const fmt=(v,u)=> v==null? '' : (u==='kJ'? nf(v,0)+' kJ' : u==='%'? nf(v,0)+' %' : nf(v, v<10?1:0)+' '+u);
  let p;
  if(!s) p='—';
  else if(s.esc) p=`<span class="muted">${esc(t(QN_ESCLUSI[s.esc]||s.esc))}</span>`;
  else if(!s.lettera) p=`<span class="muted">${t('mancano')} ${s.manca.map(x=>t(x)).join(', ')}</span>`;
  else if(s.k==='acqua') p=`<span class="pill qn-l qn-A">A</span> <span class="muted">${t('acqua: l’unica bevanda in A')}</span>`;
  else { const voce=x=>t(x[0])+(x[1]!=null?' '+fmt(x[1],x[2]):'')+' <b>'+Math.abs(x[3])+'</b>';
    const sf=s.voci.filter(x=>x[3]>0), fa=s.voci.filter(x=>x[3]<0);
    p=`<span class="pill qn-l qn-${s.lettera}">${s.lettera}</span> <b>${nf(s.punteggio,0)}</b> ${t('punti')} <span class="muted">= ${t('sfavorevoli')} ${s.A}${sf.length?' ('+sf.map(voce).join(' · ')+')':''} − ${t('favorevoli')} ${s.C}${fa.length?' ('+fa.map(voce).join(' · ')+')':''}`
    +` · ${t(s.k==='bevande'?'algoritmo delle bevande':s.k==='grassi'?'algoritmo di grassi, oli, frutta a guscio e semi':s.k==='formaggi'?'formaggi: le proteine contano sempre':'algoritmo degli alimenti')}${s.rossa?' · '+t('carne rossa: proteine al massimo 2 punti'):''}${(!s.proteine && s.k!=='bevande')?' · '+t('proteine non contate (punti sfavorevoli alti)'):''}${s.manca.length?' · '+t('non noti, contati 0')+': '+s.manca.map(x=>t(x)).join(', '):''}</span>`; }
  const n=nv? `<b>NOVA ${nv.g}</b> <span class="muted">${t(QN_NOVA_NOMI[nv.g])}${nv.ricetta?' · '+t('il gruppo più alto fra gli ingredienti'):' · '+t('stimato da categoria e nome')}</span>` : '—';
  const a=(al.k.length? al.k.map(x=>`<b>${esc(t(x))}</b>`).join(', ') : `<span class="muted">${t('nessuno riconosciuto dal nome')}</span>`)+(al.incerto?` <span class="muted">· ${t('alimento composto: controlla la ricetta o l’etichetta')}</span>`:'');
  return `<div class="qn-det"><div><span class="muted">${t('Punteggio nutrizionale')}</span> ${p}</div><div><span class="muted">NOVA</span> ${n}</div><div><span class="muted">${t('Allergeni possibili')}</span> ${a}${spiegaBtn('qualita')}</div></div>`;
}
/* il piano della fase: energia per lettera e per gruppo NOVA, allergeni con gli alimenti */
function qnPiano(rows){
  const out={kcal:0, lett:{A:0,B:0,C:0,D:0,E:0,'-':0}, nova:{1:0,2:0,3:0,4:0,0:0}, all:{}, incerti:[]};
  (rows||[]).forEach(r=>{ const fo=r&&foodLookup(r.alimento); if(!fo) return; const kc=foodVal(r.alimento, r.grammi, 'kcal'); out.kcal+=kc;
    const l=qnLettera(fo); out.lett[l||'-']+=kc;
    qnNovaQuote(fo, kc).forEach(x=>{ out.nova[x[0]]+=x[1]; });
    const al=qnAllergeni(fo); al.k.forEach(a=>{ const L=out.all[a]||(out.all[a]=[]); if(L.indexOf(fo.nome)<0) L.push(fo.nome); });
    if(al.incerto && out.incerti.indexOf(fo.nome)<0) out.incerti.push(fo.nome); });
  return out;
}
function pannelloQualita(rows){
  const Q=qnPiano(rows); if(!(Q.kcal>0)) return '';
  const pc=x=>Q.kcal>0? x/Q.kcal*100 : 0, int=x=>Math.round(pc(x));
  const barra=(ord, val, col)=>`<div class="lat-barra">${ord.filter(k=>val[k]>0).map(k=>`<span style="width:${pc(val[k]).toFixed(1)}%;background:${col[k]}"></span>`).join('')}</div>`;
  const leg=(ord, val, col, nome)=>`<div class="qn-leg">${ord.filter(k=>val[k]>0).map(k=>`<span title="${esc(nome(k))}"><i style="background:${col[k]}"></i>${esc(k==='-'?'—':k==='0'||k===0?'—':String(k))} <b>${int(val[k])} %</b></span>`).join('')}</div>`;
  const LE=['A','B','C','D','E','-'], NO=[1,2,3,4,0];
  const allK=QN_ALLERGENI.filter(a=>Q.all[a]);
  const nomiAl=allK.map(a=>`<b>${esc(t(a))}</b> <span class="muted">(${Q.all[a].slice(0,3).map(x=>esc(x.split(',')[0])).join(', ')}${Q.all[a].length>3?' +'+(Q.all[a].length-3):''})</span>`).join(' · ');
  return `<div class="lat" id="alim-qualita"><h4>${t('Qualità del piano')} <span class="muted">${t('quota dell’energia')}</span>${spiegaBtn('qualita')}</h4>
    <div class="lat-num"><span>${t('Punteggio nutrizionale')}</span><span class="muted">A–E</span></div>
    ${barra(LE, Q.lett, QN_COL)}${leg(LE, Q.lett, QN_COL, k=>k==='-'?t('senza punteggio'):t('punteggio nutrizionale')+' '+k)}
    <div class="lat-num" style="margin-top:6px"><span>NOVA</span><span>${t('ultra-processati')} <b style="color:${pc(Q.nova[4])>=20?'var(--danger)':'inherit'}">${int(Q.nova[4])} %</b></span></div>
    ${barra(NO, Q.nova, QN_NOVA_COL)}${leg(NO, Q.nova, QN_NOVA_COL, k=>k?'NOVA '+k+' · '+t(QN_NOVA_NOMI[k]):t('non stimato'))}
    <div class="lat-nota">${t('Allergeni possibili')}: ${nomiAl||t('nessuno riconosciuto dal nome')}${Q.incerti.length?` · <span title="${esc(Q.incerti.join(', '))}">${t('da controllare')}: ${Q.incerti.length} ${Q.incerti.length===1?t('alimento composto'):t('alimenti composti')}</span>`:''}</div></div>`;
}
