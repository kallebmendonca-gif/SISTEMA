import assert from 'node:assert/strict';
import test from 'node:test';
import type { Unidade } from '../tipos';
import { acharRegiao, nomeCurto } from './regioesInicio';

const unidades = [
  { id: 'a', codigo: '1', nome: 'Cametá' },
  { id: 'b', codigo: '3', nome: 'Bragança' },
].map((u): Unidade => ({ ...u, escritorioId: 'e', tipo: 'Região' }));

test('acha a região pelo id, pelo código ou pelo nome', () => {
  for (const r of ['b', '3', 'Bragança']) assert.equal(acharRegiao(r, unidades)?.id, 'b');
  assert.equal(acharRegiao(null, unidades), null);
  assert.equal(acharRegiao('Vigia', unidades), null);
});

test('nome curto', () => assert.equal(nomeCurto('Santa Bárbara (Genipaúba)'), 'Santa Bárbara'));
