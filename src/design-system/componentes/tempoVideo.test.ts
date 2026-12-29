import test from 'node:test';
import assert from 'node:assert/strict';
import { carregadoAte, proximaVelocidade, retomada, tempo } from './tempoVideo';

test('vídeo: tempo, velocidade, retomada e trecho carregado', () => {
  assert.deepEqual([0, 83.9, 3723, Infinity, NaN].map(tempo), ['0:00', '1:23', '1:02:03', '0:00', '0:00']);
  assert.deepEqual([1, 1.25, 1.5, 2].map(proximaVelocidade), [1.25, 1.5, 2, 1]);
  assert.deepEqual([retomada(2, 80), retomada(40, 80), retomada(78.5, 80)], [0, 40, 0]);
  assert.equal(carregadoAte([[0, 12], [50, 61]], 52), 61);
  assert.equal(carregadoAte([[0, 12]], 30), 30);
});
