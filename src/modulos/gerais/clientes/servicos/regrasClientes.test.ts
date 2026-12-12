import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatarDataHoraBr,
  formatarEventoHistorico,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloNivelGov,
  rotuloSexo,
  rotuloSituacaoGov,
} from './codigosClientes';
import {
  diferencasCadastroParaAtualizacao,
  formatarCep,
  formatarCpf,
  formatarTamanhoArquivo,
  formatarTelefone,
  validarCpf,
} from './regrasClientes';

test('validarCpf aceita CPFs validos e rejeita invalidos ou repetidos', () => {
  assert.equal(validarCpf('390.533.447-05'), true);
  assert.equal(validarCpf('529.982.247-25'), true);
  assert.equal(validarCpf('111.111.111-11'), false);
  assert.equal(validarCpf('390.533.447-06'), false);
  assert.equal(validarCpf('12345'), false);
});

test('formatadores aplicam mascaras corretas de CPF, telefone, CEP e tamanho', () => {
  assert.equal(formatarCpf('52998224725'), '529.982.247-25');
  assert.equal(formatarTelefone('91987654321'), '(91) 98765-4321');
  assert.equal(formatarCep('68780000'), '68780-000');
  assert.equal(formatarTamanhoArquivo(512), '512 B');
  assert.equal(formatarTamanhoArquivo(245 * 1024), '245 KB');
  assert.equal(formatarTamanhoArquivo(1_572_864), '1,5 MB');
  assert.equal(formatarTamanhoArquivo(undefined), '');
});

test('codigosClientes traduz todos os codigos da API para rotulos em portugues', () => {
  assert.equal(rotuloSexo('feminino'), 'Feminino');
  assert.equal(rotuloEstadoCivil('uniao_estavel'), 'União estável');
  assert.equal(
    rotuloEscolaridade('fund1_incompleto'),
    'Fundamental I incompleto (1º ao 5º ano)',
  );
  assert.equal(
    rotuloEscolaridade('fund2_incompleto'),
    'Fundamental II incompleto (6º ao 9º ano)',
  );
  assert.equal(rotuloNivelGov('nao_identificado'), 'Não identificado');
  assert.equal(rotuloSituacaoGov('aguardando'), 'Aguardando validação');
  assert.equal(rotuloSituacaoGov('2fa_ativo'), 'Verificação em 2 etapas ativa');
});

test('formatarEventoHistorico formata criar, editar com diff mascarado, senha_gov sem vazar valor e cadastro_app', () => {
  const criadoApp = formatarEventoHistorico(
    'cli-1',
    {
      acao: 'criar',
      dados: { origem: 'app' },
      em: '2026-06-01T14:30:00Z',
      autor: 'Ana',
    },
    0,
  );
  assert.equal(criadoApp.titulo, 'Cadastro criado pela aprovação do APP');

  const editado = formatarEventoHistorico(
    'cli-1',
    {
      acao: 'editar',
      dados: {
        telefone: { de: null, para: '91999990000' },
        regiao_id: { de: 'r1', para: 'r2' },
        localidade_id: { de: 'l1', para: 'l2' },
        senha_gov: { de: 'segredo-antigo', para: 'segredo-novo' },
      },
      em: '2026-06-02T15:00:00Z',
      autor: 'Carlos',
    },
    1,
  );
  assert.equal(editado.titulo, 'Dados alterados');
  assert.ok(editado.detalhe?.includes('Telefone: — → (91) 99999-0000'));
  assert.ok(editado.detalhe?.includes('Região: alterada'));
  assert.ok(editado.detalhe?.includes('Localidade: alterada'));
  assert.ok(editado.detalhe?.includes('Senha Gov: trocada'));
  assert.equal(editado.detalhe?.includes('segredo-novo'), false);

  const devolvido = formatarEventoHistorico(
    'cli-1',
    {
      acao: 'devolver',
      entidade: 'cadastro_app',
      dados: { texto: 'RG ilegível' },
      em: '2026-06-03T10:00:00Z',
      autor: 'Bia',
    },
    2,
  );
  assert.equal(devolvido.titulo, 'Cadastro do APP devolvido');
  assert.equal(devolvido.detalhe, 'RG ilegível');

  const dataHora = formatarDataHoraBr('2026-05-31');
  assert.equal(dataHora, '31/05/2026');
});

test('diferencasCadastroParaAtualizacao lista apenas campos alterados', () => {
  const difs = diferencasCadastroParaAtualizacao(
    {
      nome: 'MARIA SILVA',
      telefone: '(92) 99100-1000',
      regiaoId: 'regiao-8',
      rg: '123456',
    },
    {
      nome: 'MARIA SILVA',
      telefone: '(92) 99999-8888',
      regiaoId: 'regiao-8',
      rg: '123456',
    },
  );
  assert.equal(difs.length, 1);
  assert.equal(difs[0].campo, 'Telefone');
});
