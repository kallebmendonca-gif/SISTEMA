import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaComissoes = lazy(() => import('./telas/TelaComissoes'));
const TelaConfiguracao = lazy(() => import('../financeiro/telas/TelaConfiguracao'));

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
  // sem permissão própria: a tela mostra a cada um a parte dele, e o servidor confere
  rotas: [
    { caminho: '/financeiro/comissoes', componente: TelaComissoes },
    { caminho: '/financeiro/comissoes/configuracao', permissao: 'comissoes:regra:editar', componente: TelaConfiguracao },
  ],
  // dentro do Financeiro; quem só vê os próprios ganhos encontra Comissões sozinha no menu
  menu: () => [
    {
      id: 'comissoes',
      rotulo: 'Comissões',
      caminho: '/financeiro/comissoes',
      icone: 'percent',
      secao: 'financeiro',
      permissao: 'comissoes:ganho:ver',
      dentroDe: { item: 'financeiro', depois: 'pagar' },
      subitens: [
        ...['comissoes:ganho:ver', 'comissoes:fechamento:autorizar'].map((permissao) => ({
          id: 'comissoes',
          rotulo: 'Comissões',
          caminho: '/financeiro/comissoes',
          permissao,
        })),
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/financeiro/comissoes/configuracao', permissao: 'comissoes:regra:editar', engrenagem: true },
      ],
    },
  ],
};
