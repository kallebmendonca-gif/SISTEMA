import { lazy } from 'react';
import type { ManifestoModulo } from '../../../nucleo/tipos';

const TelaPrevidenciario = lazy(() => import('./telas/TelaPrevidenciario'));
const CartaoInicioPrevidenciario = lazy(
  () => import('./componentes/CartaoInicioPrevidenciario'),
);

export const manifestoPrevidenciario: ManifestoModulo = {
  id: 'previdenciario',
  tipo: 'vertical',
  nome: 'Previdenciário',
  descricao: 'Gestão de benefícios no INSS (rural, maternidade, BPC/LOAS).',
  icone: 'scale',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'previdenciario:beneficio:ver', rotulo: 'Consultar benefícios previdenciários' },
    { chave: 'previdenciario:beneficio:criar', rotulo: 'Abrir novo requerimento previdenciário' },
    { chave: 'previdenciario:beneficio:editar', rotulo: 'Atualizar exigências e status no INSS' },
    { chave: 'previdenciario:config:editar', rotulo: 'Configurar espécies e etapas do vertical' },
  ],
  rotas: [
    {
      caminho: '/previdenciario',
      permissao: 'previdenciario:beneficio:ver',
      componente: TelaPrevidenciario,
    },
  ],
  menu: () => [
    {
      id: 'previdenciario',
      rotulo: 'Previdenciário',
      caminho: '/previdenciario',
      icone: 'scale',
      secao: 'verticais',
      permissao: 'previdenciario:beneficio:ver',
    },
  ],
  cartoesInicio: [
    {
      id: 'inicio-previdenciario',
      moduloId: 'previdenciario',
      permissao: 'previdenciario:beneficio:ver',
      componente: CartaoInicioPrevidenciario,
    },
  ],
  contribuicoes: {
    'cliente.servicos': [
      {
        id: 'serv-prev-inss',
        moduloId: 'previdenciario',
        modulo: 'Previdenciário',
        titulo: 'Aposentadoria Rural',
        situacao: 'Em análise',
        tom: 'info',
        atualizadoEm: '2026-12-04',
        saldoRemanescente: 1200,
        caminho: '/previdenciario',
        icone: 'scale',
        permissao: 'previdenciario:beneficio:ver',
      },
    ],
    'cobranca.origens': [
      {
        id: 'orig-previdenciario',
        moduloId: 'previdenciario',
        nomeOrigem: 'Previdenciário (Honorários contratuais)',
        parcelasPendentes: 22,
        valorPrevisto: 41800,
        permissao: 'previdenciario:beneficio:ver',
      },
    ],
  },
};
