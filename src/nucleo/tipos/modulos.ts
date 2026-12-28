import type { EventoLinhaDoTempo } from '../../design-system';
import type { ComponentType, LazyExoticComponent, ReactNode } from 'react';
import type { DefinicaoPermissao } from './acessos';
import type { ConfigEscritorio } from './escritorio';

export type SecaoMenu = string;

export interface PropriedadesContador {
  exibir?: (total: number) => ReactNode;
}

export interface ItemMenu {
  id: string;
  rotulo: string;
  caminho: string;
  icone: string;
  secao: SecaoMenu;
  permissao?: string;
  // funções do módulo, mostradas em abas no alto da página (FuncoesModulo); a lateral só tem os módulos
  subitens?: SubitemMenu[];
  // o item entra como seções de outro item do menu (ex.: Cobrança dentro do Financeiro), logo depois da seção indicada;
  // sem o outro item no menu, aparece sozinho
  dentroDe?: { item: string; depois?: string };
}

export interface SubitemMenu {
  id: string;
  rotulo: string;
  // o caminho pode levar a seção na busca: /clientes?aba=validacao
  caminho: string;
  permissao?: string;
  // a Configuração do módulo: fica por último nas abas, com a engrenagem
  engrenagem?: boolean;
  // as páginas abaixo do caminho também são da função (ex.: /defeso/2028 em /defeso)
  comInternas?: boolean;
  /** o parâmetro da busca que abre uma ficha dentro da função (ex.: cadastro): com ele, as abas do módulo saem */
  fichaPor?: string;
  /** dentro de outro módulo, toma o lugar da função dele de mesmo id; sem isto, a de mesmo id do outro é a que fica */
  substitui?: boolean;
  // o item de menu de onde a função veio; o motor preenche
  origem?: string;
  // pendências da função: número na linha e ao lado do módulo na lateral (exibir recebe o total)
  Contador?: ComponentType<PropriedadesContador>;
}

export interface DefinicaoRota {
  caminho: string;
  permissao?: string;
  componente: LazyExoticComponent<ComponentType<Record<string, never>>>;
}

/** um caso com prazo, para o Início */
export interface CasoInicio {
  id: string;
  clienteNome: string;
  /** onde o caso está: a etapa ou o tipo do prazo */
  etapa: string;
  falta: string | null;
  /** AAAA-MM-DD */
  prazo: string;
  hora?: string | null;
  /** até quantos dias o prazo fica vermelho */
  proximo: number;
  /** o código, o nome ou o id da região do cliente */
  regiao?: string | null;
  responsavel?: string | null;
  /** o botão do caso que vence primeiro */
  acao: string;
  /** o serviço, que abre na ficha do cliente; sem ele, `caminho` */
  servico?: { id: string; clienteId: string };
  caminho?: string;
}

/** quanto há a tratar numa etapa do módulo */
export interface FilaInicio {
  rotulo: string;
  total: number;
  caminho: string;
  /** a região (código, nome ou id) de cada um do total; o que não tem região fica fora do mapa */
  regioes?: Array<string | null>;
}

/** a meta de cada região, para a visão Metas do mapa */
export interface MetasInicio {
  caminho: string;
  regioes: Array<{ regiao: string; feito: number; meta: number }>;
}

export interface ResumoInicio {
  casos: CasoInicio[];
  filas: FilaInicio[];
  metas?: MetasInicio | null;
}

/** o que o módulo conta ao Início, para quem tem a permissão */
export interface InicioModulo {
  /** quando o módulo aparece no menu com outro nome */
  rotulo?: string;
  permissao: string;
  buscar: (config: ConfigEscritorio, pode: (permissao: string) => boolean) => Promise<ResumoInicio>;
}

export interface ContribuicaoClienteServico {
  id: string;
  moduloId: string;
  modulo: string;
  titulo: string;
  situacao: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  atualizadoEm: string;
  saldoRemanescente?: number;
  caminho: string;
  icone: string;
  permissao?: string;
}

export interface ContribuicaoCobrancaOrigem {
  id: string;
  moduloId: string;
  nomeOrigem: string;
  parcelasPendentes: number;
  valorPrevisto: number;
  permissao?: string;
}

export interface ContribuicaoPendencia {
  id: string;
  moduloId: string;
  titulo: string;
  descricao: string;
  quantidade: number;
  tom: 'alerta' | 'perigo' | 'info';
  caminho: string;
  permissao?: string;
}

export type MapaContribuicoes = {
  'cliente.servicos'?: ContribuicaoClienteServico[];
  'cobranca.origens'?: ContribuicaoCobrancaOrigem[];
  pendencias?: ContribuicaoPendencia[];
};

export type PontoExtensao = keyof MapaContribuicoes;

/** o que um módulo ensina à ficha do cliente sobre os serviços dele */
export interface ServicoClienteModulo {
  permissao: string;
  /** o serviço aberto por cima da tela atual */
  Dialogo: ComponentType<{ servicoId: string; aoFechar: () => void }>;
  /** código da situação → texto */
  situacoes: Record<string, string>;
  descreverEvento: (evento: { acao: string; dados: Record<string, unknown> | null }) => Pick<
    EventoLinhaDoTempo,
    'titulo' | 'descricao' | 'mudancas' | 'tom' | 'compacto'
  >;
}

export interface ManifestoModulo {
  id: string;
  tipo: 'geral' | 'vertical';
  nome: string;
  descricao: string;
  icone: string;
  dependeDe: string[];
  /** não pode ser desligado no escritório */
  essencial?: boolean;
  /** aparece para toda pessoa com acesso, sem depender do cargo (ex.: Regras) */
  paraTodos?: boolean;
  permissoes: DefinicaoPermissao[];
  rotas: DefinicaoRota[];
  menu: (config: ConfigEscritorio) => ItemMenu[];
  inicio?: InicioModulo;
  contribuicoes?: MapaContribuicoes;
  /** módulo com serviços na ficha do cliente */
  servicoCliente?: ServicoClienteModulo;
}
