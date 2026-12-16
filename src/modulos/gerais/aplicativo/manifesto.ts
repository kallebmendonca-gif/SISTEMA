import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaAplicativo = lazy(() => import('./telas/TelaAplicativo'));
const CartaoLinkBaixarApp = lazy(() =>
  import('./componentes/CartaoLinkBaixarApp').then((m) => ({ default: m.CartaoLinkBaixarApp })),
);

// o aplicativo de campo: versão (atualização obrigatória) e avisos
export const manifestoAplicativo: ManifestoModulo = {
  id: 'aplicativo',
  tipo: 'geral',
  nome: 'APP',
  descricao: 'Versão e avisos do aplicativo de campo.',
  icone: 'smartphone',
  dependeDe: ['clientes'],
  permissoes: [],
  // no Início, para quem usa o aplicativo de cadastro
  cartoesInicio: [{ id: 'aplicativo-link', moduloId: 'aplicativo', permissao: 'app:cadastro:enviar', componente: CartaoLinkBaixarApp }],
  rotas: [{ caminho: '/aplicativo', permissao: 'clientes:configuracao:editar', componente: TelaAplicativo }],
  menu: () => [
    { id: 'aplicativo', rotulo: 'APP', caminho: '/aplicativo', icone: 'smartphone', secao: 'gestao', permissao: 'clientes:configuracao:editar' },
  ],
};
