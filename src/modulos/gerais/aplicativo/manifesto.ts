import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaAplicativo = lazy(() => import('./telas/TelaAplicativo'));

// o aplicativo de campo: versão (atualização obrigatória) e avisos
export const manifestoAplicativo: ManifestoModulo = {
  id: 'aplicativo',
  tipo: 'geral',
  nome: 'Aplicativo',
  descricao: 'Versão e avisos do aplicativo de campo.',
  icone: 'smartphone',
  dependeDe: ['clientes'],
  permissoes: [],
  rotas: [{ caminho: '/aplicativo', permissao: 'clientes:configuracao:editar', componente: TelaAplicativo }],
  menu: () => [
    { id: 'aplicativo', rotulo: 'Aplicativo', caminho: '/aplicativo', icone: 'smartphone', secao: 'escritorio', permissao: 'clientes:configuracao:editar' },
  ],
};
