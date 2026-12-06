/* ════════════════ E21 · CONSUMO REALE DAL PESO E DALLA DIETA (02/12/2026, fatta in autonomia: valori da confermare) ════════════════
   Piano delle migliorie (scheda E21). Marco: «difficile capire se non si segna giorno per giorno, per ora non voglio
   implementare E25» (registrare quanto si mangia): quindi si usano SOLO i giorni con la dieta segnata «seguita» dal cliente,
   e si prende per buono che abbia mangiato il piano del periodo alimentare che copre quel giorno.
   ── IL CALCOLO ── bilancio dell'energia: quello che si consuma = quello che si mangia − quello che il corpo mette da parte.
     consumo = media delle kcal del piano nei giorni «seguita» − ritmo del peso (E23, kg a settimana) ÷ 7 × energia per kg
   La finestra è quella del ritmo della E23: i 28 giorni fino all'ultima pesata. Serve la dieta segnata «seguita» (con un
   piano che copre il giorno) in almeno l'80 % di quei giorni (la soglia della «dieta seguita» dell'Analisi, ADER_SOGLIA);
   se no la riga dice cosa manca.
   ── ENERGIA PER KG (Hall, Int J Obes 2008; Marco 02/12/2026: «Sì, applicalo») ── un kg di peso cambiato è in parte grasso
   (39,5 MJ/kg) e in parte massa magra (7,6 MJ/kg: proteine con 1,6 g d'acqua per grammo); la quota di massa magra viene
   dall'equazione di Forbes modificata da Hall (Br J Nutr 2007), che dipende dal grasso di partenza e da quanto cambia il
   peso:  magra ÷ Δpeso = 1 − (Gf − Gi) ÷ Δpeso,  Gf = 10,4 × W(Gi ÷ 10,4 × e^((Gi + Δpeso) ÷ 10,4)),  W = funzione W di
   Lambert (ramo principale). Il tratto è quello dei 28 giorni; si parte dalla massa grassa dell'ultima pesata (peso ×
   grasso %, se no il grasso del profilo) e si va indietro (Δpeso = −ritmo × 4): la corda della curva di Forbes è la
   stessa nei due versi. Controllo sull'articolo: 25 kg persi da 20 kg di grasso → 24,7 MJ/kg (23,1 con ρL = 4); il testo
   dell'articolo dice «15 kg», ma 24,7 è il valore della curva −25 kg della figura 1a (15 kg danno 26,5). Senza la massa
   grassa: 7.700 kcal per kg, come nel suggerimento della dieta (DS_KCAL_KG).
   ── DOVE ── Alimentazione, riquadro «Suggerimento per la fase»: una riga sotto il consumo stimato; il coach sceglie quale
   consumo usare per il suggerimento (dal bracciale o dal peso: la scelta resta finché l'app è aperta, non si salva).
   Sul telefono la stessa riga nel suggerimento della dieta in Salute, con gli stessi calcoli (cpConsumo, cpRiga, cpKcalKg,
   cpLambertW): il PC gli manda i periodi alimentari degli ultimi 60 giorni coi totali del piano (dietePerTelefono) e i
   punti del peso (E23); i giorni segnati e le pesate sono quelli del telefono stesso.
   REGOLA DEI DATI GREZZI: niente si salva. Collegata alla correzione delle calorie prevista fra un anno. */
const CP_SOGLIA=0.8, CP_RHO_F=39.5, CP_RHO_L=7.6, CP_FORBES=10.4, CP_KJ=4.184;
/* funzione W di Lambert, ramo principale, per x > 0 (metodo di Halley) */
function consumoLambertW(x){
  let w=x>3? Math.log(x)-Math.log(Math.log(x)) : Math.log(1+x);
  for(let i=0;i<60;i++){ const e=Math.exp(w), f=w*e-x, dw=f/(e*(w+1)-(w+2)*f/(2*w+2)); w-=dw; if(Math.abs(dw)<1e-13*(1+Math.abs(w))) break; }
  return w; }
/* Hall 2008: kcal per kg di peso cambiato, dalla massa grassa (kg) a un capo del tratto e dal cambio di peso verso l'altro
   capo (kg, col segno); null se la massa grassa non c'è */
function consumoKcalKg(grassoKg, dPeso){
  const F=+grassoKg, D=+dPeso; if(!(F>0) || !isFinite(D)) return null;
  let r;   /* quota del peso cambiato che è massa magra */
  if(Math.abs(D)<0.01) r=CP_FORBES/(F+CP_FORBES);
  else { const Gf=CP_FORBES*consumoLambertW(F/CP_FORBES*Math.exp((F+D)/CP_FORBES)); r=1-(Gf-F)/D; }
  return (CP_RHO_F+(CP_RHO_L-CP_RHO_F)*r)*1000/CP_KJ; }
/* ritmo (kg a settimana, E23), giorni della finestra [{data, kcal (piano, arrotondato) | null, v:'si'|'no'|''}] e il corpo
   dell'ultima pesata {peso, grasso %} → {giorni, segnati, kcal (consumo, a 10 kcal), mangiato, kcalKg, hall,
   manca:'pesate'|'dieta', servono} */
function consumoDalPeso(ritmo, giorni, corpo){
  giorni=giorni||[];
  const si=giorni.filter(g=>g && g.v==='si' && +g.kcal>0), r={giorni:giorni.length, segnati:si.length};
  if(ritmo==null || !isFinite(ritmo)){ r.manca='pesate'; return r; }
  r.servono=Math.ceil(CP_SOGLIA*giorni.length);
  if(!giorni.length || si.length<r.servono){ r.manca='dieta'; return r; }
  r.mangiato=si.reduce((a,g)=>a+(+g.kcal), 0)/si.length;
  const P=+(corpo && corpo.peso), G=corpo && corpo.grasso!=null? +corpo.grasso : NaN;
  const kk=(P>=30 && P<=300 && G>=3 && G<=70)? consumoKcalKg(P*G/100, -ritmo*giorni.length/7) : null;
  r.hall=!!kk; r.kcalKg=kk || DS_KCAL_KG;
  r.kcal=Math.round((r.mangiato-ritmo/7*r.kcalKg)/10)*10;
  return r; }
/* la riga (testo semplice) */
function consumoRiga(c){
  const a=t('consumo dal peso')+': ';
  if(c.manca==='pesate') return a+t('servono pesate in almeno 2 settimane, l’ultima negli ultimi 28 giorni');
  if(c.manca==='dieta') return a+t('servono')+' '+c.servono+' '+t('giorni su')+' '+c.giorni+' '+t('con la dieta segnata «seguita»')+' ('+t('finora')+' '+c.segnati+')';
  return a+nfKcal(c.kcal)+' kcal ('+c.segnati+' '+t('giorni segnati su')+' '+c.giorni+'; '+nf(Math.round(c.kcalKg/10)*10,0)+' '+t('kcal per kg')+(c.hall? '' : ', '+t('senza la massa grassa'))+')'; }
/* il piano del periodo alimentare che copre un giorno (l'ultimo, come kcDietaDi), kcal arrotondate come quelle mandate al telefono */
function consumoPianoDi(data){
  let p=null; (((DOC.alimentazione||{}).periodi)||[]).forEach(x=>{ if(x && x.dal && String(x.dal)<=data && data<=periodoFine(x) && (x.righe||[]).length) p=x; });
  if(!p) return null; const k=Math.round(kcMacroPeriodo(p).kcal); return k>0? k : null; }
/* il corpo dell'ultima pesata della finestra: peso e grasso % (dell'ultima pesata che l'ha, se no quello del profilo) */
function consumoCorpo(data){
  const C=kcCorpoAl(data), u=DOC.dati_utente||{};
  return {peso:C.peso, grasso:C.grasso!=null? C.grasso : (+u.massa_grassa>0? +u.massa_grassa*100 : null)}; }
/* il profilo aperto */
function consumoProfilo(){
  const pt=pesoTendenzaCorpo(), r=pt.ritmo, ad=aderenzaGiorni(), giorni=[];
  if(r.settimana!=null) for(let i=PESO_FINESTRA-1;i>=0;i--){ const d=pesoDataPiu(r.ultima, -i); giorni.push({data:d, kcal:consumoPianoDi(d), v:((ad[d]||{}).v)||''}); }
  return consumoDalPeso(r.settimana, giorni, r.settimana!=null? consumoCorpo(r.ultima) : null); }
