import test from 'node:test';
import assert from 'node:assert/strict';
import type { UsuarioAtual } from '../tipos';
import {
  chaveCorresponde,
  filtrarPorEscopo,
  normalizarEscopo,
  obterEscopoPermissao,
  usuarioTemAlgumaPermissaoNoModulo,
  usuarioTemPermissao,
} from './avaliarPermissao';

const USUARIO_ADMIN: UsuarioAtual = {
  pessoaId: 'u-1',
  escritorioId: 'esc-1',
  nome: 'Gestor',
  emailLogin: 'gestor@escritorio.com',
  permissoes: [{ chave: '*', escopo: 'todas' }],
  unidades: [],
};

const USUARIO_CLIENTES: UsuarioAtual = {
  pessoaId: 'u-2',
  escritorioId: 'esc-1',
  nome: 'Operador Clientes',
  emailLogin: 'op@escritorio.com',
  permissoes: [
    { chave: 'clientes:*:*', escopo: 'todas' },
    { chave: 'defeso:cliente:ver', escopo: 'minhas-unidades' },
  ],
  unidades: ['reg-1', 'reg-2'],
};

const USUARIO_BASE: UsuarioAtual = {
  pessoaId: 'u-3',
  escritorioId: 'esc-1',
  nome: 'Base',
  emailLogin: 'base@escritorio.com',
  permissoes: [
    { chave: 'clientes:cliente:ver', escopo: 'minhas_regioes' },
    { chave: 'clientes:cliente:criar', escopo: 'minhas-unidades' },
    { chave: 'closer:encaminhamento:ver', escopo: 'proprios' },
  ],
  unidades: ['reg-8', 'reg-5'],
};

test('chaveCorresponde suporta *, *:*:*, modulo:*:* e modulo:*', () => {
  assert.equal(chaveCorresponde('*', 'clientes:cliente:ver'), true);
  assert.equal(chaveCorresponde('*:*:*', 'financeiro:dre:ver'), true);
  assert.equal(chaveCorresponde('clientes:*:*', 'clientes:cliente:ver'), true);
  assert.equal(chaveCorresponde('clientes:*:*', 'clientes:validacao-app:executar'), true);
  assert.equal(chaveCorresponde('clientes:*', 'clientes:senhagov:ver'), true);
  assert.equal(chaveCorresponde('clientes:*:*', 'financeiro:dre:ver'), false);
  assert.equal(chaveCorresponde('clientes:cliente:*', 'clientes:cliente:editar'), true);
  assert.equal(chaveCorresponde('clientes:cliente:*', 'clientes:senhagov:ver'), false);
});

test('usuario com * tem acesso irrestrito com escopo todas', () => {
  assert.equal(usuarioTemPermissao(USUARIO_ADMIN, 'financeiro:dre:ver'), true);
  assert.equal(
    obterEscopoPermissao(USUARIO_ADMIN, 'clientes:validacao-app:executar'),
    'todas',
  );
  assert.equal(usuarioTemAlgumaPermissaoNoModulo(USUARIO_ADMIN, 'gestor'), true);
});

test('clientes:*:* libera tudo em Clientes mas bloqueia Financeiro', () => {
  assert.equal(usuarioTemPermissao(USUARIO_CLIENTES, 'clientes:cliente:ver'), true);
  assert.equal(
    usuarioTemPermissao(USUARIO_CLIENTES, 'clientes:validacao-app:executar'),
    true,
  );
  assert.equal(usuarioTemPermissao(USUARIO_CLIENTES, 'financeiro:dre:ver'), false);
  assert.equal(
    obterEscopoPermissao(USUARIO_CLIENTES, 'defeso:cliente:ver'),
    'minhas-unidades',
  );
});

test('usuario Base nao tem validacao do APP e recebe escopo minhas-unidades normalizado', () => {
  assert.equal(
    usuarioTemPermissao(USUARIO_BASE, 'clientes:validacao-app:executar'),
    false,
  );
  assert.equal(
    obterEscopoPermissao(USUARIO_BASE, 'clientes:cliente:ver'),
    'minhas-unidades',
  );
  assert.equal(normalizarEscopo('minhas_regioes'), 'minhas-unidades');
  assert.equal(normalizarEscopo('proprios'), 'proprios');
});

test('filtrarPorEscopo restringe itens por unidades e por responsavel', () => {
  const itens = [
    { id: '1', unidadeId: 'reg-8', responsavelId: 'u-3' },
    { id: '2', unidadeId: 'reg-5', responsavelId: 'u-9' },
    { id: '3', unidadeId: 'reg-1', responsavelId: 'u-3' },
  ];

  const porRegiao = filtrarPorEscopo(itens, 'minhas-unidades', USUARIO_BASE, {
    unidadeId: (i) => i.unidadeId,
  });
  assert.deepEqual(
    porRegiao.map((i) => i.id),
    ['1', '2'],
  );

  const proprios = filtrarPorEscopo(itens, 'proprios', USUARIO_BASE, {
    responsavelId: (i) => i.responsavelId,
  });
  assert.deepEqual(
    proprios.map((i) => i.id),
    ['1', '3'],
  );
});
