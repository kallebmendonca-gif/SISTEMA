import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deferidosPorSemana } from './resumoDefeso';

test('deferidos por semana: soma acumulada, sem pular semana vazia, e quem não tem data conta desde o início', () => {
  const s = (deferidoEm: string | null, situacao: 'deferido' | 'notificado' = 'deferido') => ({ situacao, deferidoEm });
  assert.deepEqual(deferidosPorSemana([s('2026-12-20'), s('2026-12-02'), s('2026-12-04'), s(null), s('2026-12-01', 'notificado')]), [
    { semana: '2026-11-30', total: 3 },
    { semana: '2026-12-07', total: 3 },
    { semana: '2026-12-14', total: 4 },
  ]);
  assert.deepEqual(deferidosPorSemana([s(null)]), []);
});
