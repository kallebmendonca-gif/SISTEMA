import test from 'node:test';
import assert from 'node:assert/strict';
import { converterMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import type { ConfiguracaoFinanceiro } from '../tipos';
import { limitesDoMes, ondeDoLancamento, opcoesCategorias, opcoesMeses } from './codigosFinanceiro';

test('limitesDoMes acerta fevereiro e meses de 30 e 31 dias', () => {
  assert.deepEqual(limitesDoMes('2027-02'), { de: '2027-02-01', ate: '2027-02-28' });
  assert.deepEqual(limitesDoMes('2028-02'), { de: '2028-02-01', ate: '2028-02-29' });
  assert.deepEqual(limitesDoMes('2027-04'), { de: '2027-04-01', ate: '2027-04-30' });
});

test('opcoesMeses vai de 6 meses à frente a 12 para trás', () => {
  const o = opcoesMeses(new Date(2026, 11, 16));
  assert.equal(o.length, 19);
  assert.deepEqual([o[0].valor, o[6].valor, o.at(-1)!.valor], ['2027-06', '2026-12', '2025-12']);
});

test('converterMoedaBrl lê o campo de moeda', () => {
  assert.equal(converterMoedaBrl('R$ 1.234,56'), 1234.56);
  assert.equal(converterMoedaBrl(''), null);
});

test('ondeDoLancamento: gasto pelo centro de custo, receita pela região', () => {
  const base = { centroRotulo: null, regiaoNome: 'Vigia', rateado: false };
  assert.equal(ondeDoLancamento({ ...base, tipo: 'receita' }), 'Vigia');
  assert.equal(ondeDoLancamento({ ...base, tipo: 'despesa' }), 'Sem centro de custo');
  assert.equal(ondeDoLancamento({ ...base, tipo: 'despesa', centroRotulo: 'Sede' }), 'Sede');
  assert.equal(ondeDoLancamento({ ...base, tipo: 'despesa', rateado: true }), 'Rateado');
});

test('opcoesCategorias traz as ativas do tipo, por grupo, e a já escolhida', () => {
  const conta = (id: string, codigo: string, tipo: string, ativo = true) => ({ id, chave: id, codigo, rotulo: id, classe: 'k', tipo, ativo });
  const cfg = {
    classes: [{ chave: 'k', codigo: '8', rotulo: 'Ocupação', ativo: true }],
    categorias: [conta('Aluguel', '8.1', 'despesa'), conta('Energia', '8.2', 'despesa', false), conta('Outra', '1.1', 'receita')],
  } as unknown as ConfiguracaoFinanceiro;
  assert.deepEqual(opcoesCategorias(cfg, 'despesa'), [{ valor: 'Aluguel', rotulo: '8.1 Aluguel', grupo: '8 Ocupação' }]);
  assert.equal(opcoesCategorias(cfg, 'despesa', 'Energia').length, 2);
});
