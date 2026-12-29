import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ordenarPorVez, parteDoPrazo, prazoVencido, somarDias, vezDaSituacao } from './vezPrevidenciario';

const base = {
  nome: 'A', abertoEm: '2026-12-01T12:00:00Z', prazoRequerimento: '2026-12-02T12:00:00Z', requerimentoEm: null as string | null,
  exigenciaEm: null as string | null, exigenciaPrazo: null as string | null, concedidoEm: null as string | null, encerradoEm: null as string | null,
};

test('cada situação é a vez de alguém', () => {
  assert.deepEqual(
    (['em_preparacao', 'exigencia', 'pendente_cliente', 'em_analise', 'em_recurso', 'concedido', 'indeferido'] as const).map(vezDaSituacao),
    ['escritorio', 'escritorio', 'cliente', 'inss', 'inss', 'decididos', 'decididos'],
  );
});

test('ordem: prazo que vence antes, espera mais longa, decisão mais recente', () => {
  const itens = [
    { ...base, nome: 'indeferido', situacao: 'indeferido' as const, encerradoEm: '2026-12-10T10:00:00Z' },
    { ...base, nome: 'concedido', situacao: 'concedido' as const, concedidoEm: '2026-12-20' },
    { ...base, nome: 'análise nova', situacao: 'em_analise' as const, requerimentoEm: '2026-12-05T09:00' },
    { ...base, nome: 'análise antiga', situacao: 'em_recurso' as const, requerimentoEm: '2026-10-05T09:00' },
    { ...base, nome: 'cliente sem prazo', situacao: 'pendente_cliente' as const, exigenciaEm: '2026-11-01' },
    { ...base, nome: 'cliente com prazo', situacao: 'pendente_cliente' as const, exigenciaEm: '2026-12-01', exigenciaPrazo: '2026-12-31' },
    { ...base, nome: 'requerer', situacao: 'em_preparacao' as const, prazoRequerimento: '2026-12-30T12:00:00Z' },
    { ...base, nome: 'exigência', situacao: 'exigencia' as const, exigenciaEm: '2026-11-20', exigenciaPrazo: '2026-12-20' },
  ];
  assert.deepEqual(ordenarPorVez(itens).map((x) => x.nome), [
    'exigência', 'requerer', 'cliente com prazo', 'cliente sem prazo', 'análise antiga', 'análise nova', 'concedido', 'indeferido',
  ]);
});

test('o prazo vale até o fim do dia, e a parte vai de 0 a 1', () => {
  const b = { ...base, situacao: 'exigencia' as const, exigenciaEm: '2026-12-01', exigenciaPrazo: '2026-12-10' };
  assert.equal(prazoVencido(b, new Date('2026-12-10T18:00:00').getTime()), false);
  assert.equal(prazoVencido(b, new Date('2026-12-11T00:01:00').getTime()), true);
  assert.equal(parteDoPrazo(b, new Date('2026-12-06T00:00:00').getTime())?.toFixed(1), '0.5');
  assert.equal(parteDoPrazo(b, new Date('2027-01-01T00:00:00').getTime()), 1);
  assert.equal(parteDoPrazo({ ...base, situacao: 'em_analise', requerimentoEm: '2026-12-01T10:00' }), null);
});

test('somar dias atravessa o mês e ignora data incompleta', () => {
  assert.equal(somarDias('2026-02-01', 30), '2026-03-03');
  assert.equal(somarDias('2026-', 30), '');
});
