import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCobranca = lazy(() => import('./telas/TelaCobranca'));
const TelaConfiguracaoCobranca = lazy(() => import('./telas/TelaConfiguracaoCobranca'));
// o cliente abre na tela do requerimento, no cartão de parcelas e pagamento
const TelaRequerimentoDefeso = lazy(() => import('../../verticais/defeso/telas/TelaRequerimentoDefeso'));

export const manifestoCobranca: ManifestoModulo = {
  id: 'cobranca',
  tipo: 'geral',
  nome: 'Cobrança',
  descricao: 'Parcelas a receber, pagamentos, multa e juros.',
  icone: 'credit-card',
  dependeDe: ['clientes'],
  permissoes: [
    { chave: 'cobranca:parcela:ver', rotulo: 'Visualizar parcelas a receber' },
    { chave: 'cobranca:parcela:baixar', rotulo: 'Lançar pagamentos e valores das parcelas' },
    { chave: 'cobranca:config:editar', rotulo: 'Editar prazo, multa e juros' },
  ],
  rotas: [
    {
      caminho: '/cobranca',
      permissao: 'cobranca:parcela:ver',
      componente: TelaCobranca,
    },
    {
      caminho: '/cobranca/configuracao',
      permissao: 'cobranca:config:editar',
      componente: TelaConfiguracaoCobranca,
    },
    {
      caminho: '/cobranca/:servicoId',
      permissao: 'cobranca:parcela:ver',
      componente: TelaRequerimentoDefeso,
    },
  ],
  menu: () => [
    {
      id: 'cobranca',
      rotulo: 'Cobrança',
      caminho: '/cobranca',
      icone: 'credit-card',
      secao: 'operacao',
      permissao: 'cobranca:parcela:ver',
    },
  ],
};
