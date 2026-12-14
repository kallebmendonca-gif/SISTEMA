import { lazy } from 'react';
import type {
  ConfigEscritorio,
  ItemMenu,
  ManifestoModulo,
} from '../../../nucleo/tipos';
import { ContadorTratarDefeso } from './componentes/ContadorTratarDefeso';
import { rotuloCiclo } from './servicos/codigosDefeso';

const TelaDefeso = lazy(() => import('./telas/TelaDefeso'));
const TelaConfiguracaoDefeso = lazy(() => import('./telas/TelaConfiguracaoDefeso'));
const TelaRequerimentoDefeso = lazy(() => import('./telas/TelaRequerimentoDefeso'));
const TelaTratarDefeso = lazy(() => import('./telas/TelaTratarDefeso'));
const CartaoInicioDefeso = lazy(() => import('./componentes/CartaoInicioDefeso'));

// seções do Defeso no menu lateral; `base` é o ciclo (ou /defeso, que abre o último escolhido)
function secoesDefeso(base: string) {
  return [
    { id: 'requerimentos', rotulo: 'Requerimentos', caminho: base },
    { id: 'tratar', rotulo: 'A tratar', caminho: `${base}?aba=tratar`, Contador: ContadorTratarDefeso },
    { id: 'configuracao', rotulo: 'Configuração', caminho: '/defeso/configuracao', permissao: 'defeso:config:editar' },
  ];
}

export function gerarMenuDefeso(config: ConfigEscritorio): ItemMenu[] {
  const nomeModulo = config.escritorio.rotulos.defeso ?? 'Defeso';
  const ciclos = config.defeso.ciclos;

  const usarUnificado =
    config.defeso.menuUnificado ||
    ciclos.length === 0 ||
    ciclos.every((ciclo) => !ciclo.itemDeMenuProprio);

  if (usarUnificado) {
    return [
      {
        id: 'defeso-unificado',
        rotulo: nomeModulo,
        caminho: '/defeso',
        icone: 'waves',
        secao: 'verticais',
        permissao: 'defeso:cliente:ver',
        subitens: secoesDefeso('/defeso'),
      },
    ];
  }

  return ciclos.map((ciclo) => ({
    id: `defeso-${ciclo.id}`,
    rotulo: rotuloCiclo(ciclo.id),
    caminho: `/defeso/${ciclo.id}`,
    icone: ciclo.campanha?.ativa ? 'target' : 'waves',
    secao: 'verticais',
    permissao: 'defeso:cliente:ver',
    subitens: secoesDefeso(`/defeso/${ciclo.id}`),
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
    { chave: 'defeso:validacao:executar', rotulo: 'Validar e rejeitar cadastros na campanha' },
    { chave: 'defeso:requerimento:editar', rotulo: 'Mudar a etapa do requerimento' },
    { chave: 'defeso:pagamento:ver', rotulo: 'Visualizar valores a pagar e parcelas' },
    { chave: 'defeso:campanha:ver', rotulo: 'Acessar painel e abas de campanha' },
    { chave: 'defeso:config:editar', rotulo: 'Criar ciclos e configurar campanha do Defeso' },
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
      caminho: '/defeso/:ciclo/tratar/:servicoId',
      permissao: 'defeso:cliente:ver',
      componente: TelaTratarDefeso,
    },
    {
      caminho: '/defeso/:ciclo/:servicoId',
      permissao: 'defeso:cliente:ver',
      componente: TelaRequerimentoDefeso,
    },
    {
      caminho: '/defeso/:ciclo',
      permissao: 'defeso:cliente:ver',
      componente: TelaDefeso,
    },
  ],
  menu: gerarMenuDefeso,
};
