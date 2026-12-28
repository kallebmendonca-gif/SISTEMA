import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaRegras = lazy(() => import('./telas/TelaRegras'));

export const manifestoRegras: ManifestoModulo = {
  id: 'regras',
  tipo: 'geral',
  nome: 'Regras',
  descricao: 'Regulamento publicado para consulta da equipe e edição pelo gestor.',
  icone: 'book-open',
  dependeDe: [],
  paraTodos: true,
  permissoes: [
    { chave: 'regras:regulamento:editar', rotulo: 'Publicar e editar regras' },
    { chave: 'regras:versao:ver', rotulo: 'Consultar versões anteriores do regulamento' },
  ],
  rotas: [
    {
      caminho: '/regras',
      componente: TelaRegras,
    },
  ],
  menu: () => [
    {
      id: 'regras',
      rotulo: 'Regras',
      caminho: '/regras',
      icone: 'book-open',
      secao: 'escritorio',
    },
  ],
};
