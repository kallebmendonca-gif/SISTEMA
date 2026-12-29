import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCobranca = lazy(() => import('./telas/TelaCobranca'));
const TelaConfiguracao = lazy(() => import('../financeiro/telas/TelaConfiguracao'));
const TelaClienteCobranca = lazy(() => import('./telas/TelaClienteCobranca'));
const TelaInadimplencia = lazy(() => import('./telas/TelaInadimplencia'));

const TelaEnderecoAntigo = lazy(() => import('./telas/TelaEnderecoAntigo'));

export const manifestoCobranca: ManifestoModulo = {
  id: 'cobranca',
  tipo: 'geral',
  nome: 'Cobrança',
  descricao: 'Clientes e títulos a receber de todos os módulos, pagamentos, acordos, contatos e lembretes.',
  icone: 'credit-card',
  dependeDe: ['clientes'],
  inicio: {
    rotulo: 'Financeiro',
    permissao: 'cobranca:parcela:ver',
    buscar: async () => (await import('./servicos/inicioCobranca')).buscarInicioCobranca(),
  },
  permissoes: [
    { chave: 'cobranca:parcela:ver', rotulo: 'Visualizar parcelas a receber' },
    { chave: 'cobranca:parcela:baixar', rotulo: 'Lançar pagamentos e valores das parcelas' },
    { chave: 'cobranca:contato:registrar', rotulo: 'Registrar contatos e lembretes' },
    { chave: 'cobranca:acordo:negociar', rotulo: 'Criar e cancelar acordos' },
    { chave: 'cobranca:restricao:aprovar', rotulo: 'Aprovar negativação e protesto' },
    { chave: 'cobranca:config:editar', rotulo: 'Editar prazo, multa, juros e régua de lembretes' },
  ],
  rotas: [
    { caminho: '/cobranca/boletos', permissao: 'cobranca:parcela:ver', componente: TelaEnderecoAntigo },
    { caminho: '/cobranca/lembretes', permissao: 'cobranca:parcela:ver', componente: TelaEnderecoAntigo },
    {
      caminho: '/cobranca',
      permissao: 'cobranca:parcela:ver',
      componente: TelaCobranca,
    },
    {
      caminho: '/cobranca/configuracao',
      permissao: 'cobranca:config:editar',
      componente: TelaConfiguracao,
    },
    {
      caminho: '/cobranca/inadimplencia',
      permissao: 'cobranca:parcela:ver',
      componente: TelaInadimplencia,
    },
    {
      caminho: '/cobranca/clientes/:clienteId',
      permissao: 'cobranca:parcela:ver',
      componente: TelaClienteCobranca,
    },
  ],
  menu: () => [
    {
      id: 'cobranca',
      rotulo: 'Cobrança',
      caminho: '/cobranca',
      icone: 'credit-card',
      secao: 'financeiro',
      permissao: 'cobranca:parcela:ver',
      dentroDe: { item: 'financeiro', depois: 'receber' },
      subitens: [
        { id: 'receber', rotulo: 'Receber', caminho: '/cobranca', permissao: 'cobranca:parcela:ver', substitui: true },
        // dentro do Financeiro, a inadimplência fica no Resultado
        { id: 'resultado', rotulo: 'Inadimplência', caminho: '/cobranca/inadimplencia', permissao: 'cobranca:parcela:ver' },
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/cobranca/configuracao', permissao: 'cobranca:config:editar', engrenagem: true },
      ],
    },
  ],
};
