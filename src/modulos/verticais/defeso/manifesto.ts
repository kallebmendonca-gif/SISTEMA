import { lazy } from 'react';
import type {
  ConfigEscritorio,
  ItemMenu,
  ManifestoModulo,
  SubitemMenu,
} from '../../../nucleo/tipos';
import { contadorTratarDefeso } from './componentes/ContadorTratarDefeso';
import { ID_ABA_METAS, ROTULO_ABA_METAS, rotuloCicloDefeso, SITUACOES_DEFESO } from './servicos/codigosDefeso';
import { descreverEventoDefeso } from './servicos/historicoDefeso';

const TelaDefeso = lazy(() => import('./telas/TelaDefeso'));
const TelaConfiguracaoDefeso = lazy(() => import('./telas/TelaConfiguracaoDefeso'));
const DialogoServicoDefeso = lazy(() => import('./componentes/DialogoServicoDefeso'));
const CartaoInicioDefeso = lazy(() => import('./componentes/CartaoInicioDefeso'));

// funções do Defeso no alto da página; sem ciclo, /defeso abre o último escolhido
function funcoesDefeso(metas: boolean, ciclo?: string): SubitemMenu[] {
  const base = ciclo ? `/defeso/${ciclo}` : '/defeso';
  const comInternas = !ciclo;
  return [
    { id: 'requerimentos', rotulo: 'Requerimentos', caminho: base, comInternas },
    { id: 'tratar', rotulo: 'A tratar', caminho: `${base}?aba=tratar`, comInternas, Contador: contadorTratarDefeso(ciclo) },
    ...(metas ? [{ id: 'metas', rotulo: ROTULO_ABA_METAS, caminho: `${base}?aba=${ID_ABA_METAS}`, comInternas }] : []),
    {
      id: 'configuracao',
      rotulo: 'Configuração',
      // a tela é a mesma; o ciclo diz a que item do menu voltar
      caminho: `/defeso/configuracao${ciclo ? `?ciclo=${ciclo}` : ''}`,
      permissao: 'defeso:config:editar',
      engrenagem: true,
    },
  ];
}

export function gerarMenuDefeso(config: ConfigEscritorio): ItemMenu[] {
  const nomeModulo = config.escritorio.rotulos.defeso ?? 'Defeso';
  const ciclos = config.defeso.ciclos.filter((ciclo) => ciclo.itemDeMenuProprio);

  // nenhum ciclo no menu: um item só, com o seletor na tela
  if (ciclos.length === 0) {
    return [
      {
        id: 'defeso-unificado',
        rotulo: nomeModulo,
        caminho: '/defeso',
        icone: 'waves',
        secao: 'verticais',
        permissao: 'defeso:cliente:ver',
        subitens: funcoesDefeso(config.defeso.ciclos.some((c) => c.metasAtivas)),
      },
    ];
  }

  return ciclos.map((ciclo) => ({
    id: `defeso-${ciclo.id}`,
    rotulo: rotuloCicloDefeso(config, ciclo.id),
    caminho: `/defeso/${ciclo.id}`,
    icone: 'waves',
    secao: 'verticais',
    permissao: 'defeso:cliente:ver',
    subitens: funcoesDefeso(Boolean(ciclo.metasAtivas), ciclo.id),
  }));
}

export const manifestoDefeso: ManifestoModulo = {
  id: 'defeso',
  tipo: 'vertical',
  nome: 'Defeso',
  descricao: 'Gestão de Seguro-Defeso por ciclos configuráveis.',
  icone: 'waves',
  dependeDe: ['clientes', 'rh'],
  cartoesInicio: [{ id: 'defeso-ciclo', moduloId: 'defeso', permissao: 'defeso:cliente:ver', componente: CartaoInicioDefeso }],
  permissoes: [
    { chave: 'defeso:cliente:ver', rotulo: 'Consultar clientes e ciclos do Defeso' },
    { chave: 'defeso:cliente:criar', rotulo: 'Lançar novo cliente no ciclo' },
    { chave: 'defeso:requerimento:editar', rotulo: 'Mudar a etapa do requerimento' },
    { chave: 'defeso:pagamento:ver', rotulo: 'Visualizar valores a pagar e parcelas' },
    { chave: 'defeso:config:editar', rotulo: 'Configurar ciclos, metas e portarias do Defeso' },
    { chave: 'app:cadastro:enviar', rotulo: 'Usar o aplicativo de cadastro' },
  ],
  rotas: [
    {
      caminho: '/defeso',
      permissao: 'defeso:cliente:ver',
      componente: TelaDefeso,
    },
    {
      caminho: '/defeso/configuracao',
      permissao: 'defeso:config:editar',
      componente: TelaConfiguracaoDefeso,
    },
    {
      caminho: '/defeso/:ciclo',
      permissao: 'defeso:cliente:ver',
      componente: TelaDefeso,
    },
  ],
  menu: gerarMenuDefeso,
  servicoCliente: {
    permissao: 'defeso:cliente:ver',
    Dialogo: DialogoServicoDefeso,
    situacoes: Object.fromEntries(Object.entries(SITUACOES_DEFESO).map(([k, v]) => [k, v.rotulo])),
    descreverEvento: descreverEventoDefeso,
  },
};
