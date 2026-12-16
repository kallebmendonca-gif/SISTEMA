import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaAtendimento = lazy(() => import('./telas/TelaAtendimento'));

export const manifestoAtendimento: ManifestoModulo = {
  id: 'atendimento',
  tipo: 'geral',
  nome: 'Atendimento',
  descricao: 'Atendimento aos clientes.',
  icone: 'headset',
  dependeDe: ['clientes'],
  permissoes: [{ chave: 'atendimento:atendimento:ver', rotulo: 'Ver os atendimentos' }],
  rotas: [{ caminho: '/atendimento', permissao: 'atendimento:atendimento:ver', componente: TelaAtendimento }],
  menu: () => [
    { id: 'atendimento', rotulo: 'Atendimento', caminho: '/atendimento', icone: 'headset', secao: 'inicio', permissao: 'atendimento:atendimento:ver' },
  ],
};
