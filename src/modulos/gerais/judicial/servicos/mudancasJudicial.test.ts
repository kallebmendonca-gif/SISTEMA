import assert from 'node:assert/strict';
import test from 'node:test';
import type { NotificacaoUrgente } from '../tipos';
import { agruparMudancas, mesesDasMudancas, noMes, tituloSemTipo } from './mudancasJudicial';

const n = (processoId: string, data: string, tipo: NotificacaoUrgente['tipo'] = 'movimentacao'): NotificacaoUrgente => ({
  id: `${processoId}${data}`, processoId, data, tipo, titulo: 'Conclusão', numero: null, clienteNome: processoId, advogadoId: null, advogadoNome: null, tipoAcaoRotulo: '', faseRotulo: '',
});

test('agrupa por processo: intimação na frente, depois o que se moveu por último', () => {
  const r = agruparMudancas([n('A', '2026-11-01'), n('B', '2026-12-01'), n('A', '2026-11-20'), n('C', '2026-01-05', 'intimacao')]);
  assert.deepEqual(r.map((x) => x.processoId), ['C', 'B', 'A']);
  assert.deepEqual(r[2].novas.map((x) => x.data), ['2026-11-20', '2026-11-01']);
  assert.equal(r[0].intimacoes, 1);
});

test('um ponto por mês, com os vazios, e o antigo somado no primeiro', () => {
  const lista = [n('A', '2024-01-01'), n('A', '2025-12-31'), n('A', '2026-11-20')];
  const meses = mesesDasMudancas(lista, '2026-12-28');
  assert.equal(meses.length, 13);
  assert.deepEqual([meses[0].mes, meses[0].total, meses[0].eAntes], ['2025-12', 2, true]);
  assert.equal(meses.reduce((s, m) => s + m.total, 0), lista.length);
  assert.ok(noMes('2024-01-01', meses[0]) && !noMes('2024-01-01', meses[1]));
  assert.equal(mesesDasMudancas([n('A', '2026-12-01')], '2026-12-28').length, 6);
  assert.deepEqual(mesesDasMudancas([], '2026-12-28'), []);
});

test('o tipo não se repete no título', () => {
  assert.equal(tituloSemTipo({ tipo: 'intimacao', titulo: 'Intimação · Sentença' }), 'Sentença');
  assert.equal(tituloSemTipo({ tipo: 'movimentacao', titulo: 'Conclusão' }), 'Conclusão');
});
