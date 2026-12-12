import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { consultarCep } from './consultarCep';
import {
  UFS_BRASIL,
  normalizarEmail,
  normalizarPix,
  normalizarRg,
  normalizarTexto,
  normalizarTextoDigitando,
  soDigitos,
  validarCep,
  validarCpfCampo,
  validarData,
  validarEmail,
  validarNomeCompleto,
  validarRg,
  validarTamanhoTexto,
  validarTelefone,
  validarUf,
} from './regrasCampo';

describe('regrasCampo — normalização', () => {
  it('normalizarTexto converte para maiúsculas preservando acentos, NFC e removendo espaços extras', () => {
    assert.equal(normalizarTexto('joão'), 'JOÃO');
    assert.equal(normalizarTexto('  josé   da   silva  '), 'JOSÉ DA SILVA');
    assert.equal(normalizarTexto('coração\t\n  açúcar'), 'CORAÇÃO AÇÚCAR');
    // Forma NFD (a + acento combinante) normalizada para NFC antes de maiúsculas
    const nfd = 'joa\u0303o'.normalize('NFD');
    assert.equal(normalizarTexto(nfd), 'JOÃO');
  });

  it('normalizarTextoDigitando remove espaço no início e passa para maiúsculas sem remover espaço no fim', () => {
    assert.equal(normalizarTextoDigitando('   joão '), 'JOÃO ');
    assert.equal(normalizarTextoDigitando('maria  clara'), 'MARIA  CLARA');
  });

  it('normalizarEmail remove espaços e converte para minúsculas', () => {
    assert.equal(normalizarEmail('  ANA@GKM.ADV.BR '), 'ana@gkm.adv.br');
    assert.equal(normalizarEmail(' joao . silva @ Exemplo.Com '), 'joao.silva@exemplo.com');
  });

  it('normalizarRg mantém apenas 0-9 e A-Z em maiúsculas', () => {
    assert.equal(normalizarRg('12.345.678-x'), '12345678X');
    assert.equal(normalizarRg('  mg-12.345.678  '), 'MG12345678');
  });

  it('normalizarPix remove espaços e preserva maiúsculas e minúsculas', () => {
    assert.equal(
      normalizarPix('  aBcD-1234  EfGh-5678  '),
      'aBcD-1234EfGh-5678',
    );
  });

  it('soDigitos remove tudo que não é dígito', () => {
    assert.equal(soDigitos('(91) 98765-4321'), '91987654321');
    assert.equal(soDigitos('66010-000'), '66010000');
  });
});

describe('regrasCampo — validações com mensagens da API', () => {
  it('valida nome completo (3..200 chars e ao menos nome e sobrenome)', () => {
    assert.equal(validarNomeCompleto(''), null);
    assert.equal(validarNomeCompleto('JOÃO DA SILVA'), null);
    assert.equal(validarNomeCompleto('joão'), 'Informe o nome completo.');
    assert.equal(validarNomeCompleto('a b'.repeat(100)), 'Informe o nome completo.');
  });

  it('valida CPF com dígitos verificadores', () => {
    assert.equal(validarCpfCampo(''), null);
    assert.equal(validarCpfCampo('529.982.247-25'), null);
    assert.equal(validarCpfCampo('111.111.111-11'), 'CPF inválido.');
    assert.equal(validarCpfCampo('123.456.789-00'), 'CPF inválido.');
    assert.equal(validarCpfCampo('12345'), 'CPF inválido.');
  });

  it('valida telefone (10 ou 11 dígitos)', () => {
    assert.equal(validarTelefone(''), null);
    assert.equal(validarTelefone('(91) 3222-1100'), null);
    assert.equal(validarTelefone('(91) 98765-4321'), null);
    assert.equal(
      validarTelefone('(91) 9876-543'),
      'Telefone: DDD + número (10 ou 11 dígitos).',
    );
  });

  it('valida CEP (8 dígitos)', () => {
    assert.equal(validarCep(''), null);
    assert.equal(validarCep('66010-000'), null);
    assert.equal(validarCep('66010-00'), 'CEP: 8 dígitos.');
  });

  it('valida RG (3 a 20 caracteres alfanuméricos)', () => {
    assert.equal(validarRg(''), null);
    assert.equal(validarRg('12.345.678-x'), null);
    assert.equal(validarRg('12'), 'RG inválido.');
    assert.equal(validarRg('123456789012345678901'), 'RG inválido.');
  });

  it('valida e-mail', () => {
    assert.equal(validarEmail(''), null);
    assert.equal(validarEmail('ana@gkm.adv.br'), null);
    assert.equal(validarEmail('ana@gkm'), 'E-mail inválido.');
    assert.equal(validarEmail('invalido'), 'E-mail inválido.');
  });

  it('valida data válida entre 1900 e hoje', () => {
    const hojeFixo = new Date(2026, 5, 15); // 2026-06-15
    assert.equal(validarData('', 'Data de nascimento', hojeFixo), null);
    assert.equal(
      validarData('1990-05-12', 'Data de nascimento', hojeFixo),
      null,
    );
    assert.equal(
      validarData('1899-12-31', 'Data de nascimento', hojeFixo),
      'Data de nascimento inválida.',
    );
    assert.equal(
      validarData('2026-06-16', 'Data de nascimento', hojeFixo),
      'Data de nascimento inválida.',
    );
    assert.equal(
      validarData('2024-02-30', 'Data de nascimento', hojeFixo),
      'Data de nascimento inválida.',
    );
  });

  it('valida UF entre as 27 UFs brasileiras', () => {
    assert.equal(UFS_BRASIL.length, 27);
    assert.equal(validarUf(''), null);
    assert.equal(validarUf('PA'), null);
    assert.equal(validarUf('sp'), null);
    assert.equal(validarUf('XX'), 'UF inválida.');
  });

  it('valida tamanho máximo de texto', () => {
    assert.equal(validarTamanhoTexto('ABC', 5, 'Observações'), null);
    assert.equal(
      validarTamanhoTexto('ABCDEF', 5, 'Observações'),
      'Observações: até 5 caracteres.',
    );
  });
});

describe('consultarCep (serviço compartilhado)', () => {
  it('consulta ViaCEP e devolve campos normalizados em maiúsculas e CEP mascarado', async () => {
    const resultado = await consultarCep('66010-000', async () => {
      return new Response(
        JSON.stringify({
          cep: '66010-000',
          logradouro: 'Avenida Presidente Vargas',
          bairro: 'Campina',
          localidade: 'Belém',
          uf: 'pa',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    assert.deepEqual(resultado, {
      cep: '66010-000',
      logradouro: 'AVENIDA PRESIDENTE VARGAS',
      bairro: 'CAMPINA',
      cidade: 'BELÉM',
      uf: 'PA',
    });
  });

  it('retorna null para CEP incompleto ou resposta com erro', async () => {
    assert.equal(await consultarCep('66010'), null);
    const erroViaCep = await consultarCep('99999999', async () => {
      return new Response(JSON.stringify({ erro: true }), { status: 200 });
    });
    assert.equal(erroViaCep, null);
  });
});
