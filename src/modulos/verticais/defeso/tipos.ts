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
}

export interface AvisosCicloDefeso {
  notificados: number;
  vencidos: number;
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
  vencidos?: boolean;
  busca?: string;
  pagina?: number;
  porPagina?: number;
}

export type CobrancaManutencao = 'primeira' | 'dividir';

/** honorários do ciclo como a tela edita (valores no formato do campo de moeda) */
export interface HonorariosEditaveis {
  /** valor da parcela do benefício no ciclo (moeda) */
  parcelaBeneficio: string;
  /** Metade: percentual da parcela do benefício */
  metadePercentual: string;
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
  /** tem o próprio item no menu */
  metasAtivas: boolean;
  /** só as regiões preenchidas */
  metas: MetaRegiaoEditavel[];
  emUso: boolean;
  /** AAAA-MM-DD, calculadas pela API no automático */
  abertura?: string | null;
  fechamento?: string | null;
  situacaoJanela?: 'aguardando' | 'aberto' | 'fechado' | null;
  /** a janela de cada portaria ativa: abre antes do início dela, fecha depois */
  janelasPortarias?: Array<{ portaria: string; abertura: string; fechamento: string }>;
}

export interface MetaRegiaoEditavel {
  regiaoId: string;
  meta: string;
  /** AAAA-MM-DD */
  prazo: string;
}

/** % da meta que a projeção precisa alcançar, e as semanas da média */
export interface LimitesMetasEditaveis {
  noRitmo: string;
  atencao: string;
  semanas: string;
}

export type SituacaoMeta = 'sem_meta' | 'batida' | 'no_ritmo' | 'atencao' | 'critico' | 'sem_historico' | 'nao_batida';

export interface MetaRegiao {
  id: string;
  codigo: number;
  nome: string;
  meta: number;
  prazo: string | null;
  /** clientes que contam para a meta */
  validados: number;
  /** validados que ainda não contam por causa do RGP; null: a API não informa */
  semRgp: number | null;
  emValidacao: number;
  falta: number;
  percentual: number | null;
  /** clientes por semana até o prazo; null: o prazo acabou */
  necessario: number | null;
  media: number;
  situacao: SituacaoMeta;
}

export interface PainelMetasDefeso {
  total: { meta: number; validados: number; semRgp: number | null; emValidacao: number; falta: number; percentual: number | null };
  /** todas as regiões com meta do escritório, mesmo as que a pessoa não vê; batida: todas alcançaram a sua */
  global: { regioes: number; batidas: number; batida: boolean };
  regioes: MetaRegiao[];
  caminho: Array<{ semana: string; realizado?: number; necessario?: number; ritmo?: number }>;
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
  /** dias para responder a notificação, contados dela */
  prazoNotificacaoDias: string;
  metasLimites: LimitesMetasEditaveis;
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
  podeEditar: boolean;
  /** se a API enviou explicitamente pode_editar */
  podeEditarServidor?: boolean;
  /** abre a ficha de cobrança do cliente, onde ficam o recebimento, o valor e os pagamentos */
  podeCobranca: boolean;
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
  porPagina?: number;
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

/** a entrada no ciclo: corrige-se até o requerimento sair */
export interface EntradaDefeso {
  ciclo: string;
  tipoCliente: string;
  portaria: string;
  primeiroRecebimento: string;
}

/** a etapa como a tela edita (datas em AAAA-MM-DD) */
export interface EtapaRequerimento extends EntradaDefeso {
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

export type SituacaoParcela = 'aguardando' | 'a_vencer' | 'atrasada' | 'paga' | 'renegociada';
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

