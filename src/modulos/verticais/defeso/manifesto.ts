import { lazy } from 'react';
import type { ConfigEscritorio, ItemMenu, ManifestoModulo } from '../../../nucleo/tipos';

const TelaDefeso = lazy(() => import('./telas/TelaDefeso'));
const CartaoInicioDefeso = lazy(() => import('./componentes/CartaoInicioDefeso'));

export function gerarMenuDefeso(config: ConfigEscritorio): ItemMenu[] {
  const nomeModulo = config.escritorio.rotulos.defeso ?? 'Defeso';
  const ciclos = config.defeso.ciclos;

  const usarUnificado =
    config.defeso.menuUnificado ||
    ciclos.every((ciclo) => !ciclo.itemDeMenuProprio);

  if (usarUnificado) {
    const primeiroCiclo = ciclos[ciclos.length - 1]?.id ?? '2028';
    return [
      {
        id: 'defeso-unificado',
        rotulo: nomeModulo,
        caminho: `/defeso/${primeiroCiclo}`,
        icone: 'waves',
        secao: 'verticais',
        permissao: 'defeso:cliente:ver',
      },
    ];
  }

  return ciclos.map((ciclo) => ({
    id: `defeso-${ciclo.id}`,
    rotulo: ciclo.rotulo,
    caminho: `/defeso/${ciclo.id}`,
    icone: ciclo.campanha?.ativa ? 'target' : 'waves',
    secao: 'verticais',
    permissao: 'defeso:cliente:ver',
  }));
}

export const manifestoDefeso: ManifestoModulo = {
  id: 'defeso',
  tipo: 'vertical',
  nome: 'Defeso',
  descricao: 'Gestão de Seguro-Defeso por ciclos configuráveis com campanha ligável.',
  icone: 'waves',
  dependeDe: ['clientes', 'rh'],
  permissoes: [
    { chave: 'defeso:cliente:ver', rotulo: 'Consultar clientes e ciclos do Defeso' },
    { chave: 'defeso:cliente:criar', rotulo: 'Lançar novo cliente no ciclo' },
    { chave: 'defeso:validacao:executar', rotulo: 'Validar e rejeitar cadastros na campanha' },
    { chave: 'defeso:pagamento:ver', rotulo: 'Visualizar valores a pagar e parcelas' },
    { chave: 'defeso:campanha:ver', rotulo: 'Acessar painel e abas de campanha' },
    { chave: 'defeso:config:editar', rotulo: 'Criar ciclos e configurar campanha do Defeso' },
  ],
  rotas: [
    {
      caminho: '/defeso',
      permissao: 'defeso:cliente:ver',
      componente: TelaDefeso,
    },
    {
      caminho: '/defeso/:ciclo',
      permissao: 'defeso:cliente:ver',
      componente: TelaDefeso,
    },
  ],
  menu: gerarMenuDefeso,
  cartoesInicio: [
    {
      id: 'inicio-defeso',
      moduloId: 'defeso',
      permissao: 'defeso:cliente:ver',
      componente: CartaoInicioDefeso,
    },
  ],
  contribuicoes: {
    'cliente.servicos': [
      {
        id: 'serv-defeso-2028',
        moduloId: 'defeso',
        modulo: 'Defeso',
        titulo: 'Seguro-Defeso 2028',
        situacao: 'Em liberação',
        tom: 'marca',
        atualizadoEm: '2026-12-09',
        saldoRemanescente: 420,
        caminho: '/defeso/2028',
        icone: 'waves',
        permissao: 'defeso:cliente:ver',
      },
      {
        id: 'serv-defeso-2027',
        moduloId: 'defeso',
        modulo: 'Defeso',
        titulo: 'Seguro-Defeso 2027',
        situacao: 'Pago',
        tom: 'sucesso',
        atualizadoEm: '2026-06-14',
        saldoRemanescente: 0,
        caminho: '/defeso/2027',
        icone: 'waves',
        permissao: 'defeso:cliente:ver',
      },
    ],
    'cobranca.origens': [
      {
        id: 'orig-defeso-2027',
        moduloId: 'defeso',
        nomeOrigem: 'Seguro-Defeso (Ciclos 2027 e 2028)',
        parcelasPendentes: 64,
        valorPrevisto: 89600,
        permissao: 'defeso:pagamento:ver',
      },
    ],
    pendencias: [
      {
        id: 'pend-defeso-validacao',
        moduloId: 'defeso',
        titulo: 'Fila de validação da campanha Defeso 2028',
        descricao: '18 cadastros aguardam conferência de documentos no prazo.',
        quantidade: 18,
        tom: 'alerta',
        caminho: '/defeso/2028',
        permissao: 'defeso:validacao:executar',
      },
    ],
  },
};
