import assert from 'node:assert/strict';
import test from 'node:test';
import { contaDaPessoa, listarPessoas } from './pessoasDoMes';
import type { Fechamento, Ganhos, ItemFechamento } from './servicoComissoesApi';

const item = (pessoaId: string, pagar: number, total = pagar): ItemFechamento => ({
  pessoaId, nome: pessoaId.toUpperCase(), cargo: 'CLOSER', comissoes: pagar, descontos: 0, faixas: 0, saldoAnterior: 0, total, pagar, abaixo: false, lancamentos: 1,
});
const fechamento: Fechamento = {
  mes: '2026-11', periodo: { inicio: '2026-11-01', fim: '2026-11-30' }, situacao: 'pode_fechar', pagamentoEm: '2026-12-10', autorizacao: null, total: 300,
  itens: [item('a', 100), item('b', 200), item('c', 0, -50)],
};
const ganhos: Ganhos = {
  pessoa: { id: 'a', nome: 'A', cargo: 'CLOSER' }, pessoas: [{ id: 'a', nome: 'A' }, { id: 'd', nome: 'D' }], mes: '2026-11', pagamentoEm: '2026-12-10', autorizado: false,
  totais: { comissoes: 100, descontos: -10, faixas: 0, saldoAnterior: 0, receber: 90, aguardando: 40, aguardandoQtd: 1 }, faixa: null, lancamentos: [],
};

test('quem recebe mais vem antes; quem não está no fechamento aparece zerado e o saldo negativo fica à vista', () => {
  assert.deepEqual(listarPessoas(fechamento, ganhos, 'x').map((p) => [p.id, p.valor]), [['b', 200], ['a', 100], ['d', 0], ['c', -50]]);
});

test('quem não vê o fechamento não recebe valores na lista; quem só vê o próprio encontra só ele', () => {
  assert.deepEqual(listarPessoas(null, ganhos, 'x').map((p) => p.valor), [null, null]);
  const soEu = { ...ganhos, pessoas: [], faixa: { base: 'produtos_proprios' as const, meta: 1, realizado: 0, faixas: [], soComFaixa: false, abaixo: false } };
  assert.deepEqual(listarPessoas(null, soEu, 'a').map((p) => p.id), ['a']);
  assert.deepEqual(listarPessoas(null, { ...ganhos, pessoas: [] }, 'a'), []);
});

test('a conta vem dos ganhos da pessoa; de outra pessoa ou de outro mês, do fechamento', () => {
  assert.equal(contaDaPessoa('a', '2026-11', ganhos, fechamento)?.receber, 90);
  assert.equal(contaDaPessoa('b', '2026-11', ganhos, fechamento)?.receber, 200);
  assert.equal(contaDaPessoa('b', '2026-11', ganhos, fechamento)?.detalhe, null);
  assert.equal(contaDaPessoa('a', '2026-12', ganhos, fechamento), null);
});
