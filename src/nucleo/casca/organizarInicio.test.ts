import assert from 'node:assert/strict';
import test from 'node:test';
import { faixaDoPrazo, ordenarCasos } from './organizarInicio';

const HOJE = new Date(2026, 11, 24);
const c = (clienteNome: string, prazo: string, hora: string | null = null) => ({ clienteNome, prazo, hora });

test('por prazo e, no mesmo dia, por hora; o vencido vem antes', () => {
  const casos = [c('ANA', '2027-01-10'), c('EVA', '2026-12-26'), c('CAIO', '2026-12-26', '14:00'), c('DAVI', '2026-12-26', '09:00'), c('BIA', '2026-12-20')];
  assert.deepEqual(ordenarCasos(casos).map((x) => x.clienteNome), ['BIA', 'DAVI', 'CAIO', 'EVA', 'ANA']);
  assert.deepEqual(ordenarCasos([]), []);
});

test('faixas de prazo', () => {
  assert.deepEqual(
    ['2026-12-23', '2026-12-24', '2026-12-31', '2027-01-01', '2027-01-23', '2027-01-24'].map((d) => faixaDoPrazo(d, HOJE)),
    ['vencidos', 'semana', 'semana', 'mes', 'mes', 'depois'],
  );
});
