/* ── BRACCIALE ZEPP OS CON LA CHIAVE (fase 1b dello studio del bracciale, Doc/bracciale/PROPOSTA.md, 27/11/2026).
      Amazfit Helio Strap e gli altri Zepp OS: canale cifrato sul servizio FEE0 con la chiave del bracciale (16 byte
      che nascono dall'abbinamento con Zepp; l'utente la recupera da solo e la incolla in Impostazioni › Bracciale).
      Il protocollo è stato STUDIATO, non copiato, su: Gadgetbridge (codeberg.org/Freeyourgadget/Gadgetbridge,
      AGPL-3.0: ZeppOsAuthenticationService, Huami2021ChunkedEncoder/Decoder, ZeppOsBatteryService) e la documentazione
      del progetto unstrap (github.com/sayed0am/unstrap, MIT o Apache-2.0: docs/protocol/01-transport-auth-realtime.md
      e 02-history-sync.md). Tutto il codice qui sotto è scritto da zero. La curva sect163r2 è quella della norma
      pubblica SEC 2 / NIST B-163. ── */
/* — crittografia del bracciale Zepp OS (scritta da zero; curva e algoritmi da norme pubbliche):
     · curva binaria NIST B-163 / SEC 2 sect163r2: y² + xy = x³ + x² + b su GF(2^163), polinomio
       x^163 + x^7 + x^6 + x^3 + 1; moltiplicazione scalare con la scala di Montgomery di López e Dahab
       (coordinate proiettive, una sola inversione alla fine, recupero della y);
     · AES-128 a blocco singolo (ECB) con WebCrypto: si cifra un blocco con AES-CBC e IV zero e si tengono
       i primi 16 byte; per decifrare si aggiunge un blocco che fa da riempimento valido;
     · CRC-32 (lo stesso di zlib). — */
const ZP_F=(1n<<163n)|(1n<<7n)|(1n<<6n)|(1n<<3n)|1n, ZP_TOP=1n<<163n;
const ZP_B=0x020A601907B8C953CA1481EB10512F78744A3205FDn;
const ZP_GX=0x03F0EBA16286A2D57EA0991168D4994637E8343E36n, ZP_GY=0x00D51FBC6C71A0094FA2CDD545B11C5C0C797324F1n;
function zpMul(a, b){ let r=0n; while(b){ if(b&1n) r^=a; b>>=1n; a<<=1n; if(a&ZP_TOP) a^=ZP_F; } return r; }
function zpQ(a){ return zpMul(a, a); }
function zpInv(a){ /* a^(2^163 - 2) */ let r=1n, x=a;
  for(let i=1;i<163;i++){ x=zpQ(x); r=zpMul(r, x); } return r; }
/* k·P per la curva sect163r2 (a = 1): restituisce {x, y} */
function zpScalare(k, px, py){
  let X1=px, Z1=1n, X2=zpQ(zpQ(px))^ZP_B, Z2=zpQ(px);
  const bits=k.toString(2);
  for(let i=1;i<bits.length;i++){
    const t1=zpMul(X1,Z2), t2=zpMul(X2,Z1);
    if(bits[i]==='1'){ const Z=zpQ(t1^t2); X1=zpMul(px,Z)^zpMul(t1,t2); Z1=Z;
      const x2=zpQ(X2), z2=zpQ(Z2); X2=zpQ(x2)^zpMul(ZP_B, zpQ(z2)); Z2=zpMul(x2, z2); }
    else { const Z=zpQ(t1^t2); X2=zpMul(px,Z)^zpMul(t1,t2); Z2=Z;
      const x1=zpQ(X1), z1=zpQ(Z1); X1=zpQ(x1)^zpMul(ZP_B, zpQ(z1)); Z1=zpMul(x1, z1); } }
  /* recupero della y (López-Dahab) */
  const iZ1=zpInv(Z1), x3=zpMul(X1, iZ1);
  const z12=zpMul(Z1, Z2), den=zpInv(zpMul(px, z12));
  const num=zpMul(X1^zpMul(px,Z1), X2^zpMul(px,Z2)) ^ zpMul(zpQ(px)^py, z12);
  const y3=zpMul(zpMul(px^x3, num), den)^py;
  return {x:x3, y:y3}; }
const zpLE=(bytes)=>{ let v=0n; for(let i=bytes.length-1;i>=0;i--) v=(v<<8n)|BigInt(bytes[i]&255); return v; };
const zpInLE=(v, n)=>{ const o=[]; for(let i=0;i<n;i++){ o.push(Number(v&255n)); v>>=8n; } return o; };
/* chiave privata del telefono: 24 byte casuali, i bit dal 162 in su a zero (così è sempre sotto l'ordine della
   curva, n ≈ 2^162: una chiave valida per qualunque implementazione di ECDH) */
function zpPrivata(){ const b=new Uint8Array(24); crypto.getRandomValues(b); b[20]&=0x03; b[21]=0; b[22]=0; b[23]=0; if(!b.some(x=>x)) b[0]=1; return Array.from(b); }
/* pubblica = X‖Y, 24+24 byte little-endian */
function zpPubblica(priv){ const p=zpScalare(zpLE(priv), ZP_GX, ZP_GY); return zpInLE(p.x, 24).concat(zpInLE(p.y, 24)); }
/* segreto condiviso = X di priv·(pubblica del bracciale), 24 byte little-endian */
function zpCondiviso(priv, pub){ const p=zpScalare(zpLE(priv), zpLE(pub.slice(0,24)), zpLE(pub.slice(24,48))); return zpInLE(p.x, 24); }
const ZP_IV0=new Uint8Array(16);
async function zpAesChiave(k){ return crypto.subtle.importKey('raw', new Uint8Array(k), {name:'AES-CBC'}, false, ['encrypt','decrypt']); }
/* AES-128-ECB: ogni blocco da solo */
async function zpAesCifra(k, dati){ const ck=await zpAesChiave(k), out=[];
  for(let i=0;i<dati.length;i+=16){ const r=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC', iv:ZP_IV0}, ck, new Uint8Array(dati.slice(i,i+16))));
    for(let j=0;j<16;j++) out.push(r[j]); }
  return out; }
async function zpAesDecifra(k, dati){ const ck=await zpAesChiave(k), out=[];
  for(let i=0;i<dati.length;i+=16){ const c=dati.slice(i,i+16);
    const pad=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC', iv:ZP_IV0}, ck, new Uint8Array(c.map(x=>x^16)))).slice(0,16);
    const r=new Uint8Array(await crypto.subtle.decrypt({name:'AES-CBC', iv:ZP_IV0}, ck, new Uint8Array(c.concat(Array.from(pad)))));
    for(let j=0;j<16;j++) out.push(r[j]); }
  return out; }
const ZP_CRC_T=(()=>{ const t=[]; for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=(c&1)? (0xEDB88320^(c>>>1)) : (c>>>1); t.push(c>>>0); } return t; })();
function zpCrc32(b){ let c=0xFFFFFFFF; for(let i=0;i<b.length;i++) c=ZP_CRC_T[(c^b[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
const zpU32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
const zpLeggi32=(b,i)=>((b[i]&255)|((b[i+1]&255)<<8)|((b[i+2]&255)<<16)|((b[i+3]&255)<<24))>>>0;
/* — il canale Zepp OS (pezzi «v2» sulle caratteristiche 0016/0017 del servizio FEE0):
     primo pezzo   03 | flags | 00 | sessione | 00 | lunghezza u32 LE | endpoint u16 LE | dati
     pezzi seguenti 03 | flags | 00 | sessione | indice | dati
     flags: 01 primo, 02 ultimo, 04 chiede conferma, 08 cifrato. 20 byte per scrittura (MTU 23).
     Il telefono scrive i pezzi su 0016 e conferma su 0017 (04 00 sessione stato indice); il bracciale scrive su
     0017 e conferma su 0016. Messaggio cifrato: payload ‖ contatore u32 ‖ CRC32(payload‖contatore), zeri fino a
     16, AES-128-ECB con la chiave di sessione XOR il numero di sessione. — */
const ZP_HUAMI=c=>'0000'+c+'-0000-3512-2118-0009af100700';
const ZP_FEE0='0000fee0-0000-1000-8000-00805f9b34fb', ZP_IN=ZP_HUAMI('0016'), ZP_OUT=ZP_HUAMI('0017'), ZP_DATI=ZP_HUAMI('0005');
const ZP_PEZZO=20, ZP_FW_PROVATI=['3.11.0','3.20.0.1','3.25.0.3'];
/* millisecondi (le prove li accorciano): ricerca, versione del canale, risposte brevi, autenticazione (15 s come Zepp),
   silenzio durante un trasferimento dello storico (20 s senza dati, come Zepp) */
const ZP_ATTESA={cerca:20000, versione:5000, info:3000, risposta:15000, dati:20000};
/* Gli endpoint da cifrare li dice il bracciale nel suo elenco (endpoint 0x0000), come fa Zepp: gli altri viaggiano in
   chiaro anche dopo l'autenticazione (batteria 0x0029, storico 0x004B). Se l'elenco non arriva, quelli dell'Helio Strap
   visti sul bracciale vero (unstrap, firmware 3.20.0.1). */
const ZP_CIFRATI_NOTI=[0x0081, 0x0017, 0x000A, 0x0030, 0x0036, 0x0018, 0x000C, 0x004D, 0x0019, 0x001A];
const ZP_ACK_NOMI={2:'sessione sbagliata', 3:'pezzo perso', 4:'formato', 5:'endpoint sconosciuto', 6:'occupato', 7:'memoria piena', 8:'non autorizzato', 9:'va cifrato', 10:'CRC', 11:'contatore', 12:'non decifrabile'};
const ZP_AUTH_NOMI={0:'altro errore', 2:'stato non valido', 3:'comando sconosciuto', 4:'operazione non riuscita', 5:'allenamento in corso sul bracciale', 6:'parametro non valido',
  7:'nessuna chiave sul bracciale', 8:'firma non valida', 0x23:'AES', 0x25:'chiave sbagliata', 0x26:'chiave sbagliata', 0x41:'abbinamento protetto', 0x81:'serve l’abbinamento con Zepp'};
const zpPausa=ms=>new Promise(r=>setTimeout(r, ms));
/* — DIAGNOSI dell'ultimo collegamento (Impostazioni › Bracciale › «Dettagli tecnici», con «Copia i dettagli»): i passi,
     le risposte del bracciale in breve e gli errori, per capire dove si ferma sul bracciale vero. MAI la chiave, la
     chiave di sessione o il segreto condiviso. In localStorage «bracciale-diag» (non «tms-»: non viaggia). — */
const ZP_DIAG_KEY='bracciale-diag';
let ZP_DIAG=[], ZP_DIAG_T0=0;
const zpHex=(b, n)=>{ const a=Array.from(b||[]), m=n||24; return a.slice(0, m).map(x=>('0'+(x&255).toString(16)).slice(-2)).join(' ')+(a.length>m? ' … ('+a.length+' byte)' : ''); };
function zpDiagInizia(cosa){ ZP_DIAG=[]; ZP_DIAG_T0=Date.now();
  zpDiag(cosa+' · '+new Date().toLocaleString('it-IT')+' · TMS Scheda '+CVER+' · '+((/Android [\d.]+/.exec(navigator.userAgent||'')||['?'])[0])); }
function zpDiag(t){ if(!ZP_DIAG_T0) ZP_DIAG_T0=Date.now(); ZP_DIAG.push('+'+((Date.now()-ZP_DIAG_T0)/1000).toFixed(1)+' s · '+t); if(ZP_DIAG.length>150) ZP_DIAG.splice(1, 1); }
function zpDiagSalva(){ try{ localStorage.setItem(ZP_DIAG_KEY, JSON.stringify(ZP_DIAG)); }catch(e){} zpDiagRender(); }
function zpDiagTesto(){ try{ const v=JSON.parse(localStorage.getItem(ZP_DIAG_KEY)||'null'); if(Array.isArray(v)) return v.join('\n'); }catch(e){} return ZP_DIAG.join('\n'); }
function zpDiagRender(){ const d=$('zp-diag'), t=$('zp-diag-testo'); if(!d || !t) return; const s=zpDiagTesto(); d.hidden=!s; t.textContent=s; }
async function zpDiagCopia(){
  const s=zpDiagTesto(); let ok=false;
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(s); ok=true; } }catch(e){}
  if(!ok){ try{ const t=$('zp-diag-testo'), r=document.createRange(), sel=getSelection(); r.selectNodeContents(t); sel.removeAllRanges(); sel.addRange(r); ok=!!document.execCommand('copy'); }catch(e){} }
  const b=$('zp-diag-copia'); if(!b) return;
  b.textContent=tt(ok? 'Dettagli copiati.' : 'Copia non riuscita: tieni premuto sul testo per selezionarlo.');
  setTimeout(()=>{ b.textContent=tt('Copia i dettagli'); }, 2500); }
/* una sessione col bracciale: id del dispositivo, contatori, chiave di sessione, endpoint, messaggi in arrivo */
function zpSessione(id, scrivi){ return {id:id, scrivi:scrivi, sid:0, tx:0, kSess:null, cifrato:false, arr:null, attese:[], dati:[], versione:null, servizi:null, ackErr:null, log:[]}; }
/* va cifrato? solo dopo l'autenticazione e solo dove il bracciale lo vuole */
function zpCifra(S, ep){ if(!S.kSess) return false; return S.servizi? S.servizi[ep]===true : ZP_CIFRATI_NOTI.indexOf(ep)>=0; }
/* l'elenco degli endpoint: «04» + numero u16 + {endpoint u16, da cifrare} (se avanza qualcosa non lo si usa) */
function zpServizi(r){ if(!r || r[0]!==0x04 || r.length<3) return null; const n=r[1]|(r[2]<<8); if(r.length!==3+n*3) return null;
  const s={}; for(let k=0;k<n;k++){ const o=3+k*3; s[r[o]|(r[o+1]<<8)]=r[o+2]===1; } return s; }
/* manda un messaggio. opz: {cifra} (di serie come vuole il bracciale per quell'endpoint), {senzaConferma} (l'elenco degli
   endpoint e la risposta al «ping» Zepp li manda senza chiedere conferma). Il numero di sessione parte da 0 e cresce di
   1 a ogni messaggio; i pezzi si scrivono «senza risposta», come fanno Zepp e unstrap. */
async function zpManda(S, endpoint, payload, opz){
  const o=opz||{}, cifra=(o.cifra!=null)? !!o.cifra : zpCifra(S, endpoint);
  const sid=S.sid; S.sid=(S.sid+1)&255;
  let corpo=payload.slice();
  if(cifra){ const ctr=S.tx; S.tx=(S.tx+1)>>>0;
    const base=payload.concat(zpU32(ctr)), piano=base.concat(zpU32(zpCrc32(base)));
    while(piano.length%16) piano.push(0);
    corpo=await zpAesCifra(S.kSess.map(x=>x^sid), piano); }
  const pezzi=[]; let i=0, pos=0;
  while(pos<corpo.length || i===0){
    const primo=(i===0), spazio=ZP_PEZZO-(primo? 11 : 5), parte=corpo.slice(pos, pos+spazio); pos+=parte.length;
    const ultimo=(pos>=corpo.length);
    const flags=(primo?1:0)|(ultimo?2:0)|(((ultimo && !(o.senzaConferma && !cifra)) || i%16===15)?4:0)|(cifra?8:0);
    pezzi.push(primo? [0x03, flags, 0x00, sid, 0x00].concat(zpU32(payload.length), [endpoint&255, (endpoint>>8)&255], parte)
      : [0x03, flags, 0x00, sid, i&255].concat(parte));
    i++; if(ultimo) break; }
  for(const p of pezzi) await S.scrivi(ZP_IN, p);
  return sid; }
/* aspetta un messaggio dal bracciale su quell'endpoint (filtro facoltativo sul contenuto). viva: il tempo riparte a
   ogni pacchetto dello storico (sulla 0005), così un trasferimento lungo non scade finché i dati arrivano */
function zpAspetta(S, endpoint, ms, filtro, viva){
  return new Promise((ok, no)=>{ const a={ep:endpoint, filtro:filtro, ok:ok, viva:!!viva};
    const scade=()=>{ S.attese=S.attese.filter(x=>x!==a); const e=new Error('nessuna risposta'); e.motivo='silenzio'; e.endpoint=endpoint; no(e); };
    a.rinnova=()=>{ clearTimeout(a.t); a.t=setTimeout(scade, ms); };
    a.rinnova(); S.attese.push(a); }); }
function zpConsegna(S, ep, payload){
  const a=S.attese.find(x=>x.ep===ep && (!x.filtro || x.filtro(payload)));
  if(a){ clearTimeout(a.t); S.attese=S.attese.filter(x=>x!==a); a.ok(payload); return; }
  /* aggiornamenti spontanei che una funzione ascolta (per esempio i passi in diretta sull'endpoint 0x0016) */
  if(S.ascolta && S.ascolta[ep]){ try{ S.ascolta[ep](payload); }catch(e){} return; }
  /* il bracciale chiede «ci sei?» (03 sull'endpoint 0x0015): Zepp risponde subito 04, senza chiedere conferma */
  if(ep===0x0015 && payload[0]===0x03){ zpManda(S, 0x0015, [0x04], {senzaConferma:true}).catch(()=>{}); return; }
  /* un endpoint aggiunto o tolto dopo l'elenco: 05 operazione(1 aggiunto, 2 tolto) endpoint u16 da-cifrare */
  if(ep===0x0000 && payload[0]===0x05 && payload.length>=5 && S.servizi){ const e=payload[2]|(payload[3]<<8);
    if(payload[1]===1) S.servizi[e]=payload[4]===1; else if(payload[1]===2) delete S.servizi[e]; return; }
  S.log.push({ep:ep, n:payload.length}); }
/* un pezzo arrivato dal bracciale (caratteristica, byte) */
async function zpRicevi(S, car, b){
  if(car===ZP_DATI){ S.dati.push(b); S.attese.forEach(a=>{ if(a.viva) a.rinnova(); }); return; }   /* storico: pacchetti grezzi */
  if(car===ZP_IN){
    if(b[0]===0x02){ if(S.versione==null) S.versione=b.slice(); return; }          /* versione del canale */
    if(b[0]===0x04 && b.length>=4 && (b.length===4 || b[1]===0x00)){              /* conferme del bracciale: 04 00 sessione stato pezzo */
      const sid=(b.length===4)? b[1] : b[2], st=(b.length===4)? b[2] : b[3];
      if(st!==0x01){ S.ackErr={sid:sid, stato:st}; zpDiag('conferma del bracciale: messaggio '+sid+', stato '+st+' ('+(ZP_ACK_NOMI[st]||'?')+')'); } }
    return; }
  if(car!==ZP_OUT || b[0]!==0x03 || b.length<5) return;
  const flags=b[1], sid=b[3], idx=b[4];
  if(flags&1){ if(b.length<11) return;
    S.arr={sid:sid, idx:0, tot:zpLeggi32(b,5), ep:b[9]|(b[10]<<8), cifrato:!!(flags&8), dati:b.slice(11)}; }
  else if(!S.arr || S.arr.sid!==sid || idx!==((S.arr.idx+1)&255)){            /* pezzo perso o fuori ordine */
    S.arr=null; await S.scrivi(ZP_OUT, [0x04, 0x00, sid, 0x03, idx]); return; }
  else { S.arr.idx=idx; S.arr.dati=S.arr.dati.concat(b.slice(5)); }
  if(!(flags&2)){ if(flags&4) await S.scrivi(ZP_OUT, [0x04, 0x00, sid, 0x01, idx]); return; }
  const m=S.arr; S.arr=null;
  let payload=m.dati.slice(0, m.cifrato? m.dati.length : m.tot);
  if(m.cifrato){
    if(!S.kSess || m.dati.length<Math.ceil((m.tot+8)/16)*16){ await S.scrivi(ZP_OUT, [0x04, 0x00, sid, 0x0A, idx]); return; }
    const piano=await zpAesDecifra(S.kSess.map(x=>x^sid), m.dati.slice(0, Math.ceil((m.tot+8)/16)*16));
    const base=piano.slice(0, m.tot+4);
    if(zpCrc32(base)!==zpLeggi32(piano, m.tot+4)){ await S.scrivi(ZP_OUT, [0x04, 0x00, sid, 0x0A, idx]); return; }   /* CRC errato: si scarta */
    payload=piano.slice(0, m.tot); }
  if(flags&4) await S.scrivi(ZP_OUT, [0x04, 0x00, sid, 0x01, idx]);
  zpConsegna(S, m.ep, payload); }
/* avvio e autenticazione, nell'ordine che unstrap ha provato sull'Helio Strap vero (docs/protocol/01 §1.4, §3.4).
   Errori con .motivo: 'versione' (il bracciale non risponde neanche alla prima domanda), 'chiave' (0x23/0x25/0x26),
   'abbinamento' (0x07, 0x08, 0x41, 0x81), 'silenzio' (nessuna risposta), 'risposta' (risposta che non si capisce) */
async function zpAutentica(S, chiave){
  /* 1. versione del canale: «01» su 0016 → «02 versione [cifratura] …» su 0016. È la prima risposta del bracciale:
        se non arriva, all'app non arriva niente (Zepp che tiene il canale, notifiche che non passano…) */
  S.versione=null;
  await S.scrivi(ZP_IN, [0x01]);
  for(let t=0; S.versione==null && t<ZP_ATTESA.versione; t+=50) await zpPausa(50);
  if(S.versione==null){ zpDiag('versione del canale: nessuna risposta in '+ZP_ATTESA.versione/1000+' s'); const e=new Error('versione'); e.motivo='versione'; throw e; }
  zpDiag('versione del canale: '+zpHex(S.versione)+(S.versione[1]===2? '' : ' (attesa la 2)'));
  /* 2. elenco degli endpoint (in chiaro e senza conferma, come Zepp): dice quali vanno cifrati */
  await zpManda(S, 0x0000, [0x03], {cifra:false, senzaConferma:true});
  try{ const r=await zpAspetta(S, 0x0000, ZP_ATTESA.info, p=>p[0]===0x04); S.servizi=zpServizi(r);
    zpDiag(S.servizi? 'endpoint: '+Object.keys(S.servizi).length+', cifrati: '+Object.keys(S.servizi).filter(k=>S.servizi[k]).map(k=>(+k).toString(16).padStart(4,'0')).join(' ')
      : 'endpoint: risposta che non capisco ('+zpHex(r, 12)+')'); }
  catch(e){ S.servizi=null; zpDiag('endpoint: nessuna risposta (uso quelli noti dell’Helio Strap)'); }
  /* 3. informazioni sull'autorizzazione («00»): Zepp le chiede a ogni collegamento; se non arrivano si va avanti */
  await zpManda(S, 0x0082, [0x00], {cifra:false});
  try{ const r=await zpAspetta(S, 0x0082, ZP_ATTESA.info, p=>p[0]===0x10 && p[1]===0x00); zpDiag('autorizzazione: '+zpHex(r, 12)); }
  catch(e){ zpDiag('autorizzazione: nessuna risposta (vado avanti)'); }
  /* 4. scambio delle chiavi: «04 02 00 02» + pubblica del telefono → «10 04 01» + casuale(16) + pubblica del bracciale(48) */
  const priv=zpPrivata(), pub=zpPubblica(priv);
  S.ackErr=null;
  await zpManda(S, 0x0082, [0x04, 0x02, 0x00, 0x02].concat(pub), {cifra:false});
  let r;
  try{ r=await zpAspetta(S, 0x0082, ZP_ATTESA.risposta, p=>!(p[0]===0x10 && p[1]===0x00)); }
  catch(e){ zpDiag('scambio delle chiavi: nessuna risposta in '+ZP_ATTESA.risposta/1000+' s'+(S.ackErr? ' (ultima conferma del bracciale: stato '+S.ackErr.stato+')' : '')); throw e; }
  zpDiag('scambio delle chiavi: risposta di '+r.length+' byte ('+zpHex(r, 3)+' …)');
  if(r[0]===0x10 && r[1]===0x04 && r[2]!==0x01){ zpDiag('scambio delle chiavi rifiutato: stato '+r[2]+' ('+(ZP_AUTH_NOMI[r[2]]||'?')+')'); const e=new Error('autenticazione'); e.codice=r[2]; e.motivo=zpMotivo(r[2]); throw e; }
  if(r.length<64){ const e=new Error('risposta corta'); e.motivo='risposta'; throw e; }
  const casuale=r.slice(r.length-64, r.length-48), pubB=r.slice(r.length-48);
  const sc=zpCondiviso(priv, pubB);
  const kSess=sc.slice(8, 24).map((x,i)=>x^chiave[i]);
  /* 5. prova di conoscere la chiave: «05» + AES(chiave, casuale) + AES(chiave di sessione, casuale) → stato */
  const prova=(await zpAesCifra(chiave, casuale)).concat(await zpAesCifra(kSess, casuale));
  await zpManda(S, 0x0082, [0x05].concat(prova), {cifra:false});
  let r2;
  try{ r2=await zpAspetta(S, 0x0082, ZP_ATTESA.risposta, p=>!(p[0]===0x10 && (p[1]===0x00 || p[1]===0x04))); }
  catch(e){ zpDiag('prova della chiave: nessuna risposta'+(S.ackErr? ' (ultima conferma del bracciale: stato '+S.ackErr.stato+')' : '')); throw e; }
  const st=(r2[0]===0x10)? r2[2] : r2[1];
  zpDiag('prova della chiave: stato '+st+' ('+(st===1? 'autenticato' : (ZP_AUTH_NOMI[st]||'?'))+')');
  if(st!==0x01){ const e=new Error('autenticazione'); e.codice=st; e.motivo=zpMotivo(st); throw e; }
  S.kSess=kSess; S.tx=zpLeggi32(sc, 0); S.cifrato=true;
  return true; }
function zpMotivo(st){ return (st===0x23 || st===0x25 || st===0x26)? 'chiave' : (st===0x07 || st===0x08 || st===0x41)? 'riabbina' : st===0x81? 'abbinamento' : 'rifiuto'; }
/* batteria (endpoint 0x0029, in chiaro: richiesta 03, risposta 04 + flags + percentuale …) */
async function zpBatteria(S){
  await zpManda(S, 0x0029, [0x03]);
  const r=await zpAspetta(S, 0x0029, 5000, p=>p[0]===0x04);
  zpDiag('batteria: '+zpHex(r, 8));
  const v=(r.length>=3)? r[2] : r[1];
  return (v>=0 && v<=100)? v : null; }
/* — trasferimento dello STORICO (pronto per le fasi successive: sonno, giorni, allenamenti). Controllo
     sull'endpoint 0x004B, dati come notifiche sulla caratteristica 0005 (primo byte = numero del pacchetto).
     01 START tipo + data e ora locali (anno u16 LE, mese, giorno, ore, minuti, secondi, fuso in quarti d'ora) 01
     → 10 01 01 + dimensione u32; 02 TRANSFER → pacchetti → 10 02 01 + CRC32 dei dati; 03 01 conferma
     (va mandata dopo ogni START, anche quando non c'è niente). Restituisce i byte dei dati.
     Regole viste sul bracciale vero (unstrap, 02-history-sync «Verified on hardware»): ogni START si chiude con
     «03 codice» in OGNI caso (01 riuscito, altrimenti il codice dell'errore), se no il bracciale lascia il tipo aperto
     e rifiuta tutti gli START dopo (stato 5); il trasferimento scade dopo 20 s SENZA DATI (non 20 s in tutto); i
     pacchetti sulla 0005 hanno un numero che cresce di 1 (un buco = trasferimento da rifare); il CRC è sui dati
     grezzi; se il primo byte dopo l'ora della risposta allo START vale 1, i dati sono compressi (zlib). — */
async function zpStorico(S, tipo, da){
  const d=new Date(da), fuso=Math.round(-d.getTimezoneOffset()/15)&255, an=d.getFullYear();
  await zpManda(S, 0x004B, [0x01, tipo&255, an&255, (an>>8)&255, d.getMonth()+1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), fuso, 0x01]);
  let r;
  try{ r=await zpAspetta(S, 0x004B, ZP_ATTESA.dati, p=>p[0]===0x10 && p[1]===0x01); }
  catch(e){ zpDiag('tipo '+tipo+': nessuna risposta alla richiesta'); await zpChiudiStorico(S, 4); throw e; }
  if(r[2]!==0x01){ zpDiag('tipo '+tipo+': rifiutato, stato '+r[2]); await zpChiudiStorico(S, r[2]); const e=new Error('storico'); e.codice=r[2]; e.motivo='storico'; throw e; }
  const dim=zpLeggi32(r, 3), inizio=zpOraRisposta(r, 7), compresso=r.length>15 && r[15]===1;
  if(!dim){ await zpChiudiStorico(S, 1); return {dimensione:0, dati:[], inizio:inizio}; }
  S.dati=[];
  const fineP=zpAspetta(S, 0x004B, ZP_ATTESA.dati, p=>p[0]===0x10 && p[1]===0x02, true);
  await zpManda(S, 0x004B, [0x02]);
  let f;
  try{ f=await fineP; }
  catch(e){ zpDiag('tipo '+tipo+': nessun dato per '+ZP_ATTESA.dati/1000+' s ('+S.dati.length+' pacchetti arrivati)'); await zpChiudiStorico(S, 4); e.motivo='storico'; throw e; }
  await zpPausa(150);                                    /* pacchetti sulla 0005 che arrivano appena dopo il «10 02» */
  let dati=[], atteso=0, ultimo=null, buco=false;
  for(const p of S.dati){ if(!p || !p.length) continue;
    if(ultimo && p[0]===ultimo[0] && p.length===ultimo.length && p.every((x,i)=>x===ultimo[i])) continue;   /* lo stesso pacchetto due volte */
    if(p[0]!==atteso){ buco=true; break; }
    for(let j=1;j<p.length;j++) dati.push(p[j]);
    atteso=(atteso+1)&255; ultimo=p; }
  const codice=buco? 6 : (f[2]!==0x01 || f.length<7)? 4 : (zpCrc32(dati)!==zpLeggi32(f, 3))? 8 : 1;
  await zpChiudiStorico(S, codice);
  if(codice!==1){ zpDiag('tipo '+tipo+': '+(codice===6? 'pacchetto mancante' : codice===8? 'CRC sbagliato' : 'fine trasferimento '+zpHex(f, 7))+' ('+dati.length+' byte)');
    const e=new Error('storico'); e.motivo=(codice===4)? 'storico' : 'crc'; throw e; }
  if(compresso){ const x=await zpInflate(dati); if(!x){ zpDiag('tipo '+tipo+': dati compressi che non riesco ad aprire'); const e=new Error('storico'); e.motivo='storico'; throw e; } dati=x; }
  zpDiag('tipo '+tipo+': '+dati.length+' byte dal '+zpLoc(inizio||da)+(compresso? ' (compressi)' : ''));
  return {dimensione:dim, dati:dati, inizio:inizio}; }
/* chiude uno START: «03 codice», poi il «10 03» del bracciale (se non arriva si va avanti lo stesso) */
async function zpChiudiStorico(S, codice){
  try{ await zpManda(S, 0x004B, [0x03, codice&255]); await zpAspetta(S, 0x004B, ZP_ATTESA.info, p=>p[0]===0x10 && p[1]===0x03); }
  catch(e){ zpDiag('chiusura del trasferimento: nessuna conferma'); } }
/* dati compressi con zlib (DecompressionStream «deflate» = formato zlib) */
async function zpInflate(b){
  try{ if(typeof DecompressionStream!=='function') return null;
    const s=new Blob([new Uint8Array(b)]).stream().pipeThrough(new DecompressionStream('deflate'));
    return Array.from(new Uint8Array(await new Response(s).arrayBuffer())); }catch(e){ return null; } }
/* i tipi che il bracciale offre («00» sull'endpoint 0x004B → 10 00 01 versione flag numero u16 + {tipo, flag}…):
   si chiedono solo quelli. Se la risposta non arriva, si chiedono tutti. */
async function zpTipiOfferti(S){
  try{ await zpManda(S, 0x004B, [0x00]);
    const r=await zpAspetta(S, 0x004B, ZP_ATTESA.info, p=>p[0]===0x10 && p[1]===0x00);
    if(r[2]!==0x01 || r.length<7){ zpDiag('tipi offerti: risposta '+zpHex(r, 8)); return null; }
    const n=r[5]|(r[6]<<8), out=new Set(); for(let k=0;k<n && 7+k*2<r.length;k++) out.add(r[7+k*2]);
    zpDiag('tipi offerti dal bracciale: '+[...out].sort((a,b)=>a-b).join(' '));
    return out.size? out : null; }
  catch(e){ zpDiag('tipi offerti: nessuna risposta (li chiedo tutti)'); return null; } }
/* ── SONNO E DATI DEL GIORNO DAL BRACCIALE (fasi 2–3 dello studio, 27/11/2026). Col canale cifrato si scaricano
      i tipi dello storico (layout da unstrap, docs/protocol/02-history-sync.md; riscritto da zero):
        72 sonno (594 byte: punteggio, fasi principali e sonnellini) · 73 HRV RMSSD · 78 HRV SDNN (centesimi di ms) ·
        37 SpO2 (con byte di versione + 65 byte, o 5 byte) · 38 SpO2 nel sonno · 18 stress singolo · 19 stress al
        minuto · 46 temperatura della pelle al minuto (centesimi di °C, 0x7FFF = niente) · 56 respirazione ·
        58 battito a riposo · 1 attività al minuto (8 byte: il terzo sono i passi; 8 × 0xFF = minuto vuoto).
      SOLO dati che l'Helio Strap misura davvero (Marco, 27/11/2026): sono tutti fra i 35 tipi che il bracciale
      vero elenca (unstrap, firmware 3.20.0.1); la temperatura della pelle (46) c'è, al minuto, anche se Zepp non la
      mostra per questo modello. Il tipo 86 (battito a riposo «in tempo reale») NON è fra quelli offerti: tolto. In più
      si chiedono solo i tipi che il bracciale dice di avere (zpTipiOfferti).
      Un CURSORE per tipo, con le regole di Zepp: sonno e HRV ultimo record + 1 min, SpO2 + 30 s, gli altri + 1 s; passi e
      pelle inizio + N minuti (passi: fino al primo minuto vuoto nel futuro), stress + N minuti + 1 s. Ogni tipo si
      scarica a pezzi finché il cursore avanza (zpScarica). La prima volta gli ultimi 2 giorni (7 per sonno e stress).
      I campioni si tengono una volta sola per ora (un minuto scaricato due volte non raddoppia i passi). I campioni restano sul telefono; al PC vanno, cifrati
      attraverso l'hub come le pesate, una NOTTE per giorno del risveglio (evento tms-sonno) e un GIORNO per data
      (tms-giorno), nei formati di src/app/09e-recupero.js (recuperoUnisci). Un giorno che cambia (i passi di oggi)
      si rimanda con un id nuovo; il PC sostituisce la voce dello stesso giorno. ── */
const ZPD_KEY='tms-zp-dati', ZP_TIPI=[72, 73, 78, 37, 38, 18, 19, 46, 56, 58, 1], ZP_SINC_OGNI=30*60000, ZP_GIRI=6;
const ZP_FASE={4:'leggero', 5:'profondo', 7:'sveglio', 8:'rem'};
let ZPD=null;
function zpdVuoto(){ return {cursori:{}, s:{}, passi:{}, notti:{}, batt:{}, eventi:{}, ultima:0, esito:null}; }
async function zpdCarica(){ if(ZPD) return ZPD; let v=null; try{ v=await fcLeggiKv(ZPD_KEY); }catch(e){}
  ZPD=Object.assign(zpdVuoto(), (v && typeof v==='object')? v : {});
  /* dati della 1.8.0/1.8.1: i passi erano solo totali del giorno; senza i minuti si riscaricano (il bracciale ne tiene ~2 giorni) */
  if(ZPD.cursori[1] && !(ZPD.s[1] && ZPD.s[1].length)) delete ZPD.cursori[1];
  return ZPD; }
function zpdSalva(){ return fcScriviKv(ZPD_KEY, ZPD); }
/* ora del primo record nella risposta allo START: anno u16, mese, giorno, ore, minuti, secondi, fuso (quarti d'ora) */
function zpOraRisposta(r, o){ if(r.length<o+8) return null;
  const tz=r[o+7]>127? r[o+7]-256 : r[o+7];
  return Date.UTC(r[o]|(r[o+1]<<8), r[o+2]-1, r[o+3], r[o+4], r[o+5], r[o+6]) - tz*900000; }
function zpLoc(ms){ const d=new Date(ms), z=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'T'+z(d.getHours())+':'+z(d.getMinutes()); }
function zpGiornoDi(ms){ return dataLoc(new Date(ms)); }
function zpCursore(tipo){ const c=ZPD.cursori[tipo]; if(c) return c;
  const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-((tipo===72 || tipo===19)? 7 : 2)); return d.getTime(); }
/* un record di sonno (594 byte) → notte nel formato del PC */
function zpNotte(r){
  if(!r || r.length<594) return null;
  const i16=o=>{ const v=(r[o]|(r[o+1]<<8)); return v>32767? v-65536 : v; };
  const belong=zpLeggi32(r, 4), g=new Date((belong+7200)*1000), mezzanotte=new Date(g.getFullYear(), g.getMonth(), g.getDate()).getTime();
  const ora=m=>mezzanotte+(m-1440)*60000;                    /* minuti dalla mezzanotte del giorno prima */
  /* inizio e fine dalle fasi (sicure nel layout); senza fasi, i due i16 a 10 e 12 (da verificare sul campo) */
  const grezze=[];
  for(let k=0;k<Math.min(r[84], 50);k++){ const o=86+k*5, a=i16(o), b=i16(o+2), t=ZP_FASE[r[o+4]];
    if(t && b>=a) grezze.push([a, b+1, t]); }                    /* la fine di una fase è compresa */
  let st=grezze.length? Math.min(...grezze.map(f=>f[0])) : i16(10), fi=grezze.length? Math.max(...grezze.map(f=>f[1])) : i16(12);
  if(!(fi-st>=20 && fi-st<=20*60)) return null;
  const fasi=grezze.map(f=>[f[0]-st, f[1]-st, f[2]]);
  const sonnellini=[];
  for(let k=0;k<Math.min(r[23]>127? 0 : r[23], 10);k++){ const o=24+k*6, a=i16(o), b=i16(o+2); if(b>a) sonnellini.push({inizio:zpLoc(ora(a)), fine:zpLoc(ora(b))}); }
  const n={id:zpGiornoDi(ora(fi)), inizio:zpLoc(ora(st)), fine:zpLoc(ora(fi)), fasi:fasi, _da:ora(st), _a:ora(fi), _ts:zpLeggi32(r, 0)};
  if(r[22]>0 && r[22]<=100) n.punteggio=r[22];
  if(sonnellini.length) n.sonnellini=sonnellini;
  return n; }
/* i byte di un tipo → campioni [ora ms, valore] (o notti), e il cursore nuovo */
const ZP_PASSO={72:60000, 73:60000, 78:60000, 37:30000, 38:30000};   /* cursore = ultimo record + questo (Zepp); gli altri + 1 s */
function zpDecodifica(tipo, dati, inizio){
  const out=[], ts=o=>zpLeggi32(dati, o)*1000; let fine=0;
  const ogni=(dim, f)=>{ for(let o=0;o+dim<=dati.length;o+=dim){ const x=f(o); if(x){ out.push(x); if(x[0]>fine) fine=x[0]; } } };
  if(tipo===72){ for(let o=0;o+594<=dati.length;o+=594){ const rec=dati.slice(o, o+594), n=zpNotte(rec);
      fine=Math.max(fine, zpLeggi32(rec, 0)*1000);     /* anche il record vuoto della mezzanotte sposta il cursore */
      if(n) out.push(n); } }
  else if(tipo===73) ogni(6, o=>[ts(o), dati[o+5]]);
  else if(tipo===78) ogni(9, o=>[ts(o), Math.round(zpLeggi32(dati, o+5)/10)/10]);
  else if(tipo===58) ogni(6, o=>[ts(o), dati[o+5]]);
  else if(tipo===56) ogni(8, o=>[ts(o), dati[o+5]]);
  else if(tipo===18) ogni(5, o=>[ts(o), dati[o+4]]);
  else if(tipo===37){ const v2=dati.length>1 && dati[0]===2 && (dati.length-1)%65===0, d0=v2? 1 : 0, dim=v2? 65 : 5;
    for(let o=d0;o+dim<=dati.length;o+=dim){ const t=zpLeggi32(dati, o)*1000, v=dati[o+4]&0x7F; out.push([t, v]); if(t>fine) fine=t; } }
  else if(tipo===38){ const v2=dati.length>1 && dati[0]===2 && (dati.length-1)%30===0, d0=v2? 1 : 0, dim=v2? 30 : 6;
    for(let o=d0;o+dim<=dati.length;o+=dim){ const t=zpLeggi32(dati, o)*1000; out.push([t, dati[o+4]]); if(t>fine) fine=t; } }
  else if(tipo===19 || tipo===46 || tipo===1){ const dim=(tipo===19)? 1 : 8; let n=Math.floor(dati.length/dim);
    if(inizio){
      /* passi: i minuti non ancora scritti in fondo (8 × 0xFF) che stanno nel futuro non contano e non spostano il cursore */
      if(tipo===1){ const ora=Date.now(); for(let k=0;k<n;k++){ const o=k*8; if(inizio+k*60000>ora && dati.slice(o, o+8).every(x=>x===0xFF)){ n=k; break; } } }
      for(let k=0;k<n;k++){ const o=k*dim, t=inizio+k*60000;
        if(tipo===19){ if(dati[o]!==0xFF) out.push([t, dati[o]]); }
        else if(tipo===46){ const v=(dati[o+2]|(dati[o+3]<<8)); if(v!==0x7FFF){ const c=v>32767? v-65536 : v; out.push([t, c/100]); } }
        else { if(!dati.slice(o, o+8).every(x=>x===0xFF)){ const hr=dati[o+3]; out.push([t, dati[o+2], (hr>=30 && hr<=220)? hr : null]); } } }
      return {voci:out, cursore:n? inizio+n*60000+(tipo===1? 0 : 1000) : 0}; }
    return {voci:out, cursore:0}; }
  return {voci:out, cursore:fine? fine+(ZP_PASSO[tipo]||1000) : 0}; }
/* i campioni nel posto giusto (serie per tipo, notti per giorno del risveglio). Un campione con la stessa ora prende
   il posto di quello che c'era (un minuto scaricato due volte non raddoppia). Passi: minuto per minuto nella serie 1
   (tenuta 3 giorni), il totale del giorno si ricalcola dai minuti */
function zpMetti(tipo, voci){
  if(tipo===72){ voci.forEach(n=>{ ZPD.notti[n.id]=n; }); return; }
  const l=ZPD.s[tipo]||(ZPD.s[tipo]=[]), pos=new Map(l.map((v,i)=>[v[0], i]));
  voci.forEach(v=>{ if(tipo===1 && !v[1] && !v[2] && !pos.has(v[0])) return;   /* minuti senza passi né battito: non servono */
    const i=pos.get(v[0]); if(i!=null) l[i]=v; else { pos.set(v[0], l.length); l.push(v); } });
  if(tipo===1){ const giorni=new Set(voci.map(v=>zpGiornoDi(v[0])));
    giorni.forEach(g=>{ ZPD.passi[g]=l.filter(v=>zpGiornoDi(v[0])===g).reduce((a,v)=>a+v[1], 0); }); } }
/* i minuti di attività (tipo 1: passi e battito) si tengono 16 giorni (1.11.0): servono i 14 giorni interi del consumo
   medio (suggerimento della dieta e «giornata tipica» del widget). ~35 KB al giorno. */
/* La pelle (tipo 46) si tiene 32 giorni (02/12/2026, C14): l'avviso di possibile malattia la confronta col solito dei 30 giorni
   prima, come il PC. ~30 KB al giorno in più. */
function zpPota(){ const ora=Date.now(), lim={19:10, 46:32, 1:16};
  Object.keys(ZPD.s).forEach(t=>{ const g=(lim[t]||45)*86400000; ZPD.s[t]=ZPD.s[t].filter(v=>ora-v[0]<g); });
  const vecchio=dataLoc(new Date(ora-70*86400000));
  ['passi','notti','batt'].forEach(k=>{ Object.keys(ZPD[k]).forEach(d=>{ if(d<vecchio) delete ZPD[k][d]; }); });
  Object.keys(ZPD.eventi).forEach(k=>{ if(k.slice(-10)<vecchio) delete ZPD.eventi[k]; }); }
const zpMedia=v=>v.length? v.reduce((a,b)=>a+b,0)/v.length : null;
const zpTond=(v,d)=>v==null? undefined : Math.round(v*Math.pow(10,d))/Math.pow(10,d);
/* valori di una finestra di tempo (la notte) o di un giorno di calendario */
function zpVal(tipo, da, a){ return (ZPD.s[tipo]||[]).filter(v=>v[0]>=da && v[0]<a).map(v=>v[1]); }
function zpGiornoValori(data){
  const d0=new Date(data+'T00:00:00').getTime(), d1=d0+86400000, n0=ZPD.notti[data], n=(n0 && !sonEPisolino(n0))? n0 : null, win=n? [n._da, n._a] : [d0, d1];
  const g={data:data}, s=(k,v)=>{ if(v!==undefined && v!==null && isFinite(v)) g[k]=v; };
  if(ZPD.passi[data]!=null) g.passi=ZPD.passi[data];
  const rip=zpVal(58, d0, d1); if(rip.length) s('fcRiposo', rip[rip.length-1]);
  s('rmssd', zpTond(zpMedia(zpVal(73, d0, d1)), 0));
  s('sdnn', zpTond(zpMedia(zpVal(78, d0, d1)), 1));
  const sp=zpVal(37, d0, d1).filter(v=>v>=50); if(sp.length){ s('spo2Min', Math.min(...sp)); s('spo2Med', zpTond(zpMedia(sp), 0)); }
  const st=zpVal(19, d0, d1).concat(zpVal(18, d0, d1)).filter(v=>v<=100); if(st.length){ s('stressMed', zpTond(zpMedia(st), 0)); s('stressMax', Math.max(...st)); }
  /* la pelle conta SOLO nel sonno (02/12/2026, approvato da Marco; come il PC, brGiornoValori): senza la notte niente pelle */
  const tp=n? zpVal(46, n._da, n._a) : []; s('tempPelle', zpTond(zpMedia(tp.filter(v=>v>=25 && v<=42)), 2));
  let rs=zpVal(56, win[0], win[1]); if(!rs.length) rs=zpVal(56, d0, d1); s('resp', zpTond(zpMedia(rs.filter(v=>v>=4 && v<=40)), 1));
  if(ZPD.batt[data]!=null) g.batteria=ZPD.batt[data];
  return Object.keys(g).length>1? g : null; }
function zpNotteValori(n){
  const out={id:n.id, inizio:n.inizio, fine:n.fine, fasi:n.fasi};
  if(n.punteggio!=null) out.punteggio=n.punteggio; if(n.sonnellini) out.sonnellini=n.sonnellini;
  const sp=zpVal(38, n._da, n._a).filter(v=>v>=70 && v<=100); if(sp.length) out.spo2=Math.round(zpMedia(sp));
  const rs=zpVal(56, n._da, n._a).filter(v=>v>=4 && v<=40); if(rs.length) out.resp=zpTond(zpMedia(rs), 1);
  const hv=zpVal(73, n._da, n._a); if(hv.length) out.hrv=Math.round(zpMedia(hv));
  return out; }
function zpFirma(o){ const t=JSON.stringify(o); let h=0x811c9dc5; for(let i=0;i<t.length;i++){ h^=t.charCodeAt(i); h=Math.imul(h, 0x01000193)>>>0; } return h.toString(16); }
/* ── CAMPIONI GREZZI DEL GIORNO PER IL PC (APK 1.10.0; regola di Marco del 27/11/2026: «tutti i dati vengono salvati
      come tali e non come risultato di calcoli»). Al PC vanno i CAMPIONI del bracciale, non le medie: il PC calcola lui
      passi, HRV, SpO2, stress, pelle, respirazione e calorie quando li mostra (src/app/09f-bracciale.js, stesso formato).
      Un giorno = {data, n (minuti del giorno locale: 1440, o 1380/1500 col cambio d'ora),
        att: base64 di n×3 byte [passi u16 LE (0xFFFF = minuto senza dati), battito u8 (0 = niente)] (tipo 1),
        str: base64 di n byte, stress al minuto (0xFF = niente) (tipo 19),
        pel: base64 di n×2 byte, pelle in centesimi di °C, i16 LE (0x7FFF = niente) (tipo 46),
        s18 (stress singolo, 18), hrv (RMSSD ms, 73), sdnn (ms, 78), spo (SpO2 %, 37), spn (SpO2 nel sonno, 38),
        res (respiri al minuto, 56), rip (battito a riposo del bracciale, 58): [[secondi dalla mezzanotte, valore]…],
        bat: batteria %}. Solo data e n sono sempre presenti. — */
function zpB64(u){ let s=''; for(let i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null, u.subarray(i, i+0x8000)); return btoa(s); }
function zpGiornoGrezzo(data){
  const d0=new Date(data+'T00:00:00').getTime(), x=new Date(data+'T12:00:00'); x.setDate(x.getDate()+1);
  const d1=new Date(dataLoc(x)+'T00:00:00').getTime(), n=Math.round((d1-d0)/60000), g={data:data, n:n};
  const K=t=>Math.floor((t-d0)/60000), dentro=t=>t>=d0 && t<d1;
  const att=new Uint8Array(n*3); for(let k=0;k<n;k++){ att[3*k]=0xFF; att[3*k+1]=0xFF; } let na=0;
  ((ZPD && ZPD.s[1])||[]).forEach(v=>{ if(!dentro(v[0])) return; const k=K(v[0]), p=Math.max(0, Math.min(65534, Math.round(+v[1]||0)));
    att[3*k]=p&255; att[3*k+1]=p>>8; att[3*k+2]=(v[2]>=25 && v[2]<=250)? v[2] : 0; na++; });
  if(na) g.att=zpB64(att);
  const str=new Uint8Array(n).fill(0xFF); let ns=0;
  ((ZPD && ZPD.s[19])||[]).forEach(v=>{ if(dentro(v[0]) && v[1]>=0 && v[1]<=100){ str[K(v[0])]=v[1]; ns++; } });
  if(ns) g.str=zpB64(str);
  const pel=new Uint8Array(n*2); for(let k=0;k<n;k++){ pel[2*k]=0xFF; pel[2*k+1]=0x7F; } let np=0;
  ((ZPD && ZPD.s[46])||[]).forEach(v=>{ if(!dentro(v[0])) return; const c=Math.round(v[1]*100); if(!(c>-32768 && c<32767)) return;
    const k=K(v[0]), u=c<0? c+65536 : c; pel[2*k]=u&255; pel[2*k+1]=u>>8; np++; });
  if(np) g.pel=zpB64(pel);
  [['s18',18],['hrv',73],['sdnn',78],['spo',37],['spn',38],['res',56],['rip',58]].forEach(c=>{
    const l=((ZPD && ZPD.s[c[1]])||[]).filter(v=>dentro(v[0]) && isFinite(v[1])).map(v=>[Math.round((v[0]-d0)/1000), v[1]]).sort((a,b)=>a[0]-b[0]);
    if(l.length) g[c[0]]=l; });
  if(ZPD && ZPD.batt[data]!=null) g.bat=ZPD.batt[data];
  return Object.keys(g).length>2? g : null; }
/* la notte per il PC: solo quello che dice il bracciale (orari, fasi, punteggio, sonnellini); SpO2, respirazione e HRV
   della notte il PC li calcola dai campioni */
function zpNotteEvento(n){
  const out={id:n.id, inizio:n.inizio, fine:n.fine, fasi:n.fasi};
  if(n.punteggio!=null) out.punteggio=n.punteggio; if(n.sonnellini) out.sonnellini=n.sonnellini;
  return out; }
/* eventi da mandare al PC: una notte per giorno del risveglio e i campioni di ogni giorno (ultimi 14 giorni). I campioni
   al minuto il telefono li tiene pochi giorni (zpPota): un giorno finito da più di due giorni non si ricostruisce più
   (avrebbe meno dati di quello già pronto, e il PC lo sostituirebbe con uno più povero) */
function zpPreparaEventi(){
  const da=dataLoc(new Date(Date.now()-14*86400000)), date=new Set();
  Object.keys(ZPD.notti).forEach(d=>{ if(d>=da) date.add(d); });
  Object.keys(ZPD.passi).concat(Object.keys(ZPD.batt)).forEach(d=>{ if(d>=da) date.add(d); });
  Object.keys(ZPD.s).forEach(t=>ZPD.s[t].forEach(v=>{ const d=zpGiornoDi(v[0]); if(d>=da) date.add(d); }));
  let n=0;
  const metti=(chiave, tipo, dati)=>{ const f=zpFirma(dati), e=ZPD.eventi[chiave];
    if(e && e.firma===f) return; ZPD.eventi[chiave]={id:chiave+'|'+f, tipo:tipo, dati:dati, firma:f, ev:null, pc:false}; n++; };
  const fermo=dataLoc(new Date(Date.now()-2*86400000));
  [...date].sort().forEach(d=>{
    if(ZPD.notti[d]) metti('sonno|'+d, 'tms-sonno', zpNotteEvento(ZPD.notti[d]));
    if(d<fermo && ZPD.eventi['bracciale|'+d]) return;
    const g=zpGiornoGrezzo(d); if(g) metti('bracciale|'+d, 'tms-bracciale', g); });
  return n; }
/* lo scarico: i tipi che il bracciale offre, uno dopo l'altro; ogni tipo a pezzi finché il cursore avanza (al massimo
   ZP_GIRI pezzi per volta). Un tipo che il bracciale rifiuta o che arriva rovinato si salta (il cursore resta dov'era,
   si riprova la volta dopo); il silenzio ferma tutto */
async function zpScarica(S){
  const fatti={}, offerti=await zpTipiOfferti(S);
  for(const t of ZP_TIPI){
    if(offerti && !offerti.has(t)){ fatti[t]='assente'; continue; }
    let n=0, cur=zpCursore(t);
    try{
      for(let giro=0; giro<ZP_GIRI; giro++){
        const r=await zpStorico(S, t, cur);
        if(!r.dimensione) break;
        const d=zpDecodifica(t, r.dati, r.inizio);
        zpMetti(t, d.voci); n+=d.voci.length;
        if(!(d.cursore && d.cursore>cur)) break;
        cur=d.cursore; ZPD.cursori[t]=cur; }                /* il cursore si salva solo coi dati */
      fatti[t]=n; }
    catch(e){ if(e && (e.motivo==='storico' || e.motivo==='crc')){ fatti[t]=n || ((e.motivo==='crc')? 'crc' : 'rifiutato'); continue; } throw e; } }
  return fatti; }
/* — Impostazioni › Bracciale: la CHIAVE del bracciale (16 byte, «0x…» o 32 caratteri esadecimali) resta SOLO su
     questo telefono (IndexedDB, chiave «bracciale-chiave»): non va all'hub, al PC, nei file né nei messaggi; si
     mostra mascherata e si può togliere. «Prova collegamento»: cerca il bracciale, apre il canale cifrato, legge
     firmware e batteria, poi stacca. Se la fascia cardio collegata è lo stesso bracciale, la stacca per la prova e
     la ricollega dopo; durante una registrazione o una seduta la prova non parte. — */
const ZP_KEY='bracciale-chiave', ZP_KEY_ID='tms-bracciale-id';
/* i nomi Bluetooth della famiglia Zepp OS (1.12.0): Amazfit e la Xiaomi Smart Band 7 (stesso protocollo, Gadgetbridge) */
const ZP_NOMI=/amazfit|helio|smart band 7|mi band 7/i;
const ZP={chiave:null, stato:'', motivo:'', fw:'', batteria:null, inCorso:false, nome:''};
function zpChiavePulita(t){ const h=String(t||'').replace(/\s+/g,'').replace(/^0x/i,'');
  return /^[0-9a-f]{32}$/i.test(h)? h.toLowerCase() : null; }
function zpChiaveByte(h){ const o=[]; for(let i=0;i<32;i+=2) o.push(parseInt(h.slice(i,i+2),16)); return o; }
function zpMaschera(h){ return h? '0x'+'•'.repeat(8)+h.slice(-4) : ''; }
async function zpCaricaChiave(){ const v=await fcLeggiKv(ZP_KEY); ZP.chiave=(typeof v==='string' && zpChiavePulita(v))? v : null; zpRender(); }
async function zpSalvaChiave(){
  const inp=$('zp-chiave'), h=zpChiavePulita(inp? inp.value : '');
  if(!h){ ZP.stato='errore'; ZP.motivo='formato'; zpRender(); return; }
  ZP.chiave=h; await fcScriviKv(ZP_KEY, h); if(inp) inp.value='';
  ZP.stato='salvata'; ZP.motivo=''; zpRender(); natSempre(); }
async function zpTogliChiave(){ ZP.chiave=null; await fcScriviKv(ZP_KEY, null); ZP.stato=''; ZP.fw=''; ZP.batteria=null; zpRender(); natSempre(); }
const ZP_TESTI={
  formato:'La chiave ha 32 lettere e numeri (da 0 a 9 e da a a f), con o senza «0x» davanti: ricontrolla di averla incollata tutta.',
  manca:'Prima incolla la chiave del bracciale.',
  chiave:'Chiave sbagliata: il bracciale l’ha rifiutata. Ricontrolla di averla incollata tutta; se hai rifatto l’abbinamento con Zepp, la chiave è cambiata.',
  abbinamento:'Il bracciale vuole l’abbinamento con Zepp: abbinalo una volta in Zepp (senza scollegarlo dopo), chiudi Zepp e riprova.',
  rifiuto:'Il bracciale ha rifiutato il collegamento. Chiudi Zepp e riprova.',
  nontrovo:'Non trovo il bracciale. Tienilo vicino al telefono; se Zepp è aperto, chiudilo (Impostazioni del telefono › App › Zepp › Arresto forzato): il bracciale accetta un collegamento alla volta.',
  lontano:'Il bracciale non risponde: avvicinalo al telefono e riprova.',
  versione:'Il bracciale è collegato ma non risponde all’app. Chiudi Zepp (Impostazioni del telefono › App › Zepp › Arresto forzato), spegni e riaccendi il Bluetooth e riprova.',
  silenzio:'Il bracciale non risponde al collegamento cifrato. Chiudi Zepp (Arresto forzato) e riprova; se succede ancora, copia i «Dettagli tecnici» qui sotto e mandali a chi ti segue.',
  riabbina:'Il bracciale chiede di essere abbinato di nuovo: abbinalo in Zepp, prendi la chiave nuova e incollala qui.',
  notifiche:'Il bracciale non lascia aprire il canale: chiudi Zepp e riprova.',
  occupato:'Chiudi prima la registrazione o la seduta in corso: il bracciale serve a quella.',
  inCorso:'Sto già sincronizzando in sottofondo: riprova fra un minuto.',
  risposta:'Il bracciale ha risposto in un modo che non conosco: forse il firmware è cambiato.',
  errore:'Il Bluetooth non risponde.'};
function zpRender(){
  notifAggiorna();
  const box=$('zp-box'); if(!box) return;
  box.hidden=!window.tmsBLE || !dispVuole('zepp');
  const cs=$('zp-chiave-stato'); if(cs) cs.innerHTML=ZP.chiave? tt('Chiave salvata su questo telefono:')+' <b>'+esc(zpMaschera(ZP.chiave))+'</b>' : tt('Nessuna chiave salvata.');
  const tg=$('zp-togli'); if(tg) tg.hidden=!ZP.chiave;
  const verde=!!ZP.chiave && zpVerde();
  const zp=$('zp-pill'); if(zp){ zp.textContent=verde? tt('collegato') : ZP.chiave? tt('chiave salvata') : tt('senza chiave'); zp.classList.toggle('si', verde); }
  impTendina('zp-box', verde);
  const kb=$('zp-chiave-box'); if(kb) kb.hidden=!!ZP.chiave;          /* con la chiave salvata, il campo serve solo per cambiarla: «Togli la chiave» */
  const sb=$('zp-sinc'); if(sb){ sb.hidden=!ZP.chiave; sb.disabled=ZP.inCorso; }
  const ss=$('zp-sinc-stato'); if(ss) ss.textContent=zpSincTesto();
  const pv=$('zp-prova'); if(pv) pv.disabled=ZP.inCorso;
  const st=$('zp-stato'), so=$('zp-sotto'); if(!st) return;
  let a='', b='';
  if(ZP.stato==='cerco') a=tt('Cerco il bracciale…');
  else if(ZP.stato==='collego') a=tt('Mi collego al bracciale…');
  else if(ZP.stato==='auth') a=tt('Apro il collegamento cifrato…');
  else if(ZP.stato==='scarico') a=tt('Scarico sonno e dati del giorno…');
  else if(ZP.stato==='sincok') a=tt('Sincronizzato')+(ZP.batteria!=null? ' · '+tt('batteria')+' '+ZP.batteria+' %' : '')+'.';
  else if(ZP.stato==='salvata') a=tt('Chiave salvata. Tocca «Prova collegamento».');
  else if(ZP.stato==='ok'){ a=tt('Collegato')+(ZP.fw? ' · '+tt('firmware')+' '+ZP.fw : '')+(ZP.batteria!=null? ' · '+tt('batteria')+' '+ZP.batteria+' %' : '');
    if(ZP.fw && ZP_FW_PROVATI.indexOf(ZP.fw)<0) b=tt('Questo firmware non è ancora fra quelli provati col TMS: se qualcosa non va, dillo al tuo personal.'); }
  else if(ZP.stato==='errore') a=tt(ZP_TESTI[ZP.motivo]||ZP_TESTI.errore);
  st.textContent=a; if(so) so.textContent=b;
  zpDiagRender();
  try{ renderSal(); }catch(e){}
  try{ svRender(); }catch(e){} }
/* apre il canale col bracciale: cerca, collega, autentica. Restituisce {S, id, ricollega}; errori con .motivo */
async function zpApri(opz){
  const c={S:null, id:'', ricollega:false, B:null};
  const B=c.B=await zpBle(); if(!B){ const e=new Error('bluetooth'); e.motivo='errore'; throw e; }
  /* le vibrazioni chieste dal servizio passano solo dal suo collegamento (mai staccare la fascia della seduta) */
  if(opz && opz.soloPonte && !B.ponte){ const e=new Error('ponte'); e.motivo='ponte'; throw e; }
  zpDiag('trasporto: '+(B.ponte? 'collegamento del servizio «sempre collegato»' : 'Bluetooth diretto'));
  const r=await B.prepara(); if(!r || !r.ok){ zpDiag('Bluetooth non pronto: '+((r && r.motivo) || '?')); const e=new Error('bluetooth'); e.motivo='errore'; throw e; }
  /* quale bracciale: quello già provato, la fascia collegata se è un Amazfit, o il primo che si fa vedere */
  let noto=''; try{ noto=localStorage.getItem(ZP_KEY_ID)||''; }catch(e){}
  if(!B.ponte){
    if(!noto && fcIdNoto() && ZP_NOMI.test(fcNomeNoto()||'')) noto=fcIdNoto();
    if(FC.id && (FC.id===noto || ZP_NOMI.test(FC.nome||''))){ c.ricollega=true; noto=noto||FC.id; fcScollega(); await new Promise(x=>setTimeout(x, 500)); } }
  ZP.stato='cerco'; zpRender();
  const d=await new Promise(ok=>{ const t=setTimeout(()=>{ ok(null); }, ZP_ATTESA.cerca);
    Promise.resolve(B.cerca(x=>(noto? x.id===noto : (ZP_NOMI.test(x.nome||'') || (x.servizi||[]).indexOf('fee0')>=0)), x=>{ clearTimeout(t); ok(x); })).catch(()=>{ clearTimeout(t); ok(null); }); });
  try{ await B.fermaRicerca(); }catch(e){}
  if(!d){ zpDiag('bracciale non trovato in '+ZP_ATTESA.cerca/1000+' s'); const e=new Error('non trovato'); e.motivo='nontrovo'; e.ctx=c; throw e; }
  const id=d.id; ZP.nome=d.nome||''; ZP.stato='collego'; zpRender();
  zpDiag('bracciale: '+(d.nome||'senza nome')+' · …'+String(id).slice(-5));
  /* i pezzi del canale si scrivono «senza risposta» (come Zepp, unstrap e Gadgetbridge) */
  const S=zpSessione(id, (car, byte)=>B.scrivi(id, car, byte, ZP_FEE0, true));
  let coda=Promise.resolve();
  try{ await B.collega(id, {onDati:(car, byte)=>{ coda=coda.then(()=>zpRicevi(S, car, byte)).catch(()=>{}); }, onStaccato:()=>{ zpDiag('il bracciale si è staccato'); }},
    {servizio:ZP_FEE0, notifiche:[ZP_IN, ZP_OUT, ZP_DATI]}); }
  catch(e){ zpDiag('collegamento o notifiche: '+((e && e.message) || e)); const x=new Error('collega'); x.motivo=(e && e.motivo==='notifiche')? 'notifiche' : 'lontano'; x.ctx=c; throw x; }
  zpDiag('notifiche 0016, 0017, 0005: attive');
  c.id=id; c.S=S;
  try{ localStorage.setItem(ZP_KEY_ID, id); }catch(e){}
  ZP.stato='auth'; zpRender();
  try{ await zpAutentica(S, zpChiaveByte(ZP.chiave)); }catch(e){ e.ctx=c; throw e; }
  return c; }
async function zpChiudi(c){ if(!c) return; if(c.id){ try{ await (c.B||window.tmsBLE).stacca(c.id); }catch(e){} } if(c.ricollega) fcAvvia(); }
/* stato «verde» del bracciale: l'ultima prova o sincronizzazione è andata bene (si ricorda) */
function zpVerde(){ try{ return !!localStorage.getItem('tms-zp-ok'); }catch(e){ return ZP.stato==='ok'; } }
function zpSegnaOk(ok){ try{ if(ok) localStorage.setItem('tms-zp-ok', new Date().toISOString()); else localStorage.removeItem('tms-zp-ok'); }catch(e){} }
function zpSincTesto(){
  if(!ZP.chiave || !ZPD || !ZPD.ultima) return '';
  const d=new Date(ZPD.ultima), oggi=dataLoc(new Date())===dataLoc(d), e=ZPD.esito||{};
  return tt('Ultima sincronizzazione:')+' '+(oggi? tt('oggi') : giornoBreve(dataLoc(d)))+' '+oraLoc(d).slice(0,5)+
    (e.notti!=null? ' · '+e.notti+' '+(e.notti===1? tt('notte') : tt('notti'))+', '+e.giorni+' '+(e.giorni===1? tt('giorno') : tt('giorni')) : ''); }
async function zpProva(){
  if(!zpHaBle() || ZP.inCorso) return;
  if(!ZP.chiave){ ZP.stato='errore'; ZP.motivo='manca'; zpRender(); return; }
  if(FC.reg || SED.s){ ZP.stato='errore'; ZP.motivo='occupato'; zpRender(); return; }
  ZP.inCorso=true; ZP.fw=''; ZP.batteria=null;
  zpDiagInizia('Prova collegamento');
  let c=null;
  try{
    c=await zpApri();
    /* firmware (Device Information, in chiaro) e batteria (in chiaro anche lei: il bracciale non la vuole cifrata) */
    try{ if(c.B.leggi){ const fw=await c.B.leggi(c.id, '180a', '2a26'); ZP.fw=String.fromCharCode.apply(null, (fw||[]).filter(x=>x>=32 && x<127)).trim(); zpDiag('firmware: '+(ZP.fw||'?')); } }catch(e){ zpDiag('firmware: non letto'); }
    try{ ZP.batteria=await zpBatteria(c.S); }catch(e){ ZP.batteria=null; zpDiag('batteria: nessuna risposta'); }
    ZP.stato='ok'; zpSegnaOk(true); zpDiag('fatto: collegamento cifrato aperto');
  }catch(e){ c=c||(e && e.ctx); ZP.stato='errore'; ZP.motivo=(e && e.motivo) || 'errore'; zpDiag('ERRORE: '+ZP.motivo+(e && e.message? ' ('+e.message+')' : ''));
    if(ZP.motivo==='chiave' || ZP.motivo==='abbinamento' || ZP.motivo==='riabbina') zpSegnaOk(false); }
  finally{ await zpChiudi(c); ZP.inCorso=false; zpDiagSalva(); zpRender(); natSempre(); } }
/* SINCRONIZZA: scarica sonno e dati del giorno, prepara gli eventi per il PC, stacca. Senza interfaccia: la usa il
   tasto, l'apertura dell'app e (in futuro) lo scarico periodico in sottofondo. Restituisce l'esito o null. */
async function zpSincronizza(manuale){
  if(!zpHaBle() || !ZP.chiave || ZP.inCorso) return null;
  if(FC.reg || SED.s){ if(manuale){ ZP.stato='errore'; ZP.motivo='occupato'; zpRender(); } return null; }
  /* un'altra pagina (quella invisibile del servizio, o l'app) sta già scaricando */
  if(zpLockPreso()){ if(manuale){ ZP.stato='errore'; ZP.motivo='inCorso'; zpRender(); } return null; }
  ZP.inCorso=true; zpLock(true); ZPD=null; await zpdCarica();
  zpDiagInizia(manuale? 'Sincronizzazione (a mano)' : window.TmsServizio? 'Sincronizzazione (servizio, app chiusa)' : 'Sincronizzazione automatica');
  let c=null, esito=null;
  try{
    c=await zpApri();
    ZP.stato='scarico'; zpRender();
    const fatti=await zpScarica(c.S);
    zpDiag('scaricati per tipo: '+Object.keys(fatti).map(t=>t+'='+fatti[t]).join(' '));
    try{ const b=await zpBatteria(c.S); if(b!=null){ ZP.batteria=b; ZPD.batt[dataLoc(new Date())]=b; } }catch(e){}
    zpPota();
    const nuovi=zpPreparaEventi();
    esito={notti:Object.keys(ZPD.notti).filter(d=>d>=dataLoc(new Date(Date.now()-14*86400000))).length,
      giorni:Object.keys(ZPD.eventi).filter(k=>/^bracciale\|/.test(k)).length, nuovi:nuovi, tipi:fatti};
    ZPD.ultima=Date.now(); ZPD.esito=esito; await zpdSalva();
    ZP.stato='sincok'; zpSegnaOk(true); zpDiag('fatto: '+esito.notti+' notti, '+esito.giorni+' giorni, '+nuovi+' eventi nuovi per il PC');
  }catch(e){ c=c||(e && e.ctx); ZP.stato='errore'; ZP.motivo=(e && e.motivo) || 'errore'; zpDiag('ERRORE: '+ZP.motivo+(e && e.message? ' ('+e.message+')' : ''));
    if(ZP.motivo==='chiave' || ZP.motivo==='abbinamento' || ZP.motivo==='riabbina') zpSegnaOk(false); }
  finally{ await zpChiudi(c); ZP.inCorso=false; zpLock(false); zpDiagSalva(); zpRender(); }
  if(esito){ colPresto(); natSempre(); widgetAggiorna(true); }
  return esito; }
/* all'apertura dell'app: una sincronizzazione se l'ultima è di più di mezz'ora fa (in silenzio) */
async function zpSincAuto(){
  if(!zpHaBle() || !ZP.chiave || ZP.inCorso || FC.reg || SED.s) return;
  await zpdCarica(); if(Date.now()-(ZPD.ultima||0)<ZP_SINC_OGNI) return;
  return zpSincronizza(false); }
/* eventi verso il PC (li manda colEventi come le pesate) e conferme (colRicevute) */
async function zpEventiDaMandare(daMandare, scrivi){
  if(!ZP.inCorso) ZPD=null;
  await zpdCarica(); let n=0;
  for(const k of Object.keys(ZPD.eventi)){ const e=ZPD.eventi[k]; if(!daMandare(e)) continue;
    const corpo=(e.tipo==='tms-sonno')? {tipo:e.tipo, id:e.id, notte:e.dati} : {tipo:e.tipo, id:e.id, giorno:e.dati};
    await scrivi(colNomeFile(k.split('|')[0], k.split('|')[1]), corpo); e.ev=new Date().toISOString(); n++; }
  if(n) await zpdSalva(); return n; }
async function zpEventiRicevuti(ric){
  if(!ZP.inCorso) ZPD=null;
  await zpdCarica(); let n=0;
  Object.keys(ZPD.eventi).forEach(k=>{ const e=ZPD.eventi[k]; if(!e.pc && ric.has(String(e.id))){ e.pc=true; n++; } });
  if(n) await zpdSalva(); }
