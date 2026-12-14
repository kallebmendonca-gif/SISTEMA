import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaAgregados = lazy(() => import('./telas/TelaAgregados'));

/** os indicadores (agregados) de quem indica: cadastrados por ela, sem acesso, indicam pelo link fixo */
export const manifestoIndicadores: ManifestoModulo = {
  id: 'indicadores',
  tipo: 'geral',
  nome: 'Indicadores',
  descricao: 'Seus indicadores e o link de cadastro de cada um.',
  icone: 'users',
  dependeDe: [],
  // a permissão é a do APP (quem indica): o menu filtra por ela
  paraTodos: true,
  permissoes: [],
  rotas: [
    { caminho: '/indicadores', permissao: 'app:cadastro:enviar', componente: TelaAgregados },
  ],
  menu: () => [
    {
      id: 'indicadores',
      rotulo: 'Indicadores',
      caminho: '/indicadores',
      icone: 'users',
      secao: 'operacao',
      permissao: 'app:cadastro:enviar',
    },
  ],
};
