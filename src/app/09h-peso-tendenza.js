/* ════════════════ E23 · PESO SMUSSATO, RITMO E DATA PREVISTA (02/12/2026, fatta in autonomia: valori da confermare) ════════════════
   Piano delle migliorie (Doc/coordinamento/PIANO_MIGLIORIE_UI.md, scheda E23): nel grafico Peso di Corpo › Misure la linea
   della TENDENZA sopra i punti, e sotto una riga «tendenza −0,4 kg a settimana · obiettivo 78 kg verso il 15/03». Sul telefono
   (Bilancia › Andamento del peso) la stessa linea e la stessa riga, con GLI STESSI CALCOLI: le funzioni qui sotto sono copiate
   nella pagina del telefono (app-android/web/index.html: pesTendenza, pesRitmo, pesRigaTendenza) e le prove controllano che
   diano gli stessi numeri.
   REGOLA DEI DATI GREZZI: si salva solo il PESO OBIETTIVO (scritto dal coach in Profilo › Modifica parametri, dati_utente.
   peso_obiettivo). Tendenza, ritmo e data si ricalcolano ogni volta che si mostrano.

   ── I PUNTI ── una pesata al giorno (quella che conta nella media della settimana, pesateContate) e, nelle settimane senza
   pesate, la misura scritta a mano nello Storico misure, messa a metà della sua settimana (il giovedì): la data vera di
   una misura a mano non c'è. Al telefono vanno gli stessi punti degli ultimi PESO_TEL_GIORNI giorni (scheda › corpo.pesi):
   il telefono li usa al posto delle sue pesate fino all'ultimo giorno che il PC conosce, e dopo aggiunge le sue (quelle
   appena fatte, non ancora arrivate al PC). Così i due mostrano gli stessi numeri appena il PC ha ricevuto le pesate.
   ── LA TENDENZA ── media mobile esponenziale col tempo vero fra due pesate: ogni giorno la tendenza fa il 10 % della strada
   verso il peso (Walker, «The Hacker's Diet»); fra due pesate distanti g giorni la quota è 1 − 0,9^g (una settimana: 52 %).
   Si parte dalla prima pesata.
   ── IL RITMO ── la pendenza della retta più vicina (minimi quadrati) ai valori della tendenza degli ultimi 28 giorni,
   in kg a settimana. Servono almeno 3 punti distesi su almeno 14 giorni, e l'ultimo non più vecchio di 28 giorni.
   ── LA DATA ── dall'ultimo valore della tendenza, al ritmo di adesso; solo se il ritmo va verso l'obiettivo ed entro un anno.
   Valori di partenza scelti in autonomia (da confermare con Marco): 10 % al giorno, finestra di 28 giorni, 3 punti in 14
   giorni, «stabile» sotto 0,05 kg a settimana, «raggiunto» entro 0,3 kg, al massimo un anno avanti. */
const PESO_ALFA=0.1, PESO_FINESTRA=28, PESO_MIN_PUNTI=3, PESO_MIN_GIORNI=14, PESO_FERMO=0.05, PESO_ARRIVATO=0.3, PESO_ORIZZONTE=365;
const PESO_TEL_GIORNI=120;
const pesoDataOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||'')) && !isNaN(new Date(s+'T12:00:00').getTime());
function pesoGiorni(a,b){ return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000); }
function pesoDataPiu(data,n){ const d=new Date(data+'T12:00:00'); d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
/* la tendenza: [{data, peso}] (una per giorno, in qualunque ordine) → [{data, peso, t}] in ordine di data */
function pesoTendenza(punti){
  const l=(punti||[]).filter(p=>p && pesoDataOk(p.data) && +p.peso>0).slice().sort((a,b)=>a.data<b.data? -1 : a.data>b.data? 1 : 0);
  const out=[]; let prec=null;
  l.forEach(p=>{ const peso=+p.peso;
    if(!prec){ prec={data:p.data, peso:peso, t:peso}; out.push(prec); return; }
    const g=pesoGiorni(prec.data, p.data); if(g<=0) return;   /* stesso giorno: conta il primo */
    prec={data:p.data, peso:peso, t:prec.t+(1-Math.pow(1-PESO_ALFA, g))*(peso-prec.t)}; out.push(prec); });
  return out; }
/* il valore della tendenza a una data (quello dell'ultima pesata fino a quel giorno); null prima della prima */
function pesoTendenzaAl(tend, data){ let v=null; for(const p of tend||[]){ if(p.data<=data) v=p.t; else break; } return v; }
/* ritmo e data prevista: {n, t (ultimo valore), ultima (data), settimana (kg a settimana) | manca ('punti'|'vecchia'),
   obiettivo, stato ('raggiunto'|'data'|'fermo'|'lontano'|'oltre'|'senza-ritmo'), arrivo (data)} */
function pesoRitmo(tend, obiettivo, oggi){
  const r={n:(tend||[]).length}; if(!r.n) return r;
  oggi=oggi||pesoDataPiu(tend[r.n-1].data, 0);
  const u=tend[r.n-1]; r.t=u.t; r.ultima=u.data;
  if(pesoGiorni(u.data, oggi)>PESO_FINESTRA) r.manca='vecchia';
  else {
    const fin=tend.filter(p=>pesoGiorni(p.data, u.data)<PESO_FINESTRA);
    if(fin.length<PESO_MIN_PUNTI || pesoGiorni(fin[0].data, u.data)<PESO_MIN_GIORNI) r.manca='punti';
    else { const xs=fin.map(p=>pesoGiorni(u.data, p.data)), ys=fin.map(p=>p.t), n=xs.length;
      const mx=xs.reduce((a,b)=>a+b,0)/n, my=ys.reduce((a,b)=>a+b,0)/n;
      let sxx=0, sxy=0; for(let i=0;i<n;i++){ sxx+=(xs[i]-mx)*(xs[i]-mx); sxy+=(xs[i]-mx)*(ys[i]-my); }
      r.settimana=sxx>0? sxy/sxx*7 : 0; }
  }
  const G=+obiettivo;
  if(G>0){ r.obiettivo=G; const d=G-u.t;
    if(Math.abs(d)<=PESO_ARRIVATO) r.stato='raggiunto';
    else if(r.settimana==null) r.stato='senza-ritmo';
    else if(Math.abs(r.settimana)<PESO_FERMO) r.stato='fermo';
    else if(d*r.settimana<0) r.stato='lontano';
    else { const g=Math.ceil(d/(r.settimana/7)); if(g>PESO_ORIZZONTE) r.stato='oltre'; else { r.stato='data'; r.arrivo=pesoDataPiu(u.data, g); } } }
  return r; }
/* i punti del PC: una pesata al giorno + le misure scritte a mano nelle settimane senza pesate (il giovedì) */
function pesoGiovedi(code){ code=+code||0; const anno=Math.floor(code/100), sett=code%100; if(!anno || sett<1 || sett>53) return '';
  const d=isoWeekMonday(anno,sett); d.setUTCDate(d.getUTCDate()+3); return d.toISOString().slice(0,10); }
function pesoPunti(T){
  T=T||DOC; const perData=new Map(), settCon=new Set();
  pesateContate(T.pesate||[]).forEach(p=>{ if(+p.peso>0 && pesoDataOk(p.data)){ perData.set(p.data, {data:p.data, peso:+p.peso}); settCon.add(settimanaPesata(p)); } });
  (T.storico_io||[]).forEach(r=>{ if(!r || rigaIoDaPesate(r) || !(+r.peso>0) || settCon.has(+r.scheda)) return;
    const d=pesoGiovedi(r.scheda); if(d && !perData.has(d)) perData.set(d, {data:d, peso:+r.peso, mano:true}); });
  return [...perData.values()].sort((a,b)=>a.data<b.data? -1 : 1); }
/* gli stessi punti per il telefono (ultimi PESO_TEL_GIORNI giorni): [[data, kg]…] */
function pesoPuntiTelefono(T){
  const l=pesoPunti(T); if(!l.length) return [];
  const da=pesoDataPiu(l[l.length-1].data, -PESO_TEL_GIORNI);
  return l.filter(p=>p.data>=da).map(p=>[p.data, +(+p.peso).toFixed(2)]); }
/* «15/03» (con l'anno se non è quello di oggi) */
function pesoDataBreve(data){ const y=new Date().getFullYear(); return data.slice(8,10)+'/'+data.slice(5,7)+(+data.slice(0,4)!==y? '/'+data.slice(2,4) : ''); }
/* la riga sotto il grafico (testo semplice: chi la mette la passa da esc) */
function pesoRigaTendenza(r){
  if(!r || r.n<2) return '';
  const kg=v=>nf(v, Math.abs(v-Math.round(v))<1e-9? 0 : 1);
  let a;
  if(r.settimana!=null) a=Math.abs(r.settimana)<PESO_FERMO? t('tendenza stabile') : t('tendenza')+' '+(r.settimana>0?'+':'−')+nf(Math.abs(r.settimana),1)+' '+t('kg a settimana');
  else a=r.manca==='vecchia'? t('tendenza: nessuna pesata nelle ultime 4 settimane') : t('tendenza: servono pesate in almeno 2 settimane');
  if(!r.obiettivo) return a;
  const o=t('obiettivo')+' '+kg(r.obiettivo)+' kg';
  const b= r.stato==='raggiunto'? o+' '+t('raggiunto') : r.stato==='data'? o+' '+t('verso il')+' '+pesoDataBreve(r.arrivo)
    : r.stato==='fermo'? o+': '+t('col peso stabile nessuna data') : r.stato==='lontano'? o+': '+t('la tendenza va dall’altra parte')
    : r.stato==='oltre'? o+': '+t('più di un anno a questo ritmo') : o;
  return a+' · '+b; }
/* tutto quello che serve al grafico Peso di Corpo › Misure (profilo aperto) */
function pesoTendenzaCorpo(){
  const tend=pesoTendenza(pesoPunti(DOC)), u=DOC.dati_utente||{};
  return {tend:tend, ritmo:pesoRitmo(tend, u.peso_obiettivo, recYmd(new Date()))}; }
