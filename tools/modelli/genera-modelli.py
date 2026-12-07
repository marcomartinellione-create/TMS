# -*- coding: utf-8 -*-
"""Modelli di programma INCLUSI nel TMS (decisione 8 di Doc/coordinamento/OPINIONI_APP_2026-12-06.md, Marco,
07/12/2026: «facciamo la B con dei database inclusi nell'app, usiamo tutti i dati degli esercizi finora raccolti per
costruirli e dividiamoli in categorie, corpo libero, powerlifting, ipertrofia etc»).

Legge le stesse schede pubblicate che alimentano la ragnatela (tools/genera-riferimenti.py, di cui riusa la lettura e
l'aggancio dei nomi al catalogo), ma tiene giorno per giorno esercizio, serie e ripetizioni:
  - schede trascritte dal web e riviste (Doc/riferimenti-distribuzione/schede-web/schede-web.json);
  - tabelle delle pagine di StrengthLog e Muscle & Strength (Doc/meta-analisi/);
  - la prima settimana dei programmi incorporati di Liftosaur (Doc/meta-analisi/liftosaur/).
Le schede Fable (generate) e i protocolli di studio restano fuori: i modelli nascono solo da schede vere.

Un modello NON è la copia di una scheda: è costruito dall'insieme delle schede della sua casella (categoria × sedute ×
livello, o tutti i livelli insieme se nessuno basta da solo), con almeno MIN_SCHEDE schede (la stessa soglia delle fasce
della ragnatela):
  1. ogni giorno di ogni scheda diventa un vettore dei gruppi che allena (vettore, distanza);
  2. la settimana di partenza è la «medoide»: fra le schede con quelle sedute, quella che somiglia di più a tutte le
     altre, coi giorni allineati per somiglianza (allinea);
  3. a ogni giorno della medoide si associa il giorno più simile di ogni scheda della casella; fra quei giorni si
     scelgono gli esercizi più usati (da almeno due schede; uno di una scheda sola solo per arrivare a tre), quanti ne
     ha di solito quel giorno, senza due della stessa famiglia (chiave_es), nell'ordine di solito e addominali in fondo;
  4. serie = mediana delle serie di quell'esercizio in quei giorni; ripetizioni = mediana dei limiti bassi e alti: con
     una fascia (8-12) la riga parte dal basso e la fascia diventa la regola «doppia progressione» di Progressioni;
  5. niente kg (sono di ogni cliente), niente RIR (le schede di solito non lo dicono); recupero dalla categoria.
Per corpo libero e manubri (MESCOLA), se le schede con quelle sedute non bastano, il modello nasce da tutte quelle della
categoria (almeno MIN_SCHEDE), con la medoide fra quelle con quelle sedute (almeno 2). I nomi inglesi delle schede si
agganciano al catalogo come per la ragnatela, ma rispettando l'attrezzo (con_attrezzo, ALIAS_MODELLI, ALIAS_PALESTRA):
per il volume non conta, per un modello sì.
Nell'app vanno solo il modello costruito, il numero di schede da cui nasce e i loro indirizzi (come per la ragnatela).

Scrive src/dati/08-modelli.js (MODELLI_INCLUSI) e Doc/modelli/ (tabelle di controllo, fuori da git).
Uso:   python tools/modelli/genera-modelli.py [--verifica]
"""
import collections, glob, importlib.util, io, itertools, json, os, re, statistics, sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

QUI = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(QUI, '..', '..'))
OUT_JS = os.path.join(ROOT, 'src', 'dati', '08-modelli.js')
OUT_DOC = os.path.join(ROOT, 'Doc', 'modelli')

_sp = importlib.util.spec_from_file_location('genera_riferimenti', os.path.join(ROOT, 'tools', 'genera-riferimenti.py'))
GR = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(GR)

MIN_SCHEDE = 5
CAT = dict((e['nome'], e) for e in GR.leggi_json(GR.CATALOGO))


# ═════════════════════════ ripetizioni ═════════════════════════
def rip(t):
    """«8-12» → (8, 12); «5» o «5+» → (5, 5); tempo, AMRAP senza numero o valori strani → None"""
    s = str(t if t is not None else '').lower().replace(u'–', '-').replace(u'—', '-').replace(',', '.')
    if re.search(r'\d\s*(s|sec|secs|second|seconds|min|mins|minute|minutes|m)\b|"|\bhold\b|\byards?\b|\bmeters?\b|\bsteps?\b', s):
        return None
    s = re.sub(r'\(.*?\)', ' ', s)
    m = re.search(r'(\d+)\s*(?:-|to)\s*(\d+)', s)
    if m:
        a, b = int(m.group(1)), int(m.group(2))
        return (min(a, b), max(a, b)) if 1 <= min(a, b) and max(a, b) <= 30 else None
    m = re.search(r'(\d+)', s)
    if m and 1 <= int(m.group(1)) <= 30:
        return (int(m.group(1)), int(m.group(1)))
    return None


# l'attrezzo scritto nel nome inglese (la ragnatela lo ignora, perché conta solo il volume; un modello no)
ATTREZZO_EN = [(r'\bdumbbells?\b|\bdb\b', ['manubri']), (r'\bkettlebells?\b|\bkb\b', ['kettlebell']),
               (r'\bcables?\b|\bpulley\b', ['cavi']), (r'\bmachine\b|\blever\b|\bsmith\b|\bhammer strength\b', ['macchina']),
               (r'\bbands?\b|\bbanded\b', ['bande elastiche']), (r'\bbarbell\b|\bbb\b', ['bilanciere']),
               (r'\bez[ -]?bar\b', ['bilanciere EZ', 'bilanciere']), (r'\bbody\s*weight\b|\bbw\b', ['peso corporeo', 'altro', ''])]
VUOLE_CONTESTO = {'manubri': ['manubri', 'peso corporeo', 'altro', ''], 'corpo libero': ['peso corporeo', 'altro', '']}
TOK_CAT = {}
for _it, _en in GR.it2en.items():
    if _it in CAT:
        TOK_CAT[_it] = set(GR.norm(_en))


def vuole(nome, contesto):
    n = nome.lower()
    for pat, a in ATTREZZO_EN:
        if re.search(pat, n):
            return a
    return VUOLE_CONTESTO.get(contesto)


def con_attrezzo(nome, r, w):
    """r (aggancio senza attrezzo) → la voce del catalogo con lo stesso nome inglese e l'attrezzo voluto, se c'è"""
    if not w or (CAT.get(r, {}).get('attrezzatura') or '') in w:
        return r
    k = set(GR.norm(nome))
    if not k:
        return r
    best, bs = None, 0.0
    for it, tt in TOK_CAT.items():
        a = CAT[it].get('attrezzatura') or ''
        if a not in w or not tt:
            continue
        j = len(k & tt) / float(len(k | tt))
        if j > bs + 1e-9 or (abs(j - bs) < 1e-9 and best and (w.index(a), len(it)) < (w.index(CAT[best].get('attrezzatura') or ''), len(best))):
            bs, best = j, it
    return best if bs >= 0.5 else r


# nomi comuni delle schede a corpo libero e a manubri che l'aggancio della ragnatela non riconosce o riconosce con un
# altro attrezzo (per il volume non conta, per un modello sì): (espressione sul nome inglese, a corpo libero, a manubri)
ALIAS_MODELLI = [
    (r'walking lunges?', 'Affondo camminato a corpo libero', 'Affondi con manubri'),
    (r'reverse lunges?', 'Affondi / Split squat', "Affondo all'indietro con manubri"),
    (r'\blunges?\b', 'Affondi / Split squat', 'Affondi con manubri'),
    (r'(bulgarian|rear foot elevated) split squats?', 'Affondi / Split squat', 'Split squat bulgaro con manubri'),
    (r'split squats?', 'Affondi / Split squat', 'Split squat bulgaro con manubri'),
    (r'(reverse|underhand)[- ]grip chin|chin[- ]?ups?', 'Trazioni presa supina (chin-up)', 'Trazioni presa supina (chin-up)'),
    (r'pull[- ]?ups?', 'Trazioni alla sbarra (pull-up)', 'Trazioni alla sbarra (pull-up)'),
    (r'(deep|air|bodyweight|body weight|prisoner|free) squats?|^squats?$', 'Squat a corpo libero', 'Squat a corpo libero'),
    (r'jump squats?|squat jumps?', 'Jump squat a corpo libero', 'Jump squat a corpo libero'),
    (r'hanging (leg|knee) raises?', 'Leg raise da appeso', 'Leg raise da appeso'),
    (r'(straight|lying|floor|bent)[- ]leg raises?|^leg raises?$', 'Leg raise da sdraiato su panca piana', 'Leg raise da sdraiato su panca piana'),
    (r'bicycles?( crunch(es)?)?$', 'Bicicletta Addominale', 'Bicicletta Addominale'),
    (r'russian twists?', 'Russian twist', 'Russian twist'),
    (r'^(abdominal )?crunch(es)?$', 'Crunch', 'Crunch'),
    (r'sit[- ]?ups?', 'Sit-up', 'Sit-up'),
    (r'superman', 'Superman', 'Superman'),
    (r'(dumbbell )?(hip thrusts?|glute bridges?)', 'Ponte per glutei', 'Ponte per glutei'),
    (r'(side|oblique) bends?', None, 'Flessioni laterali del busto con manubrio'),
    (r'calf raises?', None, 'Calf in piedi con manubri'),
    (r'bench dips?|chair dips?', 'Dip alla panca', 'Dip alla panca'),
    (r'(parallel bar |chest )?dips?$', 'Dip alle parallele', 'Dip alle parallele'),
    (r'inverted rows?|bodyweight rows?|australian pull', 'Rematore inverso (inverted row)', 'Rematore inverso (inverted row)'),
    (r'(push[- ]?ups?|press[- ]?ups?)$', 'Piegamenti sulle braccia', 'Piegamenti sulle braccia'),
    (r'(one[- ]arm|single[- ]arm) (dumbbell )?rows?', None, 'Rematore a un braccio con manubrio'),
    (r'step[- ]?ups?', 'Step up con sollevamento del ginocchio', 'Step up con manubri'),
]


ALIAS_PALESTRA = [
    (r'^close[- ]grip (barbell )?bench( press)?\b', 'Panca piana presa stretta con bilanciere'),
    (r'^((competition|comp|flat|paused?|pause|speed|touch and go|tng|barbell|bb|long pause|spoto)[- ])*bench( press)?\b(?!.*(dumbbell|incline|decline|machine|smith|db\b))', 'Panca piana con bilanciere - presa media'),
    (r'^(press|overhead press|ohp|standing press|strict press|military press)$', 'Military press in piedi'),
    (r'^(seated |sled |machine )?leg press(es)?$', 'Pressa per gambe'),
    (r'^(standing )?(barbell |bb |straight bar )?(bicep|biceps)? ?curls?$', 'Curl con bilanciere'),
    (r'^(standing |seated )?(dumbbell|db) (bicep |biceps )?curls?$', 'Curl con manubri'),
    (r'^ez[- ]?bar (bicep |biceps )?curls?$', 'Curl con bilanciere EZ'),
    (r'^(wide[- ]grip )?(lat )?pull[- ]?downs?$|^lat pull[- ]?downs?$', 'Lat pulldown presa larga'),
    (r'^(seated )?cable rows?$', 'Rematore seduto ai cavi'),
    (r'^(ez[- ]?bar |barbell )?skull ?crushers?$|^lying (triceps?|tricep) extensions?$', 'Skull crusher con bilanciere EZ'),
]


def alias_palestra(nome):
    n = re.sub(r'^\s*(?:[a-z]?\d{1,2}[a-z]?|[a-z])\s*[.)]\s+', '', nome.lower()).strip(' -')
    n = re.sub(r'\s+', ' ', n)
    for pat, r in ALIAS_PALESTRA:
        if re.search(pat, n):
            return r if r in CAT else None
    return None


def alias_modelli(nome, contesto):
    if contesto not in ('corpo libero', 'manubri') and not re.search(r'\bdumbbells?\b|\bbody\s*weight\b', nome.lower()):
        return None
    n = re.sub(r'^\s*(?:[a-z]?\d{1,2}[a-z]?|[a-z])\s*[.)]\s+', '', nome.lower()).strip(' -')
    n = re.sub(r'\s+', ' ', n)
    man = contesto == 'manubri' or re.search(r'\bdumbbells?\b', n)
    for pat, lib, mn in ALIAS_MODELLI:
        if re.search(pat, n):
            r = mn if man else lib
            return r if r in CAT else None
    return None


def risolvi(nome, alias=None, contesto=''):
    """nome inglese della pagina → nome del catalogo TMS (None se non si riconosce o è condizionamento), con
    l'attrezzo del nome o, se il nome non lo dice, quello della scheda (a manubri, a corpo libero)"""
    ap = alias_palestra(nome)
    if ap:
        return ap
    if alias and nome in alias:
        a = alias[nome]
        if not a:
            return None
        a = a[0] if isinstance(a, list) else a
        return con_attrezzo(nome, a, vuole(nome, contesto)) if a in CAT else None
    if GR.salta(nome):
        return None
    a = alias_modelli(nome, contesto) or alias_palestra(nome)
    if a:
        return a
    r = GR.risolvi(nome)
    return con_attrezzo(nome, r, vuole(nome, contesto)) if r in CAT else None


def a_giro(giorni, n):
    """le sedute di una settimana con n sedute dichiarate: le tavole si ripetono a giro (A, B, A) o si tagliano"""
    giorni = [g for g in giorni if g]
    if not giorni or not n or n == len(giorni):
        return giorni
    return [giorni[i % len(giorni)] for i in range(n)]


def primo_intero(t):
    m = re.search(r'\d+', str(t or ''))
    return int(m.group(0)) if m else 0


def settimana(fonte, sid, titolo, url, esperienza, tipi, attr, giorni_righe, righe_tot, risolte):
    """giorni_righe: [[(nome TMS, serie, (rmin, rmax) o None)]]; righe_tot e risolte contano le righe lette (prima di
    ripetere le tavole a giro)"""
    c = GR.Conto({})
    for g in giorni_righe:
        for (n, s, r) in g:
            c.aggiungi(n, s)
    cop = risolte / float(righe_tot or 1)
    intera, equil = GR.criteri(c, cop)
    return {'id': sid, 'fonte': fonte, 'titolo': titolo, 'url': url, 'esperienza': esperienza or '', 'tipi': list(tipi or []),
            'attrezzatura': attr or '', 'giorni': giorni_righe, 'serie': round(c.tot, 1), 'copertura': round(cop, 3),
            'intera': intera, 'equilibrata': equil}


# ═════════════════════════ le tre fonti ═════════════════════════
def da_web():
    if not os.path.exists(GR.WEB):
        return []
    d = GR.leggi_json(GR.WEB)
    alias = d.get('alias') or {}
    out = []
    for s in d.get('schede', []):
        giorni, tot, ris = [], 0, 0
        for g in s.get('giorni', []):
            righe = []
            for e in g.get('esercizi', []):
                nome = e['nome'].strip()
                if not (nome in alias) and GR.salta(nome):
                    continue
                tot += 1
                n = risolvi(nome, alias, s.get('attrezzatura', ''))
                sr = GR.serie_testo(e.get('serie'))
                if n and sr > 0:
                    ris += 1
                    righe.append((n, sr, rip(e.get('ripetizioni'))))
            for _ in range(max(1, int(round(float(g.get('volte_a_settimana') or 1))))):
                if righe:
                    giorni.append(righe)
        gs = primo_intero(s.get('giorni_settimana'))
        if gs and len(giorni) < gs:
            giorni = a_giro(giorni, gs)
        out.append(settimana('web:' + s['fonte_id'].replace('web:', ''), 'web:' + s['id'], s['titolo'], s['url'],
                             s.get('esperienza', ''), s.get('tipi', []), s.get('attrezzatura', ''), giorni, tot, ris))
    return out


def da_pagine():
    out = []
    for f in sorted(glob.glob(os.path.join(GR.META, 'strengthlog', '*.html')) +
                    glob.glob(os.path.join(GR.META, 'muscleandstrength', '*.html'))):
        lib = 'strengthlog' if os.sep + 'strengthlog' + os.sep in f else 'muscleandstrength'
        h = io.open(f, encoding='utf-8', errors='replace').read()
        giorni, tot, ris = [], 0, 0
        ctx = GR.attrezzatura_ms(GR.riepilogo_ms(h).get('Equipment Required')) if lib == 'muscleandstrength' else ''
        for t in GR.TAB.findall(h):
            rows = [r for r in ([GR.testo(x) for x in GR.CELL.findall(y)] for y in GR.ROW.findall(t)) if r]
            if not rows:
                continue
            head = [x.lower() for x in rows[0]]
            if not head or 'exercise' not in head[0]:
                continue
            si = [i for i, x in enumerate(head) if 'set' in x]
            if not si:
                continue
            si = si[0]
            ri = [i for i, x in enumerate(head) if 'rep' in x]
            ri = ri[0] if ri else None
            righe = []
            for r in rows[1:]:
                if len(r) <= si or GR.salta(r[0]):
                    continue
                s = GR.serie(r[si])
                if not s:
                    continue
                tot += 1
                n = risolvi(r[0], None, ctx)
                if n:
                    ris += 1
                    righe.append((n, s, rip(r[ri]) if ri is not None and len(r) > ri else None))
            if righe:
                giorni.append(righe)
        base = os.path.basename(f)[:-5]
        tit, url = GR.titolo_pagina(h), GR.canonical(h)
        if lib == 'muscleandstrength':
            rs = GR.riepilogo_ms(h)
            liv = GR.LIV_SCHEDA.get(rs.get('Training Level', '').lower(), '')
            tipi = GR.GOAL_MS.get(rs.get('Main Goal', '').lower(), [])
            attr = GR.attrezzatura_ms(rs.get('Equipment Required'))
            giorni = a_giro(giorni, primo_intero(rs.get('Days Per Week')))
        else:
            liv, tipi, _agon, attr = GR.etichette_sl(tit, base)
        if not (2 <= len(giorni) <= 7):
            continue
        out.append(settimana(lib, lib + ':' + base, tit, url, liv, tipi, attr, giorni, tot, ris))
    return out


def da_liftosaur():
    cart = os.path.join(GR.META, 'liftosaur')
    out = []
    for f in sorted(glob.glob(os.path.join(cart, '*.md'))):
        t = io.open(f, encoding='utf-8').read()
        parti = t.split('---')
        fm = dict(re.findall(r'^(\w+):\s*"?(.*?)"?\s*$', parti[1], re.M)) if len(parti) > 2 else {}
        pid = fm.get('id') or os.path.basename(f)[:-3]
        righe_ls = GR.righe_liftoscript(t)
        # prima settimana: i giorni «## …» prima del secondo «# …»
        giorni, cur, sett, tot, ris = [], None, 0, 0, 0
        per_nome = {}
        for s in righe_ls:
            seg = [x.strip() for x in s.split(' / ')]
            sets = next((x for x in seg[1:] if GR.SET_LS.match(x)), '')
            if sets:
                per_nome.setdefault(re.sub(r'^[\w-]+:\s*', '', re.sub(r'\[.*?\]', '', seg[0])).strip(), sets)
        for s in righe_ls:
            if s.startswith('# '):
                sett += 1
                if sett > 1:
                    break
                continue
            if s.startswith('## '):
                cur = []
                giorni.append(cur)
                continue
            if cur is None:
                continue
            seg = [x.strip() for x in s.split(' / ')]
            if any(x.startswith('used:') for x in seg[1:]):
                continue
            nome = re.sub(r'^[\w-]+:\s*', '', re.sub(r'\[.*?\]', '', seg[0])).strip()
            sets = next((x for x in seg[1:] if GR.SET_LS.match(x)), '')
            ref = next((re.sub(r'\[.*?\]', '', x[3:]).strip() for x in seg[1:] if x.startswith('...')), '')
            sets = sets or per_nome.get(ref, '') or per_nome.get(nome, '')
            n_ser = GR.serie_ls(sets)
            if not n_ser:
                continue
            if GR.salta(GR.nome_ls(nome)):
                continue
            tot += 1
            n = risolvi(GR.nome_ls(nome))
            m = re.findall(r'\d+\s*x\s*(\d+)(?:\s*-\s*(\d+))?', sets)
            r = None
            if m:
                a = int(m[0][0]); b = int(m[0][1]) if m[0][1] else a
                r = (min(a, b), max(a, b)) if 1 <= a <= 30 and b <= 30 else None
            if n:
                ris += 1
                cur.append((n, float(n_ser), r))
        giorni = [g for g in giorni if g]
        try:
            freq = int(float(fm.get('frequency') or 0))
        except ValueError:
            freq = 0
        if freq:
            giorni = a_giro(giorni, freq)
        tipi = list(GR.GOAL_LIFTO.get(fm.get('goal', ''), ['generale']))
        if 'powerlifting' in (fm.get('name', '') + ' ' + fm.get('shortDescription', '')).lower():
            tipi = ['powerlifting'] + tipi
        out.append(settimana('liftosaur', 'liftosaur:' + pid, fm.get('name', pid), 'https://www.liftosaur.com/programs/' + pid,
                             GR.AGE_LIFTO.get(fm.get('age', ''), ''), tipi, '', giorni, tot, ris))
    return out


# ═════════════════════════ attrezzatura, muscoli e tipo dei giorni ═════════════════════════
LIBERO_OK = set(['peso corporeo', 'altro', ''])
CON_ATTREZZI = re.compile(r'\b(bilanciere|manubri|manubrio|cavi|cavo|macchina|kettlebell|multipower|smith|elastic\w*|leva|palla medica|fitball|carrucola)\b', re.I)


def attr_di(nome):
    return (CAT.get(nome, {}).get('attrezzatura') or '').strip()


def libero(nome):
    return attr_di(nome) in LIBERO_OK and not CON_ATTREZZI.search(nome)


def con_manubri(nome):
    return libero(nome) or (attr_di(nome) == 'manubri')


def attrezzatura_vera(w):
    """dalle serie della scheda: «corpo libero» se almeno il 90 % è a corpo libero, «manubri» se almeno il 90 % è a
    manubri o corpo libero, altrimenti «palestra»"""
    tot = lib = man = 0.0
    for g in w['giorni']:
        for (n, s, _) in g:
            tot += s
            if libero(n):
                lib += s
            if con_manubri(n):
                man += s
    if tot and lib / tot >= 0.9:
        return 'corpo libero'
    if tot and man / tot >= 0.9:
        return 'manubri'
    if tot and w['attrezzatura'] == 'corpo libero' and lib / tot >= 0.75:
        return 'corpo libero'
    if tot and w['attrezzatura'] in ('corpo libero', 'manubri') and man / tot >= 0.75:
        return 'manubri'
    return 'palestra'


MUSC = ['quadricipiti', 'ischiocrurali', 'glutei', 'polpacci', 'adduttori', 'abduttori', 'pettorali', 'gran dorsale',
        'dorsali centrali', 'trapezi', 'lombari', 'spalle', 'bicipiti', 'tricipiti', 'avambracci', 'addominali']


def vettore(g):
    v = [0.0] * len(MUSC)
    for (n, s, _) in g:
        e = CAT.get(n, {})
        for m in e.get('muscoli_primari') or []:
            if m in MUSC:
                v[MUSC.index(m)] += s
        for m in e.get('muscoli_secondari') or []:
            if m in MUSC:
                v[MUSC.index(m)] += 0.5 * s
    q = sum(x * x for x in v) ** 0.5
    return [x / q for x in v] if q else v


def distanza(a, b):
    return 1.0 - sum(x * y for x, y in zip(a, b))


def gruppi_allenati(w):
    c = GR.Conto({})
    for g in w['giorni']:
        for (n, s, _) in g:
            c.aggiungi(n, s)
    per = c.per()
    return len([x for x in GR.GR if per.get(x, 0) >= 2]), c


def tipo_giorno(g):
    gambe = alto = spi = tra = 0.0
    for (n, s, _) in g:
        d, i = GR.di_tms(n)
        if 'Gambe' in d:
            gambe += s
        elif any(x in d for x in ('Pettorali', 'Schiena', 'Spalle', 'Braccia')):
            alto += s
        pm = CAT.get(n, {}).get('muscoli_primari') or []
        dd = GR.direzione(n)
        if dd == 'spinta' or (not dd and set(pm) & set(['pettorali', 'tricipiti', 'spalle'])):
            spi += s
        elif dd == 'trazione' or (not dd and set(pm) & set(['gran dorsale', 'dorsali centrali', 'bicipiti', 'trapezi'])):
            tra += s
    tot = gambe + alto
    if not tot:
        return 'altro'
    q = gambe / tot
    if q >= 0.6:
        return 'gambe'
    if q > 0.2:
        return 'tutto'
    if spi + tra and spi / (spi + tra) >= 0.75:
        return 'spinta'
    if spi + tra and tra / (spi + tra) >= 0.75:
        return 'trazione'
    return 'alto'


# ═════════════════════════ categorie e caselle ═════════════════════════
# (chiave, nome IT, nome EN, filtro sulla scheda, tipo di allenamento del Training Set, recupero di serie, esercizi ammessi)
CATEGORIE = [
    ('corpo-libero', 'Corpo libero', 'Bodyweight', lambda w: w['_attr'] == 'corpo libero', 'generale', '1:00', libero),
    ('manubri', 'Manubri (casa)', 'Dumbbells (home)', lambda w: w['_attr'] == 'manubri', 'generale', '1:30', con_manubri),
    ('powerlifting', 'Powerlifting', 'Powerlifting', lambda w: w['_attr'] == 'palestra' and 'powerlifting' in w['tipi'], 'powerlifting', '3:00', None),
    ('forza', 'Forza', 'Strength', lambda w: w['_attr'] == 'palestra' and 'forza' in w['tipi'] and 'powerlifting' not in w['tipi'], 'forza', '2:30', None),
    ('ipertrofia', 'Ipertrofia', 'Hypertrophy', lambda w: w['_attr'] == 'palestra' and 'ipertrofia' in w['tipi'], 'ipertrofia', '1:30', None),
    ('potenza', 'Potenza', 'Power', lambda w: w['_attr'] == 'palestra' and 'potenza' in w['tipi'], 'potenza', '2:30', None),
    ('generale', 'Allenamento generale', 'General training', lambda w: w['_attr'] == 'palestra' and 'generale' in w['tipi'], 'generale', '1:30', None),
    ('resistenza', 'Resistenza muscolare', 'Muscular endurance', lambda w: w['_attr'] == 'palestra' and 'resistenza' in w['tipi'], 'resistenza', '1:00', None),
]
LIVELLI = ['principiante', 'intermedio', 'avanzato']


def utile(w):
    """filtri dei modelli (più larghi di quelli della ragnatela, che misura il volume): esercizi riconosciuti almeno al
    75 %, da 2 a 6 sedute, da 15 a 150 serie a settimana, almeno 4 gruppi su 6 con 2 serie (niente schede solo per gli
    addominali o solo per le braccia)"""
    if not (2 <= len(w['giorni']) <= 6) or w['copertura'] < 0.75:
        return False
    ng, c = gruppi_allenati(w)
    return 15 <= c.tot <= 150 and ng >= 4


# categorie con poche schede (allenarsi a casa): se le schede con quel numero di sedute non bastano, il modello nasce da
# TUTTE le schede della categoria (almeno MIN_SCHEDE), con la settimana medoide presa fra quelle con quelle sedute (almeno 2)
MESCOLA = set(['corpo-libero', 'manubri'])


def caselle(settimane):
    """(categoria, sedute, livello) → schede; livello '' = tutti i livelli insieme (solo se nessun livello basta da solo)"""
    out = collections.OrderedDict()
    for cat in CATEGORIE:
        k, filtro = cat[0], cat[3]
        sc = [w for w in settimane if filtro(w)]
        for gg in (2, 3, 4, 5, 6):
            sg = [w for w in sc if len(w['giorni']) == gg]
            usati = set()
            for liv in LIVELLI:
                sl = [w for w in sg if w['esperienza'] == liv]
                if len(sl) >= MIN_SCHEDE:
                    out[(k, gg, liv)] = sl
                    usati.add(liv)
            if len(sg) >= MIN_SCHEDE and not usati:
                out[(k, gg, '')] = sg
            elif k in MESCOLA and not usati and len(sg) >= 2 and len(sc) >= MIN_SCHEDE:
                out[(k, gg, '')] = sc
    return out


# ═════════════════════════ costruzione del modello ═════════════════════════
def mediana(v):
    return statistics.median(v) if v else 0


FAMIGLIE = ['affond', 'squat', 'remator', 'trazion', 'piegam', 'stacco', 'crunch', 'dip ', 'leg raise', 'sit-up', 'calf']


def chiave_es(n):
    """due esercizi con la stessa chiave non vanno nello stesso giorno: stesse prime due parole del nome («Panca
    piana con bilanciere» / «Panca piana con manubri»), stessa famiglia (affondi, squat, rematori, trazioni,
    piegamenti, stacchi, crunch, dip, leg raise, sit-up, calf) o due monoarticolari sugli stessi muscoli primari"""
    p = re.sub(r'[^a-zà-ù ]', ' ', n.lower()).split()
    k = [' '.join(p[:2])]
    nl = n.lower() + ' '
    k += ['fam:' + f for f in FAMIGLIE if (nl.startswith(f) or (' ' + f) in nl)]
    e = CAT.get(n, {})
    if (e.get('tipo') or '').lower().startswith('mono'):
        k.append('mono:' + ','.join(sorted(e.get('muscoli_primari') or [])))
    return k


def allinea(vm, vw):
    """a ogni giorno di m il giorno di w che gli somiglia di più: con le stesse sedute (o più) senza ripetere un giorno,
    con meno sedute ripetendone qualcuno (al massimo 6 sedute, si provano tutte le combinazioni)"""
    n, nw = len(vm), len(vw)
    if nw < n:
        p = tuple(min(range(nw), key=lambda j: distanza(vm[i], vw[j])) for i in range(n))
        return sum(distanza(vm[i], vw[p[i]]) for i in range(n)), p
    best, bp = None, None
    for p in itertools.permutations(range(nw), n):
        c = sum(distanza(vm[i], vw[p[i]]) for i in range(n))
        if best is None or c < best - 1e-12:
            best, bp = c, p
    return best, bp


def costruisci(schede, ammesso, gg):
    vett = [[vettore(g) for g in w['giorni']] for w in schede]
    # la settimana «medoide»: fra quelle con gg sedute, quella che somiglia di più a tutte le altre (giorni allineati)
    cand = [a for a in range(len(schede)) if len(schede[a]['giorni']) == gg]
    costi = dict((a, sum(allinea(vett[a], vett[b])[0] for b in range(len(schede)) if b != a)) for a in cand)
    m = min(cand, key=lambda a: (round(costi[a], 9), schede[a]['id']))
    pools = [[] for _ in schede[m]['giorni']]
    for b, w in enumerate(schede):
        _, p = allinea(vett[m], vett[b])
        for i in range(len(pools)):
            pools[i].append(w['giorni'][p[i]])
    giorni = []
    for pool in pools:
        n_es = max(3, int(round(mediana([len(g) for g in pool]))))
        freq, pos = collections.Counter(), collections.defaultdict(list)
        for g in pool:
            visti = set()
            for j, (n, s, r) in enumerate(g):
                if n in visti or (ammesso and not ammesso(n)):
                    continue
                visti.add(n)
                freq[n] += 1
                pos[n].append(j / float(max(1, len(g) - 1)))
        scelti, chiavi = [], set()
        for n in sorted(freq, key=lambda n: (-freq[n], mediana(pos[n]), n)):
            if len(scelti) >= n_es or (freq[n] < 2 and len(scelti) >= 3):
                break                         # un esercizio di una scheda sola entra solo per arrivare a 3
            k = chiave_es(n)
            if any(x in chiavi for x in k):
                continue
            scelti.append(n)
            chiavi.update(k)
        core = lambda n: (CAT.get(n, {}).get('muscoli_primari') or [''])[0] == 'addominali'
        scelti.sort(key=lambda n: (core(n), mediana(pos[n]), -freq[n], n))
        righe = []
        for n in scelti:
            ser = [s for g in pool for (x, s, r) in g if x == n]
            rr = [r for g in pool for (x, s, r) in g if x == n and r]
            righe.append({'esercizio': n, 'serie': max(1, int(round(mediana(ser)))),
                          'rmin': int(round(mediana([a for a, b in rr]))) if rr else 0,
                          'rmax': int(round(mediana([b for a, b in rr]))) if rr else 0,
                          'quante': freq[n], 'su': len(pool)})
        giorni.append({'righe': righe, 'tipo': tipo_giorno([(r['esercizio'], r['serie'], None) for r in righe])})
    return giorni, schede[m]


NOMI_TIPO = {'tutto': ('Tutto il corpo', 'Full body'), 'alto': ('Parte alta', 'Upper body'), 'gambe': ('Gambe', 'Legs'),
             'spinta': ('Spinta', 'Push'), 'trazione': ('Trazione', 'Pull'), 'altro': ('Misto', 'Mixed')}
NOMI_LIV = {'principiante': ('principiante', 'beginner'), 'intermedio': ('intermedio', 'intermediate'),
            'avanzato': ('avanzato', 'advanced'), '': ('tutti i livelli', 'all levels')}


def modello_js(chiave, gg, liv, schede):
    cat = next(c for c in CATEGORIE if c[0] == chiave)
    giorni, medoide = costruisci(schede, cat[6], gg)
    righe, prog = [], {}
    for i, g in enumerate(giorni):
        for r in g['righe']:
            ripet = r['rmin'] or r['rmax'] or (5 if chiave in ('powerlifting', 'forza') else 10)
            righe.append({'giorno': 'Giorno %d' % (i + 1), 'esercizio': r['esercizio'], 'serie': r['serie'], 'rip': ripet,
                          'peso': 0, 'rest': cat[5], 'note': ''})
            if r['rmax'] > r['rmin'] > 0 and r['esercizio'] not in prog:
                prog[r['esercizio']] = {'regola': 'doppia', 'min': r['rmin'], 'max': r['rmax']}
    return {
        'id': '%s-%dg%s' % (chiave, gg, ('-' + liv) if liv else ''),
        'categoria': chiave, 'tipo': cat[4], 'giorni': gg, 'livello': liv,
        'nome': '%s · %d giorni · %s' % (cat[1], gg, NOMI_LIV[liv][0]),
        'nomeEn': '%s · %d days · %s' % (cat[2], gg, NOMI_LIV[liv][1]),
        'divisione': [NOMI_TIPO[g['tipo']][0] for g in giorni], 'divisioneEn': [NOMI_TIPO[g['tipo']][1] for g in giorni],
        'settimanale': righe, 'progressione': prog,
        'schede': [{'titolo': w['titolo'], 'url': w['url']} for w in sorted(schede, key=lambda w: w['titolo'])],
    }, giorni, medoide


def main():
    verifica = '--verifica' in sys.argv
    tutte = da_web() + da_pagine() + da_liftosaur()
    for w in tutte:
        w['_attr'] = attrezzatura_vera(w)
    buone = [w for w in tutte if utile(w)]
    print('schede lette: %d · utili per i modelli: %d' % (len(tutte), len(buone)))
    print('per fonte:', dict(collections.Counter(w['fonte'].split(':')[0] for w in buone)))
    print('per attrezzatura:', dict(collections.Counter(w['_attr'] for w in buone)))
    c = caselle(buone)
    modelli, controllo = [], []
    for (k, gg, liv), sc in c.items():
        m, giorni, med = modello_js(k, gg, liv, sc)
        modelli.append(m)
        controllo.append((m, giorni, med, sc))
        print('%-36s %3d schede · %s' % (m['id'], len(sc), ' / '.join(m['divisione'])))
    js = scrivi_js(modelli)
    if verifica:
        vecchio = io.open(OUT_JS, encoding='utf-8').read() if os.path.exists(OUT_JS) else ''
        print('VERIFICA:', 'uguale' if vecchio == js else 'DIVERSO da ' + OUT_JS)
        return tutte, buone, modelli, controllo, verifica
    io.open(OUT_JS, 'w', encoding='utf-8', newline='\n').write(js)
    print('scritto', os.path.relpath(OUT_JS, ROOT), '(%d modelli, %d caratteri)' % (len(modelli), len(js)))
    if not os.path.isdir(OUT_DOC):
        os.makedirs(OUT_DOC)
    with io.open(os.path.join(OUT_DOC, 'modelli-controllo.txt'), 'w', encoding='utf-8') as f:
        f.write('Modelli inclusi: per ogni giorno, esercizio serie x ripetizioni (schede che lo usano in quel giorno / schede)\n')
        for (m, giorni, med, sc) in controllo:
            f.write('\n== %s (%d schede; settimana di partenza: %s)\n' % (m['id'], len(sc), med['titolo']))
            for i, g in enumerate(giorni):
                f.write('  G%d %s: ' % (i + 1, g['tipo']) + '; '.join('%s %dx%s%s (%d/%d)' % (
                    r['esercizio'], r['serie'], r['rmin'] or '?', ('-%d' % r['rmax']) if r['rmax'] != r['rmin'] else '',
                    r['quante'], r['su']) for r in g['righe']) + '\n')
            f.write('  schede: ' + ' | '.join(w['id'] for w in sc) + '\n')
    with io.open(os.path.join(OUT_DOC, 'schede-lette.csv'), 'w', encoding='utf-8') as f:
        f.write('id;fonte;titolo;esperienza;tipi;attrezzatura;sedute;serie;copertura;utile\n')
        for w in tutte:
            f.write(';'.join(str(x).replace(';', ',') for x in [w['id'], w['fonte'], w['titolo'], w['esperienza'], '+'.join(w['tipi']),
                    w['_attr'], len(w['giorni']), w['serie'], w['copertura'], 'si' if w in buone else 'no']) + '\n')
    return tutte, buone, modelli, controllo, verifica


def scrivi_js(modelli):
    cat = [{'k': c[0], 'it': c[1], 'en': c[2]} for c in CATEGORIE if any(m['categoria'] == c[0] for m in modelli)]
    dati = {'categorie': cat, 'minimo': MIN_SCHEDE, 'modelli': modelli}
    return ('/* GENERATO da tools/modelli/genera-modelli.py (leggi tools/modelli/LEGGIMI.md): NON modificare a mano.\n'
            '   Modelli di programma inclusi nel TMS, costruiti dalle schede pubblicate raccolte per la ragnatela\n'
            '   (almeno %d schede per modello; nessuna scheda copiata: esercizi, serie e ripetizioni sono quelli più\n'
            '   usati nei giorni simili delle schede della casella). Niente kg: sono di ogni cliente. */\n'
            'const MODELLI_INCLUSI=%s;\n') % (MIN_SCHEDE, json.dumps(dati, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    main()
