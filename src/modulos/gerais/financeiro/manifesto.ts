import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaResultadoFinanceiro = lazy(
  () => import('./telas/TelaResultadoFinanceiro'),
);
const TelaLancamentosFinanceiro = lazy(
  () => import('./telas/TelaLancamentosFinanceiro'),
);
const TelaRelatorioFinanceiro = lazy(
  () => import('./telas/TelaRelatorioFinanceiro'),
);
const TelaRepassesFinanceiro = lazy(
  () => import('./telas/TelaRepassesFinanceiro'),
);
const TelaConfiguracaoFinanceiro = lazy(
  () => import('./telas/TelaConfiguracaoFinanceiro'),
);

export const manifestoFinanceiro: ManifestoModulo = {
  id: 'financeiro',
  tipo: 'geral',
  nome: 'Financeiro',
  descricao: 'DRE, custos, despesas e relatório gerencial.',
  icone: 'landmark',
  dependeDe: ['rh'],
  permissoes: [
    {
      chave: 'financeiro:dre:ver',
      rotulo: 'Consultar DRE e relatórios gerenciais',
    },
    {
      chave: 'financeiro:custos:ver',
      rotulo: 'Visualizar custos e despesas',
    },
    {
      chave: 'financeiro:custos:editar',
      rotulo: 'Lançar e aprovar despesas',
    },
    {
      chave: 'financeiro:config:editar',
      rotulo: 'Gerenciar categorias e centros de custo',
    },
  ],
  rotas: [
    {
      caminho: '/financeiro',
      permissao: 'financeiro:dre:ver',
      componente: TelaResultadoFinanceiro,
    },
    {
      caminho: '/financeiro/lancamentos',
      permissao: 'financeiro:custos:ver',
      componente: TelaLancamentosFinanceiro,
    },
    {
      caminho: '/financeiro/relatorio',
      permissao: 'financeiro:dre:ver',
      componente: TelaRelatorioFinanceiro,
    },
    {
      caminho: '/financeiro/repasses',
      permissao: 'financeiro:custos:ver',
      componente: TelaRepassesFinanceiro,
    },
    {
      caminho: '/financeiro/configuracao',
      permissao: 'financeiro:config:editar',
      componente: TelaConfiguracaoFinanceiro,
    },
  ],
  menu: () => [
    {
      id: 'financeiro',
      rotulo: 'Financeiro',
      caminho: '/financeiro',
      icone: 'landmark',
      secao: 'gestao',
      permissao: 'financeiro:dre:ver',
      subitens: [
        { id: 'resultado', rotulo: 'Resultado', caminho: '/financeiro', permissao: 'financeiro:dre:ver' },
        { id: 'lancamentos', rotulo: 'Lançamentos', caminho: '/financeiro/lancamentos', permissao: 'financeiro:custos:ver' },
        { id: 'relatorio', rotulo: 'Entradas e saídas', caminho: '/financeiro/relatorio', permissao: 'financeiro:dre:ver' },
        { id: 'repasses', rotulo: 'Repasses', caminho: '/financeiro/repasses', permissao: 'financeiro:custos:ver' },
      ],
    },
  ],
};
