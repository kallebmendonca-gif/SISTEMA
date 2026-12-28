"""Recorta da malha do IBGE os setores censitários dos municípios das bases.

Uso: python -I scripts/mapas/setores.py <UF_setores_CD2022.zip> <pasta de saída> "Bragança" "Cametá" ...
A malha: geoftp.ibge.gov.br, malhas de setores censitários, censo 2022, setores/shp/UF.
Cada município vira um arquivo: { lugares: [nome], setores: [{ u: urbano, l: [lugares], aneis }] }.
Cada anel guarda o primeiro ponto e, dali em diante, só a diferença para o ponto anterior, em quartos de milésimo de grau.
"""
import json, os, re, struct, sys, unicodedata, zipfile

PASSO = 0.25  # milésimos de grau: cerca de 28 m
NOMES = ('NM_AGLOM', 'NM_FCU', 'NM_NU', 'NM_BAIRRO', 'NM_DIST')


def arquivo(nome):
    t = ''.join(c for c in unicodedata.normalize('NFD', nome.lower()) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def registros(b):
    n, h, r = struct.unpack('<IHH', b[4:12])
    campos, p = [], 32
    while b[p] != 13:
        campos.append((b[p:p + 11].split(b'\0')[0].decode(), b[p + 16]))
        p += 32
    for i in range(n):
        o, d = h + i * r + 1, {}
        for nome, t in campos:
            d[nome] = b[o:o + t].decode('utf8').strip()
            o += t
        yield d


def aneis(shp, desloc):
    o = desloc + 8
    if struct.unpack_from('<i', shp, o)[0] == 0:
        return []
    partes, pontos = struct.unpack_from('<2i', shp, o + 36)
    inicio = list(struct.unpack_from(f'<{partes}i', shp, o + 44)) + [pontos]
    xy = struct.unpack_from(f'<{pontos * 2}d', shp, o + 44 + partes * 4)
    saida = []
    for a, z in zip(inicio, inicio[1:]):
        anel, ultimo = [], None
        for i in range(a, z):
            p = tuple(round(v * 1000 / PASSO) for v in xy[i * 2:i * 2 + 2])
            if p != ultimo:
                anel += [v - u for v, u in zip(p, ultimo or (0, 0))]
                ultimo = p
        if len(anel) >= 8:
            saida.append(anel)
    return saida


malha, pasta, quais = zipfile.ZipFile(sys.argv[1]), sys.argv[2], set(sys.argv[3:])
nome = next(n[:-4] for n in malha.namelist() if n.endswith('.shp'))
shp, shx = malha.read(nome + '.shp'), malha.read(nome + '.shx')
saida = {q: {'lugares': [], 'setores': []} for q in quais}
for i, d in enumerate(registros(malha.read(nome + '.dbf'))):
    m = saida.get(d['NM_MUN'])
    if m is None:
        continue
    forma = aneis(shp, struct.unpack_from('>i', shx, 100 + i * 8)[0] * 2)
    if not forma:
        continue
    lugares = []
    for k in NOMES:
        # o distrito da sede tem o nome do município: vale só para a parte urbana
        if d[k] and not (k == 'NM_DIST' and d[k] == d['NM_MUN'] and (d['SITUACAO'] != 'Urbana' or lugares and d['NM_NU'])):
            if d[k] not in m['lugares']:
                m['lugares'].append(d[k])
            lugares.append(m['lugares'].index(d[k]))
    m['setores'].append({'u': int(d['SITUACAO'] == 'Urbana'), 'l': lugares, 'aneis': forma})
for q, m in saida.items():
    texto = json.dumps(m, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(pasta, arquivo(q) + '.json'), 'w', encoding='utf8', newline='\n') as f:
        f.write(texto)
    print(arquivo(q), len(m['setores']), 'setores', len(m['lugares']), 'lugares', len(texto) // 1024, 'KB')
