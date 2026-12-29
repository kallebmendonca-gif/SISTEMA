import assert from 'node:assert/strict';
import test from 'node:test';
import type { PessoaDp } from '../tipos';
import { montarMes, noRecorte, ordenarPorUrgencia, somarMeses } from './calendarioFerias';

const pessoa = (nome: string, extra: Partial<PessoaDp> = {}): PessoaDp => ({
  id: nome,
  nome,
  cargo: null,
  admissao: '2025-01-10',
  desligamento: null,
  salario: 0,
  beneficios: [],
  ferias: null,
  ausente: null,
  periodos: [],
  ocorrencias: [],
  ...extra,
});
const ferias = (inicio: string, fim: string) => [{ id: 'o', tipo: 'ferias' as const, motivo: '', inicio, fim, observacao: '', autor: null }];
const dia = (mes: string, data: string, ps: PessoaDp[]) => montarMes(mes, ps).find((d) => d.data === data)!;

test('calendário: semanas inteiras, com os dias vizinhos marcados', () => {
  const dias = montarMes('2026-12', []);
  assert.equal(dias.length % 7, 0);
  assert.equal(dias[0].data, '2026-11-29');
  assert.equal(dias.at(-1)!.data, '2027-01-02');
  assert.equal(dias.filter((d) => !d.vizinho).length, 31);
  assert.equal(montarMes('2028-02', []).filter((d) => !d.vizinho).length, 29);
});

test('calendário: férias contam o primeiro e o último dia e atravessam o mês', () => {
  const ps = [pessoa('A', { ocorrencias: ferias('2026-12-20', '2027-01-05') })];
  assert.equal(dia('2026-12', '2026-12-19', ps).fora.length, 0);
  assert.equal(dia('2026-12', '2026-12-20', ps).fora.length, 1);
  assert.equal(dia('2027-01', '2027-01-05', ps).fora.length, 1);
  assert.equal(dia('2027-01', '2027-01-06', ps).fora.length, 0);
});

test('calendário: o limite aparece no dia dele, menos para quem já gozou ou saiu', () => {
  const f = (situacao: 'a_gozar' | 'gozada') => ({ situacao, limite: '2026-12-15', dias: 30 });
  const ps = [pessoa('A', { ferias: f('a_gozar') }), pessoa('B', { ferias: f('gozada') }), pessoa('C', { ferias: f('a_gozar'), desligamento: '2026-11-01' })];
  assert.deepEqual(dia('2026-12', '2026-12-15', ps).limites.map((p) => p.nome), ['A']);
});

test('férias: recortes e ordem de urgência', () => {
  const f = (situacao: 'a_gozar' | 'vencida' | 'gozada', limite: string) => ({ situacao, limite, dias: 30 });
  const ps = [
    pessoa('Saiu', { desligamento: '2026-01-01', ferias: f('vencida', '2025-01-01') }),
    pessoa('Longe', { ferias: f('a_gozar', '2027-09-01') }),
    pessoa('Gozada', { ferias: f('gozada', '2026-01-01') }),
    pessoa('Vencida', { ferias: f('vencida', '2026-10-01') }),
    pessoa('Perto', { ferias: f('a_gozar', '2027-01-15') }),
  ];
  assert.deepEqual(ordenarPorUrgencia(ps).map((p) => p.nome), ['Vencida', 'Perto', 'Longe', 'Gozada', 'Saiu']);
  assert.equal(ps.filter((p) => noRecorte(p, 'vencida')).length, 1);
  assert.equal(ps.filter((p) => noRecorte(p, 'desligadas')).length, 1);
  assert.equal(ps.filter((p) => noRecorte(p, 'todas')).length, 5);
  assert.equal(somarMeses('2026-12', 1), '2027-01');
  assert.equal(somarMeses('2027-01', -1), '2026-12');
});
