import assert from 'node:assert/strict';
import test from 'node:test';
import { mascararBienio, mudarPagas, mudarPrimeiroVencimento, mudarQuantidade, PARCELA_VAZIA, somarMeses } from './parcelasServico';

test('parcelas do serviço: mês a mês, sem passar do último dia', () => {
  assert.equal(somarMeses('2025-01-31', 1), '2025-02-28');
  assert.equal(somarMeses('2025-11-10', 3), '2026-02-10');
  assert.equal(somarMeses('', 1), '');
  const l = mudarQuantidade(mudarPrimeiroVencimento([{ ...PARCELA_VAZIA, valor: '100' }], '2025-01-31'), 3);
  assert.deepEqual(l.map((p) => p.vencimento), ['2025-01-31', '2025-02-28', '2025-03-31']);
  assert.deepEqual(l.map((p) => p.valor), ['100', '100', '100']);
});

test('parcelas do serviço: as pagas acompanham o vencimento e a mudança de quantidade não perde o que foi digitado', () => {
  const l = mudarPagas(mudarQuantidade(mudarPrimeiroVencimento([PARCELA_VAZIA], '2025-01-10'), 3), 2);
  assert.deepEqual(l.map((p) => p.pagoEm), ['2025-01-10', '2025-02-10', '']);
  assert.deepEqual(mudarPrimeiroVencimento(l, '2025-03-05').map((p) => p.pagoEm), ['2025-03-05', '2025-04-05', '']);
  const digitada = l.map((p, i) => (i === 0 ? { ...p, pagoEm: '2025-01-20' } : p));
  assert.equal(mudarQuantidade(digitada, 5)[0].pagoEm, '2025-01-20');
  assert.equal(mudarQuantidade(digitada, 1).length, 1);
});

test('biênio só com os números', () => {
  assert.equal(mascararBienio('20242025'), '2024-2025');
  assert.equal(mascararBienio('2024'), '2024');
});
