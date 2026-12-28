import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { arrumarEtiquetas, centroDe, limitesDe, municipiosDaRegiao, projetar } from './mapa';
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
