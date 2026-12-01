/* ════════════════ LA PALESTRA DEL CLIENTE (B6, 01/12/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «B6»); dove e come appare è deciso in
   Doc/coordinamento/PIANO_MIGLIORIE_UI.md. Il cliente scrive nel telefono (Impostazioni › La mia palestra) il
   peso del bilanciere, i dischi che ci sono e il passo dei manubri; il telefono li usa per dire cosa caricare per
   lato e li manda al PC con un evento cifrato («tms-palestra»). Qui si salvano in DOC.dati_utente.palestra
   (corpo.json: dati scritti dal cliente) e si leggono in Profilo › Modifica parametri, in sola lettura.
   Li usa progPassoDi (06d) per l'aumento di serie: bilanciere = 2 × il disco più piccolo, manubri = il passo
   scritto. Così Progressioni, settimana di scarico e carichi in % arrotondano a quello che si carica davvero.
   Senza dati: valori di serie (bilanciere 2,5 kg, manubri 2). */

/* evento dal telefono, ripulito: {bil, dischi:[…], man, data} o null */
function pulisciPalestra(p){
  if(!p || typeof p!=='object') return null;
  const bil=+p.bil, man=+p.man;
  const dischi=[...new Set((Array.isArray(p.dischi)? p.dischi : []).map(Number).filter(x=>isFinite(x) && x>0 && x<=50))].sort((a,b)=>b-a).slice(0,20);
  if(!(isFinite(bil) && bil>=0 && bil<=50) || !dischi.length) return null;
  return {bil, dischi, man:(isFinite(man) && man>0 && man<=10)? man : 0, data:String(p.data||'').slice(0,40)};
}
/* vince la più recente (una più vecchia arrivata dopo non torna indietro): quante applicate */
function palestraUnisci(u, lista){
  let n=0;
  (lista||[]).slice().sort((a,b)=>String(a.data||'').localeCompare(String(b.data||''))).forEach(p=>{
    const c=u.palestra; if(c && c.data && p.data && String(p.data)<String(c.data)) return;
    u.palestra={bil:p.bil, dischi:p.dischi.slice(), man:p.man, data:p.data}; n++; });
  return n;
}
/* la palestra del profilo aperto, se il cliente l'ha mandata */
function palestraDi(){ const p=DOC && DOC.dati_utente && DOC.dati_utente.palestra; return (p && Array.isArray(p.dischi) && p.dischi.length)? p : null; }
/* ── VINCOLO DEI KG (Marco, 01/12/2026: «su PC io sia vincolato a scalini e salti minimi rispetto ai dischi
      disponibili al cliente, così tutto torna sempre»). Bilanciere: bilanciere + coppie di dischi della palestra del
      cliente; senza la sua palestra gli stessi valori di serie del telefono (20 kg, dischi da 25 a 1,25), così PC e
      telefono dicono la stessa cosa. Manubri: multipli del passo scritto dal cliente (senza, nessun vincolo: il passo
      dei manubri cambia molto da palestra a palestra). Gli altri attrezzi non hanno vincolo. Vale per i kg che scrive
      il personal e per quelli che propone il TMS (Progressioni, scarico, carichi in %); quelli che il cliente registra
      dal telefono restano come li ha scritti. ── */
const PAL_SERIE={bil:20, dischi:[25,20,15,10,5,2.5,1.25]};
function vincoloKg(nome){
  const a=String((esLookup(nome)||{}).attrezzatura||'').toLowerCase(), p=palestraDi();
  if(a==='bilanciere'){ const q=p||PAL_SERIE; return {tipo:'bil', bar:+q.bil||0, dischi:[...new Set(q.dischi.map(Number).filter(x=>x>0))].sort((x,y)=>y-x)}; }
  if(a==='manubri' && p && p.man>0) return {tipo:'man', passo:+p.man};
  return null;
}
/* i kg caricabili più vicini a `kg` (a pari distanza i più leggeri); null se l'esercizio non ha vincolo o kg è vuoto */
function kgCaricabile(nome, kg){
  const v=vincoloKg(nome); kg=+kg||0; if(!v || !(kg>0)) return null;
  if(v.tipo==='man') return progArr(Math.max(1, Math.round(kg/v.passo))*v.passo);
  if(kg<=v.bar || !v.dischi.length) return v.bar;
  /* combinazioni dei dischi per lato, in centesimi di kg (coppie senza limite di numero, come sul telefono) */
  const U=x=>Math.round(x*100), T=U((kg-v.bar)/2), D=v.dischi.map(U), M=T+D[0], ok=new Uint8Array(M+1); ok[0]=1;
  for(let x=1;x<=M;x++) for(const d of D){ if(d<=x && ok[x-d]){ ok[x]=1; break; } }
  let giu=T, su=T; while(giu>0 && !ok[giu]) giu--; while(su<M && !ok[su]) su++;
  const x=(ok[su] && (su-T)<(T-giu))? su : giu;
  return progArr(v.bar+2*x/100);
}
/* i kg come li vuole il vincolo (o com'erano, se non c'è) */
function kgVincolato(nome, kg){ const c=kgCaricabile(nome, kg); return c==null? kg : c; }
/* salto minimo in kg dell'esercizio, se ha un vincolo (per l'aumento delle Progressioni) */
function saltoMinimo(nome){ const v=vincoloKg(nome); return !v? 0 : v.tipo==='man'? v.passo : progArr(2*Math.min(...v.dischi)); }

/* riga in sola lettura di Profilo › Modifica parametri */
function palestraTesto(u){
  const p=(u && u.palestra && Array.isArray(u.palestra.dischi) && u.palestra.dischi.length)? u.palestra : null;
  const kg=x=>nf(x, (Math.round(x*100)%100)? ((Math.round(x*100)%10)? 2 : 1) : 0);
  if(!p) return t('Valori di serie, gli stessi del telefono: bilanciere da 20 kg con dischi da 25 a 1,25 (kg del bilanciere a salti di 2,5), manubri ogni 2 kg senza vincolo. Il cliente scrive i suoi nel telefono, in Impostazioni › La mia palestra.');
  const passo=2*Math.min(...p.dischi);
  return t('Bilanciere')+' <b>'+kg(p.bil)+' kg</b> · '+t('dischi')+' '+p.dischi.map(kg).join(', ')+(p.man? ' · '+t('manubri ogni')+' '+kg(p.man)+' kg' : '')+
    (p.data? ' · '+t('dal telefono il')+' '+esc(String(p.data).slice(0,10).split('-').reverse().join('/')) : '')+'<br>'+
    t('Progressioni, scarico e carichi in % arrotondano il bilanciere a')+' '+kg(passo)+' kg'+(p.man? ' '+t('e i manubri a')+' '+kg(p.man)+' kg' : '')+'. '+
    t('Sul PC i kg del bilanciere sono sempre bilanciere + coppie di questi dischi; quelli dei manubri, multipli del passo.');
}
