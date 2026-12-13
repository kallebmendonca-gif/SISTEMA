import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaControladoria = lazy(() => import('./telas/TelaControladoria'));

// etapa própria da Controladoria (a validação dos cadastros fica em Clientes)
export const manifestoControladoria: ManifestoModulo = {
  id: 'controladoria',
  tipo: 'geral',
  nome: 'Controladoria',
  descricao: 'Etapa própria da Controladoria.',
  icone: 'shield-check',
  dependeDe: ['clientes'],
  permissoes: [],
  rotas: [
    {
      caminho: '/controladoria',
      permissao: 'clientes:validacao-app:executar',
      componente: TelaControladoria,
    },
  ],
  menu: () => [
    {
      id: 'controladoria',
      rotulo: 'Controladoria',
      caminho: '/controladoria',
      icone: 'shield-check',
      secao: 'operacao',
      permissao: 'clientes:validacao-app:executar',
    },
  ],
};
