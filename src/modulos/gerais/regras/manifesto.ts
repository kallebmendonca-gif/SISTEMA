import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const RegrasInicio = lazy(() => import('./componentes/RegrasInicio'));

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
  // sem tela própria: as regras ficam no Início
  rotas: [],
  menu: () => [],
  contribuicoes: {
    'inicio.partes': [{ id: 'regras', rotulo: 'Regras', Componente: RegrasInicio }],
  },
};
