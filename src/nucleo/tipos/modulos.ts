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
  // funções do módulo, mostradas numa linha no alto da página (LinhaFuncoes); a lateral só tem os módulos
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
  // a Configuração do módulo: vira a engrenagem no fim da linha
  engrenagem?: boolean;
  // as páginas abaixo do caminho também são da função (ex.: /defeso/2028 em /defeso)
  comInternas?: boolean;
  // o item de menu de onde a função veio; o motor preenche
  origem?: string;
  // pendências da função: número na linha e ao lado do módulo na lateral; no Início, um cartão (exibir recebe o total)
  Contador?: ComponentType<PropriedadesContador>;
}

export interface DefinicaoRota {
  caminho: string;
  permissao?: string;
  componente: LazyExoticComponent<ComponentType<Record<string, never>>>;
}

export interface DefinicaoCartaoInicio {
  id: string;
  moduloId: string;
  permissao?: string;
  componente: LazyExoticComponent<ComponentType<Record<string, never>>>;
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
  cartoesInicio?: DefinicaoCartaoInicio[];
  contribuicoes?: MapaContribuicoes;
  /** módulo com serviços na ficha do cliente */
  servicoCliente?: ServicoClienteModulo;
}
