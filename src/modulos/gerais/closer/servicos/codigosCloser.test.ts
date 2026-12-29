import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ProdutoCloser } from '../../../../nucleo/tipos';
import { ITEM_VAZIO, corpoProdutos, faltasProdutos, ordenarProdutos, prazoPosVenda, proximoPosVenda, subirProduto, valorDoContrato, type ItemVenda } from './codigosCloser';

test('o prazo do pós-venda conta da assinatura, em dias corridos', () => {
  assert.equal(prazoPosVenda('2026-12-10T23:30', 30), '2027-01-09');
  assert.equal(prazoPosVenda('2028-02-28T08:00', 1), '2028-02-29');
  assert.equal(prazoPosVenda('', 30), null);
});

test('o prazo fica vermelho no último quarto', () => {
  assert.equal(proximoPosVenda(30), 8);
  assert.equal(proximoPosVenda(1), 1);
});

const CATALOGO = [
  { id: 'a', nome: 'A', valor: 1000, setor: 'judicial', ativo: true },
  { id: 'b', nome: 'B', valor: 300, setor: 'judicial', ativo: true },
  { id: 'c', nome: 'C', valor: 50, setor: 'recursos', ativo: true },
] as ProdutoCloser[];
const item = (produto: string, alternativa = false, inviavel?: boolean): ItemVenda => ({
  ...ITEM_VAZIO,
  produto,
  alternativa,
  ...(inviavel === undefined ? {} : { atual: { id: `v-${produto}`, nome: produto, valor: 7, setor: 'judicial', inviavel } }),
});

test('o contrato vale o que é executado: a alternativa não soma, e assume quando o anterior não foi possível', () => {
  assert.equal(valorDoContrato([item('a'), item('b', true), item('c')], CATALOGO), 1050);
  assert.equal(valorDoContrato([item('a', false, true), item('b', true), item('c', true)], CATALOGO), 300);
});

test('trocar a ordem troca o produto, não o lugar da alternativa; o primeiro nunca é alternativa', () => {
  const trocados = subirProduto([item('a'), item('b', true)], 1);
  assert.deepEqual(trocados.map((x) => [x.produto, x.alternativa]), [['b', false], ['a', true]]);
  assert.equal(ordenarProdutos([item('b', true), item('c', true)])[0].alternativa, false);
});

test('ao corrigir, o que já está na venda vai pelo id e o repetido é apontado', () => {
  assert.deepEqual(corpoProdutos([item('a', false, false), item('b', true)], CATALOGO), [
    { id: 'v-a', produto: 'a', alternativa: false },
    { produto: 'b', alternativa: true, servico: undefined },
  ]);
  assert.deepEqual(faltasProdutos([item('a', false, false), item('a')], CATALOGO, []), { 'venda.produtos.1.produto': 'Produto repetido.' });
});
