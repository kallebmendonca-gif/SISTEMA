import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaJudicial = lazy(() => import('./telas/TelaJudicial'));

export const manifestoJudicial: ManifestoModulo = {
  id: 'judicial',
  tipo: 'geral',
  nome: 'Judicial',
  descricao: 'Controle de processos judiciais, audiências e controladoria de prazos.',
  icone: 'gavel',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'judicial:processo:ver', rotulo: 'Consultar processos judiciais' },
    { chave: 'judicial:processo:criar', rotulo: 'Ajuizar e cadastrar processos' },
    { chave: 'judicial:prazo:gerenciar', rotulo: 'Gerenciar prazos e controladoria' },
  ],
  rotas: [
    {
      caminho: '/judicial',
      permissao: 'judicial:processo:ver',
      componente: TelaJudicial,
    },
  ],
  menu: () => [
    {
      id: 'judicial',
      rotulo: 'Judicial',
      caminho: '/judicial',
      icone: 'gavel',
      secao: 'operacao',
      permissao: 'judicial:processo:ver',
    },
  ],
  contribuicoes: {
    'cliente.servicos': [
      {
        id: 'serv-judicial-proc',
        moduloId: 'judicial',
        modulo: 'Judicial',
        titulo: 'Ação Previdenciária TRF-1',
        situacao: 'Em andamento',
        tom: 'info',
        atualizadoEm: '2026-12-01',
        saldoRemanescente: 850,
        caminho: '/judicial',
        icone: 'gavel',
        permissao: 'judicial:processo:ver',
      },
    ],
  },
};
