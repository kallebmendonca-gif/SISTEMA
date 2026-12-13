export type CategoriaLancamento =
  | 'custo_fixo'
  | 'custo_variavel'
  | 'despesa_fixa'
  | 'despesa_variavel';

export type PeriodoResultado = 'mes' | 'ano' | 'acumulado';

export type AbaRepasse = 'aguardando' | 'recebidos';

export interface UnidadeFinanceiro {
  id: string; // 'sede' | 'reg-1' | 'reg-2' | 'reg-3'
  nome: string;
  ehSede: boolean;
}

export interface SubcategoriaFinanceiro {
  chave: string;
  id?: string;
  categoria: CategoriaLancamento;
  rotulo: string;
  ativo: boolean;
  emUso: boolean;
}

export interface ConfiguracaoFinanceiro {
  subcategorias: SubcategoriaFinanceiro[];
}

export interface LancamentoFinanceiro {
  id: string;
  competencia: string; // YYYY-MM
  unidadeId: string; // 'sede' ou regiaoId
  unidadeNome: string;
  categoria: CategoriaLancamento;
  subcategoriaId: string;
  subcategoriaRotulo: string;
  descricao: string;
  valor: number;
  recorrente: boolean;
  observacao: string;
}

export interface PayloadLancamentoFinanceiro {
  competencia: string;
  unidadeId: string;
  categoria: CategoriaLancamento;
  subcategoriaId: string;
  descricao: string;
  valor: number;
  recorrente: boolean;
  observacao: string;
}

export interface FiltrosLancamentos {
  busca?: string;
  mes?: string;
  regiao?: string;
  categoria?: string;
}

export interface ResumoCopiaFixos {
  mesOrigem: string;
  mesDestino: string;
  quantidade: number;
  total: number;
}

export interface LinhaDre {
  id: string;
  rotulo: string;
  nivel: 0 | 1 | 2;
  destaque?: boolean;
  ehPercentual?: boolean;
  /** Quando preenchido, clicar na célula abre /financeiro/lancamentos filtrado */
  categoriaDrilldown?: CategoriaLancamento;
  valoresPorUnidade: Record<string, number>;
  consolidado: number;
}

export interface PontoEvolucaoMensal {
  mes: string; // YYYY-MM
  rotuloMes: string; // Jan/26
  receita: number;
  saidas: number;
  resultado: number;
}

export interface ComparativoRegional {
  unidadeId: string;
  nome: string;
  receita: number;
  saidas: number;
  resultado: number;
  pontoEquilibrio: number;
}

export interface IndicadoresResultado {
  receita: number;
  saidas: number;
  resultado: number;
  margemLiquidaPct: number;
  margemContribuicao: number;
  margemContribuicaoPct: number;
  pontoEquilibrioReais: number;
  pontoEquilibrioClientes: number;
  margemSegurancaPct: number;
}

export interface RespostaResultadoFinanceiro {
  periodo: PeriodoResultado;
  referencia: string; // YYYY-MM ou YYYY
  visao: string; // 'consolidado' | 'sede' | regiaoId
  unidades: UnidadeFinanceiro[];
  indicadores: IndicadoresResultado;
  evolucao12Meses: PontoEvolucaoMensal[];
  comparativoRegioes: ComparativoRegional[];
  dre: LinhaDre[];
}

export interface LinhaRelatorioMensal {
  mes: string; // YYYY-MM
  rotuloMes: string;
  entradasDefeso: number;
  entradasCloser: number;
  entradasExito: number;
  entradasTotal: number;
  saidasCustosFixos: number;
  saidasCustosVariaveis: number;
  saidasDespesasFixas: number;
  saidasDespesasVariaveis: number;
  saidasFolha: number;
  saidasComissoes: number;
  saidasTotal: number;
  resultado: number;
}

export interface BlocoRelatorioUnidade {
  id: string; // 'consolidado' | 'sede' | regiaoId
  nome: string;
  linhas: LinhaRelatorioMensal[];
  totalAnual: LinhaRelatorioMensal;
}

export interface RespostaRelatorioAnual {
  ano: string;
  blocos: BlocoRelatorioUnidade[];
}

export interface ItemRepasseFinanceiro {
  id: string;
  clienteId: string;
  clienteNome: string;
  clienteCpf: string;
  regiaoId: string;
  regiaoNome: string;
  origem: 'defeso' | 'previdenciario' | 'closer' | 'judicial';
  criterios: string[];
  encaminhadoEm: string; // YYYY-MM-DD
  observacaoOrigem: string;
  recebido: boolean;
  recebidoEm: string | null;
  observacaoFinanceiro: string | null;
}

export interface RespostaRepassesFinanceiro {
  contagem: {
    aguardando: number;
    recebidos: number;
  };
  itens: ItemRepasseFinanceiro[];
}
