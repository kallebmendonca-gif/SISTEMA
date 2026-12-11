import test from 'node:test';
import assert from 'node:assert/strict';
import type { Perfil, UsuarioAtual } from '../tipos';
import {
  chaveCorresponde,
  obterEscopoPermissao,
  usuarioTemPermissao,
} from './avaliarPermissao';

const PERFIS: Perfil[] = [
  {
    id: 'p-base',
    escritorioId: 'gkm',
    nome: 'Base',
    descricao: 'Atendimento em unidade',
    permissoes: [
      { chave: 'defeso:cliente:ver', escopo: 'minhas-unidades' },
      { chave: 'defeso:cliente:criar', escopo: 'minhas-unidades' },
    ],
  },
  {
    id: 'p-financeiro',
    escritorioId: 'gkm',
    nome: 'Financeiro',
    descricao: 'Acesso financeiro amplo',
    permissoes: [
      { chave: 'financeiro:*:*', escopo: 'todas' },
      { chave: 'defeso:pagamento:ver', escopo: 'todas' },
    ],
  },
  {
    id: 'p-gestor',
    escritorioId: 'gkm',
    nome: 'Gestor',
    descricao: 'Acesso irrestrito',
    permissoes: [{ chave: '*:*:*', escopo: 'todas' }],
  },
];

const USUARIO_BASE: UsuarioAtual = {
  pessoaId: 'u-base',
  escritorioId: 'gkm',
  nome: 'Joana',
  emailLogin: 'joana@gkm.local',
  perfis: ['p-base'],
  unidades: ['regiao-8', 'regiao-5'],
};

const USUARIO_MISTO: UsuarioAtual = {
  pessoaId: 'u-misto',
  escritorioId: 'gkm',
  nome: 'Carlos',
  emailLogin: 'carlos@gkm.local',
  perfis: ['p-base', 'p-financeiro'],
  unidades: ['sede'],
};

test('chaveCorresponde valida correspondencia exata e curingas', () => {
  assert.equal(chaveCorresponde('defeso:pagamento:ver', 'defeso:pagamento:ver'), true);
  assert.equal(chaveCorresponde('financeiro:*:*', 'financeiro:dre:ver'), true);
  assert.equal(chaveCorresponde('*:*:*', 'rh:folha:editar'), true);
  assert.equal(chaveCorresponde('defeso:cliente:ver', 'defeso:pagamento:ver'), false);
});

test('usuarioTemPermissao bloqueia recursos nao concedidos ao perfil', () => {
  assert.equal(usuarioTemPermissao(USUARIO_BASE, PERFIS, 'defeso:cliente:ver'), true);
  assert.equal(usuarioTemPermissao(USUARIO_BASE, PERFIS, 'defeso:pagamento:ver'), false);
  assert.equal(usuarioTemPermissao(USUARIO_BASE, PERFIS, 'rh:folha:ver'), false);
  assert.equal(usuarioTemPermissao(null, PERFIS, 'defeso:cliente:ver'), false);
});

test('obterEscopoPermissao escolhe o escopo mais amplo entre multiplos perfis', () => {
  assert.equal(
    obterEscopoPermissao(USUARIO_BASE, PERFIS, 'defeso:cliente:ver'),
    'minhas-unidades',
  );
  assert.equal(
    obterEscopoPermissao(USUARIO_MISTO, PERFIS, 'financeiro:custos:editar'),
    'todas',
  );
  assert.equal(
    obterEscopoPermissao(USUARIO_MISTO, PERFIS, 'defeso:pagamento:ver'),
    'todas',
  );
});
