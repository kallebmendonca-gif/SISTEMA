import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaAgregados = lazy(() => import('./telas/TelaAgregados'));

/** a equipe de quem indica: os agregados que ela cadastra (sem acesso; indicam pelo link fixo) */
export const manifestoEquipe: ManifestoModulo = {
  id: 'equipe',
  tipo: 'geral',
  nome: 'Indicadores',
  descricao: 'Seus indicadores agregados e o link de cadastro de cada um.',
  icone: 'users',
  dependeDe: [],
  // a permissão é a do APP (quem indica): o menu filtra por ela
  paraTodos: true,
  permissoes: [],
  rotas: [
    { caminho: '/equipe', permissao: 'app:cadastro:enviar', componente: TelaAgregados },
  ],
  menu: () => [
    {
      id: 'equipe',
      rotulo: 'Indicadores',
      caminho: '/equipe',
      icone: 'user-plus',
      secao: 'relacionamento',
      permissao: 'app:cadastro:enviar',
    },
  ],
};
