import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCobranca = lazy(() => import('./telas/TelaCobranca'));
const TelaConfiguracaoCobranca = lazy(() => import('./telas/TelaConfiguracaoCobranca'));
const TelaClienteCobranca = lazy(() => import('./telas/TelaClienteCobranca'));
const TelaBoletos = lazy(() => import('./telas/TelaBoletos'));
const TelaLembretesCobranca = lazy(() => import('./telas/TelaLembretesCobranca'));

export const manifestoCobranca: ManifestoModulo = {
  id: 'cobranca',
  tipo: 'geral',
  nome: 'Cobrança',
  descricao: 'Títulos a receber de todos os módulos, pagamentos, acordos, contatos e lembretes.',
  icone: 'credit-card',
  dependeDe: ['clientes'],
  permissoes: [
    { chave: 'cobranca:parcela:ver', rotulo: 'Visualizar parcelas a receber' },
    { chave: 'cobranca:parcela:baixar', rotulo: 'Lançar pagamentos e valores das parcelas' },
    { chave: 'cobranca:contato:registrar', rotulo: 'Registrar contatos e lembretes' },
    { chave: 'cobranca:acordo:negociar', rotulo: 'Criar e cancelar acordos' },
    { chave: 'cobranca:config:editar', rotulo: 'Editar prazo, multa, juros e régua de lembretes' },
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
      caminho: '/cobranca/boletos',
      permissao: 'cobranca:parcela:ver',
      componente: TelaBoletos,
    },
    {
      caminho: '/cobranca/lembretes',
      permissao: 'cobranca:parcela:ver',
      componente: TelaLembretesCobranca,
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
      secao: 'operacao',
      permissao: 'cobranca:parcela:ver',
    },
  ],
};
