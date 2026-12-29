import test from 'node:test';
import assert from 'node:assert/strict';
import { colunasVencimento, combina, diasDesde, folhas, nomeItem, pendente, tipoArquivo } from './regrasGed';
import type { TipoComId, VencimentoGed } from '../tipos';

const T: TipoComId[] = [['rg', 'RG'], ['cin', 'CIN'], ['cnh', 'CNH'], ['cnis', 'CNIS']].map(([id, rotulo]) => ({ id, rotulo, ativo: true }));

test('GED: as folhas mostram o que tem, o que falta e o que venceu', () => {
  const itens = [['rg', 'cin', 'cnh'], ['cnis'], ['cin']];
  assert.equal(nomeItem(itens[0], T), 'RG, CIN OU CNH');
  assert.deepEqual(folhas(itens, [{ documentos: ['cnis'], motivo: 'ausente' }, { documentos: ['cin'], motivo: 'vencido' }], T).map((f) => f.estado), ['tem', 'ausente', 'vencido']);
  assert.deepEqual(folhas(itens, null, T).map((f) => f.estado), ['desconhecido', 'desconhecido', 'desconhecido']);
  assert.deepEqual((['completa', 'sem_exigencia', 'sem_pasta', 'repetida', 'incompleta'] as const).map((pasta) => pendente({ pasta })), [false, false, true, true, true]);
});

test('GED: vencimentos por mês, virando o ano', () => {
  const v = (vence_em: string, vencido = false) => ({ nome: 'ANA', vence_em, vencido }) as VencimentoGed;
  const c = colunasVencimento([v('2027-06-01'), v('2026-12-31'), v('2026-12-01', true), v('2027-01-05'), v('2026-12-29')], '2026-12-29');
  assert.deepEqual(c.map((x) => [x.rotulo, x.itens.map((i) => i.vence_em)]), [
    ['Vencidos', ['2026-12-01']], ['Dezembro', ['2026-12-29', '2026-12-31']], ['Janeiro', ['2027-01-05']], ['Fevereiro', []], ['Março', []], ['Depois', ['2027-06-01']],
  ]);
});

test('GED: dias pelo horário de Brasília, busca por nome ou CPF e tipo do arquivo', () => {
  assert.equal(diasDesde('2026-12-29T01:00:00Z', '2026-12-29'), 1);
  assert.equal(diasDesde('2026-12-29T04:00:00Z', '2026-12-29'), 0);
  const p = { nome: 'JOSÉ DE SOUZA', cpf: '52998224725' };
  assert.deepEqual(['jose', '529.982', 'de souza', 'maria', '52', ''].map((b) => combina(p, b)), [true, true, true, false, false, true]);
  assert.deepEqual([tipoArquivo('A/B.PDF'), tipoArquivo('x')], ['application/pdf', 'application/octet-stream']);
});
