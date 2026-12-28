import assert from 'node:assert/strict';
import test from 'node:test';
import type { ItemMenu } from '../tipos';
import { acharFuncao, acharItem } from './funcaoAtual';

const base = { icone: 'x', secao: 'gestao' };
const ITENS: ItemMenu[] = [
  {
    ...base, id: 'financeiro', rotulo: 'Financeiro', caminho: '/financeiro',
    subitens: [
      { id: 'receber', rotulo: 'A receber', caminho: '/financeiro' },
      { id: 'pagar', rotulo: 'A pagar', caminho: '/financeiro?aba=pagar' },
      { id: 'cobranca', rotulo: 'Cobrança', caminho: '/cobranca' },
      { id: 'inadimplencia', rotulo: 'Inadimplência', caminho: '/cobranca/inadimplencia' },
      { id: 'configuracao', rotulo: 'Configuração', caminho: '/financeiro/configuracao', engrenagem: true },
    ],
  },
  {
    ...base, id: 'defeso', rotulo: 'Defeso', caminho: '/defeso',
    subitens: [
      { id: 'requerimentos', rotulo: 'Requerimentos', caminho: '/defeso', comInternas: true },
      { id: 'metas', rotulo: 'Metas', caminho: '/defeso?aba=metas', comInternas: true },
      { id: 'configuracao', rotulo: 'Configuração', caminho: '/defeso/configuracao', engrenagem: true },
    ],
  },
  {
    ...base, id: 'clientes', rotulo: 'Clientes', caminho: '/clientes',
    subitens: [
      { id: 'lista', rotulo: 'Clientes', caminho: '/clientes' },
      { id: 'validacao', rotulo: 'Validação', caminho: '/clientes?aba=validacao', fichaPor: 'cadastro' },
    ],
  },
  { ...base, id: 'previdenciario', rotulo: 'Previdenciário', caminho: '/previdenciario' },
];
const funcao = (caminho: string, busca = '') => {
  const f = acharFuncao(ITENS, caminho, busca);
  return f && [f.item.id, f.funcao.id, f.naFuncao];
};

test('a função aberta sai do caminho e da busca', () => {
  assert.deepEqual(funcao('/financeiro'), ['financeiro', 'receber', true]);
  assert.deepEqual(funcao('/financeiro', '?aba=pagar&mes=2026-12'), ['financeiro', 'pagar', true]);
  assert.deepEqual(funcao('/financeiro', '?aba=outra'), ['financeiro', 'receber', true]);
  assert.deepEqual(funcao('/financeiro/configuracao'), ['financeiro', 'configuracao', true]);
  assert.deepEqual(funcao('/cobranca/inadimplencia'), ['financeiro', 'inadimplencia', true]);
});

test('ficha dentro da função não é a página da função', () => {
  assert.deepEqual(funcao('/cobranca/clientes/1'), ['financeiro', 'cobranca', false]);
  assert.deepEqual(funcao('/clientes', '?aba=validacao'), ['clientes', 'validacao', true]);
  assert.deepEqual(funcao('/clientes', '?aba=validacao&cadastro=1'), ['clientes', 'validacao', false]);
});

test('no Defeso, o ciclo no endereço não muda a função', () => {
  assert.deepEqual(funcao('/defeso/2028'), ['defeso', 'requerimentos', true]);
  assert.deepEqual(funcao('/defeso/2028', '?aba=metas'), ['defeso', 'metas', true]);
  assert.deepEqual(funcao('/defeso/configuracao'), ['defeso', 'configuracao', true]);
});

test('módulo sem funções também fica marcado na lateral', () => {
  assert.equal(funcao('/previdenciario'), null);
  assert.equal(acharItem(ITENS, '/previdenciario/configuracao', '')?.id, 'previdenciario');
  assert.equal(acharItem(ITENS, '/cobranca/clientes/1', '')?.id, 'financeiro');
  assert.equal(acharItem(ITENS, '/', ''), null);
});
