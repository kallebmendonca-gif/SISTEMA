import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaFinanceiro = lazy(() => import('./telas/TelaFinanceiro'));
const TelaConfiguracaoFinanceiro = lazy(() => import('./telas/TelaConfiguracaoFinanceiro'));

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
    { caminho: '/financeiro/configuracao', permissao: 'financeiro:config:editar', componente: TelaConfiguracaoFinanceiro },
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
        { id: 'receber', rotulo: 'A receber', caminho: '/financeiro', permissao: 'financeiro:lancamento:ver' },
        { id: 'pagar', rotulo: 'A pagar', caminho: '/financeiro?aba=pagar', permissao: 'financeiro:lancamento:ver' },
        { id: 'tesouraria', rotulo: 'Tesouraria', caminho: '/financeiro?aba=tesouraria', permissao: 'financeiro:lancamento:ver' },
        { id: 'fluxo', rotulo: 'Fluxo de caixa', caminho: '/financeiro?aba=fluxo', permissao: 'financeiro:lancamento:ver' },
        { id: 'dre', rotulo: 'DRE', caminho: '/financeiro?aba=dre', permissao: 'financeiro:lancamento:ver' },
        { id: 'extrato', rotulo: 'Extrato', caminho: '/financeiro?aba=extrato', permissao: 'financeiro:lancamento:ver' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/financeiro/configuracao', permissao: 'financeiro:config:editar', engrenagem: true },
      ],
    },
  ],
};
