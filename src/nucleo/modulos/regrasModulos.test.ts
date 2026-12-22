import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGO_MODULOS } from '../../../supabase/functions/api/lib.ts';
import { MANIFESTOS_MODULOS } from './registro';
import { acaoDoModulo, alternarModulo, idsModulosLigados } from './regrasModulos';

const todos = MANIFESTOS_MODULOS.map((m) => m.id);
const manifesto = (id: string) => MANIFESTOS_MODULOS.find((m) => m.id === id)!;

test('módulos: o front e o servidor têm o mesmo catálogo', () => {
  const doFront = MANIFESTOS_MODULOS.map((m) => ({ id: m.id, nome: m.nome, dependeDe: m.dependeDe, essencial: !!m.essencial }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const doServidor = CATALOGO_MODULOS.map((m) => ({ id: m.id, nome: m.nome, dependeDe: m.dependeDe, essencial: !!m.essencial }))
    .sort((a, b) => a.id.localeCompare(b.id));
  assert.deepEqual(doFront, doServidor);
});

test('módulos: essencial não tem ação; quem é dependência de um ligado não desliga', () => {
  assert.equal(acaoDoModulo(manifesto('clientes'), todos, MANIFESTOS_MODULOS), null);
  assert.equal(acaoDoModulo(manifesto('closer'), todos, MANIFESTOS_MODULOS), null);
  assert.equal(acaoDoModulo(manifesto('judicial'), todos, MANIFESTOS_MODULOS), 'desligar');
});

test('módulos: só liga com as dependências ligadas', () => {
  const semCloser = todos.filter((x) => !['closer', 'controladoria', 'comissoes'].includes(x));
  assert.equal(acaoDoModulo(manifesto('comissoes'), semCloser, MANIFESTOS_MODULOS), null);
  assert.equal(acaoDoModulo(manifesto('closer'), semCloser, MANIFESTOS_MODULOS), 'ligar');
});

test('módulos: alternar mantém a ordem dos manifestos', () => {
  const sem = alternarModulo('judicial', todos, MANIFESTOS_MODULOS);
  assert.deepEqual(sem, todos.filter((x) => x !== 'judicial'));
  assert.deepEqual(alternarModulo('judicial', sem, MANIFESTOS_MODULOS), todos);
});

test('módulos: lista vazia é tudo ligado; desligar um não desliga os outros', () => {
  const ligados = idsModulosLigados([], MANIFESTOS_MODULOS);
  assert.deepEqual(ligados, todos);
  assert.equal(acaoDoModulo(manifesto('regras'), ligados, MANIFESTOS_MODULOS), 'desligar');
  assert.deepEqual(alternarModulo('regras', ligados, MANIFESTOS_MODULOS), todos.filter((x) => x !== 'regras'));
  assert.deepEqual(idsModulosLigados(['clientes'], MANIFESTOS_MODULOS), ['clientes']);
});
