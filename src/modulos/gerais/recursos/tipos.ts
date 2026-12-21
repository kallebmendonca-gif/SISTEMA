export type ModuloRecurso = 'defeso' | 'previdenciario';

export type SituacaoRecurso = 'andamento' | 'deferido' | 'encerrado' | 'quebra';

export type GrupoNotificacaoRecurso = 'cliente' | 'sistema';

export type FormaTratamento = 'acerto' | 'recurso';

export type SituacaoNotificacao = 'pendente' | 'em_analise' | 'liberada' | 'indeferida';

export type TipoOrigemRecurso = 'requerimento' | 'closer';

export type DestinoEncaminhamentoRecurso = 'judicial' | 'closer';

export interface NotificacaoConfig {
  id: string;
  grupo: GrupoNotificacaoRecurso;
  rotulo: string;
  ativo: boolean;
  emUso?: boolean;
}

export interface CriterioQuebraConfig {
  id: string;
  rotulo: string;
  ativo: boolean;
  emUso?: boolean;
}

export interface ConfiguracaoRecursoModulo {
  notificacoes: NotificacaoConfig[];
  criterios: CriterioQuebraConfig[];
}

export interface NotificacaoListaResumo {
  id: string;
  grupo: GrupoNotificacaoRecurso;
  rotulo: string;
  forma: FormaTratamento;
  situacao: SituacaoNotificacao;
}

export interface NotificacaoCaso {
  id: string;
  notificacao: string;
  grupo: GrupoNotificacaoRecurso;
  rotulo: string;
  forma: FormaTratamento;
  situacao: SituacaoNotificacao;
  observacao: string | null;
  atualizadoEm: string;
}

export interface NotificacaoCasoEntrada {
  notificacao: string;
  forma: FormaTratamento;
  situacao: SituacaoNotificacao;
  observacao: string;
}

export interface EncaminhamentoListaRecurso {
  destino: DestinoEncaminhamentoRecurso;
  recebido: boolean;
}

export interface ItemListaRecurso {
  id: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiao: { id: string; codigo: string; nome: string } | null;
  localidade: string;
  origem: {
    tipo: TipoOrigemRecurso;
    titulo: string;
  };
  situacao: SituacaoRecurso;
  notificacoes: NotificacaoListaResumo[];
  encaminhamento: EncaminhamentoListaRecurso | null;
  abertoEm: string;
  dias: number;
}

export interface ContagemRecursos {
  andamento: number;
  deferido: number;
  encerrado: number;
  quebra: number;
}

export interface ListaRecursosResposta {
  total: number;
  pagina: number;
  porPagina: number;
  contagem: ContagemRecursos;
  itens: ItemListaRecurso[];
}

export interface FiltrosListaRecursos {
  modulo: ModuloRecurso;
  situacao: SituacaoRecurso;
  busca?: string;
  grupo?: GrupoNotificacaoRecurso | '';
  notificacao?: string;
  forma?: FormaTratamento | '';
  regiaoId?: string;
  ciclo?: string;
  pagina?: number;
  porPagina?: number;
}

export interface PagamentoRecursoPendente {
  servicoId: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiaoId: string;
  regiaoCodigo: string;
  regiaoNome: string;
  titulo: string;
  abertoEm: string;
}

export interface RespostaPagamentosRecursos {
  itens: PagamentoRecursoPendente[];
  podeConfirmar: boolean;
}

export interface QuebraRecurso {
  criterios: string[];
  observacao: string;
  em: string;
  /** valor cobrado pela quebra: vira título na Cobrança */
  valor: number | null;
}

export interface EncerramentoRecurso {
  observacao: string;
  em: string;
}

export interface EncaminhamentoRecurso {
  id: string;
  destino: DestinoEncaminhamentoRecurso;
  em: string;
  recebidoEm: string | null;
}

export interface RecursoDetalhe {
  id: string;
  clienteId: string;
  modulo: ModuloRecurso;
  situacao: SituacaoRecurso;
  origem: {
    tipo: TipoOrigemRecurso;
    servicoId: string;
    titulo: string;
    situacao: string;
  };
  notificacoes: NotificacaoCaso[];
  quebra: QuebraRecurso | null;
  encerramento: EncerramentoRecurso | null;
  encaminhamento: EncaminhamentoRecurso | null;
  abertoEm: string;
  concluidoEm: string | null;
  dias: number;
  podeDeferir: boolean;
  sugerirQuebra: boolean;
  podeEditar: boolean;
}

export interface EventoRecurso {
  id: string;
  acao: string;
  dados: Record<string, unknown> | null;
  em: string;
  autor: string | null;
}

export interface RespostaDetalheRecurso {
  recurso: RecursoDetalhe;
  config: ConfiguracaoRecursoModulo;
  historico: EventoRecurso[];
}

export interface ServicoRecursos {
  listar(filtros: FiltrosListaRecursos): Promise<ListaRecursosResposta>;
  listarPagamentos(): Promise<RespostaPagamentosRecursos>;
  confirmarPagamento(servicoId: string, modulo: ModuloRecurso): Promise<{ recursoId: string }>;
  obter(id: string): Promise<RespostaDetalheRecurso>;
  salvarNotificacoes(id: string, notificacoes: NotificacaoCasoEntrada[]): Promise<void>;
  deferir(id: string, deferidoEm: string): Promise<void>;
  encerrar(
    id: string,
    dados: { destino: DestinoEncaminhamentoRecurso | null; observacao: string },
  ): Promise<void>;
  reabrir(id: string): Promise<void>;
  salvarQuebra(id: string, dados: { criterios: string[]; observacao: string }): Promise<void>;
  desfazerQuebra(id: string): Promise<void>;
  encaminhar(id: string, destino: DestinoEncaminhamentoRecurso): Promise<void>;
  cancelarEncaminhamento(id: string): Promise<void>;
  obterConfiguracao(modulo: ModuloRecurso): Promise<ConfiguracaoRecursoModulo>;
  salvarConfiguracao(modulo: ModuloRecurso, config: ConfiguracaoRecursoModulo): Promise<void>;
  abrirPorServico(modulo: ModuloRecurso, servicoId: string): Promise<{ recursoId: string }>;
}
