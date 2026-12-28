import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { erroDoCartao } from './cartoesEdicao';

const CARTOES = {
  ciclos: { titulo: 'Ciclos', erros: /^ciclos(?!\.\d+\.metas)/ },
  metas: { titulo: 'Metas', erros: /^ciclos\.\d+\.metas|^metas_limites/ },
};

describe('erroDoCartao', () => {
  it('sem erro de campo, mostra o erro geral', () => {
    assert.equal(erroDoCartao({}, 'Sem conexão', CARTOES, 'ciclos'), 'Sem conexão');
    assert.equal(erroDoCartao({}, null, CARTOES, 'ciclos'), null);
  });

  it('o erro do próprio cartão fica no campo', () => {
    assert.equal(erroDoCartao({ 'ciclos.0.honorarios.manutencao': 'Informe' }, 'Revise', CARTOES, 'ciclos'), 'Revise');
  });

  it('o erro de outro cartão aparece com o nome dele', () => {
    assert.equal(erroDoCartao({ 'ciclos.0.metas.1.prazo': 'Informe o prazo' }, 'Revise', CARTOES, 'ciclos'), 'Metas: Informe o prazo');
    assert.equal(erroDoCartao({ 'ciclos.0.id': 'Repetido' }, null, CARTOES, 'metas'), 'Ciclos: Repetido');
  });

  it('o erro sem dono aparece sozinho', () => {
    assert.equal(erroDoCartao({ outro: 'Falhou' }, null, CARTOES, 'metas'), 'Falhou');
  });
});
