import test from 'node:test';
import assert from 'node:assert/strict';
import { camposDoItem, camposPadrao, conferirNoTexto, motivoDivergencia, prepararTexto } from './camposConferencia';
import type { CadastroApp } from '../tipos';
import { camposNoMotivo, proximaEtapa } from '../componentes/ConferenciaGuiada';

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

test('motivo escrito e lido de volta', () => {
  assert.equal(motivoDivergencia(['nascimento']), 'Nascimento diverge do documento');
  const m = motivoDivergencia(['nome', 'nascimento', 'nomeMae']);
  assert.equal(m, 'Nome, Nascimento e Mãe divergem do documento');
  assert.deepEqual(camposNoMotivo(m, ['nome', 'cpf', 'nascimento', 'nomeMae']), ['nome', 'nascimento', 'nomeMae']);
  assert.deepEqual(camposNoMotivo('Foto escura', ['nome']), []);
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

test('conferência no texto do documento', () => {
  const cadastro = {
    nome: 'MARIA DA CONCEIÇÃO SILVA', cpf: '52998224725', rg: '1.234.567', nascimento: '1980-03-05',
    sexo: 'feminino', naturalidade: 'BELÉM/PA', nomeMae: 'ANA DA SILVA', nomePai: 'JOSÉ SOUZA',
  } as unknown as CadastroApp;
  const doc = prepararTexto(
    'REGISTRO GERAL 1234567\nNOME\nMaria da Conceicao Silva\nFILIAÇÃO\nJOSE DA SILVA\nANA DA SILVA\n' +
      'NATURALIDADE BELEM-PA\nDATA DE NASCIMENTO 05 / 03 / 1980\nSexo / Sex\nF\nCPF 529.982.247-25',
  );
  const r = (c: string) => conferirNoTexto(cadastro, c, doc);
  assert.deepEqual(
    ['nome', 'cpf', 'rg', 'nascimento', 'sexo', 'naturalidade', 'nomeMae', 'nomePai', 'telefone'].map(r),
    ['confere', 'confere', 'confere', 'confere', 'confere', 'confere', 'confere', 'ausente', null],
  );
  // nome só parecido não confere (palavra inteira)
  assert.equal(conferirNoTexto({ ...cadastro, nome: 'MARIA DA CONCEIÇÃO SILVA NETO' }, 'nome', doc), 'ausente');
  assert.equal(conferirNoTexto({ ...cadastro, nascimento: '1981-03-05' }, 'nascimento', doc), 'ausente');
  assert.equal(conferirNoTexto({ ...cadastro, nascimento: '1980-03-05' }, 'nascimento', prepararTexto('NASC 05MAR1980')), 'confere');

});

test('conferência nos modelos do Pará e na CIN (dados fictícios)', () => {
  const cadastro = {
    nome: 'ANA PAULA RIBEIRO', cpf: '52998224725', nascimento: '1995-08-15', sexo: 'feminino',
    naturalidade: 'ABAETETUBA/PA', nomeMae: 'SONIA MARIA RIBEIRO', nomePai: 'CARLOS EDUARDO RIBEIRO',
  } as unknown as CadastroApp;
  // CIN: o sexo fica ao lado do CPF e na MRZ
  const cin = prepararTexto(
    'Registro Geral - CPF / Personal Number Sexo / Sex\n52998224725 F\nNaturalidade / Place of Birth\nABAETETUBA/PA\n' +
      'Filiação / Filiation\nCARLOS EDUARDO RIBEIRO\nSONIA MARIA RIBEIRO\n9508158F3605277BRA<<<<<<<<<<<0',
  );
  const r = (c: string, d = cin) => conferirNoTexto(cadastro, c, d);
  assert.deepEqual(['sexo', 'naturalidade', 'nomePai', 'nomeMae'].map((c) => r(c)), ['confere', 'confere', 'confere', 'confere']);
  assert.equal(conferirNoTexto({ ...cadastro, sexo: 'masculino' }, 'sexo', cin), 'ausente');
  assert.equal(r('sexo', prepararTexto('Sexo / Sex\n52998224725 F')), 'confere');
  // RG do Pará: pai com " /", naturalidade "CIDADE UF" ou com a UF embaixo; o RG não tem sexo
  const rg = prepararTexto('FILIAÇÃO\nCARLOS EDUARDO RIBEIRO /\nSONIA MARIA RIBEIRO\nNATURALIDADE DATA DE NASCIMENTO\nABAETETUBA PA 15/08/1995');
  assert.deepEqual(['nomePai', 'naturalidade', 'nascimento', 'sexo'].map((c) => r(c, rg)), ['confere', 'confere', 'confere', null]);
});
