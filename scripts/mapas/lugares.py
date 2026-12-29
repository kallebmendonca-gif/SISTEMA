"""Junta os lugares, as ruas e os CEP de cada município a partir do CNEFE (IBGE, Censo 2022) e do OpenStreetMap.

Uso: python -I scripts/mapas/lugares.py <pasta dos zip do CNEFE> <osm.json> <public/mapas> "1501709:Bragança" ...
CNEFE: ftp.ibge.gov.br, Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio.
OSM: resposta do Overpass com os `place` de cada município, cada grupo depois da área dele.
A malha do município (setores.py) precisa já existir: dela vêm os acentos, que o CNEFE não tem.

Saída, por município:
  lugares/<nome>.json    { ibge: [[nome, x, y, endereços]], osm: [[nome, x, y]] }   x e y em milésimos de grau;
                         sem x e y quando o mesmo nome está espalhado e não há um ponto seguro
  enderecos/<nome>.json  { ceps, ruas, lugares: [[nome, [ceps], [ruas]]] }          índices, do mais usado ao menos
"""
import collections, csv, glob, io, json, math, os, re, sys, unicodedata, zipfile

PERTO = 27  # milésimos de grau: cerca de 3 km
MENOR = 3   # menos endereços que isso costuma ser erro de digitação do recenseador
TIPOS_OSM = {'hamlet', 'village', 'suburb', 'neighbourhood', 'quarter', 'locality', 'island'}
MIUDAS = {'de', 'do', 'da', 'dos', 'das', 'e'}
ROMANOS = {'i', 'ii', 'iii', 'iv', 'v', 'vi', 'br', 'pa', 'km'}


def simples(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c)).strip()


def arquivo(nome):
    return re.sub(r'[^a-z0-9]+', '-', simples(nome)).strip('-')


def titulo(t):
    p = t.lower().split()
    return ' '.join(w if i and w in MIUDAS else w.upper() if w in ROMANOS else w[:1].upper() + w[1:] for i, w in enumerate(p))


def centro(pontos):
    """a mediana e a parte dos endereços que está perto dela"""
    xs, ys = sorted(p[0] for p in pontos), sorted(p[1] for p in pontos)
    x, y = xs[len(xs) // 2], ys[len(ys) // 2]
    return x, y, sum(math.hypot(a - x, b - y) <= PERTO for a, b in pontos) / len(pontos)


def gravar(pasta, nome, dados):
    os.makedirs(pasta, exist_ok=True)
    texto = json.dumps(dados, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(pasta, arquivo(nome) + '.json'), 'w', encoding='utf8', newline='\n') as f:
        f.write(texto)
    return len(texto.encode()) // 1024


cnefe, osm, mapas = sys.argv[1:4]
quais = [q.split(':', 1) for q in sys.argv[4:]]
do_osm, areas, atual = collections.defaultdict(list), {}, None
for e in json.load(open(osm, encoding='utf8'))['elements']:
    if e['type'] == 'area':
        areas.setdefault(e['id'], e.get('tags', {}).get('name'))
        atual = areas[e['id']]
    elif e['tags'].get('name') and e['tags'].get('place') in TIPOS_OSM:
        c = e.get('center', e)
        do_osm[atual].append((e['tags']['name'].strip(), round(c['lon'] * 1000, 1), round(c['lat'] * 1000, 1)))

for codigo, municipio in quais:
    z = zipfile.ZipFile(glob.glob(os.path.join(cnefe, codigo + '_*.zip'))[0])
    linhas = csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), 'utf-8-sig', errors='replace'), delimiter=';')
    malha = json.load(open(os.path.join(mapas, 'setores', arquivo(municipio) + '.json'), encoding='utf8'))['lugares']
    acentos = {simples(n): n for n in [n for n, _, _ in do_osm[municipio]] + malha}
    pontos, ruas, ceps = collections.defaultdict(list), collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
    for l in linhas:
        lugar = ' '.join(l['DSC_LOCALIDADE'].split())
        if not lugar:
            continue
        ceps[lugar][l['CEP']] += 1
        if l['LATITUDE'] and l['LONGITUDE']:
            pontos[lugar].append((float(l['LONGITUDE']) * 1000, float(l['LATITUDE']) * 1000))
        if l['NOM_SEGLOGR'].strip() and 'SEM DENOMINACAO' not in l['NOM_SEGLOGR']:
            ruas[lugar][' '.join(' '.join(l[k] for k in ('NOM_TIPO_SEGLOGR', 'NOM_TITULO_SEGLOGR', 'NOM_SEGLOGR')).split())] += 1
    ibge, enderecos = [], []
    todas_ruas, todos_ceps = {}, {}
    for lugar in sorted(ceps, key=lambda k: (-sum(ceps[k].values()), k)):
        n = sum(ceps[lugar].values())
        if n < MENOR:
            continue
        nome = acentos.get(simples(lugar)) or titulo(lugar)
        x, y, juntos = centro(pontos[lugar]) if pontos[lugar] else (0, 0, 0)
        ibge.append([nome, round(x, 1), round(y, 1), n] if juntos >= 0.7 else [nome, None, None, n])
        enderecos.append([nome, [todos_ceps.setdefault(c, len(todos_ceps)) for c, _ in ceps[lugar].most_common() if c],
                          [todas_ruas.setdefault(r, len(todas_ruas)) for r, q in ruas[lugar].most_common() if q > 1]])
    k1 = gravar(os.path.join(mapas, 'lugares'), municipio, {'ibge': ibge, 'osm': sorted(set(do_osm[municipio]))})
    k2 = gravar(os.path.join(mapas, 'enderecos'), municipio, {'ceps': list(todos_ceps), 'ruas': list(todas_ruas), 'lugares': enderecos})
    print(municipio, '| ibge', len(ibge), 'sem ponto', sum(i[1] is None for i in ibge), '| osm', len(do_osm[municipio]), '| ruas', len(todas_ruas), 'ceps', len(todos_ceps), '|', k1, '+', k2, 'KB')
gravar(os.path.join(mapas, 'lugares'), 'indice', [m for _, m in quais])
