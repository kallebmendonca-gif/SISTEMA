import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCloser = lazy(() => import('./telas/TelaCloser'));
const TelaProdutosCloser = lazy(() => import('./telas/TelaProdutosCloser'));
const TelaVendaCloser = lazy(() => import('./telas/TelaVendaCloser'));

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
    { chave: 'closer:produto:editar', rotulo: 'Configurar produtos e motivos de desqualificação' },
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
    },
  ],
};
