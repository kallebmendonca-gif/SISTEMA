import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaConfiguracaoComissoes = lazy(() => import('./telas/TelaConfiguracaoComissoes'));

export const manifestoComissoes: ManifestoModulo = {
  id: 'comissoes',
  tipo: 'geral',
  nome: 'Comissões',
  descricao: 'Regras de comissão, faixas da meta e fechamento do mês.',
  icone: 'wallet',
  dependeDe: ['closer', 'rh'],
  permissoes: [
    { chave: 'comissoes:regra:editar', rotulo: 'Configurar regras, faixas e datas das comissões' },
  ],
  rotas: [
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
      caminho: '/comissoes/configuracao',
      icone: 'wallet',
      secao: 'gestao',
      permissao: 'comissoes:regra:editar',
    },
  ],
};
