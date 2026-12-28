import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mesesSeguidos, somarMeses } from './recebidos';

test('meses: atravessam o ano, e o histórico não pula os vazios', () => {
  assert.deepEqual([somarMeses('2026-12', 1), somarMeses('2027-01', -1)], ['2027-01', '2026-12']);
  const meses = mesesSeguidos([{ mes: '2027-01', quantos: 1, valor: 5 }, { mes: '2026-11', quantos: 2, valor: 7 }]);
  assert.deepEqual(meses.map((m) => [m.mes, m.quantos]), [['2026-11', 2], ['2026-12', 0], ['2027-01', 1]]);
  assert.deepEqual(mesesSeguidos([]), []);
});
