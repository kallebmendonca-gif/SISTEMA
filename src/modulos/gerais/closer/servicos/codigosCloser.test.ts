import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prazoPosVenda, proximoPosVenda } from './codigosCloser';

test('o prazo do pós-venda conta da assinatura, em dias corridos', () => {
  assert.equal(prazoPosVenda('2026-12-10T23:30', 30), '2027-01-09');
  assert.equal(prazoPosVenda('2028-02-28T08:00', 1), '2028-02-29');
  assert.equal(prazoPosVenda('', 30), null);
});

test('o prazo fica vermelho no último quarto', () => {
  assert.equal(proximoPosVenda(30), 8);
  assert.equal(proximoPosVenda(1), 1);
});
