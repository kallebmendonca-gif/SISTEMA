import assert from 'node:assert/strict';
import test from 'node:test';
import { faixaDoPrazo, organizarCasos } from './organizarInicio';

const HOJE = new Date(2026, 11, 24);
const c = (clienteNome: string, prazo: string, hora: string | null = null) => ({ clienteNome, prazo, hora });

test('Início: na frente, o prazo que ainda dá para cumprir; os outros por prazo', () => {
  const { primeiro, proximos } = organizarCasos(
    [c('ANA', '2027-01-10'), c('BIA', '2026-12-20'), c('CAIO', '2026-12-26', '14:00'), c('DAVI', '2026-12-26', '09:00')],
    HOJE,
  );
  assert.equal(primeiro?.clienteNome, 'DAVI');
  assert.deepEqual(proximos.map((x) => x.clienteNome), ['BIA', 'CAIO', 'ANA']);
});

test('Início: tudo vencido, o vencido há menos tempo; sem casos, nada', () => {
  assert.equal(organizarCasos([c('ANA', '2026-11-01'), c('BIA', '2026-12-20')], HOJE).primeiro?.clienteNome, 'BIA');
  assert.deepEqual(organizarCasos([], HOJE), { primeiro: null, proximos: [] });
});

test('Início: faixas de prazo', () => {
  assert.deepEqual(
    ['2026-12-23', '2026-12-24', '2026-12-31', '2027-01-01', '2027-01-23', '2027-01-24'].map((d) => faixaDoPrazo(d, HOJE)),
    ['vencidos', 'semana', 'semana', 'mes', 'mes', 'depois'],
  );
});
