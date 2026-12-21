export type CalculoFolha = 'contabilidade' | 'sistema';
export type TipoFolha = 'mensal' | 'decimo_1' | 'decimo_2';

export interface BeneficioDp {
  id?: string;
  /** chave da lista na tela */
  chave: string;
  rotulo: string;
  valor: number;
  descontoTipo: 'percentual' | 'valor';
  desconto: number;
  ativo: boolean;
}

export interface FaixaInss {
  chave: string;
  ate: number | null;
  aliquota: number;
}

export interface FaixaIrrf extends FaixaInss {
  deducao: number;
}

export type EncargoDp = 'inss' | 'inssDecimo' | 'irrf' | 'fgts';

export interface ConfiguracaoDp {
  calculo: CalculoFolha;
  ponto: { ativo: boolean; percentuais: number[]; horasMes: number };
  beneficios: BeneficioDp[];
  adiantamento: { ativo: boolean; dia: number; percentual: number };
  diaPagamento: number;
  fgts: number;
  /** o dia e quantos meses depois do mês da folha (do IRRF, do mês do pagamento) */
  encargos: Record<EncargoDp, { dia: number; meses: number }>;
  inss: FaixaInss[];
  irrf: FaixaIrrf[];
}

export interface LinhaConta {
  rotulo: string;
  valor: number;
}

export interface TotaisFolha {
  proventos: number;
  descontos: number;
  liquido: number;
  inss: number;
  irrf: number;
  fgts: number;
  pessoas: number;
}

export interface ResumoFolha {
  id: string;
  mes: string;
  tipo: TipoFolha;
  rotulo: string;
  situacao: 'aberta' | 'fechada';
  pagamentoEm: string | null;
  totais: TotaisFolha;
}

export interface ItemFolha {
  pessoaId: string;
  nome: string;
  cargo: string | null;
  salario: number;
  bonificacao: number;
  gratificacao: number;
  outrosProventos: number;
  faltasDias: number;
  atrasosHoras: number;
  horasExtras: Record<string, number>;
  outrosDescontos: number;
  adiantamento: number;
  inss: number;
  irrf: number;
  fgts: number;
  avos: number | null;
  observacao: string;
  proventos: LinhaConta[];
  descontos: LinhaConta[];
  totalProventos: number;
  totalDescontos: number;
  liquido: number;
}

export interface Folha extends ResumoFolha {
  calculo: CalculoFolha;
  ponto: { ativo: boolean; percentuais: number[]; horasMes: number };
  adiantamento: boolean;
  pagamentoSugerido: string;
  itens: ItemFolha[];
}

export type SituacaoFerias = 'em_aquisicao' | 'a_gozar' | 'vencida' | 'gozada';

export interface PeriodoFerias {
  inicio: string;
  fim: string;
  limite: string;
  gozados: number;
  situacao: SituacaoFerias;
}

export interface OcorrenciaDp {
  id: string;
  tipo: 'ferias' | 'afastamento';
  motivo: string;
  inicio: string;
  fim: string;
  observacao: string;
  autor: string | null;
}

export interface PessoaDp {
  id: string;
  nome: string;
  cargo: string | null;
  admissao: string;
  desligamento: string | null;
  salario: number;
  beneficios: string[];
  ferias: { situacao: SituacaoFerias; limite: string; dias: number } | null;
  ausente: { tipo: 'ferias' | 'afastamento'; fim: string } | null;
  periodos: PeriodoFerias[];
  ocorrencias: OcorrenciaDp[];
}

export interface PayloadOcorrencia {
  tipo: 'ferias' | 'afastamento';
  motivo: string;
  inicio: string;
  fim: string;
  observacao: string;
}
