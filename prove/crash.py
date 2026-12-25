#!/usr/bin/env python3
"""Crash test dei messaggi: genera le prove, le esegue in parallelo e raggruppa gli errori.
Si lancia con prove/crash.sh, che prima compila. Vedi prove/README.md.
Uso: crash.py <parte> <programma> <cartella> [quante sequenze] [seme]
Parti: noti, casi, singoli, attributi, contenuto, sequenze, ripulite (sequenze senza le cause già note),
uguali (i messaggi giusti danno le stesse risposte con e senza il filtro)."""
import sys, os, re, json, time, random, subprocess, collections, shutil
from concurrent.futures import ThreadPoolExecutor
QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NCPU = os.cpu_count() or 2

# ---- Condizioni estreme
LUNGO = 'x' * 5000
def annida(n, dentro='1'): return '[ ' * n + dentro + ' ]' * n
VALORI = ['0', '1', '-1', '2', '-2', '3', '21', '30', '31', '128', '1000', '-1000', '0.5', '-0.5', '1000000', '-1000000', '2147483648', '9223372036854775807', '-9223372036854775808',
    '1e30', '-1e30', '1e308', 'nan', 'inf', '-inf', '1/3', '-1/3', '1/0', '0/0', '9223372036854775807/2', '1/9223372036854775807',
    'pippo', 'all', 'selection', 'note', 'chord', 'measure', 'marker', 'voice', 'slot', 'active', 'any', 'nil', 'null', '""', '"due parole"', '%s%n%s%d', '=', '= pippo * 2', '= 1/0', '"', 'èü€', 'C4', 'C####10', LUNGO,
    '[ ]', '[ [ ] ]', '[ 0 ]', '[ 1 ]', '[ -1 ]', '[ 0 0 ]', '[ 1 1 ]', '[ 3 1 ]', '[ 1 1000000 ]', '[ pippo ]', '[ [ [ 1 ] ] ]', '[ 1/0 ]', '[ nan ]', '[', ']', '[ [ 1', '] ] 1 [', annida(200), annida(200, ''),
    ' '.join(['0'] * 20), ' '.join(str(i) for i in range(2000)), '[ ' + ' '.join(['[ 1 2 ]'] * 500) + ' ]']
COPPIE = ['0', '1', '-1', '99999', '-9223372036854775808', '0.5', '1/0', 'nan', 'pippo', 'all', '[ ]', '[ [ ] ]', '[ -1 0 ]', '[ 1 2 3 ]']
BREVI = ['0', '-1', '99999', '9223372036854775807', '1e308', 'nan', '1/0', 'pippo', '""', '[ ]', '[ [ ] ]', '[ -1 0 ]', annida(60)]
ENORMI = 'nan inf 1e308 9223372036854775807'.split()

SLOT = '[ slots [ 1 [ 0. 0. 0. ] [ 0.5 90. 0.2 ] [ 1. 10. 0. ] ] [ 3 10 64 127 ] [ 5 42 ] [ 6 0.75 ] [ 7 "due parole" ] [ 10 [ a [ b 1/3 ] ] ] [ 20 [ auto mf > ] ] [ 21 su ] [ 22 staccato ] ]'
BP = '[ breakpoints [ 0. 0. 0. ] [ 0.5 -500. 0.6 ] [ 1. 200. -0.6 ] ]'
R_UNA = '[ [ 0. [ 6000. 500. 100 0 ] 0 ] 0 ]'
R_RICCO = f'[ [ 0. [ 6000. 1400. 100 {BP} {SLOT} 0 ] [ 6433.33 500. 80 0 ] 0 ] [ 500. [ 7200. 300. 1 [ name anna ] 0 ] 0 ] [ 500. [ 7300. 10. 127 0 ] 0 ] [ 2000. [ 4800. 1000. 64 {SLOT} 1 ] 2 ] 0 ] [ 0 ] [ [ 250. [ 3600. 5000. 90 0 ] 0 ] 0 ]'
R_MOLTO = ' '.join('[ ' + ' '.join(f'[ {i*100+v} [ {4800+(i*37)%2400}. 90. {1+i%127} 0 ] [ {7200+(i*11)%1200}. 300. 50 0 ] 0 ]' for i in range(120)) + ' 0 ]' for v in range(16))
S_UNA = '[ [ [ [ 4 4 ] [ ] ] [ 1/4 [ 6000. 100 ] ] [ -3/4 ] ] ]'
S_MIS = f'[ [ [ 4 4 ] [ [ 1/4 80 ] [ 1/2 120 1/4 1 ] ] ] [ 1/4 [ 6000. 100 1 {SLOT} ] ] [ 1/4 [ 6000. 100 0 {BP} ] [ 6433.33 80 ] ] [ 1/12 [ 6200. 90 ] ] [ 1/12 [ 6300. 90 ] ] [ -1/12 ] [ g [ 1/8 [ 7000. 80 ] ] ] [ 1/4 [ 7200. 80 [ name anna ] ] ] ]'
S_MIS2 = '[ [ [ [ 2 2 3 ] 8 ] [ ] ] [ 1/2 [ 6000. 100 1 ] ] [ 3/8 [ 6000. 100 ] ] ]'
S_RICCO = f'[ {S_MIS} {S_MIS2} ] [ [ [ [ 3 4 ] [ [ 1/4 90 ] ] ] [ 3/4 [ 4800. 100 ] ] ] ] [ ]'
S_MOLTO = ' '.join('[ ' + ' '.join([f'[ [ [ 5 8 ] [ ] ] [ 1/8 [ 6000. 100 ] ] [ 1/20 [ 6100. 90 ] ] [ 1/20 [ 6200. 90 ] ] [ 1/20 [ 6300. 90 ] ] [ 1/20 [ 6400. 90 ] ] [ 1/20 [ 6500. 90 ] ] [ 1/4 [ 5000. 80 ] [ 5500. 70 ] ] ]'] * 12) + ' ]' for v in range(8))
CONTROLLO = False   # più lento: qui le prove combinate si fanno a campione
def stati(k):
    una, ricco, molto = (R_UNA, R_RICCO, R_MOLTO) if k == 'roll' else (S_UNA, S_RICCO, S_MOLTO)
    segni = ['m0:addmarker 700 Foo', 'm0:addmarker 1500 [ Uno Due ]' if k == 'roll' else 'm0:addmarker [ 1 1 1/4 ] Due']
    pieno = [f'm0:{k} {ricco}'] + segni
    return {'vuoto': ['m0:clear' if k == 'roll' else f'm0:{k} [ ]'], 'una': [f'm0:{k} {una}'], 'ricco': pieno, 'selezionato': pieno + ['m0:sel all'],
        # Con dei marker, cambiare il contenuto durante "play" legge sempre memoria liberata:
        # nel controllo quell'errore, già noto, nasconderebbe tutti gli altri.
        'suona': (pieno[:1] if CONTROLLO else pieno) + ['m0:sel all', 'm0:play', 't:200'], 'bloccato': pieno + ['m0:sel all', 'm0:lock', 'm0:mute'],
        'annullato': pieno + ['m0:sel all', 'm0:cents = cents + 100', 'm0:delete', 'm0:undo'], 'molto': [f'm0:{k} {molto}', 'm0:sel all']}

# ---- Messaggi, attributi ed esempi della documentazione
def elenco(prog, k):
    t = subprocess.run((['node'] if prog.endswith('.js') else []) + [prog, 'elenco', k], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env=AMB).stdout
    m, a = t.split('\f'); g = lambda s: json.loads(s[s.index('['):])
    return [x['nome'] for x in g(m)], [x for x in g(a) if not x.get('sola_lettura')]
def esempi(k):
    f = f'{QUI}/uscita/riferimento.json'
    out = []
    for m in json.load(open(f))[k]['m']:
        if 'Examples:' not in m[3]: continue
        for x in re.findall(r'^ *• (.*?)(?: →|$)', m[3].split('Examples:', 1)[1], re.M):
            x = re.sub(r'\s+', ' ', x.replace('\t', ' ')).strip()
            if x.split(' ')[0] == m[0]: out.append(x)
    return sorted(set(out))
def pezzi(m): return re.findall(r'"[^"]*"|\[|\]|[^\s\[\]]+', m)
def pulisci(m):  # la virgola separa due messaggi: qui se ne prova uno alla volta
    return re.sub(r'\s+', ' ', m.replace(',', ' ').replace(';', ' ')).strip()

def gen_singoli(prog):
    for k in ('roll', 'score'):
        msg, _ = elenco(prog, k); es = esempi(k); ST = stati(k); casi = {s: [] for s in ST}
        corti = [f'{m} {v}'.strip() for m in msg for v in [''] + VALORI]
        doppi = [f'{m} {a} {b}' for m in msg for a in COPPIE for b in COPPIE]
        tripli = [f'{m} {a} {b} {c}' for m in msg for a in ('1', '0', '[ ]', 'pippo') for b in ('1', '-1', '[ ]') for c in ('1', '99999', '[ [ ] ]')]
        mutati = []
        for e in es:
            p = pezzi(e)
            for i in range(1, len(p)):
                mutati.append(' '.join(p[:i] + p[i+1:])); mutati += [' '.join(p[:i] + [v] + p[i+1:]) for v in BREVI]
            mutati += [' '.join(p[:i]) for i in range(1, len(p))]
        for s in ST:
            if CONTROLLO and s not in ('una', 'selezionato', 'suona'): continue
            c = list(corti) + es
            if s in ('selezionato', 'ricco'): c += mutati
            if s == 'selezionato': c += (doppi[::3] if CONTROLLO else doppi) + tripli
            if s == 'molto': c = [m for m in msg] + es
            casi[s] = [[f'm0:{pulisci(m)}'] for m in dict.fromkeys(c)]
        # gli altri ingressi ricevono i parametri separati
        for i in range(1, 6 if k == 'roll' else 7): casi['ricco'] += [[f'm{i}:{pulisci(v)}', 'm0:bang'] for v in VALORI + ['clearall', 'bang', 'dump']]
        for s in ST: yield k, s, '', ST[s], casi[s]
def gen_attributi(prog):
    for k in ('roll', 'score'):
        _, att = elenco(prog, k); ST = stati(k); v = [x for x in VALORI if x != LUNGO] + [LUNGO, '']
        for s in ('selezionato',) if CONTROLLO else ('una', 'selezionato', 'suona'):
            yield k, s, '', ST[s], [[f'a:{a["nome"]}={pulisci(x)}'] + (['m0:refresh', 'm0:undo'] if s != 'una' else []) for a in att for x in v]
def gen_contenuto(prog):
    r = random.Random(1)
    for k in ('roll', 'score'):
        ST = stati(k); casi = []
        for base in ([R_UNA, R_RICCO] if k == 'roll' else [S_UNA, S_RICCO]):
            p = pezzi(base)
            for i in range(len(p)):
                casi.append(p[:i] + p[i+1:]); casi += [p[:i] + [v] + p[i+1:] for v in BREVI + ['-1/4', '0/1', '1/7', '127/128']]
            for _ in range(1500):
                q = list(p)
                for _ in range(r.randint(2, 6)):
                    i = r.randrange(len(q)); q[i] = r.choice(BREVI)
                casi.append(q)
        casi += [[annida(n)] for n in (10, 100, 1000, 5000)]
        teste = ['clefs', 'keys', 'voicenames', 'midichannels', 'slotinfo', 'markers', 'commands', 'groups', 'numparts', 'loop', 'stafflines', 'noteheadinfo', 'articulationinfo', 'pippo']
        casi += [['[', t, v, ']', R_UNA if k == 'roll' else S_UNA] for t in teste for v in VALORI]
        for s in ('vuoto', 'suona'): yield k, s, '', ST[s], [[f'm0:{k} ' + pulisci(' '.join(c))] for c in casi]
def gen_casi(prog):
    for r in open(f'{QUI}/prove/crash-casi.txt'):
        if r.startswith('#') or not r.strip(): continue
        causa, k, s, c = r.strip().replace('LUNGO', LUNGO).split(' ', 3)
        # Uno per blocco: in WebAssembly ogni caso ha così il suo processo.
        yield k, s, '', stati(k)[s], [[p if re.match(r'([atn]|m\d):', p) else 'm0:' + p for p in c.split(' ; ')]]
def gen_noti(prog):
    for k in ('roll', 'score'):
        ST = stati(k)
        yield k, 'selezionato', '', ST['selezionato'], [['m0:cut slot 1'], ['m0:cut slot all'], ['m0:exportmidi x.mid [ voices 9 ]'], ['m0:exportmidi x.mid [ voices [ [ 1 3 ] ] ]'], ['m0:dump'], ['m0:exportmidi x.mid [ voices 1 ]']]
def gen_uguali(prog):
    for k in ('roll', 'score'):
        _, att = elenco(prog, k); es = esempi(k); ST = stati(k)
        for s in ST:
            casi = [[f'm0:{pulisci(m)}', 'm0:dump'] for m in es] + [[f'a:{a["nome"]}={pulisci(a["iniziale"])}', 'm0:dump'] for a in att if a.get('iniziale')]
            yield k, s, '', ST[s], casi
def sbilanciato(m):
    n = 0
    for x in pezzi(m):
        n += (x == '[') - (x == ']')
        if n < 0: return True
    return n != 0
# Secondo giro: senza le cause già trovate e scritte nel report, che altrimenti fermano quasi ogni sequenza.
def gia_nota(m):
    return sbilanciato(m) or m.count('"') % 2 or re.search(r'exportpwgl|exportlilypond|exportmidi|interp timesig|restore_preset|^m0:(numvoices|insertvoice|clear$|overtype|sample|appendmeasures|ceilmeasures|insertmeasures|changeslotitem)|onseteqthresh|(bg|popupmenu)slots|a:(numvoices|loop|out)=|1/0|1e308|9223372036854775807|99999|@adaptts|nan|-9223372036854775808', m)
def gen_ripulite(prog, quante, seme):
    for k, s, a, p, casi in gen_sequenze(prog, quante, seme):
        if s != 'vuoto': yield k, s, a, [x for x in p if 'marker' not in x], [[m for m in c if not gia_nota(m)] for c in casi]
def gen_sequenze(prog, quante, seme):
    r = random.Random(seme)
    for k in ('roll', 'score'):
        msg, att = elenco(prog, k); es = esempi(k); ST = stati(k); nomi = [a['nome'] for a in att]
        spesso = ['sel all', 'sel note', 'sel marker', 'sel chord 1', 'unsel all', 'clearselection', 'undo', 'undo', 'redo', 'delete', 'copy', 'cut', 'paste', 'copy slot 1', 'paste slot', 'duplicate', 'play', 'play selection', 'stop', 'pause', 'clear', 'clearall', 'insertvoice 1', 'deletevoice 1', 'numvoices 2', 'numvoices 5', 'openslotwin 1', 'dump', 'group', 'ungroup', 'lock', 'unlock', 'inhibitundo 1', 'inhibitundo 0', 'eraseslot all', 'legato', 'merge 100 100', 'split', 'glissando', 'join', 'subroll [ ] [ 0 1000 ]']
        spesso += [f'{k} {x}' for x in ((R_UNA, R_RICCO) if k == 'roll' else (S_UNA, S_RICCO))]
        def uno():
            z = r.random()
            if z < .35: return 'm0:' + pulisci(r.choice(spesso))
            if z < .72:
                p = pezzi(r.choice(es))
                if r.random() < .3 and len(p) > 1: p[r.randrange(1, len(p))] = r.choice(BREVI)
                return 'm0:' + pulisci(' '.join(p))
            if z < .82: return 'm0:' + pulisci(r.choice(msg) + ' ' + ' '.join(r.choice(COPPIE) for _ in range(r.randint(0, 3))))
            if z < .92: return f'a:{r.choice(nomi)}={pulisci(r.choice(BREVI + ["1", "2", "5", "0.5"]))}'
            return f't:{r.choice([0, 10, 100, 700, 3000])}'
        for s in ('vuoto', 'ricco', 'suona', 'annullato'): yield k, s, '', ST[s], [[uno() for _ in range(r.randint(3, 25))] for _ in range(quante // 8)]

# ---- Esecuzione
IMPRONTE = {}   # numero della prova -> che cosa ha risposto bach
AMB = dict(os.environ, ASAN_OPTIONS='detect_leaks=0:allocator_may_return_null=1:symbolize=0:detect_odr_violation=0')
WASM = False
INDIRIZZO = r'/motore/[\w-]+\(?\+(0x[0-9a-f]+)\)'
def lancia(prog, cartella, n, blocchi, secondi):
    d = f'{cartella}/lavoro-{n}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    f, e = f'{cartella}/prove-{n}.txt', f'{cartella}/esiti-{n}.txt'
    if os.path.exists(e): os.remove(e)
    def scrivi(bl):
        with open(f, 'w') as o:
            for (k, s, arg, passi, casi) in bl:
                if not casi: continue
                o.write('\t'.join(['S', f'{k}-{s}', k, arg] + passi) + '\n')
                for i, c in casi: o.write('\t'.join(['C', str(i)] + c) + '\n')
    scrivi(blocchi)
    if not WASM: subprocess.run([prog, f, e, str(secondi)], cwd=d, env=AMB, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        resto = blocchi
        while any(b[4] for b in resto):   # quando il programma cade si riparte dalla prova dopo
            motivo = ''
            try: q = subprocess.run(['node', '--stack-size=3900', prog, f, e, str(secondi)], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=120); motivo = q.stderr.decode(errors='replace')[-1500:]
            except subprocess.TimeoutExpired: motivo = 'BLOCCATO'
            righe = [r.rstrip('\n').split('\t') for r in open(e, errors='replace')]; via = [r for r in righe if r[0] == 'via']
            if not via: open(e, 'a').write('NO\tS:avvio\tuscita\t' + motivo.replace('\n', ' ')[:300] + '\n'); break
            ult = int(via[-1][1])
            if not (righe[-1][0] in ('ok', 'NO') and righe[-1][1] == via[-1][1]):
                with open(e, 'a') as o:
                    o.write(f'NO\t{ult}\tuscita\t{"BLOCCATO" if motivo == "BLOCCATO" else "CADUTO"}\n' + ''.join('| ' + x[:300] + '\n' for x in motivo.splitlines() if x.strip()))
            resto = [(k, s, a, p, [c for c in casi if c[0] > ult]) for k, s, a, p, casi in resto]; scrivi(resto)
    shutil.rmtree(d, ignore_errors=True); return e
def esegui(prog, cartella, blocchi, secondi=5, lotti=None):
    """blocchi: (tipo, stato, argomenti, passi dello stato, prove). Restituisce prove ed errori."""
    os.makedirs(cartella, exist_ok=True); tutte = {}; pezzi_ = []; n = 0; LOTTO = 150 if WASM else 400
    for k, s, a, p, casi in blocchi:
        for j in range(0, len(casi), LOTTO):
            gruppo = []
            for c in casi[j:j+LOTTO]: tutte[n] = (k, s, a, p, c); gruppo.append((n, c)); n += 1
            pezzi_.append((k, s, a, p, gruppo))
    with ThreadPoolExecutor(NCPU) as ex: es = list(ex.map(lambda x: lancia(prog, cartella, x[0], [x[1]], secondi), enumerate(pezzi_)))
    fatte, no, ultimo = 0, {}, None; altri = []
    for i, e in enumerate(es):
        if not os.path.exists(e): altri.append(('nessun esito', pezzi_[i][:2])); continue
        for r in open(e, errors='replace'):
            r = r.rstrip('\n')
            if r.startswith('ok\t'): fatte += 1; ultimo = None; q = r.split('\t'); IMPRONTE[int(q[1])] = q[2] if len(q) > 2 else ''
            elif r.startswith('NO\t'):
                _, chi, come, dove = (r.split('\t') + ['', ''])[:4]
                if chi.startswith('S:'): altri.append((chi, come, dove)); ultimo = {'reg': []}; altri.append(ultimo); continue
                fatte += 1; ultimo = no[int(chi)] = {'come': come, 'dove': dove, 'reg': []}
            elif r.startswith('| ') and ultimo: ultimo['reg'].append(r[2:])
        os.remove(e); os.remove(f'{cartella}/prove-{i}.txt')
        if os.path.exists(e + '.registro'): os.remove(e + '.registro')
    return tutte, no, fatte, altri
def simboli(prog, no, tutte):
    """Trasforma gli indirizzi dei registri in funzione, file e riga."""
    ind = set()
    for x in no.values():
        for r in x['reg']: ind.update(re.findall(INDIRIZZO, r))
    ind = sorted(ind); nomi = {}
    if ind and not WASM:
        t = subprocess.run(['llvm-symbolizer', '-e', prog, '--functions=linkage', '--demangle', '--inlining=true'], input='\n'.join(ind) + '\n', stdout=subprocess.PIPE, text=True).stdout
        for q, b in zip(ind, t.split('\n\n')):
            l = b.strip().split('\n'); nomi[q] = [(re.sub(r'\(.*$', '', l[j]), re.sub(r'^.*/(?=[^/]+/[^/]+$)', '', re.sub(r':\d+$', '', l[j+1])) if j+1 < len(l) else '?') for j in range(0, len(l), 2)]
    for i, x in no.items():
        c = tutte[i][4]; m = re.match(r'passo(\d+)', x['dove']); x['passo'] = c[int(m[1])] if m else x['dove']
        x['pila'] = []; x['errore'] = ''
        for r in x['reg']:
            m = re.search(r'ERROR: AddressSanitizer: ([\w-]+)', r)
            if m and not x['errore']: x['errore'] = m[1]
            m = re.search(r'^(?:SEGNALE (\d+))', r)
            if m and not x['errore']: x['errore'] = 'segnale ' + m[1]
            if r.startswith('MEMORIA ESAURITA'): x['errore'] = 'memoria esaurita'
            if re.match(r'(freed by|previously allocated|allocated by)', r.strip()): break
            m = re.search(INDIRIZZO, r)
            if m: x['pila'] += nomi.get(m[1], [])
        if WASM: x['errore'] = x['dove']; x['pila'] = [(m, '') for r in x['reg'] for m in re.findall(r'at (?:\S*wasm-function\[\d+\]|(\S+)) ', r) if m]
        salta = re.compile(r'^(su_segnale|__|raise|abort|sysmem_|main$|_start|passo|ponte_|fm_|consegna|std::|object_method|defer|\?\?|free|malloc|interceptor|mem(cpy|move|set)|str\w+$|bach_(freeptr|newptr|resizeptr|copyptr))')
        x['pila'] = [q for q in x['pila'] if not salta.match(q[0]) and not re.match(r'(finto-max|ponte|prove|bits)/', q[1])] or x['pila'][:3]
        # Un blocco si ferma ogni volta in un punto diverso: lo si riconosce dal messaggio in corso.
        if x['errore'] in ('segnale 14', 'BLOCCATO', 'memoria esaurita'): x['firma'] = 'BLOCCATO @ ' + re.split(r'[ =]', x['passo'])[0]; continue
        # Senza una parentesi bach riceve un llll nullo: è sempre la stessa causa.
        if sbilanciato(x['passo']) and x['errore'] in ('SEGV', 'segnale 11'): x['firma'] = 'PARENTESI @ ' + re.split(r'[ =]', x['passo'])[0]; continue
        x['firma'] = '%s @ %s' % (x['errore'] or x['dove'] or x['come'], ' < '.join(f'{a} {b.split("/")[-1].split(":")[0]}' for a, b in x['pila'][:1]) or x['dove'])
def riduci(prog, cartella, prova, firma, secondi=5):
    """Toglie passi finché resta lo stesso errore; poi prova ad accorciare i messaggi."""
    k, s, a, p, c = prova
    def quale(liste):
        t, no, _, _ = esegui(prog, cartella, [(k, s, a, p, liste)], secondi); simboli(prog, no, t)
        return [i for i in sorted(no) if no[i]['firma'] == firma]
    c = list(c); n = 2
    while len(c) > 1:
        lung = max(1, len(c) // n); cand = [c[:i] + c[i+lung:] for i in range(0, len(c), lung)]; ok = quale(cand)
        if ok: c = cand[ok[0]]; n = max(n - 1, 2)
        elif lung == 1: break
        else: n = min(len(c), n * 2)
    return (k, s, a, p, c)

def riduci_tutte(prog, cartella, tutte, no, quanti=4):
    """Le sequenze più corte di ogni gruppo, ridotte ai passi che bastano."""
    lavori = []
    for g in gruppi(tutte, no):
        ii = sorted((i for i in no if no[i]['firma'] == g['firma']), key=lambda i: len(tutte[i][4]))
        lavori += [(g['firma'], i) for i in ii[:quanti]]
    global NCPU; vecchio, NCPU = NCPU, 1   # il parallelo qui è fra una sequenza e l'altra
    with ThreadPoolExecutor(vecchio) as ex: r = list(ex.map(lambda n: (lavori[n][0], riduci(prog, f'{cartella}/riduci-{n}', tutte[lavori[n][1]], lavori[n][0])), range(len(lavori))))
    NCPU = vecchio
    for n in range(len(lavori)): shutil.rmtree(f'{cartella}/riduci-{n}', ignore_errors=True)
    return [{'firma': f, 'prova': [p[0], p[1], p[4]]} for f, p in r]

def gruppi(tutte, no):
    g = collections.defaultdict(list)
    for i, x in no.items(): g[x['firma']].append(i)
    out = []
    for f, ii in g.items():
        ii.sort(key=lambda i: (len(tutte[i][4]), sum(map(len, tutte[i][4]))))
        i = ii[0]; k, s, _, _, c = tutte[i]
        out.append({'firma': f, 'passo': no[i]['passo'], 'volte': len(ii), 'tipi': sorted({tutte[j][0] for j in ii}), 'stati': sorted({tutte[j][1] for j in ii}), 'prova': [k, s, c], 'come': no[i]['come'], 'dove': no[i]['dove'],
            'pila': no[i]['pila'][:8], 'esempi': [[tutte[j][0], tutte[j][1], tutte[j][4]] for j in ii[:12]], 'messaggi': collections.Counter(re.split(r'[ =]', tutte[j][4][0])[0] if len(tutte[j][4]) <= 3 else '(sequenza)' for j in ii).most_common(12)})
    return sorted(out, key=lambda x: -x['volte'])

if __name__ == '__main__':
    parte, prog, cartella = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]); WASM = prog.endswith('.js'); CONTROLLO = '/controllo/' in prog
    gen = {'noti': gen_noti, 'singoli': gen_singoli, 'attributi': gen_attributi, 'contenuto': gen_contenuto, 'casi': gen_casi, 'uguali': gen_uguali}
    bl = list(gen[parte](prog)) if parte in gen else list((gen_ripulite if parte == 'ripulite' else gen_sequenze)(prog, int(sys.argv[4]), int(sys.argv[5])))
    if parte == 'uguali':   # le prove che senza filtro danno errore non hanno risposte da confrontare
        t, no, _, _ = esegui(prog, f'{cartella}/uguali', bl); con = dict(IMPRONTE); IMPRONTE.clear()
        t, no2, _, _ = esegui(prog.replace('/crash', '/crash-senza-filtro'), f'{cartella}/uguali', bl); diverse = [i for i in IMPRONTE if con.get(i) != IMPRONTE[i]]
        print(f'uguali: {len(t)} prove, {len(IMPRONTE)} confrontate, {len(diverse)} diverse; con errore {len(no)} con il filtro e {len(no2)} senza')
        for i in diverse: print('  diversa:', t[i][0] + '-' + t[i][1], ' | '.join(t[i][4])[:160])
        sys.exit()
    # In WebAssembly ogni blocco costa fino a due minuti: delle parti lunghe basta una prova ogni venti.
    if WASM and parte in ('singoli', 'attributi', 'contenuto'): bl = [(k, st, a, p, c[::20]) for k, st, a, p, c in bl]
    d = f'{cartella}/{parte}'; t0 = time.time(); tutte, no, fatte, altri = esegui(prog, d, bl); simboli(prog, no, tutte); g = gruppi(tutte, no)
    corte = riduci_tutte(prog, d, tutte, no) if parte in ('sequenze', 'ripulite') else []
    json.dump({'ridotte': corte, 'prove': len(tutte), 'fatte': fatte, 'errori': len(no), 'stati_falliti': altri, 'gruppi': g}, open(f'{cartella}/{parte}.json', 'w'), indent=1, ensure_ascii=False)
    print(f'{parte}: {len(tutte)} prove, {fatte} finite, {len(no)} con errore, {len(g)} errori diversi, {time.time() - t0:.0f} s')
    if parte == 'casi':
        nomi = [r.strip() for r in open(f'{QUI}/prove/crash-casi.txt') if r.strip() and r[0] != '#']
        for i, r in enumerate(nomi): print(f"{no[i]['firma'] if i in no else 'nessun errore':60.60} {r}")
        sys.exit()
    for x in corte: print('  ridotta:', x['firma'], ' «' + ' | '.join(x['prova'][2])[:300] + '»', '-'.join(x['prova'][:2]))
    if altri: print('STATI NON PREPARATI:', str(altri)[:1500])
    for x in g: print(f"{x['volte']:6} {x['firma']}  «{' | '.join(x['prova'][2])[:140]}» {x['prova'][0]}-{x['prova'][1]}")
