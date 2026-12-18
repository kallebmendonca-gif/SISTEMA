import type { SituacaoRgp } from './servicos/codigosDefeso';
import type { TomSemantico } from '../../../design-system';

export type SituacaoDefeso =
  | 'em_preparacao'
  | 'preparado'
  | 'em_analise'
  | 'notificado'
  | 'deferido'
  | 'indeferido';

export type TipoClienteDefeso = 'metade' | 'manutencao';

/** um cliente dentro de um ciclo do Defeso */
export interface ServicoDefeso {
  id: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiaoCodigo: number | null;
  regiaoNome: string;
  localidadeNome: string;
  situacao: SituacaoDefeso;
  tom: TomSemantico;
  tipoCliente: TipoClienteDefeso | null;
  rgpSituacao: SituacaoRgp | null;
  /** setor que trata o cliente antes de seguir (Judicial, Sucesso do Cliente) */
  setor: string | null;
  reap: boolean;
  gps: boolean;
  requerimentoEm: string | null;
  protocolo: string | null;
  notificadoEm: string | null;
  prazoNotificacao: string | null;
  exigencia: string | null;
  deferidoEm: string | null;
  motivo: string | null;
  govNivel: string;
  govSituacao: string;
  deve: boolean;
  /** só para quem vê pagamentos */
  saldo: number | null;
}

export interface AvisosCicloDefeso {
  notificados: number;
  vencidos: number;
  devem: number;
  saldo: number | null;
}

export interface ListaCicloDefeso {
  servicos: ServicoDefeso[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoDefeso, number>>;
  avisos: AvisosCicloDefeso;
}

export interface FiltrosCicloDefeso {
  ciclo: string;
  situacao?: SituacaoDefeso | '';
  regiaoId?: string;
  tipo?: TipoClienteDefeso | '';
  pendencia?: 'reap' | 'gps' | '';
  saldo?: boolean;
  vencidos?: boolean;
  busca?: string;
  pagina?: number;
}

export type CobrancaManutencao = 'primeira' | 'dividir';

/** honorários do ciclo como a tela edita (valores no formato do campo de moeda) */
export interface HonorariosEditaveis {
  /** Tudo na 1ª parcela: valor por parcela, vezes as parcelas */
  metade: string;
  /** Em cada parcela: o valor de cada parcela, na ordem */
  metadeParcelas: string[];
  manutencao: string;
  metadeCobranca: CobrancaManutencao;
  manutencaoCobranca: CobrancaManutencao;
  /** taxas que o escritório adianta e cobra na parcela, por fora dos honorários */
  taxas: TaxaCicloEditavel[];
}

export type ClassificacaoTaxa = 'metade' | 'manutencao' | 'todas';

export interface TaxaCicloEditavel {
  descricao: string;
  valor: string;
  classificacao: ClassificacaoTaxa;
  /** em que parcela entra (1, 2, …) */
  parcela: string;
}

export interface CicloEditavel {
  id: string;
  honorarios: HonorariosEditaveis;
  emUso: boolean;
  /** AAAA-MM-DD, calculadas pela API no automático */
  abertura?: string | null;
  fechamento?: string | null;
  situacaoJanela?: 'aguardando' | 'aberto' | 'fechado' | null;
  /** a janela de cada portaria ativa: abre antes do início dela, fecha depois */
  janelasPortarias?: Array<{ portaria: string; abertura: string; fechamento: string }>;
}

export interface PortariaEditavel {
  id?: string;
  numero: string;
  agua: 'doce' | 'salgada';
  inicio: string;
  fim: string;
  ativa: boolean;
  periodos: string[];
  parcelas: string;
  emUso: boolean;
}

export interface ConfiguracaoDefesoEditavel {
  ciclos: CicloEditavel[];
  cicloEntrada: string;
  /** ciclo em andamento: os posteriores só se preparam (não mudam de etapa) */
  cicloAtual: string;
  /** dias antes do início do defeso em que o ciclo abre; vazio = manual */
  abrirDias: string;
  /** dias depois do início do defeso em que o ciclo fecha (deixa de receber clientes) */
  fecharDias: string;
  portarias: PortariaEditavel[];
}

/** um cliente no ciclo, aberto pela lista: o requerimento e o histórico */
export interface RequerimentoDefeso {
  id: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiaoCodigo: number | null;
  regiaoNome: string;
  localidadeNome: string;
  ciclo: string;
  situacao: SituacaoDefeso;
  tipoCliente: TipoClienteDefeso | null;
  portaria: string | null;
  primeiroRecebimento: string | null;
  rgpSituacao: SituacaoRgp | null;
  rgpTipo: string | null;
  rgpData: string | null;
  rgpNumero: string | null;
  setor: string | null;
  tratamento: TratamentoServicoDefeso | null;
  reap: boolean;
  gps: boolean;
  requerimentoEm: string | null;
  protocolo: string | null;
  notificadoEm: string | null;
  prazoNotificacao: string | null;
  exigencia: string | null;
  deferidoEm: string | null;
  motivo: string | null;
  saldo: number | null;
  podeEditar: boolean;
  /** se a API enviou explicitamente pode_editar */
  podeEditarServidor?: boolean;
  /** informar o dia em que o cliente recebeu a parcela (Financeiro ou Defeso) */
  podeReceber: boolean;
  /** valor da parcela e pagamentos (Financeiro) */
  podeBaixar: boolean;
  /** quando true, a situação do requerimento fica travada */
  etapaTravada: boolean;
  /** recurso vinculado ao serviço, quando já aberto */
  recursoId: string | null;
}

export interface TratamentoServicoDefeso {
  setor: 'sucesso_cliente' | 'judicial' | null;
  desde: string;
  observacao: string | null;
}

export interface ItemTratamentoDefeso {
  servicoId: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiao: { id: string; nome: string } | null;
  localidade: string | null;
  ciclo: string;
  rgp: {
    situacao: SituacaoRgp;
    tipo: string | null;
    data: string | null;
  };
  setor: 'sucesso_cliente' | 'judicial';
  desde: string;
  dias: number;
}

export interface ContagemTratamentoDefeso {
  sucesso_cliente: number;
  judicial: number;
}

export interface ListaTratamentoDefeso {
  itens: ItemTratamentoDefeso[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: ContagemTratamentoDefeso | null;
}

export interface FiltrosTratamentoDefeso {
  ciclo: string;
  busca?: string;
  setor?: 'sucesso_cliente' | 'judicial' | '';
  rgp?: SituacaoRgp | '';
  regiaoId?: string;
  pagina?: number;
}

export interface RespostaSalvarRgpDefeso {
  setor: 'sucesso_cliente' | 'judicial' | null;
}

export interface EventoRequerimento {
  id: string;
  acao: string;
  dados: Record<string, { de: unknown; para: unknown }> | null;
  em: string;
  autor: string | null;
}

/** a etapa como a tela edita (datas em AAAA-MM-DD) */
export interface EtapaRequerimento {
  /** a entrada no ciclo: corrige-se até o requerimento sair */
  ciclo: string;
  tipoCliente: string;
  portaria: string;
  primeiroRecebimento: string;
  situacao: SituacaoDefeso;
  reap: boolean;
  gps: boolean;
  requerimentoEm: string;
  protocolo: string;
  notificadoEm: string;
  exigencia: string;
  deferidoEm: string;
  motivo: string;
}

export type SituacaoParcela = 'aguardando' | 'a_vencer' | 'atrasada' | 'paga';
export type FormaPagamento = 'dinheiro' | 'pix' | 'boleto' | 'cartao';

/** valores em dinheiro vêm nulos para quem não vê pagamentos */
export interface ParcelaCobranca {
  numero: number;
  valor: number | null;
  recebidoEm: string | null;
  vencimento: string | null;
  /** quando o benefício está programado para sair */
  previstoEm: string | null;
  situacao: SituacaoParcela;
  diasAtraso: number;
  multa: number | null;
  juros: number | null;
  total: number | null;
  pago: number | null;
  saldo: number | null;
  /** além dos honorários: taxas, adicionais, multa e juros trazidos, descontos (editados na Cobrança) */
  itens: Array<{ tipo: 'taxa' | 'adicional' | 'encargos' | 'desconto'; descricao: string; valor: number }>;
}

export interface PagamentoCobranca {
  id: string;
  parcela: number | null;
  valor: number;
  pagoEm: string;
  forma: FormaPagamento;
  registradoPor: string | null;
}

export interface CobrancaServico {
  parcelas: ParcelaCobranca[];
  pagamentos: PagamentoCobranca[];
  saldoAnterior: number | null;
  deve: number | null;
  veValores: boolean;
}

export interface NovoPagamento {
  parcela: string;
  valor: string;
  pagoEm: string;
  forma: FormaPagamento | '';
}
