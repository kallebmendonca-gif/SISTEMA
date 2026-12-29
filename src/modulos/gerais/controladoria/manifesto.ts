import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaControladoria = lazy(() => import('./telas/TelaControladoria'));
const TelaVendaCloser = lazy(() => import('../closer/telas/TelaVendaCloser'));

// a Controladoria confere as pastas completas do Canal Closer e recebe o que o setor devolve
export const manifestoControladoria: ManifestoModulo = {
  id: 'controladoria',
  tipo: 'geral',
  nome: 'Controladoria',
  descricao: 'Conferência das pastas do Canal Closer.',
  icone: 'shield-check',
  dependeDe: ['closer'],
  inicio: {
    permissao: 'closer:pasta:validar',
    buscar: async () => (await import('./servicos/inicioControladoria')).buscarInicioControladoria(),
  },
  permissoes: [],
  rotas: [
    {
      caminho: '/controladoria/:id',
      permissao: 'closer:pasta:validar',
      componente: TelaVendaCloser,
    },
    {
      caminho: '/controladoria',
      permissao: 'closer:pasta:validar',
      componente: TelaControladoria,
    },
  ],
  menu: () => [
    {
      id: 'controladoria',
      rotulo: 'Controladoria',
      caminho: '/controladoria',
      icone: 'shield-check',
      secao: 'conferencia',
      permissao: 'closer:pasta:validar',
    },
  ],
};
