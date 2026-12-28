import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { acharLugar, aproximacao, arrumarEtiquetas, centroDe, lerLocalidade, limitesDe, linhasDeGrau, mesmoLugar, municipiosDaRegiao, nomeDeArquivo, projetar } from './mapa';
import type { Municipio } from './mapa';

const para: Municipio[] = JSON.parse(readFileSync('public/mapas/pa.json', 'utf8'));
const nomes = (r: string) => municipiosDaRegiao(r, para).map((m) => m.nome);

test('a região acende os municípios que o nome cita', () => {
  assert.deepEqual(nomes('Bragança'), ['Bragança']);
  assert.deepEqual(nomes('Algodoal / Curuçá / Marapanim'), ['Curuçá', 'Marapanim']);
  assert.deepEqual(nomes('São Miguel / Irituia / São Domingos do Capim'), ['São Miguel do Guamá', 'Irituia', 'São Domingos do Capim']);
  assert.deepEqual(nomes('Santa Bárbara (Genipaúba)'), ['Santa Bárbara do Pará']);
});

test('o que não é município do estado fica fora do mapa', () => {
  for (const r of ['CANAL DIGITAL CLOSE', 'Maranhão', 'AP - Macapá', 'São']) assert.deepEqual(nomes(r), []);
});

test('o centro cai dentro dos limites e a projeção respeita as margens', () => {
  const l = limitesDe(para)!;
  const [x, y] = projetar(l, 800, 600, [50, 40, 30, 20])(...centroDe(para));
  assert.ok(x > 20 && x < 760 && y > 50 && y < 570);
});

test('as etiquetas não se cobrem', () => {
  const e = [0, 12, 20, 40].map((x, i) => ({ id: String(i), x: 300 + x, y: 300 + i, largura: 120 }));
  const p = [...arrumarEtiquetas(e, 900).values()];
  p.forEach((a, i) => p.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.x - b.x) >= 120 || Math.abs(a.y - b.y) >= 30)));
});

test('a localidade do digital vira estado e município', () => {
  assert.deepEqual(lerLocalidade('MA - ALCÂNTARA'), { uf: 'MA', municipio: 'alcantara' });
  assert.equal(lerLocalidade('VILA SINHÁ'), null);
  const brasil = JSON.parse(readFileSync('public/mapas/brasil.json', 'utf8'));
  assert.equal(brasil.estados.length, 27);
  assert.ok(brasil.lugares.MA.some(([n]: [string]) => mesmoLugar(n, 'ALCANTARA')));
});

test('as linhas de grau são poucas', () => {
  const g = linhasDeGrau({ x0: -50000, x1: -46000, y0: -3000, y1: -500 }, 0);
  assert.equal(g.passo, 1);
  assert.deepEqual(g.longitudes, [-50, -49, -48, -47, -46]);
});

test('a localidade do cadastro acha o lugar na malha; na dúvida, nenhum', () => {
  const ler = (nome: string) => ({ nome, ...JSON.parse(readFileSync(`public/mapas/setores/${nomeDeArquivo(nome)}.json`, 'utf8')) });
  const braganca = [ler('Bragança')];
  const onde = (l: string) => acharLugar(l, braganca)?.nome ?? null;
  assert.equal(onde('TAMATATEUA'), 'Tamatateua');
  assert.equal(onde('VILA SÃO MATEUS'), 'Vila São Matheus');
  assert.equal(onde('PADRE LUIZ'), 'Padre Luís');
  assert.equal(onde('ANOIRA'), 'Comunidade Quilombola Anoira dos Gama');
  assert.equal(onde('BRAGANÇA'), 'Bragança');
  for (const l of ['ARAÇATEUA', 'ASSUREMACATA', 'PA - TRACUATEUA', 'ILHA']) assert.equal(onde(l), null, l);
  assert.equal(acharLugar('GENIPAUBA', [ler('Santa Bárbara do Pará')])?.nome, 'Jenipaúba');
  // o mesmo nome em dois municípios da região
  const dois = [braganca[0], { ...braganca[0], nome: 'Outro' }];
  assert.equal(acharLugar('TREME', dois), null);
});

test('a aproximação leva um desenho exatamente para cima do outro', () => {
  const l = { x0: -47000, x1: -46000, y0: -2000, y1: -1000 };
  const de = projetar({ x0: -50000, x1: -45000, y0: -4000, y1: 0 }, 1000, 600, [0, 0, 0, 0]);
  const para = projetar(l, 1000, 600, [50, 50, 50, 50]);
  const t = aproximacao(de, para);
  const [x, y] = de(-46500, -1300);
  const [ex, ey] = para(-46500, -1300);
  assert.ok(Math.abs(x * t.escala + t.x - ex) < 0.01 && Math.abs(y * t.escala + t.y - ey) < 0.01);
});
