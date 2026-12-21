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
  /** o centro de custo: a região (vazio = Sede) */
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
  /** a região, ou sede */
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

export type GrupoFinanceiro = 'receita' | 'custo' | 'despesa';
export type NaturezaFinanceiro = 'fixa' | 'variavel';

export interface ClasseFinanceiro {
  chave: string;
  id?: string;
  rotulo: string;
  grupo: GrupoFinanceiro;
  ativo: boolean;
}

/** a conta do plano: fica numa classe (pela chave), que dá o grupo e o tipo */
export interface CategoriaFinanceiro {
  chave: string;
  id?: string;
  rotulo: string;
  classe: string;
  tipo: TipoLancamento;
  natureza: NaturezaFinanceiro;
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
  regioes: OpcaoCorte[];
  modulos: OpcaoCorte[];
  produtos: OpcaoCorte[];
  ciclos: OpcaoCorte[];
  contaPorForma: Record<string, string>;
  categoriaPorModulo: Record<string, string>;
  /** taxa, adicional, multa e juros recebidos: categoria própria (sem: a do módulo) */
  categoriaPorParte: Record<string, string>;
  categoriaComissoes: string | null;
  categoriaFolha: string | null;
  modulosRecebimento: Array<{ id: string; nome: string }>;
  partesRecebimento: Array<{ id: string; nome: string }>;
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
  regiao?: string;
  modulo?: string;
  produto?: string;
  ciclo?: string;
  natureza?: string;
}

export interface RespostaDre {
  ano: number;
  regime: RegimeDre;
  meses: string[];
  grupos: Array<
    ValoresDre & {
      grupo: GrupoFinanceiro;
      classes: Array<
        ValoresDre & {
          id: string | null;
          rotulo: string;
          categorias: Array<ValoresDre & { id: string; rotulo: string; natureza: NaturezaFinanceiro }>;
        }
      >;
    }
  >;
  resultado: Record<'receitas' | 'custos' | 'lucroBruto' | 'despesas' | 'resultado', ValoresDre>;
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
}

export interface RespostaExtrato {
  itens: ItemExtrato[];
  pendentes: number;
  podeEditar: boolean;
}
