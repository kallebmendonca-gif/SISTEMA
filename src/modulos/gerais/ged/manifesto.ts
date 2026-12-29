import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

export const manifestoGed: ManifestoModulo = {
  id: 'ged',
  tipo: 'geral',
  nome: 'GED',
  descricao: 'Pastas dos clientes: o que falta, o que vence e o que cada serviço exige.',
  icone: 'folder',
  dependeDe: ['clientes'],
  permissoes: [
    { chave: 'ged:pasta:ver', rotulo: 'Ver a situação das pastas' },
    { chave: 'ged:documento:identificar', rotulo: 'Identificar documentos e informar datas' },
    { chave: 'ged:requerimento:liberar', rotulo: 'Liberar requerimento com a pasta incompleta' },
    { chave: 'ged:config:editar', rotulo: 'Configurar os documentos exigidos' },
  ],
  rotas: [
    { caminho: '/ged', permissao: 'ged:pasta:ver', componente: lazy(() => import('./telas/TelaPastas')) },
    { caminho: '/ged/explorador', permissao: 'ged:pasta:ver', componente: lazy(() => import('./telas/TelaExplorador')) },
    { caminho: '/ged/identificar', permissao: 'ged:pasta:ver', componente: lazy(() => import('./telas/TelaIdentificar')) },
    { caminho: '/ged/vencimentos', permissao: 'ged:pasta:ver', componente: lazy(() => import('./telas/TelaVencimentos')) },
    { caminho: '/ged/configuracao', permissao: 'ged:config:editar', componente: lazy(() => import('./telas/TelaConfiguracaoGed')) },
  ],
  menu: () => [
    {
      id: 'ged',
      rotulo: 'GED',
      caminho: '/ged',
      icone: 'folder',
      secao: 'conferencia',
      permissao: 'ged:pasta:ver',
      subitens: [
        { id: 'pastas', rotulo: 'Pastas', caminho: '/ged' },
        { id: 'explorador', rotulo: 'Explorador', caminho: '/ged/explorador' },
        { id: 'identificar', rotulo: 'A identificar', caminho: '/ged/identificar' },
        { id: 'vencimentos', rotulo: 'Vencimentos', caminho: '/ged/vencimentos' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/ged/configuracao', permissao: 'ged:config:editar', engrenagem: true },
      ],
    },
  ],
};
