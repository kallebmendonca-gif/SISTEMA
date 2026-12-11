import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaCobranca = lazy(() => import('./telas/TelaCobranca'));
const CartaoInicioCobranca = lazy(() => import('./componentes/CartaoInicioCobranca'));

export const manifestoCobranca: ManifestoModulo = {
  id: 'cobranca',
  tipo: 'geral',
  nome: 'Cobrança',
  descricao: 'Controle de parcelas a receber, baixas e acordos por origem.',
  icone: 'credit-card',
  dependeDe: ['clientes'],
  permissoes: [
    { chave: 'cobranca:parcela:ver', rotulo: 'Visualizar parcelas a receber' },
    { chave: 'cobranca:parcela:baixar', rotulo: 'Registrar recebimentos e baixas' },
    { chave: 'cobranca:acordo:criar', rotulo: 'Negociar parcelas e acordos' },
    { chave: 'cobranca:config:editar', rotulo: 'Editar regras de juros e prazos' },
  ],
  rotas: [
    {
      caminho: '/cobranca',
      permissao: 'cobranca:parcela:ver',
      componente: TelaCobranca,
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
  cartoesInicio: [
    {
      id: 'inicio-cobranca',
      moduloId: 'cobranca',
      permissao: 'cobranca:parcela:ver',
      componente: CartaoInicioCobranca,
    },
  ],
};
