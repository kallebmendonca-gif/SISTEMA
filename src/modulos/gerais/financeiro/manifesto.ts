import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaFinanceiro = lazy(() => import('./telas/TelaFinanceiro'));
const CartaoInicioFinanceiro = lazy(
  () => import('./componentes/CartaoInicioFinanceiro'),
);

export const manifestoFinanceiro: ManifestoModulo = {
  id: 'financeiro',
  tipo: 'geral',
  nome: 'Financeiro',
  descricao: 'DRE, custos, despesas e relatório gerencial integrado à folha.',
  icone: 'landmark',
  dependeDe: ['rh'],
  permissoes: [
    { chave: 'financeiro:dre:ver', rotulo: 'Consultar DRE e relatórios gerenciais' },
    { chave: 'financeiro:custos:ver', rotulo: 'Visualizar custos e despesas' },
    { chave: 'financeiro:custos:editar', rotulo: 'Lançar e aprovar despesas' },
    { chave: 'financeiro:config:editar', rotulo: 'Gerenciar categorias e centros de custo' },
  ],
  rotas: [
    {
      caminho: '/financeiro',
      permissao: 'financeiro:dre:ver',
      componente: TelaFinanceiro,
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
    },
  ],
  cartoesInicio: [
    {
      id: 'inicio-financeiro',
      moduloId: 'financeiro',
      permissao: 'financeiro:dre:ver',
      componente: CartaoInicioFinanceiro,
    },
  ],
};
