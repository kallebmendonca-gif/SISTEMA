import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizarLoginParaApi,
  validarNovaSenha,
} from './regrasSenha';

describe('normalizarLoginParaApi', () => {
  it('mantém e-mail exatamente como digitado (sem espaços nas pontas)', () => {
    assert.equal(
      normalizarLoginParaApi('  maria.silva@gkm.adv.br  '),
      'maria.silva@gkm.adv.br',
    );
  });

  it('remove máscara de CPF mantendo apenas dígitos', () => {
    assert.equal(normalizarLoginParaApi('529.982.247-25'), '52998224725');
    assert.equal(normalizarLoginParaApi('52998224725'), '52998224725');
  });

  it('retorna string vazia quando entrada contém apenas espaços', () => {
    assert.equal(normalizarLoginParaApi('   '), '');
  });
});

describe('validarNovaSenha', () => {
  it('exige nova senha informada', () => {
    const res = validarNovaSenha('', '');
    assert.equal(res.erroNova, 'Informe a nova senha.');
    assert.equal(res.erroConfirmacao, 'Confirme a nova senha.');
  });

  it('rejeita senha com menos de 8 ou mais de 72 caracteres', () => {
    const curta = validarNovaSenha('Abc1234', 'Abc1234');
    assert.equal(curta.erroNova, 'A senha deve ter entre 8 e 72 caracteres.');

    const longa = 'A1'.repeat(37); // 74 caracteres
    const resLonga = validarNovaSenha(longa, longa);
    assert.equal(resLonga.erroNova, 'A senha deve ter entre 8 e 72 caracteres.');
  });

  it('exige combinação de letras e números', () => {
    const soLetras = validarNovaSenha('abcdefgh', 'abcdefgh');
    assert.equal(soLetras.erroNova, 'A senha deve conter letras e números.');

    const soNumeros = validarNovaSenha('12345678', '12345678');
    assert.equal(soNumeros.erroNova, 'A senha deve conter letras e números.');
  });

  it('retorna erro exato quando confirmação não confere', () => {
    const res = validarNovaSenha('Senha123', 'Senha456');
    assert.equal(res.erroNova, undefined);
    assert.equal(res.erroConfirmacao, 'As senhas não conferem.');
  });

  it('aceita senha válida entre 8 e 72 caracteres com letras e números', () => {
    const res = validarNovaSenha('Gkm@2026', 'Gkm@2026');
    assert.deepEqual(res, {});
  });
});
