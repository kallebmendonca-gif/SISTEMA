import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparRestricoes, paraRestricao, passosDaRestricao } from './restricoes';

const nova = (x: Record<string, unknown>) =>
  paraRestricao({ id: '1', cliente_nome: 'A', tipo: 'negativacao', situacao: 'pedida', etapa: 'a_aprovar', valor: 1, descricao: '', pedida_em: '2026-12-01', ...x });

test('restrições: o que tem de sair vem primeiro, pelo prazo; dispensada conta como encerrada', () => {
  const g = agruparRestricoes([
    nova({ id: 'pedida' }),
    nova({ id: 'sai2', etapa: 'a_retirar', retirar_ate: '2026-12-30' }),
    nova({ id: 'ativa', etapa: 'ativa' }),
    nova({ id: 'sai1', etapa: 'a_retirar', retirar_ate: '2026-12-29' }),
    nova({ id: 'paga', etapa: 'dispensada' }),
  ]);
  assert.deepEqual([g.resolver, g.ativas, g.encerradas].map((l) => l.map((r) => r.id)), [['sai1', 'sai2', 'pedida'], ['ativa'], ['paga']]);
});

test('restrições: o caminho mostra um passo por vez e para no recusado', () => {
  const estados = (x: Record<string, unknown>) => passosDaRestricao(nova(x)).map((p) => p.estado);
  assert.deepEqual(estados({}), ['feito', 'atual', 'falta', 'falta']);
  assert.deepEqual(estados({ situacao: 'aprovada', etapa: 'a_registrar', decidida_em: '2026-12-02' }), ['feito', 'feito', 'atual', 'falta']);
  assert.deepEqual(estados({ situacao: 'recusada', etapa: 'encerrada', decidida_em: '2026-12-02' }), ['feito', 'parou', 'falta', 'falta']);
  assert.deepEqual(estados({ situacao: 'ativa', etapa: 'ativa', automatica: true }), ['feito', 'feito', 'falta']);
  assert.deepEqual(estados({ situacao: 'ativa', etapa: 'a_retirar', automatica: true }), ['feito', 'feito', 'atual']);
  assert.deepEqual(estados({ etapa: 'dispensada' }), ['feito', 'falta', 'falta', 'falta']);
});
