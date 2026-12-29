import assert from 'node:assert/strict';
import test from 'node:test';
import { CENTRO, contarAcessos, montarRede, pessoasDoLugar, SEM_REGIAO } from './redeEquipe';

const UNIDADES = ['a', 'b', 'c', 'd'].map((id) => ({ id, nome: id.toUpperCase() }));
const pessoa = (id: string, ...regioes: string[]) => ({
  id,
  nome: id,
  situacaoAcesso: 'ativo' as const,
  regioes: regioes.map((r) => ({ id: r, codigo: r, nome: r })),
});

test('rede: quem atende mais da metade das regiões fica no centro, e só lá', () => {
  const rede = montarRede([pessoa('todas', 'a', 'b', 'c', 'd'), pessoa('metade', 'a', 'b'), pessoa('uma', 'c'), pessoa('nenhuma')], UNIDADES);
  assert.deepEqual(rede.centro.map((p) => p.id), ['todas']);
  assert.deepEqual(rede.regioes.map((g) => g.pessoas.map((p) => p.id)), [['metade'], ['metade'], ['uma'], []]);
  assert.deepEqual(rede.semRegiao.map((p) => p.id), ['nenhuma']);
});

test('rede: região que o escritório não usa mais conta como sem região', () => {
  assert.deepEqual(montarRede([pessoa('x', 'antiga')], UNIDADES).semRegiao.length, 1);
});

test('rede: com até duas regiões ninguém é central', () => {
  const rede = montarRede([pessoa('x', 'a', 'b')], UNIDADES.slice(0, 2));
  assert.equal(rede.centro.length, 0);
  assert.equal(rede.regioes[0].pessoas.length, 1);
});

test('rede: a região mostra os dela e, à parte, quem do centro também a atende', () => {
  const rede = montarRede([pessoa('geral', 'a', 'b', 'c'), pessoa('uma', 'a')], UNIDADES);
  assert.deepEqual(pessoasDoLugar(rede, 'a')!.daqui.map((p) => p.id), ['uma']);
  assert.deepEqual(pessoasDoLugar(rede, 'a')!.tambem.map((p) => p.id), ['geral']);
  assert.deepEqual(pessoasDoLugar(rede, 'd')!.tambem, []);
  assert.equal(pessoasDoLugar(rede, CENTRO)!.daqui.length, 1);
  assert.equal(pessoasDoLugar(rede, SEM_REGIAO)!.daqui.length, 0);
  assert.equal(pessoasDoLugar(rede, ''), null);
  assert.equal(contarAcessos([pessoa('x'), pessoa('y')]).get('ativo'), 2);
});
