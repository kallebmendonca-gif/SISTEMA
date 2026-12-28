import { lazy } from 'react';
import type {
  ConfigEscritorio,
  ItemMenu,
  ManifestoModulo,
} from '../../../nucleo/tipos';
import { ID_ABA_METAS, ROTULO_ABA_METAS, SITUACOES_DEFESO } from './servicos/codigosDefeso';
import { descreverEventoDefeso } from './servicos/historicoDefeso';

const TelaDefeso = lazy(() => import('./telas/TelaDefeso'));
const TelaConfiguracaoDefeso = lazy(() => import('./telas/TelaConfiguracaoDefeso'));
const DialogoServicoDefeso = lazy(() => import('./componentes/DialogoServicoDefeso'));

/** o Defeso aparece uma vez; o ciclo se escolhe dentro dele, e /defeso abre o último escolhido */
export function gerarMenuDefeso(config: ConfigEscritorio): ItemMenu[] {
  const metas = config.defeso.ciclos.some((c) => c.metasAtivas);
  return [
    {
      id: 'defeso',
      rotulo: config.escritorio.rotulos.defeso ?? 'Defeso',
      caminho: '/defeso',
      icone: 'waves',
      secao: 'casos',
      permissao: 'defeso:cliente:ver',
      subitens: [
        { id: 'requerimentos', rotulo: 'Requerimentos', caminho: '/defeso', comInternas: true },
        ...(metas ? [{ id: 'metas', rotulo: ROTULO_ABA_METAS, caminho: `/defeso?aba=${ID_ABA_METAS}`, comInternas: true }] : []),
        { id: 'configuracao', rotulo: 'Configuração', caminho: '/defeso/configuracao', permissao: 'defeso:config:editar', engrenagem: true },
      ],
    },
  ];
}

export const manifestoDefeso: ManifestoModulo = {
  id: 'defeso',
  tipo: 'vertical',
  nome: 'Defeso',
  descricao: 'Gestão de Seguro-Defeso por ciclos configuráveis.',
  icone: 'waves',
  dependeDe: ['clientes', 'rh'],
  inicio: {
    permissao: 'defeso:cliente:ver',
    buscar: async (config) => (await import('./servicos/inicioDefeso')).buscarInicioDefeso(config),
  },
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
