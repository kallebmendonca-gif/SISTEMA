import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaFinanceiro = lazy(() => import('./telas/TelaFinanceiro'));
const TelaConfiguracao = lazy(() => import('./telas/TelaConfiguracao'));

export const manifestoFinanceiro: ManifestoModulo = {
  id: 'financeiro',
  tipo: 'geral',
  nome: 'Financeiro',
  descricao: 'Contas a pagar e a receber, fluxo de caixa e DRE.',
  icone: 'wallet',
  dependeDe: [],
  permissoes: [
    { chave: 'financeiro:lancamento:ver', rotulo: 'Consultar lançamentos, fluxo de caixa e DRE' },
    { chave: 'financeiro:lancamento:editar', rotulo: 'Lançar, pagar e receber' },
    { chave: 'financeiro:config:editar', rotulo: 'Configurar contas e plano de contas' },
  ],
  rotas: [
    { caminho: '/financeiro', permissao: 'financeiro:lancamento:ver', componente: TelaFinanceiro },
    { caminho: '/financeiro/configuracao', permissao: 'financeiro:config:editar', componente: TelaConfiguracao },
  ],
  menu: () => [
    {
      id: 'financeiro',
      rotulo: 'Financeiro',
      caminho: '/financeiro',
      icone: 'wallet',
      secao: 'financeiro',
      permissao: 'financeiro:lancamento:ver',
      subitens: [
        // com a Cobrança ligada, o Receber é o dela (os clientes e, dentro, estas receitas)
        { id: 'geral', rotulo: 'Visão geral', caminho: '/financeiro', permissao: 'financeiro:lancamento:ver' },
        { id: 'receber', rotulo: 'Receber', caminho: '/financeiro?aba=receber', permissao: 'financeiro:lancamento:ver' },
        { id: 'pagar', rotulo: 'Pagar', caminho: '/financeiro?aba=pagar', permissao: 'financeiro:lancamento:ver' },
        { id: 'bancos', rotulo: 'Bancos', caminho: '/financeiro?aba=bancos', permissao: 'financeiro:lancamento:ver' },
        { id: 'resultado', rotulo: 'Resultado', caminho: '/financeiro?aba=resultado', permissao: 'financeiro:lancamento:ver' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/financeiro/configuracao', permissao: 'financeiro:config:editar', engrenagem: true },
      ],
    },
  ],
};
