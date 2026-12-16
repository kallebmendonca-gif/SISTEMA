import test from 'node:test';
import assert from 'node:assert/strict';
import { converterMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { limitesDoMes, opcoesMeses } from './codigosFinanceiro';

test('limitesDoMes acerta fevereiro e meses de 30 e 31 dias', () => {
  assert.deepEqual(limitesDoMes('2027-02'), { de: '2027-02-01', ate: '2027-02-28' });
  assert.deepEqual(limitesDoMes('2028-02'), { de: '2028-02-01', ate: '2028-02-29' });
  assert.deepEqual(limitesDoMes('2027-04'), { de: '2027-04-01', ate: '2027-04-30' });
});

test('opcoesMeses vai de 6 meses à frente a 12 para trás', () => {
  const o = opcoesMeses(new Date(2026, 11, 16));
  assert.equal(o.length, 19);
  assert.deepEqual([o[0].valor, o[6].valor, o.at(-1)!.valor], ['2027-06', '2026-12', '2025-12']);
});

test('converterMoedaBrl lê o campo de moeda', () => {
  assert.equal(converterMoedaBrl('R$ 1.234,56'), 1234.56);
  assert.equal(converterMoedaBrl(''), null);
});
