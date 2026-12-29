import test from 'node:test';
import assert from 'node:assert/strict';
import type { ItemMenu, SecaoMenuConfig } from '../tipos';
import { agruparItensMenuPorSecoes } from './agruparMenu';

const ITENS_EXEMPLO: ItemMenu[] = [
  { id: 'defeso', rotulo: 'Defeso 2028', caminho: '/defeso/2028', icone: 'waves', secao: 'verticais' },
  { id: 'clientes', rotulo: 'Clientes', caminho: '/clientes', icone: 'user-check', secao: 'clientes' },
  { id: 'recursos', rotulo: 'Recursos', caminho: '/recursos', icone: 'file-check', secao: 'operacao' },
  { id: 'gestor', rotulo: 'Gestor', caminho: '/administrativo/gestor', icone: 'settings', secao: 'gestao' },
];

test('ordena grupos da sidebar conforme ordem das secoes da configuracao', () => {
  const secoes: SecaoMenuConfig[] = [
    { id: 'clientes', rotulo: 'Clientes', ordem: 1 },
    { id: 'verticais', rotulo: 'Verticais', ordem: 2 },
    { id: 'operacao', rotulo: 'Operação', ordem: 3 },
    { id: 'gestao', rotulo: 'Gestão', ordem: 4 },
  ];

  const grupos = agruparItensMenuPorSecoes(ITENS_EXEMPLO, secoes);
  assert.deepEqual(
    grupos.map((g) => g.id),
    ['clientes', 'verticais', 'operacao', 'gestao'],
  );
  assert.deepEqual(
    grupos[0].itens.map((i) => i.id),
    ['clientes'],
  );
});

test('mudar a ordem das secoes na configuracao altera a ordem dos grupos sem mexer nos itens', () => {
  const secoesInvertidas: SecaoMenuConfig[] = [
    { id: 'gestao', rotulo: 'Gestão', ordem: 1 },
    { id: 'operacao', rotulo: 'Operação', ordem: 2 },
    { id: 'clientes', rotulo: 'Clientes', ordem: 3 },
    { id: 'verticais', rotulo: 'Verticais', ordem: 4 },
  ];

  const grupos = agruparItensMenuPorSecoes(ITENS_EXEMPLO, secoesInvertidas);
  assert.deepEqual(
    grupos.map((g) => g.id),
    ['gestao', 'operacao', 'clientes', 'verticais'],
  );
});

test('itens com secao inexistente na configuracao vao para o fim sem quebrar', () => {
  const secoes: SecaoMenuConfig[] = [
    { id: 'clientes', rotulo: 'Clientes', ordem: 1 },
    { id: 'gestao', rotulo: 'Gestão', ordem: 2 },
  ];
  const itensComOrfao: ItemMenu[] = [
    ...ITENS_EXEMPLO,
    { id: 'extra', rotulo: 'Extra', caminho: '/extra', icone: 'layers', secao: 'secao-desconhecida' },
  ];

  const grupos = agruparItensMenuPorSecoes(itensComOrfao, secoes);
  assert.deepEqual(
    grupos.map((g) => g.id),
    ['clientes', 'gestao', '__outros__'],
  );
  assert.deepEqual(
    grupos[grupos.length - 1].itens.map((i) => i.id),
    ['defeso', 'recursos', 'extra'],
  );
});
