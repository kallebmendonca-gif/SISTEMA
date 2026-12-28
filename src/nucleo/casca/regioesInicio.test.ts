import assert from 'node:assert/strict';
import test from 'node:test';
import type { Unidade } from '../tipos';
import { acharRegiao, filasDaRegiao, metaDaRegiao, nomeCurto, totalDasFilas } from './regioesInicio';

const unidades = [
  { id: 'a', codigo: '1', nome: 'Cametá' },
  { id: 'b', codigo: '3', nome: 'Bragança' },
].map((u): Unidade => ({ ...u, escritorioId: 'e', tipo: 'Região' }));

test('acha a região pelo id, pelo código ou pelo nome', () => {
  for (const r of ['b', '3', 'Bragança']) assert.equal(acharRegiao(r, unidades), 'b');
  assert.equal(acharRegiao(null, unidades), null);
  assert.equal(acharRegiao('Vigia', unidades), null);
});

test('na região escolhida só entra o que é dela; sem escolha, tudo', () => {
  const modulos = [
    { moduloId: 'x', modulo: 'X', total: 5, filas: [{ rotulo: 'F', total: 3, caminho: '/', regioes: ['b', '3', null] }, { rotulo: 'Sem região', total: 2, caminho: '/' }] },
    { moduloId: 'y', modulo: 'Y', total: 1, filas: [{ rotulo: 'G', total: 1, caminho: '/', regioes: ['Cametá'] }] },
  ];
  assert.equal(totalDasFilas(filasDaRegiao(modulos, null, unidades)), 6);
  const daB = filasDaRegiao(modulos, 'b', unidades);
  assert.deepEqual(daB.map((m) => [m.modulo, m.total, m.filas.length]), [['X', 2, 1]]);
});

test('meta e nome curto', () => {
  const metas = { caminho: '/', regioes: [{ regiao: 'b', feito: 2, meta: 10 }] };
  assert.equal(metaDaRegiao(metas, 'b', unidades)?.meta, 10);
  assert.equal(metaDaRegiao(metas, 'a', unidades), null);
  assert.equal(nomeCurto('Santa Bárbara (Genipaúba)'), 'Santa Bárbara');
});
