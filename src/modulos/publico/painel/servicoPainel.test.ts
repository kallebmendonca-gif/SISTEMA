import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chamadasNovas, escolherVoz, textoFalado, type ChamadaPainel } from './servicoPainel';

const chamada = (id: number, extra: Partial<ChamadaPainel> = {}): ChamadaPainel => ({
  id, rotulo: 'N001', codigo: 'N001', porNome: false, setor: 'GERAL', guiche: 'GUICHÊ 1', atendente: 'Ana', ...extra,
});

describe('painel da TV', () => {
  it('ao abrir não repete o passado; depois anuncia na ordem', () => {
    const lista = [chamada(7), chamada(5), chamada(3)];
    assert.deepEqual(chamadasNovas(lista, null), []);
    assert.deepEqual(chamadasNovas(lista, 3).map((c) => c.id), [5, 7]);
  });

  it('fala a senha dígito a dígito, ou o nome de quem autorizou', () => {
    const frase = 'Dirija-se para {guiche}, com {atendente}.';
    assert.deepEqual(textoFalado(chamada(1), frase), ['Senha N, 0 0 1.', 'Dirija-se para guichê 1, com ana.']);
    assert.equal(textoFalado(chamada(1, { porNome: true, rotulo: 'ZÉ LIMA' }), frase)[0], 'zé lima.');
  });

  it('prefere a voz natural feminina do Brasil, salvo a escolhida', () => {
    const v = (name: string, lang = 'pt-BR') => ({ name, lang });
    const vozes = [v('Microsoft Daniel'), v('Microsoft Antonio Online (Natural)'), v('Microsoft Francisca Online (Natural)'), v('Joana', 'pt-PT'), v('Samantha', 'en-US')];
    assert.equal(escolherVoz(vozes)?.name, 'Microsoft Francisca Online (Natural)');
    assert.equal(escolherVoz(vozes, 'Microsoft Daniel')?.name, 'Microsoft Daniel');
    assert.equal(escolherVoz([v('Samantha', 'en-US')]), undefined);
  });
});
