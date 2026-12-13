export type ModuloRecurso = 'defeso' | 'previdenciario';

export type SituacaoRecurso = 'andamento' | 'finalizado' | 'quebra';

export type GrupoMotivoRecurso = 'cliente' | 'sistema';

export type DestinoEncaminhamentoRecurso = 'closer' | 'judicial' | 'financeiro';

export interface MotivoRecursoConfig {
  id: string;
  grupo: GrupoMotivoRecurso;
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
  motivos: MotivoRecursoConfig[];
  criterios: CriterioQuebraConfig[];
}

export interface MotivoRecursoResumo {
  id: string;
  grupo: GrupoMotivoRecurso;
  rotulo: string;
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
  regiao: { id: string; nome: string } | null;
  localidade: string;
  origem: {
    modulo: ModuloRecurso;
    titulo: string;
  };
  situacao: SituacaoRecurso;
  motivos: MotivoRecursoResumo[];
  encaminhado: EncaminhamentoListaRecurso | null;
  abertoEm: string;
  dias: number;
}

export interface ContagemRecursos {
  andamento: number;
  finalizado: number;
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
  grupo?: GrupoMotivoRecurso | '';
  motivo?: string;
  regiao?: string;
  ciclo?: string;
  pagina?: number;
}

export interface QuebraRecurso {
  criterios: string[];
  observacao: string;
  em: string;
}

export interface EncaminhamentoRecurso {
  destino: DestinoEncaminhamentoRecurso;
  em: string;
  recebidoEm: string | null;
}

export interface RecursoDetalhe {
  id: string;
  clienteId: string;
  modulo: ModuloRecurso;
  origem: {
    servicoId: string;
    titulo: string;
  };
  situacao: SituacaoRecurso;
  motivos: string[];
  observacao: string;
  finalizadoEm: string | null;
  quebra: QuebraRecurso | null;
  encaminhamento: EncaminhamentoRecurso | null;
  podeEditar: boolean;
  /** usado apenas como fallback visual quando o cliente ainda não vem do backend */
  clienteResumo?: {
    nome: string;
    cpf: string;
    regiaoNome?: string | null;
    localidadeNome?: string | null;
  };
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
  obter(id: string): Promise<RespostaDetalheRecurso>;
  salvarPendencias(id: string, dados: { motivos: string[]; observacao: string }): Promise<void>;
  finalizar(id: string): Promise<void>;
  reabrir(id: string): Promise<void>;
  salvarQuebra(id: string, dados: { criterios: string[]; observacao: string }): Promise<void>;
  desfazerQuebra(id: string): Promise<void>;
  encaminhar(id: string, destino: DestinoEncaminhamentoRecurso): Promise<void>;
  cancelarEncaminhamento(id: string): Promise<void>;
  obterConfiguracao(modulo: ModuloRecurso): Promise<ConfiguracaoRecursoModulo>;
  salvarConfiguracao(modulo: ModuloRecurso, config: ConfiguracaoRecursoModulo): Promise<void>;
  abrirPorServico(
    modulo: ModuloRecurso,
    servicoId: string,
    contexto?: {
      clienteId?: string;
      nome?: string;
      cpf?: string;
      regiao?: { id: string; nome: string } | null;
      localidade?: string;
      tituloOrigem?: string;
    },
  ): Promise<{ recursoId: string }>;
}
