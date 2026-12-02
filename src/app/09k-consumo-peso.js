/* ════════════════ E21 · CONSUMO REALE DAL PESO E DALLA DIETA (02/12/2026, fatta in autonomia: valori da confermare) ════════════════
   Piano delle migliorie (scheda E21). Marco: «difficile capire se non si segna giorno per giorno, per ora non voglio
   implementare E25» (registrare quanto si mangia): quindi si usano SOLO i giorni con la dieta segnata «seguita» dal cliente,
   e si prende per buono che abbia mangiato il piano del periodo alimentare che copre quel giorno.
   ── IL CALCOLO ── bilancio dell'energia: quello che si consuma = quello che si mangia − quello che il corpo mette da parte.
     consumo = media delle kcal del piano nei giorni «seguita» − ritmo del peso (E23, kg a settimana) ÷ 7 × 7.700 kcal/kg
   La finestra è quella del ritmo della E23: i 28 giorni fino all'ultima pesata. Serve la dieta segnata «seguita» (con un
   piano che copre il giorno) in almeno l'80 % di quei giorni (la soglia della «dieta seguita» dell'Analisi, ADER_SOGLIA);
   se no la riga dice cosa manca. 7.700 kcal per kg come nel suggerimento della dieta (DS_KCAL_KG).
   ── DOVE ── Alimentazione, riquadro «Suggerimento per la fase»: una riga sotto il consumo stimato; il coach sceglie quale
   consumo usare per il suggerimento (dal bracciale o dal peso: la scelta resta finché l'app è aperta, non si salva).
   Sul telefono la stessa riga nel suggerimento della dieta in Salute, con gli stessi calcoli (cpConsumo, cpRiga): il PC
   gli manda i periodi alimentari degli ultimi 60 giorni coi totali del piano (dietePerTelefono) e i punti del peso (E23);
   i giorni segnati sono quelli del telefono stesso.
   REGOLA DEI DATI GREZZI: niente si salva. Collegata alla correzione delle calorie prevista fra un anno. */
const CP_SOGLIA=0.8;
/* ritmo (kg a settimana, E23) e giorni della finestra [{data, kcal (piano, arrotondato) | null, v:'si'|'no'|''}] →
   {giorni, segnati, kcal (consumo, a 10 kcal), mangiato, manca:'pesate'|'dieta', servono} */
function consumoDalPeso(ritmo, giorni){
  giorni=giorni||[];
  const si=giorni.filter(g=>g && g.v==='si' && +g.kcal>0), r={giorni:giorni.length, segnati:si.length};
  if(ritmo==null || !isFinite(ritmo)){ r.manca='pesate'; return r; }
  r.servono=Math.ceil(CP_SOGLIA*giorni.length);
  if(!giorni.length || si.length<r.servono){ r.manca='dieta'; return r; }
  r.mangiato=si.reduce((a,g)=>a+(+g.kcal), 0)/si.length;
  r.kcal=Math.round((r.mangiato-ritmo/7*DS_KCAL_KG)/10)*10;
  return r; }
/* la riga (testo semplice) */
function consumoRiga(c){
  const a=t('consumo dal peso')+': ';
  if(c.manca==='pesate') return a+t('servono pesate in almeno 2 settimane, l’ultima negli ultimi 28 giorni');
  if(c.manca==='dieta') return a+t('servono')+' '+c.servono+' '+t('giorni su')+' '+c.giorni+' '+t('con la dieta segnata «seguita»')+' ('+t('finora')+' '+c.segnati+')';
  return a+nf(c.kcal,0)+' kcal ('+c.segnati+' '+t('giorni segnati su')+' '+c.giorni+')'; }
/* il piano del periodo alimentare che copre un giorno (l'ultimo, come kcDietaDi), kcal arrotondate come quelle mandate al telefono */
function consumoPianoDi(data){
  let p=null; (((DOC.alimentazione||{}).periodi)||[]).forEach(x=>{ if(x && x.dal && String(x.dal)<=data && data<=periodoFine(x) && (x.righe||[]).length) p=x; });
  if(!p) return null; const k=Math.round(kcMacroPeriodo(p).kcal); return k>0? k : null; }
/* il profilo aperto */
function consumoProfilo(){
  const pt=pesoTendenzaCorpo(), r=pt.ritmo, ad=aderenzaGiorni(), giorni=[];
  if(r.settimana!=null) for(let i=PESO_FINESTRA-1;i>=0;i--){ const d=pesoDataPiu(r.ultima, -i); giorni.push({data:d, kcal:consumoPianoDi(d), v:((ad[d]||{}).v)||''}); }
  return consumoDalPeso(r.settimana, giorni); }
