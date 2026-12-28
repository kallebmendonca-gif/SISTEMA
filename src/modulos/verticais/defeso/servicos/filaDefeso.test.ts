import assert from 'node:assert/strict';
import test from 'node:test';
import { ordenarFilaDefeso, textoPrazo } from './codigosDefeso';
import type { SituacaoDefeso } from '../tipos';

const s = (nome: string, situacao: SituacaoDefeso, prazoNotificacao: string | null = null, requerimentoEm: string | null = null) => ({
  nome, situacao, prazoNotificacao, requerimentoEm,
});

test('fila do Defeso: prazo que vence primeiro, depois quem espera há mais tempo, concluídos no fim', () => {
  const ordem = ordenarFilaDefeso([
    s('ANA', 'deferido'),
    s('BIA', 'em_analise', null, '2026-11-10'),
    s('CAIO', 'notificado', '2027-01-20'),
    s('DAVI', 'em_analise', null, '2026-10-01'),
    s('EVA', 'notificado', '2027-01-05'),
    s('FABIO', 'em_preparacao'),
  ]).map((x) => x.nome);
  assert.deepEqual(ordem, ['EVA', 'CAIO', 'FABIO', 'DAVI', 'BIA', 'ANA']);
});

test('prazo por extenso', () => {
  assert.deepEqual([-2, 0, 1, 12].map(textoPrazo), ['Vencido há 2 dias', 'Vence hoje', 'Falta 1 dia', 'Faltam 12 dias']);
});
