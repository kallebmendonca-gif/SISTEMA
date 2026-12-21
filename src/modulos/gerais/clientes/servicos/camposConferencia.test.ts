import test from 'node:test';
import assert from 'node:assert/strict';
import { camposDoItem, camposPadrao } from './camposConferencia';
import { proximaEtapa } from '../componentes/ConferenciaGuiada';

test('padrão dos campos pelo item', () => {
  assert.deepEqual(camposPadrao({ id: 'dados', rotulo: 'Dados pessoais conferem com o documento', documentos: ['RG'] }), [
    'nome', 'cpf', 'rg', 'nascimento', 'nomeMae', 'naturalidade',
  ]);
  assert.deepEqual(camposPadrao({ id: 'gov', rotulo: 'Conta gov.br prata ou ouro', documentos: [] }), ['govNivel', 'govSenha']);
  assert.deepEqual(camposPadrao({ id: 'nivel', rotulo: 'Nível da conta', documentos: [] }), ['govNivel', 'govSenha']);
  assert.deepEqual(camposPadrao({ id: 'video', rotulo: 'Vídeo de aceite', documentos: ['VIDEO ACEITE'] }), []);
  // a escolha do gestor vale, mesmo vazia
  assert.deepEqual(camposDoItem({ id: 'dados', rotulo: 'Dados pessoais', documentos: [], campos: [] }), []);
});

test('próxima etapa: o pendente seguinte, dando a volta; sem pendente, o final', () => {
  const itens = [
    { id: 'a', rotulo: 'A', documentos: ['RG'], situacao: 'pendente' as const },
    { id: 'b', rotulo: 'B', documentos: ['RG'], situacao: 'aprovado' as const },
    { id: 'c', rotulo: 'C', documentos: ['RG'], situacao: 'aprovado' as const },
  ];
  assert.equal(proximaEtapa(itens, 'b'), 'a');
  assert.equal(proximaEtapa(itens.map((i) => ({ ...i, situacao: 'aprovado' as const })), 'a'), '__final');
});

test('próxima etapa segue a trilha: o que é decidido no Cadastro fica por último, as consultas não são puladas', () => {
  const item = (id: string, documentos: string[], campos?: string[]) => ({ id, rotulo: id, documentos, campos, situacao: 'pendente' as const });
  const itens = [
    item('foto', ['FOTO 3X4']),
    item('dados', [], ['nome', 'nascimento']),
    item('sigess', []),
    item('cnis', []),
  ];
  assert.equal(proximaEtapa(itens, 'foto'), 'sigess');
  assert.equal(proximaEtapa(itens, 'sigess'), 'cnis');
  assert.equal(proximaEtapa(itens, 'cnis'), 'dados');
});
