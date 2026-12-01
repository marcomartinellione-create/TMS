/* ════════════════ LA PALESTRA (B6 e P1, 01/12/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «B6») e dalla sua richiesta P1; dove e come appare è deciso in
   Doc/coordinamento/PIANO_MIGLIORIE_UI.md. Le palestre le scrive il COACH, qui sul PC (Impostazioni › Palestre,
   sezione «Le palestre del coach» in fondo a questo file); il telefono riceve con la scheda quella che vale e la
   mostra in sola lettura. Con la palestra, Progressioni, settimana di scarico e carichi in % arrotondano a quello
   che si carica davvero (vincoloKg, kgCaricabile, saltoMinimo).
   Fino alla 1.13.0 del telefono era il cliente a scriverla, e la mandava al PC con un evento cifrato
   («tms-palestra»): quelle che arrivano ancora si salvano in DOC.dati_utente.palestra (corpo.json, dati scritti dal
   cliente) e valgono solo se il coach non ha scelto una palestra. */

/* manubri (01/12/2026, Marco: «i manubri possono essere modulari, quindi peso manubrio scarico più dischi per manubrio,
   o set, dove vanno di kg in kg fino a 10 kg e poi di 2 kg in 2 kg fino a 50»): {tipo:'set', p1, fino, p2, max} o
   {tipo:'mod', manico}. La 1.13.0 del telefono mandava solo il passo (un numero). */
const PAL_MAN_SERIE={tipo:'set', p1:1, fino:10, p2:2, max:50};
function palestraMan(m){
  const n=x=>(isFinite(+x) && +x>0)? +x : 0;
  if(m && typeof m==='object' && m.tipo==='mod'){ const k=+m.manico; return {tipo:'mod', manico:(isFinite(k) && k>=0 && k<=10)? k : 2}; }
  if(m && typeof m==='object' && m.tipo==='set'){ const p1=n(m.p1)||1, fino=Math.max(p1, n(m.fino)||10), p2=n(m.p2)||2, max=Math.min(200, Math.max(fino, n(m.max)||50)); return {tipo:'set', p1, fino, p2, max}; }
  if(n(m) && +m<=10) return {tipo:'set', p1:+m, fino:50, p2:+m, max:50};
  return Object.assign({}, PAL_MAN_SERIE);
}
/* i pesi di un set di manubri, in ordine */
function palestraPesiSet(m){ m=palestraMan(m); const o=[];
  for(let x=m.p1; x<=m.fino+1e-9; x+=m.p1) o.push(progArr(x));
  for(let x=(o.length? o[o.length-1] : 0)+m.p2; x<=m.max+1e-9; x+=m.p2) o.push(progArr(x));
  return o; }
/* evento dal telefono (fino alla 1.13.0), ripulito: {bil, ez, dischi:[…], man, data} o null */
function pulisciPalestra(p){
  if(!p || typeof p!=='object') return null;
  const bil=+p.bil, ez=(p.ez==null || p.ez==='')? 10 : +p.ez;
  const dischi=[...new Set((Array.isArray(p.dischi)? p.dischi : []).map(Number).filter(x=>isFinite(x) && x>0 && x<=50))].sort((a,b)=>b-a).slice(0,20);
  if(!(isFinite(bil) && bil>=0 && bil<=50) || !(isFinite(ez) && ez>=0 && ez<=30) || !dischi.length) return null;
  return {bil, ez, dischi, man:palestraMan(p.man), data:String(p.data||'').slice(0,40)};
}
/* vince la più recente (una più vecchia arrivata dopo non torna indietro): quante applicate */
function palestraUnisci(u, lista){
  let n=0;
  (lista||[]).slice().sort((a,b)=>String(a.data||'').localeCompare(String(b.data||''))).forEach(p=>{
    const c=u.palestra; if(c && c.data && p.data && String(p.data)<String(c.data)) return;
    u.palestra={bil:p.bil, ez:p.ez, dischi:p.dischi.slice(), man:palestraMan(p.man), data:p.data}; n++; });
  return n;
}
/* la palestra che vale per il set aperto (vedi «Le palestre del coach» in fondo), o null: valori di serie */
function palestraDi(){ return palestraAttiva().p; }
/* ── VINCOLO DEI KG (Marco, 01/12/2026: «su PC io sia vincolato a scalini e salti minimi rispetto ai dischi
      disponibili al cliente, così tutto torna sempre»). Bilanciere: bilanciere + coppie di dischi della palestra che
      vale per il set aperto; senza palestra gli stessi valori di serie del telefono (20 kg, dischi da 25 a 1,25), così
      PC e telefono dicono la stessa cosa. Gli altri attrezzi non hanno vincolo. Vale per i kg che scrive il personal e
      per quelli che propone il TMS (Progressioni, scarico, carichi in %); quelli che il cliente registra dal telefono
      restano come li ha scritti. ── */
const PAL_SERIE={bil:20, ez:10, dischi:[25,20,15,10,5,2.5,1.25], man:PAL_MAN_SERIE};
/* vincolo di un esercizio dall'attrezzatura del catalogo: bilanciere ed EZ = barra + coppie di dischi; manubri a set =
   i pesi del set; manubri modulari = manubrio scarico + coppie di dischi. Senza palestra i valori di serie, gli stessi
   del telefono. Gli altri attrezzi non hanno vincolo. */
function vincoloKg(nome){
  const a=String((esLookup(nome)||{}).attrezzatura||'').toLowerCase(), q=palestraDi()||PAL_SERIE;
  const dischi=[...new Set(q.dischi.map(Number).filter(x=>x>0))].sort((x,y)=>y-x);
  if(a==='bilanciere') return {tipo:'bil', bar:+q.bil||0, dischi};
  if(a==='bilanciere ez') return {tipo:'bil', bar:(q.ez==null? PAL_SERIE.ez : +q.ez), dischi};
  if(a==='manubri'){ const m=palestraMan(q.man); return m.tipo==='mod'? {tipo:'bil', bar:m.manico, dischi} : {tipo:'set', pesi:palestraPesiSet(m)}; }
  return null;
}
/* i kg caricabili più vicini a `kg` (a pari distanza i più leggeri); verso > 0 il primo uguale o sopra, < 0 il primo
   uguale o sotto (gli aumenti e gli scarichi non tornano al peso di prima). null se l'esercizio non ha vincolo o kg è
   vuoto. */
function kgCaricabile(nome, kg, verso){
  const v=vincoloKg(nome); kg=+kg||0; verso=+verso||0; if(!v || !(kg>0)) return null;
  const scegli=(giu, su, ok)=>verso>0? (ok(su)? su : giu) : verso<0? giu : ((ok(su) && (su-kg)<(kg-giu))? su : giu);
  if(v.tipo==='set'){ const p=v.pesi; if(!p.length) return null;
    const giu=[...p].reverse().find(x=>x<=kg+1e-9), su=p.find(x=>x>=kg-1e-9);
    if(giu==null) return p[0]; if(su==null) return p[p.length-1];
    return progArr(scegli(giu, su, x=>x!=null)); }
  if(kg<=v.bar || !v.dischi.length) return v.bar;
  /* combinazioni dei dischi per lato, in centesimi di kg (coppie senza limite di numero, come sul telefono) */
  const U=x=>Math.round(x*100), T=U((kg-v.bar)/2), D=v.dischi.map(U), M=T+D[0], ok=new Uint8Array(M+1); ok[0]=1;
  for(let x=1;x<=M;x++) for(const d of D){ if(d<=x && ok[x-d]){ ok[x]=1; break; } }
  let giu=T, su=T; while(giu>0 && !ok[giu]) giu--; while(su<M && !ok[su]) su++;
  const tot=x=>v.bar+2*x/100, kgT=kg;
  const x=verso>0? (ok[su]? su : giu) : verso<0? giu : ((ok[su] && (tot(su)-kgT)<(kgT-tot(giu)))? su : giu);
  return progArr(tot(x));
}
/* i kg come li vuole il vincolo (o com'erano, se non c'è) */
function kgVincolato(nome, kg, verso){ const c=kgCaricabile(nome, kg, verso); return c==null? kg : c; }
/* salto minimo in kg dell'esercizio, se ha un vincolo (per l'aumento delle Progressioni) */
function saltoMinimo(nome){ const v=vincoloKg(nome); if(!v) return 0;
  if(v.tipo==='set'){ let m=Infinity; for(let i=1;i<v.pesi.length;i++) m=Math.min(m, v.pesi[i]-v.pesi[i-1]); return isFinite(m)? progArr(m) : 0; }
  return progArr(2*Math.min(...v.dischi)); }

/* chilogrammi come si scrivono: 20, 2,5, 1,25 */
function palKg(x){ x=+x||0; return nf(x, (Math.round(x*100)%100)? ((Math.round(x*100)%10)? 2 : 1) : 0); }
/* i manubri in parole */
function palManTesto(man){ const m=palestraMan(man);
  return m.tipo==='mod'? t('manubri modulari, manubrio scarico')+' '+palKg(m.manico)+' kg'
    : t('manubri a set ogni')+' '+palKg(m.p1)+' kg '+t('fino a')+' '+palKg(m.fino)+', '+t('poi ogni')+' '+palKg(m.p2)+' '+t('fino a')+' '+palKg(m.max); }

/* ════════════════ LE PALESTRE DEL COACH (P1, 01/12/2026) ════════════════
   Marco: «ogni training set (gruppo) può essere assegnata una palestra con i suoi dischi, bilancieri, set manubri e
   soprattutto macchinari: questo permette di filtrare la lista degli esercizi disponibili durante la selezione» e
   «ognuno ha le sue ma alcuni possono andare nella stessa palestra, quindi le palestre vivono all'interno dell'app del
   coach e non del cliente».
   - L'elenco è unico, del coach: TMS_Dati/palestre.json (accanto a esercizi e ricette, in tutti i backup), si scrive
     in Impostazioni › Palestre. Ogni palestra: {id, nome, attrezzi:[categorie dell'attrezzatura del catalogo], bil, ez,
     dischi, man}. Le macchine sono per tipo («Macchine», «Cavi»…): il catalogo non dice quale macchina usa ogni
     esercizio.
   - Ogni cliente ha la sua (Profilo › Modifica anagrafica: dati_utente.palestraId, in corpo.json); un gruppo di
     Training Set può averne una diversa (Gestisci i gruppi: scheda.palestreGruppi = {gruppo: id}).
   - Per il set aperto vale: la palestra del suo gruppo → quella del cliente → quella scritta dal cliente sul telefono
     (fino alla 1.13.0) → i valori di serie. Decide i kg caricabili e, se è una palestra del coach, quali esercizi si
     vedono quando si sceglie (con «mostra tutti»). Il telefono la riceve con la scheda (extra.palestra) e la mostra
     in Impostazioni › La mia palestra, in sola lettura.
   Sono scelte e attrezzature scritte dal coach, non calcoli: la regola dei dati grezzi è rispettata. ── */
const PAL_ATTREZZI=[['bilanciere','Bilanciere'],['bilanciere ez','Bilanciere EZ'],['manubri','Manubri'],['kettlebell','Kettlebell'],
  ['cavi','Cavi'],['macchina','Macchine'],['bande elastiche','Bande elastiche'],['fitball','Fitball'],['palla medica','Palla medica'],['foam roller','Foam roller']];
/* attrezzatura che non chiede niente alla palestra, o che il catalogo non precisa: questi esercizi si vedono sempre */
const PAL_SEMPRE=['','peso corporeo','altro'];
const PAL_DISCHI=[25,20,15,10,5,2.5,2,1.25,1,0.5];
function palestraNuovoId(){ return 'pal-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
/* «Tutto incluso» (Marco, 01/12/2026: «crea anche una palestra con tutto incluso, nel caso uno voglia navigare tutti gli
   esercizi senza restrizioni»): c'è sempre, in cima all'elenco, con tutti gli attrezzi, e non si toglie. Bilancieri, dischi
   e manubri si cambiano: allora si salva in palestre.json col suo id; gli attrezzi restano tutti. */
const PAL_TUTTO='pal-tutto';
function palestraTutto(){ return pulisciPalestraCoach({id:PAL_TUTTO, nome:t('Tutto incluso')}); }
/* una palestra del coach ripulita, o null */
function pulisciPalestraCoach(p){
  if(!p || typeof p!=='object') return null;
  const id=String(p.id||'').trim().slice(0,40), nome=String(p.nome||'').replace(/\s+/g,' ').trim().slice(0,60);
  if(!id || !nome) return null;
  const n=(x,d,max)=>{ x=(x==null || x==='')? d : +x; return (isFinite(x) && x>=0 && x<=max)? x : d; };
  const noti=PAL_ATTREZZI.map(a=>a[0]);
  const attrezzi=id===PAL_TUTTO? noti.slice() : [...new Set((Array.isArray(p.attrezzi)? p.attrezzi : noti).map(a=>String(a||'').toLowerCase().trim()).filter(a=>noti.includes(a)))];
  let dischi=[...new Set((Array.isArray(p.dischi)? p.dischi : PAL_SERIE.dischi).map(Number).filter(x=>isFinite(x) && x>0 && x<=50))].sort((a,b)=>b-a).slice(0,20);
  if(!dischi.length) dischi=PAL_SERIE.dischi.slice();
  return {id, nome, attrezzi, bil:n(p.bil,20,50), ez:n(p.ez,10,30), dischi, man:palestraMan(p.man)};
}
/* quelle scritte dal coach (palestre.json) e l'elenco che si vede, con «Tutto incluso» sempre in cima */
function palestreSalvate(){ return Array.isArray(DOC.palestre)? DOC.palestre.filter(p=>p && p.id) : []; }
function palestreElenco(){ const el=palestreSalvate(); return [el.find(p=>p.id===PAL_TUTTO)||palestraTutto()].concat(el.filter(p=>p.id!==PAL_TUTTO)); }
/* ha tutti gli attrezzi? (allora la scelta dell'esercizio non filtra niente) */
function palestraCompleta(p){ return !!p && Array.isArray(p.attrezzi) && PAL_ATTREZZI.every(x=>p.attrezzi.includes(x[0])); }
function palestraConId(id){ id=String(id||''); return id? (palestreElenco().find(p=>p.id===id)||null) : null; }
/* la palestra scelta dal coach per il cliente (Profilo › Modifica anagrafica) */
function palestraCliente(u){ u=u||DOC.dati_utente||{}; return palestraConId(u.palestraId); }
/* la palestra di un gruppo di Training Set (id, '' = quella del cliente) */
function tsPalestraGruppo(g, s){ s=s||DOC.scheda||{}; g=tsGruppoNorm(g); const m=s.palestreGruppi;
  return (g && m && typeof m==='object' && typeof m[g]==='string')? m[g] : ''; }
function tsAssegnaPalestra(g, id){ const s=ensureSets(); g=tsGruppoNorm(g); if(!g || tsGruppi().indexOf(g)<0) return false;
  const m=(s.palestreGruppi && typeof s.palestreGruppi==='object' && !Array.isArray(s.palestreGruppi))? s.palestreGruppi : {};
  if(id && palestraConId(id)) m[g]=String(id); else delete m[g];
  if(Object.keys(m).length) s.palestreGruppi=m; else delete s.palestreGruppi; return true; }
/* la palestra che vale per il set aperto: {p, fonte:'gruppo'|'cliente'|'telefono'|'serie'} */
function palestraAttiva(){
  const s=(DOC && DOC.scheda)||{}, pg=palestraConId(tsPalestraGruppo(s.gruppo, s));
  if(pg) return {p:pg, fonte:'gruppo'};
  const pc=palestraCliente(); if(pc) return {p:pc, fonte:'cliente'};
  const pt=DOC && DOC.dati_utente && DOC.dati_utente.palestra;
  if(pt && Array.isArray(pt.dischi) && pt.dischi.length) return {p:pt, fonte:'telefono'};
  return {p:null, fonte:'serie'};
}
/* l'esercizio si fa con l'attrezzatura di questa palestra? (una palestra senza elenco di attrezzi, come quelle scritte
   sul telefono, va bene per tutti) */
function palestraHa(p, e){ if(!p || !Array.isArray(p.attrezzi)) return true;
  const a=String((e && e.attrezzatura)||'').toLowerCase().trim();
  return PAL_SEMPRE.includes(a) || !PAL_ATTREZZI.some(x=>x[0]===a) || p.attrezzi.includes(a); }
/* la palestra per il telefono (extra.palestra): solo i valori che servono a dire cosa caricare, e il nome */
function palestraPerTelefono(){ const a=palestraAttiva(), p=a.p; if(!p) return null;
  const o={bil:+p.bil||0, ez:(p.ez==null? PAL_SERIE.ez : +p.ez), dischi:p.dischi.slice(), man:palestraMan(p.man)};
  if(p.nome) o.nome=p.nome; if(Array.isArray(p.attrezzi)) o.attrezzi=p.attrezzi.slice(); return o; }
/* riassunto in una riga */
function palestraRiassunto(p){ if(!p) return '';
  const at=Array.isArray(p.attrezzi)? p.attrezzi : null, ha=a=>!at || at.includes(a), m=palestraMan(p.man), parti=[];
  if(ha('bilanciere')) parti.push(t('bilanciere')+' '+palKg(p.bil)+' kg');
  if(ha('bilanciere ez')) parti.push('EZ '+palKg(p.ez==null? PAL_SERIE.ez : p.ez)+' kg');
  if(ha('bilanciere') || ha('bilanciere ez') || (ha('manubri') && m.tipo==='mod')) parti.push(t('dischi')+' '+p.dischi.map(palKg).join(', '));
  if(ha('manubri')) parti.push(palManTesto(m));
  const altri=at? PAL_ATTREZZI.filter(x=>at.includes(x[0]) && !['bilanciere','bilanciere ez','manubri'].includes(x[0])).map(x=>t(x[1])) : [];
  if(palestraCompleta(p)) parti.push(t('tutti gli attrezzi, nessun filtro sugli esercizi')); else if(altri.length) parti.push(altri.join(', '));
  return esc(parti.join(' · ')) || t('nessun attrezzo: solo esercizi a corpo libero'); }
/* Profilo › Modifica anagrafica: cosa vale con la palestra scelta (id) per questo cliente */
function palestraTesto(u, id){
  u=u||{}; const p=palestraConId(id===undefined? u.palestraId : id), pt=u.palestra;
  const vale=t('Sul PC i kg di bilanciere, EZ e manubri sono sempre quelli che si caricano con questa attrezzatura: scritti a mano, proposti da Progressioni e scarico o calcolati dalla %.');
  const gruppi=t('Un gruppo di Training Set può avere una palestra diversa: si sceglie in «Gestisci i gruppi…».');
  if(p) return palestraRiassunto(p)+'<br>'+vale+' '+gruppi;
  if(pt && Array.isArray(pt.dischi) && pt.dischi.length) return t('Quella scritta dal cliente sul telefono')+': '+t('bilanciere')+' '+palKg(pt.bil)+' kg · EZ '+palKg(pt.ez==null? 10 : pt.ez)+' kg · '+
    t('dischi')+' '+pt.dischi.map(palKg).join(', ')+' · '+palManTesto(pt.man)+(pt.data? ' ('+t('dal telefono il')+' '+esc(String(pt.data).slice(0,10).split('-').reverse().join('/'))+')' : '')+'.<br>'+vale+' '+gruppi;
  return t('Valori di serie, gli stessi del telefono: bilanciere da 20 kg e EZ da 10 con dischi da 25 a 1,25, manubri a set ogni 1 kg fino a 10 e poi ogni 2 fino a 50.')+' '+
    t('Le palestre si scrivono in Impostazioni › Palestre.')+' '+gruppi;
}
/* le scelte di un menù a tendina delle palestre; vuoto = `vuoto` */
function palestraOpzioni(sel, vuoto){
  return `<option value="">${esc(vuoto)}</option>`+palestreElenco().map(p=>`<option value="${esc(p.id)}"${p.id===sel?' selected':''}>${esc(p.nome)}</option>`).join(''); }

/* ── Impostazioni › Palestre: elenco, nuova, modifica, togli ── */
function palSezioneImpostazioni(){
  const el=palestreElenco();
  return `<div class="imp-sez" id="imp-pal">
      <h4>${t('Palestre')}</h4>
      <div class="lat-nota" style="margin:0 0 8px">${t('Le palestre dove si allenano i tuoi clienti: attrezzi e macchine, bilancieri, dischi e manubri. Più clienti possono avere la stessa. Ogni cliente ha la sua (Profilo › Modifica anagrafica) e un gruppo di Training Set può averne una diversa (Gestisci i gruppi…). Decide i kg che si caricano davvero e quali esercizi si vedono quando ne scegli uno.')}</div>
      ${el.map(p=>`<div class="imp-riga pal-riga"><span><b>${esc(p.nome)}</b><small>${palestraRiassunto(p)}</small></span>
        <span class="pal-azioni"><button class="btn btn--sm" data-pal-mod="${esc(p.id)}">${ico('matita','p')}${t('Modifica')}</button>${p.id===PAL_TUTTO? '' : `<button class="btn btn--sm btn--danger" data-pal-togli="${esc(p.id)}" title="${t('Togli questa palestra')}">${ico('x','p')}</button>`}</span></div>`).join('')}
      <div class="imp-riga"><span></span><span class="pal-azioni"><button class="btn btn--sm" id="imp-pal-nuova">${ico('piu')}${t('Nuova palestra')}</button></span></div>
    </div>`;
}
function palAgganciaImpostazioni(riapri){
  const m=document.getElementById('modal'); if(!m || !document.getElementById('imp-pal')) return;
  { const b=document.getElementById('imp-pal-nuova'); if(b) b.onclick=()=>palestraModal('', riapri); }
  m.querySelectorAll('[data-pal-mod]').forEach(b=>b.onclick=()=>palestraModal(b.dataset.palMod, riapri));
  m.querySelectorAll('[data-pal-togli]').forEach(b=>b.onclick=async()=>{ const p=palestraConId(b.dataset.palTogli); if(!p) return;
    if(!await conferma(t('Togliere la palestra «')+p.nome+t('»? I clienti e i gruppi che la usano tornano ai valori di serie (o a quella scritta dal cliente sul telefono).'), {titolo:t('Togli la palestra'), testoOk:t('Togli'), pericolo:true})) return;
    if(p.id===PAL_TUTTO) return;   /* «Tutto incluso» non si toglie */
    DOC.palestre=palestreSalvate().filter(x=>x.id!==p.id); persist('palestre'); if(curTab==='allenamento') renderAllenamento(); riapri(); });
}
/* la finestra di una palestra (nuova se id è vuoto): prende il posto delle Impostazioni e ci torna */
function palestraModal(id, riapri){
  const vecchia=palestraConId(id), p=pulisciPalestraCoach(Object.assign({}, vecchia||{}, {id:vecchia? vecchia.id : palestraNuovoId(), nome:'x'}));
  const nome=vecchia? vecchia.nome : '', m=palestraMan(p.man), set=m.tipo==='set', ms=set? m : PAL_MAN_SERIE;
  const num=(i,v,min,max,step,ph)=>`<input id="${i}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${v==null?'':v}" placeholder="${ph}">`;
  const tutto=p.id===PAL_TUTTO;
  const chk=(attr,val,on,txt,off)=>`<label class="optchk"><input type="checkbox" ${attr}="${val}"${on?' checked':''}${off?' disabled':''}> <span>${txt}</span></label>`;
  modal(`<h3>${vecchia? t('Palestra') : t('Nuova palestra')}</h3>
    <div class="field"><label>${t('Nome')}</label><input id="pal-nome" value="${esc(nome)}" maxlength="60" autocomplete="off" placeholder="${t('es. FitClub centro, Casa di Luca')}"></div>
    <div class="field"><label>${t('Attrezzi e macchine')}</label>
      <div class="pal-scelte">${PAL_ATTREZZI.map(([k,n])=>chk('data-pal-attr', k, tutto || p.attrezzi.includes(k), esc(t(n)), tutto)).join('')}</div>
      <div class="lat-nota">${tutto? t('Questa palestra ha sempre tutti gli attrezzi: serve a vedere tutto il catalogo, senza filtro, quando scegli un esercizio. Non si toglie; bilancieri, dischi e manubri si cambiano.')
        : t('Quando scegli un esercizio nei Pesi si vedono quelli che si fanno con questi attrezzi, più quelli a corpo libero; togliendo la spunta in cima alla lista li vedi tutti.')}</div></div>
    <div class="row"><div class="field"><label>${t('Bilanciere (kg)')}</label>${num('pal-bil',p.bil,0,50,0.5,'20')}</div>
      <div class="field"><label>${t('Bilanciere EZ (kg)')}</label>${num('pal-ez',p.ez,0,30,0.5,'10')}</div></div>
    <div class="field"><label>${t('Dischi')}</label>
      <div class="pal-scelte">${PAL_DISCHI.map(x=>chk('data-pal-disco', x, p.dischi.includes(x), palKg(x))).join('')}</div></div>
    <div class="field"><label>${t('Manubri')}</label>
      <select id="pal-man-tipo"><option value="set"${set?' selected':''}>${t('A set: pesi fissi')}</option><option value="mod"${set?'':' selected'}>${t('Modulari: manubrio scarico più dischi')}</option></select>
      <div class="row" id="pal-man-set"${set?'':' hidden'}>
        <div class="field"><label>${t('ogni (kg)')}</label>${num('pal-p1',ms.p1,0.5,10,0.5,'1')}</div><div class="field"><label>${t('fino a (kg)')}</label>${num('pal-fino',ms.fino,1,100,0.5,'10')}</div>
        <div class="field"><label>${t('poi ogni (kg)')}</label>${num('pal-p2',ms.p2,0.5,10,0.5,'2')}</div><div class="field"><label>${t('fino a (kg)')}</label>${num('pal-max',ms.max,1,200,0.5,'50')}</div></div>
      <div class="row" id="pal-man-mod"${set?' hidden':''}><div class="field"><label>${t('Manubrio scarico (kg)')}</label>${num('pal-manico',set? 2 : m.manico,0,10,0.5,'2')}</div></div></div>
    <div class="modal__actions"><button class="btn" id="pal-annulla">${t('Annulla')}</button><button class="btn btn--ember" id="pal-ok">${t('Salva')}</button></div>`);
  const md=document.getElementById('modal'); if(md) md.style.maxWidth='640px';
  const v=i=>{ const el=document.getElementById(i); return el? el.value : ''; };
  document.getElementById('pal-man-tipo').onchange=e=>{ const st=e.target.value==='set'; document.getElementById('pal-man-set').hidden=!st; document.getElementById('pal-man-mod').hidden=st; };
  document.getElementById('pal-annulla').onclick=()=>riapri();
  document.getElementById('pal-ok').onclick=()=>{
    const n=String(v('pal-nome')).replace(/\s+/g,' ').trim();
    if(!n){ avviso(t('Dai un nome alla palestra.')); return; }
    if(palestreElenco().some(x=>x.id!==p.id && x.nome.toLowerCase()===n.toLowerCase())){ avviso(t('Esiste già una palestra con questo nome.')); return; }
    const dischi=[...md.querySelectorAll('[data-pal-disco]')].filter(x=>x.checked).map(x=>+x.dataset.palDisco);
    if(!dischi.length){ avviso(t('Spunta almeno un disco.')); return; }
    const man=v('pal-man-tipo')==='mod'? {tipo:'mod', manico:v('pal-manico')===''? 2 : +v('pal-manico')}
      : {tipo:'set', p1:+v('pal-p1')||1, fino:+v('pal-fino')||10, p2:+v('pal-p2')||2, max:+v('pal-max')||50};
    const nuova=pulisciPalestraCoach({id:p.id, nome:n, attrezzi:[...md.querySelectorAll('[data-pal-attr]')].filter(x=>x.checked).map(x=>x.dataset.palAttr),
      bil:v('pal-bil')===''? 20 : v('pal-bil'), ez:v('pal-ez')===''? 10 : v('pal-ez'), dischi, man});
    if(!nuova){ avviso(t('Dai un nome alla palestra.')); return; }
    const el=palestreSalvate(), i=el.findIndex(x=>x.id===nuova.id);
    if(i>=0) el[i]=nuova; else el.push(nuova);
    DOC.palestre=el; persist('palestre'); if(curTab==='allenamento') renderAllenamento(); riapri(); };
  setTimeout(()=>{ try{ if(!nome) document.getElementById('pal-nome').focus(); }catch(e){} },0);
}
