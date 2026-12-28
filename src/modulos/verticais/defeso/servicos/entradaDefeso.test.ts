import assert from 'node:assert/strict';
import test from 'node:test';
import { mudarCiclo } from './entradaDefeso';

const entrada = { ciclo: '2027', tipoCliente: 'metade', portaria: '43', primeiroRecebimento: '2026-2027' };
const periodos = ['2025-2026', '2026-2027', '2027-2028'];

test('Defeso entrada: o 1º recebimento do ciclo acompanha a mudança do ciclo', () => {
  assert.deepEqual(mudarCiclo(entrada, '2028', periodos), { ciclo: '2028', primeiroRecebimento: '2027-2028' });
});

test('Defeso entrada: quem começou a receber antes mantém o 1º recebimento', () => {
  assert.deepEqual(mudarCiclo({ ...entrada, primeiroRecebimento: '2025-2026' }, '2028', periodos), { ciclo: '2028' });
  assert.deepEqual(mudarCiclo({ ...entrada, primeiroRecebimento: '' }, '2028', periodos), { ciclo: '2028' });
});

test('Defeso entrada: sem o período na portaria, o 1º recebimento fica como está', () => {
  assert.deepEqual(mudarCiclo(entrada, '2029', periodos), { ciclo: '2029' });
});
