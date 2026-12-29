import test from 'node:test';
import assert from 'node:assert/strict';
import type { GastoMes } from '../tipos';
import { dentroDaPetala, petalasDe, somarGastos, variacao } from './gastos';

const g = (grupo: string | null, centro: string | null, atual: number, anterior = 0): GastoMes => ({ grupo, grupoRotulo: grupo ?? 'Sem categoria', centro, centroRotulo: centro ?? 'Sem centro de custo', atual, anterior });

test('gastos: os dois cortes somam o mesmo total e se abrem um no outro', () => {
  const itens = [g('pessoal', 'sede', 100, 80), g('pessoal', 'vigia', 50), g('ocupacao', 'sede', 70, 70), g('bens', 'vigia', 0, 90), g(null, null, 5)];
  assert.deepEqual(somarGastos(itens, 'grupo').map((p) => [p.id, p.atual, p.anterior]), [['pessoal', 150, 80], ['ocupacao', 70, 70], ['sem', 5, 0], ['bens', 0, 90]]);
  assert.deepEqual(somarGastos(itens, 'centro').map((p) => [p.id, p.atual]), [['sede', 170], ['vigia', 50], ['sem', 5]]);
  assert.deepEqual(dentroDaPetala(itens, 'grupo', 'pessoal').map((p) => [p.id, p.atual]), [['sede', 100], ['vigia', 50]]);
  assert.deepEqual(dentroDaPetala(itens, 'centro', 'vigia').map((p) => p.id), ['pessoal', 'bens']);
  assert.deepEqual(petalasDe([], 'grupo'), []);
});

test('gastos: além do limite, o resto fica junto e ainda se abre', () => {
  const itens = Array.from({ length: 12 }, (_, i) => g(`g${i}`, 'sede', 120 - i * 10, 10));
  const p = petalasDe(itens, 'grupo');
  assert.equal(p.length, 8);
  assert.deepEqual([p[7].id, p[7].atual, p[7].anterior], ['outros', 50 + 40 + 30 + 20 + 10, 50]);
  assert.deepEqual(dentroDaPetala(itens, 'grupo', 'outros').map((x) => x.id), ['g7', 'g8', 'g9', 'g10', 'g11']);
  assert.equal(petalasDe(itens.slice(0, 8), 'grupo')[7].id, 'g7');
  assert.deepEqual([variacao(119, 100), variacao(50, 100), variacao(10, 0)], [19, -50, null]);
});
