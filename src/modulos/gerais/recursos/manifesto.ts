import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaRecursos = lazy(() => import('./telas/TelaRecursos'));

export const manifestoRecursos: ManifestoModulo = {
  id: 'recursos',
  tipo: 'geral',
  nome: 'Recursos',
  descricao: 'Gestão de requerimentos pendentes e indeferidos que viram recurso.',
  icone: 'file-check',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'recursos:processo:ver', rotulo: 'Visualizar fila de recursos' },
    { chave: 'recursos:processo:receber', rotulo: 'Confirmar recebimento de encaminhamentos' },
    { chave: 'recursos:processo:editar', rotulo: 'Protocolar e atualizar recursos' },
    { chave: 'recursos:config:editar', rotulo: 'Configurar motivos e prazos por origem' },
  ],
  rotas: [
    {
      caminho: '/recursos',
      permissao: 'recursos:processo:ver',
      componente: TelaRecursos,
    },
  ],
  menu: () => [
    {
      id: 'recursos',
      rotulo: 'Recursos',
      caminho: '/recursos',
      icone: 'file-check',
      secao: 'operacao',
      permissao: 'recursos:processo:ver',
    },
  ],
  contribuicoes: {
    'cliente.servicos': [
      {
        id: 'serv-recursos-adm',
        moduloId: 'recursos',
        modulo: 'Recursos',
        titulo: 'Recurso Administrativo INSS',
        situacao: 'Protocolado',
        tom: 'alerta',
        atualizadoEm: '2026-11-28',
        saldoRemanescente: 350,
        caminho: '/recursos',
        icone: 'file-check',
        permissao: 'recursos:processo:ver',
      },
    ],
    pendencias: [
      {
        id: 'pend-recursos-receber',
        moduloId: 'recursos',
        titulo: 'Encaminhamentos em Recursos',
        descricao: '4 requerimentos aguardando confirmação',
        quantidade: 4,
        tom: 'alerta',
        caminho: '/recursos',
        permissao: 'recursos:processo:ver',
      },
    ],
  },
};
