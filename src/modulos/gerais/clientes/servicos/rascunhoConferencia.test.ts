import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aplicarRascunho } from './rascunhoConferencia';
import type { ItemChecklistApp } from '../tipos';

const item = (id: string, situacao: ItemChecklistApp['situacao'] = 'pendente') => ({ id, rotulo: id, documentos: [], situacao, motivo: null }) as ItemChecklistApp;

test('as marcações guardadas voltam; item novo fica pendente e o que saiu da lista é ignorado', () => {
  const r = { itens: [{ id: 'a', situacao: 'aprovado' as const, motivo: null }, { id: 'b', situacao: 'reprovado' as const, motivo: 'escuro' }, { id: 'x', situacao: 'aprovado' as const, motivo: null }], foto: null };
  assert.deepEqual(aplicarRascunho([item('a'), item('b'), item('c')], r).map((i) => [i.id, i.situacao, i.motivo]), [
    ['a', 'aprovado', null], ['b', 'reprovado', 'escuro'], ['c', 'pendente', null]]);
  const itens = [item('a')];
  assert.equal(aplicarRascunho(itens, null), itens);
});
