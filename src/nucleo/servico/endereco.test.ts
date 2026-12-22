import assert from 'node:assert/strict';
import test from 'node:test';
import { enderecoComServico, lerServicoAberto } from './endereco';

test('serviço aberto no endereço: abre sem perder a busca da tela e fecha voltando a ela', () => {
  const aberto = enderecoComServico('/defeso/2027', '?aba=tratar', { modulo: 'defeso', id: 'a-1' });
  assert.equal(aberto, '/defeso/2027?aba=tratar&servico=defeso.a-1');
  const busca = aberto.slice(aberto.indexOf('?'));
  assert.deepEqual(lerServicoAberto(busca), { modulo: 'defeso', id: 'a-1' });
  assert.equal(enderecoComServico('/defeso/2027', busca, null), '/defeso/2027?aba=tratar');
  assert.equal(enderecoComServico('/previdenciario', '?servico=previdenciario.b', null), '/previdenciario');
});

test('serviço aberto no endereço: valor incompleto não abre nada', () => {
  for (const b of ['', '?servico=', '?servico=defeso', '?servico=defeso.', '?servico=.x']) assert.equal(lerServicoAberto(b), null);
});
