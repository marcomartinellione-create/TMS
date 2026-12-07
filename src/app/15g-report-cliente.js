/* ══ DIALOGO COL CLIENTE (07/12/2026, analisi delle opinioni, punto 3; Marco: «io farei b dove il report del cliente viene
      chiesto dal coach, sia una tantum che in automatico, magari il coach non vuole il report dal cliente»).
   1) NOTE DEL CLIENTE. Per ogni riga della scheda collegata `noteCli` («com'è andata?», scritta sul telefono) accanto a
      `note` (quella del personal, che sul telefono si legge e basta); per ogni giorno `nota`, in DOC.scheda.rpe.settimanale.
      Si uniscono come gli altri campi (TEL_CAMPI, 15c-telefono.js) e sul PC si leggono e basta. «Salva nello Storico» le
      tiene: quella della riga nella riga dello Storico (`noteCli`), quella del giorno in DOC.storico_note =
      [{scheda, giorno, testo, set}] (corpo.json).
   2) REPORT DEL CLIENTE. Lo chiede il personal dal profilo (Modifica parametri › Report del cliente), mai di serie:
      dati_utente.reportCliente = {giorno: 1 lunedì … 7 domenica, dal: 'AAAA-MM-GG'} per ogni settimana, {chiesto: ora} per
      una volta (si toglie quando arriva il report che lo porta). Va al telefono nella scheda (corpo.reportCliente,
      repcliPerTelefono). Il telefono risponde con energia, fame, sonno e stress da 1 a 5 (ognuno facoltativo) e una riga di
      testo (evento 'tms-report-cliente'); il PC li salva così come sono in DOC.report_cliente (corpo.json): dati scritti
      dal cliente con la loro data (regola dei dati grezzi), nessuna media si salva. Nella seconda riga del semaforo
      l'ultimo report (i valori all'estremo che chiede attenzione in arancio) o quello chiesto e non arrivato. ══ */
const REPCLI_VOCI=[{k:'energia', nome:'Energia', male:v=>v<=2}, {k:'fame', nome:'Fame', male:v=>v>=4},
  {k:'sonno', nome:'Sonno', male:v=>v<=2}, {k:'stress', nome:'Stress', male:v=>v>=4}];
const REPCLI_ATTESA=2;      /* giorni: un report da fare e non arrivato dopo tanto va in arancio nel semaforo (da confermare) */
const REPCLI_TESTO_MAX=500, NOTA_CLI_MAX=300;
const REPCLI_GIORNI=['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];

function repcliImpost(u){ const r=u && u.reportCliente; return (r && typeof r==='object' && !Array.isArray(r))? r : {}; }
function repcliLista(D){ return (D && Array.isArray(D.report_cliente))? D.report_cliente : []; }
function repcliGiorno(u){ const g=+repcliImpost(u).giorno; return (g>=1 && g<=7 && g%1===0)? g : 0; }
function repcliImpostTesto(u){ const g=repcliGiorno(u); return g? t('ogni')+' '+t(REPCLI_GIORNI[g-1]) : t('solo se lo chiedi'); }
/* il giorno della settimana più recente (da `dal` in poi) senza un report da allora: 'AAAA-MM-GG' o '' (stessa regola del telefono) */
function repcliAutoDovuto(u, lista, adesso){
  const g=repcliGiorno(u); if(!g) return '';
  adesso=adesso||new Date(); const r=repcliImpost(u);
  const dow=(adesso.getDay()+6)%7+1, d=dataLocale(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-((dow-g+7)%7)));
  if(r.dal && d<String(r.dal)) return '';
  return (lista||[]).some(x=>x && String(x.data||'')>=d)? '' : d; }
/* quello che va al telefono nella scheda: null = il personal non chiede niente */
function repcliPerTelefono(u, lista){
  const r=repcliImpost(u), g=repcliGiorno(u), chiesto=r.chiesto? String(r.chiesto) : '';
  if(!g && !chiesto) return null;
  const o={}, ult=(lista||[]).reduce((m,x)=>(x && String(x.data||'')>m)? String(x.data) : m, '');
  if(g){ o.giorno=g; if(r.dal) o.dal=String(r.dal); }
  if(chiesto) o.chiesto=chiesto;
  if(ult) o.ultimo=ult;
  return o; }
/* un report arrivato dal telefono: solo i campi attesi, coi loro limiti; null se non serve a niente */
function pulisciRepcli(r){
  if(!r || typeof r!=='object') return null;
  const id=String(r.id||''), ora=String(r.ora||''), data=String(r.data||'');
  if(!id || id.length>60 || !/^\d{4}-\d\d-\d\d$/.test(data) || isNaN(Date.parse(ora))) return null;
  const o={id:id, ora:ora, data:data, chiesto:String(r.chiesto||'').slice(0,40)};
  let qualcosa=false;
  REPCLI_VOCI.forEach(v=>{ const n=r[v.k]; if(n!=null && n!=='' && +n>=1 && +n<=5 && +n%1===0){ o[v.k]=+n; qualcosa=true; } else o[v.k]=null; });
  o.testo=String(r.testo||'').trim().slice(0, REPCLI_TESTO_MAX); if(o.testo) qualcosa=true;
  return qualcosa? o : null; }
/* i report arrivati nel profilo D (DOC o il corpo.json di un cliente non aperto): senza doppioni (id); la richiesta di una
   volta a cui rispondono si toglie. Torna quanti sono nuovi */
function repcliUnisci(D, lista){
  if(!Array.isArray(D.report_cliente)) D.report_cliente=[];
  const visti=new Set(D.report_cliente.map(x=>x && x.id)); let n=0;
  (lista||[]).forEach(r0=>{ const r=pulisciRepcli(r0); if(!r || visti.has(r.id)) return; visti.add(r.id); D.report_cliente.push(r); n++; });
  if(n){ D.report_cliente.sort((a,b)=>String(a.ora).localeCompare(String(b.ora)));
    const u=D.dati_utente, imp=repcliImpost(u);
    if(imp.chiesto && D.report_cliente.some(x=>x.chiesto===String(imp.chiesto))){ delete imp.chiesto; if(!repcliGiorno(u)) delete u.reportCliente; } }
  return n; }
/* per la seconda riga del semaforo: l'ultimo report e quello che si aspetta; null se il personal non chiede niente e non ne è
   mai arrivato uno */
function repcliStato(u, lista, adesso){
  adesso=adesso||new Date(); lista=(lista||[]).filter(Boolean);
  const r=repcliImpost(u), g=repcliGiorno(u), ultimo=lista.length? lista.reduce((m,x)=>String(x.ora)>String(m.ora)? x : m) : null;
  if(!g && !r.chiesto && !ultimo) return null;
  const oggi=dataLocale(adesso), gg=d=>Math.max(0, Math.round((Date.parse(oggi+'T12:00:00')-Date.parse(String(d)+'T12:00:00'))/86400000));
  let attesa=null;
  if(r.chiesto){ const d=dataLocale(new Date(r.chiesto)); attesa={tipo:'una', dal:d, giorni:gg(d)}; }
  else { const d=repcliAutoDovuto(u, lista, adesso); if(d) attesa={tipo:'auto', dal:d, giorni:gg(d)}; }
  return {ultimo:ultimo, giorni:ultimo? gg(ultimo.data) : null, male:ultimo? REPCLI_VOCI.filter(v=>ultimo[v.k]!=null && v.male(ultimo[v.k])).map(v=>v.k) : [],
    attesa:attesa, ritardo:!!(attesa && attesa.giorni>=REPCLI_ATTESA)}; }
function repcliData(d){ try{ return new Date(String(d)+'T12:00:00').toLocaleDateString(LANG==='en'?'en-GB':'it-IT',{weekday:'short',day:'2-digit',month:'2-digit'}); }catch(e){ return String(d||''); } }
function repcliValori(r){ return REPCLI_VOCI.filter(v=>r[v.k]!=null).map(v=>t(v.nome).toLowerCase()+' '+r[v.k]+'/5').join(' · '); }
/* la voce della seconda riga e il suo dettaglio al passaggio del mouse */
function repcliVoce(st){
  if(st.ritardo) return {html:`${t('report chiesto')} <b>${esc(f27Quando(st.attesa.giorni))}</b>`, col:'var(--warn)'};
  if(st.ultimo) return {html:`${t('report')} <b>${esc(f27Quando(st.giorni))}</b>`, col:st.male.length? 'var(--warn)' : ''};
  if(st.attesa) return {html:`${t('report chiesto')} <b>${esc(f27Quando(st.attesa.giorni))}</b>`, col:''};
  return null; }
function repcliDettaglio(st){
  const r=[];
  if(st.ultimo){ r.push(t('ultimo report:')+' '+repcliData(st.ultimo.data)+(repcliValori(st.ultimo)? ' — '+repcliValori(st.ultimo) : ''));
    if(st.ultimo.testo) r.push('«'+st.ultimo.testo+'»'); }
  if(st.attesa) r.push((st.attesa.tipo==='una'? t('chiesto una volta il') : t('da fare dal'))+' '+repcliData(st.attesa.dal)+': '+t('non ancora arrivato'));
  r.push(t('Clic: l\'elenco dei report'));
  return r.join('\n'); }

/* ── Profilo › Modifica parametri: la sezione del report (profilo aperto) ── */
function repcliSezione(u){
  const g=repcliGiorno(u);
  return `<section class="imp-sez"><h4>${t('Report del cliente')}</h4>
      <div class="field"><label for="m-repcli">${t('Il telefono chiede al cliente come sta andando')}</label>
      <select id="m-repcli"><option value="">${t('Solo quando lo chiedi tu')}</option>${REPCLI_GIORNI.map((n,i)=>`<option value="${i+1}"${g===i+1? ' selected' : ''}>${t('Ogni')} ${t(n)}</option>`).join('')}</select>
      <div class="lat-nota">${t('Energia, fame, sonno e stress da 1 a 5 e una riga per te. Il cliente lo trova in cima al menu dell\'app (coi promemoria accesi, anche con una notifica la sera); arriva nella seconda riga del semaforo dei clienti.')}</div></div>
      <div class="bar" style="margin-top:6px"><button type="button" class="btn btn--sm" id="m-repcli-chiedi"></button></div>
      <div class="lat-nota" id="m-repcli-stato"></div>
    </section>`; }
function repcliAggancia(u){
  const b=document.getElementById('m-repcli-chiedi'), s=document.getElementById('m-repcli-stato'); if(!b || !s) return;
  const coll=typeof telCollegato==='function' && telCollegato(telProf(activeProfile));
  const disegna=()=>{ const r=repcliImpost(u), l=repcliLista(DOC), ult=l.length? l[l.length-1] : null;
    b.hidden=!coll && !r.chiesto;
    b.textContent=r.chiesto? t('Togli la richiesta') : t('Chiedi un report adesso');
    s.textContent=r.chiesto? t('Chiesto una volta il')+' '+telOra(r.chiesto)+': '+t('non ancora arrivato')+'.'
      : !coll? t('Serve il telefono del cliente collegato (Impostazioni › Telefono collegato).')
      : ult? t('Ultimo report:')+' '+repcliData(ult.data)+'.' : t('Nessun report ancora.'); };
  disegna();
  /* la richiesta di una volta parte subito (come il foglio firmato della Privacy), non con «Salva» */
  b.onclick=()=>{ const r=Object.assign({}, repcliImpost(u));
    if(r.chiesto) delete r.chiesto; else r.chiesto=new Date().toISOString();
    if(r.chiesto || repcliGiorno(u)) u.reportCliente=r; else delete u.reportCliente;
    persist('corpo'); if(typeof cruscottoInvalida==='function') cruscottoInvalida();
    if(typeof telSchedaToccata==='function'){ try{ telSchedaToccata(); }catch(e){} }
    disegna(); }; }
/* con «Salva»: il giorno della settimana scelto (vuoto = solo quando lo chiedi). Torna true se è cambiato (va al telefono) */
function repcliSalvaScelta(u, v){
  const r=Object.assign({}, repcliImpost(u)), prima=repcliGiorno(u), g=+v;
  if(g>=1 && g<=7 && g%1===0){ r.giorno=g; if(g!==prima || !r.dal) r.dal=dataOggi(); } else { delete r.giorno; delete r.dal; }
  if(r.giorno || r.chiesto) u.reportCliente=r; else delete u.reportCliente;
  return repcliGiorno(u)!==prima; }

/* ── l'elenco dei report di un cliente (dalla tessera del profilo e dalla seconda riga del semaforo) ── */
async function repcliElenco(slug){
  slug=slug||activeProfile; let lista=[], u={};
  if(slug===activeProfile){ lista=repcliLista(DOC); u=DOC.dati_utente||{}; }
  else if(dataDir){ try{ const pd=await dataDir.getDirectoryHandle(slug,{create:false}); const co=await readJson(pd, FILES.corpo); lista=repcliLista(co||{}); u=(co && co.dati_utente)||{}; }catch(e){ lista=[]; } }
  const nome=(profili.find(p=>p.slug===slug)||{}).nome||slug, imp=repcliImpost(u);
  const righe=lista.slice().sort((a,b)=>String(b.ora).localeCompare(String(a.ora))).map(r=>`<tr><td class="l" style="white-space:nowrap">${esc(repcliData(r.data))}</td>`+
    REPCLI_VOCI.map(v=>`<td class="num"${r[v.k]!=null && v.male(r[v.k])? ' style="color:var(--warn);font-weight:700"' : ''}>${r[v.k]!=null? r[v.k] : '–'}</td>`).join('')+
    `<td class="l" style="white-space:normal;min-width:160px">${esc(r.testo||'')}</td></tr>`).join('');
  modal(`${croceModal()}<h3>${t('Report del cliente')} <span class="anag-chi">${esc(nome)}</span></h3>
    <div class="lat-nota">${t('Lo chiedi:')} <b>${esc(repcliImpostTesto(u))}</b>${imp.chiesto? ' · '+t('chiesto una volta il')+' '+esc(telOra(imp.chiesto))+', '+t('non ancora arrivato') : ''}. ${t('Si cambia in Profilo › Modifica parametri › Report del cliente.')}</div>
    <div class="tbl-wrap" style="margin-top:8px"><table style="width:100%"><thead><tr><th class="l">${t('Data')}</th>${REPCLI_VOCI.map(v=>`<th>${t(v.nome)}</th>`).join('')}<th class="l">${t('Nota')}</th></tr></thead>
      <tbody>${righe||`<tr><td colspan="6" class="empty">${t('Nessun report ancora.')}</td></tr>`}</tbody></table></div>
    <div class="lat-nota">${t('Da 1 a 5, come li ha segnati il cliente: per energia e sonno 1 è il peggio, per fame e stress 5 è il tanto. In arancio i valori all\'estremo che chiede attenzione.')}</div>
    <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Chiudi')}</button></div>`);
  modalChiudibile(); }

/* ── le note del cliente sul PC (sola lettura) ── */
function notaCliHtml(testo){ const s=String(testo||'').trim(); return s? `<div class="muted nota-cli" style="font-size:11.5px;line-height:1.35;margin-top:3px;white-space:normal" title="${esc(t('Scritta dal cliente sul telefono'))}">${t('Cliente:')} ${esc(s)}</div>` : ''; }
/* «Salva nello Storico»: le note dei giorni della settimana (scritte dal cliente) restano con la settimana */
function notaGiornoSalva(code, giorni, setNome){
  const rp=(DOC.scheda && DOC.scheda.rpe && DOC.scheda.rpe.settimanale)||{};
  if(!Array.isArray(DOC.storico_note)) DOC.storico_note=[];
  DOC.storico_note=DOC.storico_note.filter(x=>(+x.scheda)!==(+code));
  let n=0;
  (giorni||[]).forEach(g=>{ const s=String((rp[g]||{}).nota||'').trim(); if(s){ DOC.storico_note.push({scheda:+code, giorno:String(g), testo:s.slice(0, NOTA_CLI_MAX), set:setNome||''}); n++; } });
  return n; }
