import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaDp = lazy(() => import('./telas/TelaDp'));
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
    { caminho: '/dp', permissao: 'dp:folha:ver', componente: TelaDp },
    { caminho: '/dp/folhas/:folhaId', permissao: 'dp:folha:ver', componente: TelaFolhaDp },
    { caminho: '/dp/configuracao', permissao: 'dp:config:editar', componente: TelaConfiguracaoDp },
  ],
  menu: () => [
    {
      id: 'dp',
      rotulo: 'Departamento Pessoal',
      caminho: '/dp',
      icone: 'briefcase',
      secao: 'escritorio',
      permissao: 'dp:folha:ver',
      dentroDe: { item: 'rh' },
      subitens: [
        { id: 'folhas', rotulo: 'Folha de pagamento', caminho: '/dp', permissao: 'dp:folha:ver' },
        { id: 'ferias', rotulo: 'Férias e afastamentos', caminho: '/dp?aba=pessoas', permissao: 'dp:folha:ver' },
        { id: 'configuracao-dp', rotulo: 'Configuração da folha', caminho: '/dp/configuracao', permissao: 'dp:config:editar', engrenagem: true },
      ],
    },
  ],
};
