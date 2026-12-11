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
  permissoes: [
    { chave: 'regras:regulamento:ver', rotulo: 'Consultar regulamento publicado' },
    { chave: 'regras:regulamento:editar', rotulo: 'Publicar e editar regras' },
    { chave: 'regras:versao:ver', rotulo: 'Consultar versões anteriores do regulamento' },
  ],
  rotas: [
    {
      caminho: '/regras',
      permissao: 'regras:regulamento:ver',
      componente: TelaRegras,
    },
  ],
  menu: () => [
    {
      id: 'regras',
      rotulo: 'Regras',
      caminho: '/regras',
      icone: 'book-open',
      secao: 'gestao',
      permissao: 'regras:regulamento:ver',
    },
  ],
};
