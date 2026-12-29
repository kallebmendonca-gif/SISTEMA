export type TipoLancamento = 'receita' | 'despesa';
export type SituacaoLancamento = 'aberto' | 'atrasado' | 'pago';
export type OrigemLancamento = 'manual' | 'recebimento' | 'comissao' | 'folha';

export interface Lancamento {
  id: string;
  tipo: TipoLancamento;
  descricao: string;
  beneficiario: string | null;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
  contaId: string | null;
  contaRotulo: string | null;
  categoriaId: string | null;
  categoriaRotulo: string | null;
  /** só do gasto, pela categoria */
  classificacao: string | null;
  /** só do gasto */
  centroId: string | null;
  centroRotulo: string | null;
  regiaoId: string | null;
  regiaoNome: string | null;
  /** repartido entre regiões (a comissão pelas vendas) */
  rateado: boolean;
  modulo: string | null;
  moduloNome: string | null;
  origem: OrigemLancamento;
  observacao: string;
  /** AAAA-MM */
  competencia: string;
  processoId: string | null;
  processoNumero: string | null;
  situacao: SituacaoLancamento;
}

export interface ResumoLancamentos {
  aReceber: number;
  aPagar: number;
  receberAtrasado: number;
  pagarAtrasado: number;
  recebido: number;
  pago: number;
}

export interface RespostaLancamentos {
  itens: Lancamento[];
  total: number;
  pagina: number;
  por_pagina: number;
  resumo: ResumoLancamentos;
}

export interface FiltrosLancamentos {
  busca?: string;
  tipo?: string;
  situacao?: string;
  conta?: string;
  categoria?: string;
  origem?: string;
  /** só dos gastos */
  centro?: string;
  /** só das receitas */
  regiao?: string;
  de?: string;
  ate?: string;
  pagina?: number;
}

export interface PayloadLancamento {
  tipo?: TipoLancamento;
  descricao?: string;
  beneficiario?: string | null;
  valor?: number | null;
  vencimento?: string;
  pagoEm?: string | null;
  contaId?: string | null;
  categoriaId?: string | null;
  centroId?: string | null;
  regiaoId?: string | null;
  modulo?: string | null;
  observacao?: string;
  competencia?: string;
  processoId?: string | null;
}

export interface Transferencia {
  id: string;
  deConta: string;
  deRotulo: string;
  paraConta: string;
  paraRotulo: string;
  valor: number;
  data: string;
  observacao: string;
  autor: string | null;
}

export interface RespostaTesouraria {
  de: string;
  ate: string;
  contas: Array<{ id: string; rotulo: string; saldo: number }>;
  semConta: number;
  itens: Transferencia[];
}

export interface PayloadTransferencia {
  deConta: string;
  paraConta: string;
  valor: number | null;
  data: string;
  observacao: string;
}

export interface ProcessoFinanceiro {
  id: string;
  numero: string;
  cliente: string;
}

export interface ContaFinanceiro {
  chave: string;
  id?: string;
  rotulo: string;
  saldoInicial: number;
  ativo: boolean;
  emUso: boolean;
}

/** especial: dinheiro de terceiros e participações societárias */
export type GrupoFinanceiro = 'receita' | 'gasto' | 'especial';
export type GrupoDre = 'receita' | 'custo' | 'despesa';
export type ClassificacaoContabil = 'custo_direto' | 'custo_fixo' | 'custo_variavel' | 'despesa_fixa' | 'despesa_variavel';

/** o grupo do plano de contas (1, 2, 3…) */
export interface ClasseFinanceiro {
  chave: string;
  id?: string;
  /** vazio: o servidor numera ao salvar */
  codigo: string;
  rotulo: string;
  grupo: GrupoFinanceiro;
  ativo: boolean;
}

/** a conta do plano (1.1, 1.2…): fica numa classe, pela chave */
export interface CategoriaFinanceiro {
  chave: string;
  id?: string;
  codigo: string;
  rotulo: string;
  classe: string;
  tipo: TipoLancamento;
  /** só do gasto */
  classificacao: ClassificacaoContabil | null;
  /** entra no DRE (empréstimo, aporte e aplicação, não) */
  resultado: boolean;
  ativo: boolean;
  emUso: boolean;
}

export interface CentroCusto {
  chave: string;
  id?: string;
  rotulo: string;
  /** recebe os gastos automáticos da região */
  regiao: string | null;
  ativo: boolean;
  emUso: boolean;
}

export interface OpcaoCorte {
  id: string;
  nome: string;
}

export interface ConfiguracaoFinanceiro {
  contas: ContaFinanceiro[];
  classes: ClasseFinanceiro[];
  categorias: CategoriaFinanceiro[];
  centros: CentroCusto[];
  /** o centro dos gastos automáticos sem região */
  centroSede: string | null;
  regioes: OpcaoCorte[];
  modulos: OpcaoCorte[];
  produtos: OpcaoCorte[];
  ciclos: OpcaoCorte[];
  contaPorForma: Record<string, string>;
  categoriaPorModulo: Record<string, string>;
  /** taxa, adicional, multa e juros recebidos: categoria própria (sem: a do módulo) */
  categoriaPorParte: Record<string, string>;
  categoriaComissoes: string | null;
  /** o que o provedor de cobrança desconta de cada pagamento */
  categoriaTarifa?: string | null;
  /** cada parte da folha: categoria do gasto */
  categoriaPorFolha: Record<string, string>;
  modulosRecebimento: Array<{ id: string; nome: string }>;
  partesRecebimento: Array<{ id: string; nome: string }>;
  partesFolha: Array<{ id: string; nome: string }>;
}

export interface DiaFluxo {
  data: string;
  entradas: number;
  saidas: number;
  aReceber: number;
  aPagar: number;
  saldo: number;
  saldoPrevisto: number;
}

export interface RespostaFluxo {
  de: string;
  ate: string;
  saldoInicial: number;
  contas: Array<{ id: string; rotulo: string; saldo: number }>;
  semConta: number;
  dias: DiaFluxo[];
}

export type RegimeDre = 'competencia' | 'caixa';

export interface ValoresDre {
  valores: number[];
  total: number;
}

export interface CortesDre {
  centro?: string;
  regiao?: string;
  modulo?: string;
  produto?: string;
  ciclo?: string;
}

export interface RespostaDre {
  ano: number;
  regime: RegimeDre;
  meses: string[];
  grupos: Array<
    ValoresDre & {
      grupo: GrupoDre;
      classes: Array<
        ValoresDre & {
          id: string | null;
          rotulo: string;
          categorias: Array<ValoresDre & { id: string; codigo: string; rotulo: string }>;
        }
      >;
    }
  >;
  /** o que mexe no caixa sem ser resultado */
  foraDoResultado: ValoresDre;
  resultado: Record<'receitas' | 'custos' | 'lucroBruto' | 'despesas' | 'resultado', ValoresDre>;
}

/** os gastos do mês e do anterior em um grupo do plano e um centro de custo */
export interface GastoMes {
  grupo: string | null;
  grupoRotulo: string;
  centro: string | null;
  centroRotulo: string;
  atual: number;
  anterior: number;
}

export type SituacaoExtrato = 'pendente' | 'conciliado' | 'ignorado';

/** o lançamento que pode ser o do item do extrato */
export interface SugestaoExtrato {
  id: string;
  tipo: TipoLancamento;
  descricao: string;
  beneficiario: string | null;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
}

/** a parcela em aberto de um cliente em que o depósito pode dar baixa */
export interface ParcelaExtrato {
  id: string;
  cliente: string;
  pagador: string | null;
  descricao: string;
  vencimento: string | null;
  /** o que faltava no dia do depósito */
  saldo: number;
  /** o nome de quem depositou é o do cliente ou do pagador */
  nomeConfere: boolean;
}

export interface ItemExtrato {
  id: string;
  conta: string;
  data: string;
  /** positivo entra, negativo sai */
  valor: number;
  descricao: string;
  situacao: SituacaoExtrato;
  lancamentoDescricao: string | null;
  sugestoes: SugestaoExtrato[];
  parcelas: ParcelaExtrato[];
  /** deu baixa na parcela de um cliente */
  daBaixa: boolean;
}

export interface RespostaExtrato {
  itens: ItemExtrato[];
  pendentes: number;
  podeEditar: boolean;
  /** pode dar baixa em parcela de cliente */
  podeReceber: boolean;
}
