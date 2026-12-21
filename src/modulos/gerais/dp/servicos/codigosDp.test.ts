import test from 'node:test';
import assert from 'node:assert/strict';
import { mesDoVencimento } from './codigosDp';

test('mesDoVencimento diz de que mês o encargo conta', () => {
  assert.equal(mesDoVencimento('inssDecimo', 0), 'mês da folha');
  assert.equal(mesDoVencimento('irrf', 1), 'mês seguinte ao do pagamento');
  assert.equal(mesDoVencimento('fgts', 2), '2 meses após o da folha');
});
