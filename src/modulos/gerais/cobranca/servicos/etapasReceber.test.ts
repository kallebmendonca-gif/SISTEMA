import test from 'node:test';
import assert from 'node:assert/strict';
import { cartoesReceber, etapaDaSituacao, type ResumoReceber } from './etapasReceber';

const boleto = (quantos: number, valor: number) => ({ quantos, valor });
const RESUMO: ResumoReceber = {
  lista: { contagem: { atrasada: 6, a_vencer: 54, em_dia: 10 }, indicadores: { atrasados: 6, aReceber: 1000.1, encargos: 0, aVencer: 62 }, modulos: [], ciclos: [] },
  boletos: { a_gerar: boleto(129, 500), em_aberto: boleto(62, 900), vencido: boleto(9, 100), pago: boleto(37, 50), cancelado: boleto(1, 1) },
  lembretes: 0,
  vencido: 100,
  outras: null,
  restricoes: null,
};

test('receber: o que falta resolver vem primeiro; etapa de trabalho vazia não ocupa a linha, a aberta sim', () => {
  assert.deepEqual(cartoesReceber(RESUMO, 'atrasada', true).map((c) => c.id), ['atrasada', 'sem_boleto', 'a_vencer', 'boletos', 'outras', 'todos']);
  assert.ok(cartoesReceber(RESUMO, 'lembretes', true).some((c) => c.id === 'lembretes'));
  assert.equal(cartoesReceber(RESUMO, 'atrasada', false).some((c) => c.id === 'outras'), false);
});

test('receber: quantos e quanto de cada cartão', () => {
  const de = Object.fromEntries(cartoesReceber(RESUMO, 'atrasada', true).map((c) => [c.id, [c.quantos, c.valor]]));
  assert.deepEqual(de.atrasada, [6, 100]);
  assert.deepEqual(de.a_vencer, [54, 900.1]);
  assert.deepEqual(de.sem_boleto, [129, 500]);
  assert.deepEqual(de.boletos, [109, null]);
  // o vermelho da negativação é só para a que tem de sair
  const comRestricao = (retirar: number) => cartoesReceber({ ...RESUMO, restricoes: { quantas: 2, valor: 30, retirar } }, 'atrasada', true).find((c) => c.id === 'restricoes');
  assert.deepEqual([comRestricao(0)?.valor, comRestricao(0)?.alerta, comRestricao(1)?.alerta], [30, false, true]);
  // o "a confirmar" não soma: a pessoa já está em outra situação
  const comConfirmar = { ...RESUMO, lista: { ...RESUMO.lista!, contagem: { ...RESUMO.lista!.contagem, a_confirmar: 5 } } };
  assert.equal(cartoesReceber(comConfirmar, 'todos', true).find((c) => c.id === 'todos')?.quantos, 70);
  // com filtro, a inadimplência não vem e o valor some em vez de sair errado
  assert.equal(cartoesReceber({ ...RESUMO, vencido: null }, 'atrasada', true).find((c) => c.id === 'a_vencer')?.valor, null);
});

test('receber: a situação pedida pelo Início abre a etapa dela ou filtra Todos', () => {
  assert.deepEqual(etapaDaSituacao('atrasada'), { etapa: 'atrasada', situacao: '' });
  assert.deepEqual(etapaDaSituacao('aguardando'), { etapa: 'todos', situacao: 'aguardando' });
  assert.deepEqual(etapaDaSituacao(''), { etapa: 'todos', situacao: '' });
});
