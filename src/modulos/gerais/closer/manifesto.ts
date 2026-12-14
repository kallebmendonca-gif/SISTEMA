import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCloser = lazy(() => import('./telas/TelaCloser'));
const TelaProdutosCloser = lazy(() => import('./telas/TelaProdutosCloser'));
const TelaVendaCloser = lazy(() => import('./telas/TelaVendaCloser'));
const TelaMetasCloser = lazy(() => import('./telas/TelaMetasCloser'));

export const manifestoCloser: ManifestoModulo = {
  id: 'closer',
  tipo: 'geral',
  nome: 'Canal Closer',
  descricao: 'Vendas dos closers, produtos e metas.',
  icone: 'handshake',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'closer:venda:ver', rotulo: 'Ver as vendas do Canal Closer' },
    { chave: 'closer:meta:editar', rotulo: 'Definir metas por closer' },
    { chave: 'closer:produto:editar', rotulo: 'Configurar produtos, motivos de desqualificação e marcos da meta' },
    { chave: 'closer:venda:registrar', rotulo: 'Registrar venda no cadastro do cliente' },
    { chave: 'closer:venda:qualificar', rotulo: 'Qualificar ou desqualificar vendas' },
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
      secao: 'operacao',
      permissao: 'closer:venda:ver',
      subitens: [
        { id: 'vendas', rotulo: 'Vendas', caminho: '/closer', permissao: 'closer:venda:ver' },
        { id: 'metas', rotulo: 'Metas', caminho: '/closer/metas', permissao: 'closer:venda:ver' },
      ],
    },
  ],
};
