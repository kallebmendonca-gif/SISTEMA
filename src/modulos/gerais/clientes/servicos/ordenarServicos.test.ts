import assert from 'node:assert/strict';
import test from 'node:test';
import type { ServicoClienteApiItem } from '../tipos';
import { ordenarServicos } from './ordenarServicos';

const s = (id: string, extra: Partial<ServicoClienteApiItem>) =>
  ({ id, modulo: 'defeso', titulo: id, situacao: '', tom: 'neutro', ...extra }) as ServicoClienteApiItem;

test('o que pede ação abre a ficha; encerrados por último, o mais recente antes', () => {
  const ordem = ordenarServicos([
    s('fechado-velho', { tom: 'perigo', encerradoEm: '2024-01-01' }),
    s('deferido', { tom: 'sucesso', atualizadoEm: '2026-12-01' }),
    s('fechado-novo', { encerradoEm: '2025-01-01' }),
    s('notificado', { tom: 'alerta', atualizadoEm: '2026-10-01' }),
  ]).map((x) => x.id);
  assert.deepEqual(ordem, ['notificado', 'deferido', 'fechado-novo', 'fechado-velho']);
});
