import test from 'node:test';
import assert from 'node:assert/strict';
import { coletarContribuicoes, gerarMenuPorManifestos, gerarRotasPorManifestos } from '../../../nucleo/modulos/motorRegistro';
import type { ConfigEscritorio, UsuarioAtual } from '../../../nucleo/tipos';
import { manifestoRegras } from './manifesto';

const config = (modulosAtivos: string[]) => ({ escritorio: { modulosAtivos } }) as unknown as ConfigEscritorio;
const semPermissao = { permissoes: [] } as unknown as UsuarioAtual;
const partes = (ativos: string[]) => coletarContribuicoes([manifestoRegras], config(ativos), semPermissao, 'inicio.partes').map((p) => p.id);

test('Regras é uma parte do Início para toda a equipe, sem item no menu nem tela própria', () => {
  assert.deepEqual(partes(['regras']), ['regras']);
  assert.deepEqual(gerarMenuPorManifestos([manifestoRegras], config(['regras']), semPermissao), []);
  assert.deepEqual(gerarRotasPorManifestos([manifestoRegras], config(['regras']), semPermissao), []);
});

test('com o módulo desligado no escritório, a parte some do Início', () => {
  assert.deepEqual(partes(['clientes']), []);
});

test('as permissões continuam as que a API confere', () => {
  assert.deepEqual(manifestoRegras.permissoes.map((p) => p.chave), ['regras:regulamento:editar', 'regras:versao:ver']);
});
