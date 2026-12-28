import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaConfiguracaoComissoes = lazy(() => import('./telas/TelaConfiguracaoComissoes'));
const TelaMeusGanhos = lazy(() => import('./telas/TelaMeusGanhos'));
const TelaFechamentoComissoes = lazy(() => import('./telas/TelaFechamentoComissoes'));

export const manifestoComissoes: ManifestoModulo = {
  id: 'comissoes',
  tipo: 'geral',
  nome: 'Comissões',
  descricao: 'Regras de comissão, faixas da meta e fechamento do mês.',
  icone: 'percent',
  dependeDe: ['closer', 'rh'],
  permissoes: [
    { chave: 'comissoes:ganho:ver', rotulo: 'Ver ganhos (os próprios, da equipe ou de todos)' },
    { chave: 'comissoes:fechamento:autorizar', rotulo: 'Conferir e autorizar o pagamento do mês' },
    { chave: 'comissoes:regra:editar', rotulo: 'Configurar regras, faixas e datas das comissões' },
  ],
  rotas: [
    {
      caminho: '/comissoes',
      permissao: 'comissoes:ganho:ver',
      componente: TelaMeusGanhos,
    },
    {
      caminho: '/comissoes/fechamento',
      permissao: 'comissoes:fechamento:autorizar',
      componente: TelaFechamentoComissoes,
    },
    {
      caminho: '/comissoes/configuracao',
      permissao: 'comissoes:regra:editar',
      componente: TelaConfiguracaoComissoes,
    },
  ],
  menu: () => [
    {
      id: 'comissoes',
      rotulo: 'Comissões',
      caminho: '/comissoes',
      icone: 'percent',
      secao: 'financeiro',
      permissao: 'comissoes:ganho:ver',
      subitens: [
        { id: 'ganhos', rotulo: 'Meus ganhos', caminho: '/comissoes', permissao: 'comissoes:ganho:ver' },
        { id: 'fechamento', rotulo: 'Fechamento do mês', caminho: '/comissoes/fechamento', permissao: 'comissoes:fechamento:autorizar' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/comissoes/configuracao', permissao: 'comissoes:regra:editar', engrenagem: true },
      ],
    },
  ],
};
