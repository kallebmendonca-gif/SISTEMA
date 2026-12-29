import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaFolhas = lazy(() => import('./telas/TelaFolhas'));
const TelaFerias = lazy(() => import('./telas/TelaFerias'));
const TelaFolhaDp = lazy(() => import('./telas/TelaFolhaDp'));
const TelaConfiguracaoDp = lazy(() => import('./telas/TelaConfiguracaoDp'));

export const manifestoDp: ManifestoModulo = {
  id: 'dp',
  tipo: 'geral',
  nome: 'Departamento Pessoal',
  descricao: 'Folha do mês, 13º, benefícios, férias e afastamentos.',
  icone: 'briefcase',
  dependeDe: ['rh'],
  permissoes: [
    { chave: 'dp:folha:ver', rotulo: 'Consultar folhas, férias e afastamentos' },
    { chave: 'dp:folha:editar', rotulo: 'Abrir, lançar e fechar a folha; registrar férias e afastamentos' },
    { chave: 'dp:config:editar', rotulo: 'Configurar cálculo, ponto, benefícios e adiantamento' },
  ],
  rotas: [
    { caminho: '/administrativo/folha', permissao: 'dp:folha:ver', componente: TelaFolhas },
    { caminho: '/administrativo/ferias', permissao: 'dp:folha:ver', componente: TelaFerias },
    { caminho: '/administrativo/folha/:folhaId', permissao: 'dp:folha:ver', componente: TelaFolhaDp },
    { caminho: '/administrativo/configuracao', permissao: 'dp:config:editar', componente: TelaConfiguracaoDp },
  ],
  menu: () => [
    {
      id: 'dp',
      rotulo: 'Departamento Pessoal',
      caminho: '/administrativo/folha',
      icone: 'briefcase',
      secao: 'escritorio',
      permissao: 'dp:folha:ver',
      dentroDe: { item: 'rh' },
      subitens: [
        { id: 'folhas', rotulo: 'Folha de pagamento', caminho: '/administrativo/folha', permissao: 'dp:folha:ver' },
        { id: 'ferias', rotulo: 'Férias e afastamentos', caminho: '/administrativo/ferias', permissao: 'dp:folha:ver' },
        { id: 'configuracao-dp', rotulo: 'Configuração da folha', caminho: '/administrativo/configuracao', permissao: 'dp:config:editar', engrenagem: true },
      ],
    },
  ],
};
