import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCloser = lazy(() => import('./telas/TelaCloser'));
const TelaProdutosCloser = lazy(() => import('./telas/TelaProdutosCloser'));

export const manifestoCloser: ManifestoModulo = {
  id: 'closer',
  tipo: 'geral',
  nome: 'Canal Closer',
  descricao: 'Gestão de encaminhamentos comerciais e metas por closer.',
  icone: 'handshake',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'closer:encaminhamento:ver', rotulo: 'Visualizar encaminhamentos do Canal Closer' },
    { chave: 'closer:encaminhamento:responder', rotulo: 'Registrar retorno e fechamento' },
    { chave: 'closer:meta:editar', rotulo: 'Definir metas por closer' },
    { chave: 'closer:produto:editar', rotulo: 'Cadastrar produtos e valores' },
    { chave: 'closer:venda:registrar', rotulo: 'Registrar venda no cadastro do cliente' },
  ],
  rotas: [
    {
      caminho: '/closer/produtos',
      permissao: 'closer:produto:editar',
      componente: TelaProdutosCloser,
    },
    {
      caminho: '/closer',
      permissao: 'closer:encaminhamento:ver',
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
      permissao: 'closer:encaminhamento:ver',
    },
  ],
};
