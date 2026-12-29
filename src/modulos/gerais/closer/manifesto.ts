import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCloser = lazy(() => import('./telas/TelaCloser'));
const TelaProdutosCloser = lazy(() => import('./telas/TelaProdutosCloser'));
const TelaVendaCloser = lazy(() => import('./telas/TelaVendaCloser'));
const TelaMetasCloser = lazy(() => import('./telas/TelaMetasCloser'));
const TelaPosVendaCloser = lazy(() => import('./telas/TelaPosVendaCloser'));

export const manifestoCloser: ManifestoModulo = {
  id: 'closer',
  tipo: 'geral',
  nome: 'Canal Closer',
  descricao: 'Vendas dos closers, produtos e metas.',
  icone: 'handshake',
  dependeDe: ['clientes', 'rh'],
  inicio: {
    permissao: 'closer:pasta:fechar',
    buscar: async () => (await import('./servicos/inicioCloser')).buscarInicioCloser(),
  },
  permissoes: [
    { chave: 'closer:venda:ver', rotulo: 'Ver as vendas do Canal Closer' },
    { chave: 'closer:meta:editar', rotulo: 'Definir metas por closer' },
    { chave: 'closer:produto:editar', rotulo: 'Configurar produtos, caminho da venda, motivos de desqualificação, marcos da meta e prazo do pós-venda' },
    { chave: 'closer:venda:registrar', rotulo: 'Registrar venda no cadastro do cliente' },
    { chave: 'closer:pasta:fechar', rotulo: 'Completar a pasta e desqualificar vendas (Sucesso do Cliente)' },
    { chave: 'closer:pasta:validar', rotulo: 'Conferir a pasta: liberar ao setor ou devolver (Controladoria)' },
  ],
  rotas: [
    {
      caminho: '/closer/configuracao',
      permissao: 'closer:produto:editar',
      componente: TelaProdutosCloser,
    },
    {
      caminho: '/closer/metas',
      permissao: 'closer:venda:ver',
      componente: TelaMetasCloser,
    },
    {
      caminho: '/closer/pos-venda',
      permissao: 'closer:venda:ver',
      componente: TelaPosVendaCloser,
    },
    {
      caminho: '/closer/vendas/:id',
      permissao: 'closer:venda:ver',
      componente: TelaVendaCloser,
    },
    {
      caminho: '/closer',
      permissao: 'closer:venda:ver',
      componente: TelaCloser,
    },
  ],
  menu: () => [
    {
      id: 'closer',
      rotulo: 'Canal Closer',
      caminho: '/closer',
      icone: 'handshake',
      secao: 'relacionamento',
      permissao: 'closer:venda:ver',
      subitens: [
        { id: 'vendas', rotulo: 'Vendas', caminho: '/closer', permissao: 'closer:venda:ver' },
        { id: 'pos-venda', rotulo: 'Pós-venda', caminho: '/closer/pos-venda', permissao: 'closer:venda:ver' },
        { id: 'metas', rotulo: 'Metas', caminho: '/closer/metas', permissao: 'closer:venda:ver' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/closer/configuracao', permissao: 'closer:produto:editar', engrenagem: true },
      ],
    },
  ],
};
