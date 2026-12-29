import test from 'node:test';
import assert from 'node:assert/strict';
import { circulos, itensDoLugar, noLugar, ordenar, regioesDe } from './regrasExplorador';
import type { PastaExplorador } from '../tipos';

const p = (id: string, nome: string, regiao: string, arquivos: PastaExplorador['arquivos']): PastaExplorador => ({ cliente_id: id, nome, cpf: '52998224725', regiao_id: regiao, regiao_nome: regiao, repetida: false, arquivos });
const P = [
  p('1', 'ANA', 'VIGIA', [['CNIS.pdf', 100, '2026-12-01'], ['DEFESO 2027/RG.jpg', 400, '2026-12-20'], ['DEFESO 2027/X/Y.mp4', 1000, '2026-12-10']]),
  p('2', 'BENTO', 'CAMETÁ', [['CNIS 2.pdf', 50, '2026-12-25']]),
];
const RAIZ = { regiao: '', cliente: '', subpasta: '' };
const nomes = (l: Array<{ nome: string }>) => l.map((i) => i.nome);

test('Explorador: raiz, região, pasta e subpasta', () => {
  assert.deepEqual(nomes(itensDoLugar(P, RAIZ, '', '')), ['CNIS 2.pdf', 'RG.jpg', 'Y.mp4', 'CNIS.pdf']);
  assert.deepEqual(itensDoLugar(P, { ...RAIZ, regiao: 'VIGIA' }, '', '').map((i) => [i.especie, i.nome, i.tamanho]), [['cliente', 'ANA', 1500]]);
  assert.deepEqual(itensDoLugar(P, { regiao: 'VIGIA', cliente: '1', subpasta: '' }, '', '').map((i) => [i.especie, i.id]), [['subpasta', 'DEFESO 2027'], ['arquivo', '1|CNIS.pdf']]);
  assert.deepEqual(itensDoLugar(P, { regiao: 'VIGIA', cliente: '1', subpasta: 'DEFESO 2027' }, '', '').map((i) => i.id), ['DEFESO 2027/X', '1|DEFESO 2027/RG.jpg']);
  assert.equal(noLugar(P, { regiao: 'VIGIA', cliente: '1', subpasta: 'DEFESO 2027' }).arquivos.length, 2);
  assert.deepEqual(regioesDe(P).map((r) => [r.nome, r.pastas, r.arquivos]), [['CAMETÁ', 1, 1], ['VIGIA', 1, 3]]);
});

test('Explorador: busca por cliente e arquivo, tipo e ordem', () => {
  assert.deepEqual(nomes(itensDoLugar(P, RAIZ, 'cnis', '')), ['CNIS.pdf', 'CNIS 2.pdf']);
  assert.deepEqual(nomes(itensDoLugar(P, RAIZ, 'ana', '')), ['ANA']);
  assert.deepEqual(nomes(itensDoLugar(P, { ...RAIZ, regiao: 'VIGIA' }, 'cnis', '')), ['CNIS.pdf']);
  assert.deepEqual(nomes(itensDoLugar(P, RAIZ, '', 'video')), ['Y.mp4']);
  assert.deepEqual(nomes(itensDoLugar(P, RAIZ, 'ana', 'pdf')), ['CNIS.pdf']);
  const dentro = itensDoLugar(P, { regiao: '', cliente: '1', subpasta: '' }, '', '');
  assert.deepEqual(nomes(ordenar(dentro, 'nome', false)), ['DEFESO 2027', 'CNIS.pdf']);
  const c = circulos(noLugar(P, RAIZ).arquivos);
  assert.deepEqual(c.map((x) => x.categoria), ['video', 'imagem', 'pdf']);
  assert.equal(c[0].r, 50);
  assert.deepEqual(circulos([]), []);
});
