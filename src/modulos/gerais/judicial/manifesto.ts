import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';
import { ContadorEncontradosJudicial } from './componentes/ContadorEncontradosJudicial';

const TelaListaJudicial = lazy(() => import('./telas/TelaListaJudicial'));
const TelaNovoProcessoJudicial = lazy(
  () => import('./telas/TelaNovoProcessoJudicial'),
);
const TelaPosicaoMensalJudicial = lazy(
  () => import('./telas/TelaPosicaoMensalJudicial'),
);
const TelaConfiguracaoJudicial = lazy(
  () => import('./telas/TelaConfiguracaoJudicial'),
);
const TelaProcessoJudicial = lazy(() => import('./telas/TelaProcessoJudicial'));
const TelaPublicacoesJudicial = lazy(() => import('./telas/TelaPublicacoesJudicial'));
const TelaEncontradosJudicial = lazy(() => import('./telas/TelaEncontradosJudicial'));

export const manifestoJudicial: ManifestoModulo = {
  id: 'judicial',
  tipo: 'geral',
  nome: 'Judicial',
  descricao: 'Controle de processos judiciais, audiências e prazos.',
  icone: 'gavel',
  dependeDe: ['clientes', 'rh'],
  inicio: {
    permissao: 'judicial:processo:ver',
    buscar: async (...a) => (await import('./servicos/inicioJudicial')).buscarInicioJudicial(...a),
  },
  permissoes: [
    { chave: 'judicial:processo:ver', rotulo: 'Consultar processos judiciais' },
    { chave: 'judicial:processo:criar', rotulo: 'Ajuizar e cadastrar processos' },
    {
      chave: 'judicial:prazo:gerenciar',
      rotulo: 'Gerenciar prazos e controladoria',
    },
    {
      chave: 'judicial:honorarios:editar',
      rotulo: 'Definir os honorários do processo',
    },
    {
      chave: 'judicial:config:editar',
      rotulo: 'Configurar fases e tipos de ação do Judicial',
    },
  ],
  rotas: [
    {
      caminho: '/judicial',
      permissao: 'judicial:processo:ver',
      componente: TelaListaJudicial,
    },
    {
      caminho: '/judicial/novo',
      permissao: 'judicial:processo:criar',
      componente: TelaNovoProcessoJudicial,
    },
    {
      caminho: '/judicial/posicao-mensal',
      permissao: 'judicial:processo:ver',
      componente: TelaPosicaoMensalJudicial,
    },
    {
      caminho: '/judicial/publicacoes',
      permissao: 'judicial:processo:ver',
      componente: TelaPublicacoesJudicial,
    },
    {
      caminho: '/judicial/encontrados',
      permissao: 'judicial:processo:criar',
      componente: TelaEncontradosJudicial,
    },
    {
      caminho: '/judicial/configuracao',
      permissao: 'judicial:config:editar',
      componente: TelaConfiguracaoJudicial,
    },
    {
      caminho: '/judicial/:processoId',
      permissao: 'judicial:processo:ver',
      componente: TelaProcessoJudicial,
    },
  ],
  menu: () => [
    {
      id: 'judicial',
      rotulo: 'Judicial',
      caminho: '/judicial',
      icone: 'gavel',
      secao: 'casos',
      permissao: 'judicial:processo:ver',
      subitens: [
        { id: 'processos', rotulo: 'Processos', caminho: '/judicial' },
        { id: 'posicao-mensal', rotulo: 'Posição mensal', caminho: '/judicial/posicao-mensal' },
        {
          id: 'encontrados',
          rotulo: 'Encontrados',
          caminho: '/judicial/encontrados',
          permissao: 'judicial:processo:criar',
          Contador: ContadorEncontradosJudicial,
        },
        { id: 'publicacoes', rotulo: 'Publicações sem processo', caminho: '/judicial/publicacoes' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/judicial/configuracao', permissao: 'judicial:config:editar', engrenagem: true },
      ],
    },
  ],
};
