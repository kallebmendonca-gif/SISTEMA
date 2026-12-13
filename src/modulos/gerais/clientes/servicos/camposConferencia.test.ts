import test from 'node:test';
import assert from 'node:assert/strict';
import { camposDoItem, camposPadrao, motivoDivergencia } from './camposConferencia';
import { camposNoMotivo, proximaEtapa } from '../componentes/ConferenciaGuiada';

test('padrão dos campos pelo item', () => {
  assert.deepEqual(camposPadrao({ id: 'dados', rotulo: 'Dados pessoais conferem com o documento', documentos: ['RG'] }), [
    'nome', 'cpf', 'rg', 'nascimento', 'nomeMae', 'naturalidade',
  ]);
  assert.deepEqual(camposPadrao({ id: 'gov', rotulo: 'Conta gov.br prata ou ouro', documentos: [] }), ['govNivel', 'govSituacao']);
  assert.deepEqual(camposPadrao({ id: 'video', rotulo: 'Vídeo de aceite', documentos: ['VIDEO ACEITE'] }), []);
  // a escolha do gestor vale, mesmo vazia
  assert.deepEqual(camposDoItem({ id: 'dados', rotulo: 'Dados pessoais', documentos: [], campos: [] }), []);
});

test('motivo escrito e lido de volta', () => {
  assert.equal(motivoDivergencia(['nascimento']), 'Nascimento diverge do documento');
  const m = motivoDivergencia(['nome', 'nascimento', 'nomeMae']);
  assert.equal(m, 'Nome, Nascimento e Mãe divergem do documento');
  assert.deepEqual(camposNoMotivo(m, ['nome', 'cpf', 'nascimento', 'nomeMae']), ['nome', 'nascimento', 'nomeMae']);
  assert.deepEqual(camposNoMotivo('Foto escura', ['nome']), []);
});

test('próxima etapa: o pendente seguinte, dando a volta; sem pendente, o final', () => {
  const itens = [
    { id: 'a', situacao: 'pendente' as const },
    { id: 'b', situacao: 'aprovado' as const },
    { id: 'c', situacao: 'aprovado' as const },
  ];
  assert.equal(proximaEtapa(itens, 'b'), 'a');
  assert.equal(proximaEtapa(itens.map((i) => ({ ...i, situacao: 'aprovado' as const })), 'a'), '__final');
});
