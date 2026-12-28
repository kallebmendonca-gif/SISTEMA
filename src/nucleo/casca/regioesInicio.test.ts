import assert from 'node:assert/strict';
import test from 'node:test';
import type { Unidade } from '../tipos';
import { acharRegiao, filasDe, nomeCurto, totalDasFilas } from './regioesInicio';

const unidades = [
  { id: 'a', codigo: '1', nome: 'Cametá' },
  { id: 'b', codigo: '3', nome: 'Bragança' },
].map((u): Unidade => ({ ...u, escritorioId: 'e', tipo: 'Região' }));

test('acha a região pelo id, pelo código ou pelo nome', () => {
  for (const r of ['b', '3', 'Bragança']) assert.equal(acharRegiao(r, unidades), 'b');
  assert.equal(acharRegiao(null, unidades), null);
  assert.equal(acharRegiao('Vigia', unidades), null);
});

test('só entra o que é das regiões aceitas; o que não tem região não se perde sem escolha', () => {
  const modulos = [
    { moduloId: 'x', modulo: 'X', total: 5, filas: [{ rotulo: 'F', total: 3, caminho: '/', regioes: ['b', '3', null] }, { rotulo: 'Sem região', total: 2, caminho: '/' }] },
    { moduloId: 'y', modulo: 'Y', total: 1, filas: [{ rotulo: 'G', total: 1, caminho: '/', regioes: ['Cametá'] }] },
  ];
  assert.equal(totalDasFilas(filasDe(modulos, () => true, unidades)), 6);
  assert.deepEqual(filasDe(modulos, (r) => r === 'b', unidades).map((m) => [m.modulo, m.total, m.filas.length]), [['X', 2, 1]]);
  assert.equal(totalDasFilas(filasDe(modulos, (r) => r !== 'a', unidades)), 5);
});

test('nome curto', () => assert.equal(nomeCurto('Santa Bárbara (Genipaúba)'), 'Santa Bárbara'));
