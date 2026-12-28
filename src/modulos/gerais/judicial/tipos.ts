export type AbaJudicial = 'a_receber' | 'andamento' | 'exito' | 'encerrado';

export type OrigemJudicial =
  | 'defeso'
  | 'previdenciario'
  | 'recurso'
  | 'closer'
  | 'manual';

export type PoloJudicial = 'autor' | 'reu';

export type SituacaoExito = 'a_contatar' | 'contatado' | 'recebido';

export type TipoPrazoJudicial =
  | 'prazo'
  | 'audiencia'
  | 'pericia'
  | 'compromisso';

export type SituacaoPrazoJudicial =
  | 'atrasado'
  | 'hoje'
  | 'em_7_dias'
  | 'agendado'
  | 'cumprido';

export type TipoNotificacaoJudicial =
  | 'publicacao'
  | 'intimacao'
  | 'movimentacao';

export type SituacaoNotificacaoJudicial = 'nova' | 'lida' | 'tratada';

export type MeioContatoJudicial =
  | 'whatsapp'
  | 'ligacao'
  | 'presencial'
  | 'outro';

export type FiltroPrazoJudicial = '' | 'atrasado' | 'proximos_7' | 'sem_prazo';

export interface FaseJudicialConfig {
  chave: string;
  id?: string;
  rotulo: string;
  ordem: number;
  exito: boolean;
  encerra: boolean;
  ativo: boolean;
  emUso: boolean;
}

export interface TipoAcaoConfig {
  chave: string;
  id?: string;
  rotulo: string;
  ativo: boolean;
  emUso: boolean;
}

export interface FeriadoJudicial {
  /** AAAA-MM-DD (só naquele ano) ou MM-DD (todo ano) */
  data: string;
  rotulo: string;
}

export interface ConfiguracaoJudicial {
  fases: FaseJudicialConfig[];
  tiposAcao: TipoAcaoConfig[];
  feriados: FeriadoJudicial[];
  /** dias úteis sugeridos para um prazo novo */
  prazoDias: number;
}

export type SituacaoTituloJudicial = 'aguardando' | 'a_vencer' | 'atrasada' | 'paga';

export interface TituloHonorarios {
  id: string;
  descricao: string;
  numero: number;
  valor: number | null;
  vencimento: string | null;
  situacao: SituacaoTituloJudicial;
  diasAtraso: number;
  pago: number;
  saldo: number | null;
}

export interface ContratoHonorarios {
  valor: number | null;
  parcelas: number;
  primeiroVencimento: string | null;
  percentualExito: number | null;
  observacao: string;
}

export interface HonorariosProcesso {
  contrato: ContratoHonorarios | null;
  titulos: TituloHonorarios[];
}

export interface PayloadHonorarios {
  valor: number | null;
  parcelas: number;
  primeiroVencimento: string | null;
  percentualExito: number | null;
  observacao: string;
}

export interface ItemUrgencia {
  processoId: string;
  numero: string | null;
  clienteNome: string;
  advogadoId: string | null;
  advogadoNome: string | null;
  tipoAcaoRotulo: string;
  faseRotulo: string;
  data: string;
}

export interface PrazoUrgente extends ItemUrgencia {
  id: string;
  tipo: TipoPrazoJudicial;
  hora: string | null;
  descricao: string;
  atrasado: boolean;
}

export interface NotificacaoUrgente extends ItemUrgencia {
  id: string;
  tipo: TipoNotificacaoJudicial;
  titulo: string;
}

export interface RespostaUrgencias {
  ate: string;
  prazos: PrazoUrgente[];
  notificacoes: NotificacaoUrgente[];
}

export interface ProximoPrazoResumo {
  id: string;
  tipo: TipoPrazoJudicial;
  data: string; // YYYY-MM-DD
  hora: string | null;
  descricao: string;
}

export interface ItemListaJudicial {
  id: string;
  /** ID do encaminhamento quando aba === 'a_receber' */
  encaminhamentoId?: string;
  clienteId: string;
  clienteNome: string;
  clienteCpf: string;
  regiaoId: string;
  regiaoNome: string;
  localidadeNome: string | null;
  numero: string | null;
  tipoAcaoId: string;
  tipoAcaoRotulo: string;
  faseId: string;
  faseRotulo: string;
  faseDesde: string; // YYYY-MM-DD
  origem: OrigemJudicial;
  origemServicoId: string | null;
  observacaoOrigem: string | null;
  encaminhadoEm: string | null; // YYYY-MM-DD
  advogadoId: string | null;
  advogadoNome: string | null;
  proximoPrazo: ProximoPrazoResumo | null;
  atrasados: number;
  notificacoesNovas: number;
  situacaoExito: SituacaoExito | null;
  valorPrevisto: number | null;
  valorRecebido: number | null;
  encerradoEm: string | null;
}

export interface ContagemAbasJudicial {
  a_receber: number;
  andamento: number;
  exito: number;
  encerrado: number;
}

export interface FiltrosListaJudicial {
  aba: AbaJudicial;
  busca?: string;
  fase?: string;
  origem?: string;
  regiao?: string;
  advogado?: string;
  prazo?: FiltroPrazoJudicial;
  pagina?: number;
  porPagina?: number;
}

export interface RespostaListaJudicial {
  total: number;
  pagina: number;
  porPagina: number;
  contagem: ContagemAbasJudicial;
  itens: ItemListaJudicial[];
}

export interface AndamentoJudicial {
  id: string;
  data: string; // YYYY-MM-DD
  texto: string;
  por: string;
}

export interface PrazoJudicial {
  id: string;
  tipo: TipoPrazoJudicial;
  data: string; // YYYY-MM-DD
  hora: string | null;
  descricao: string;
  cumprido: boolean;
  cumpridoEm: string | null;
}

export interface NotificacaoJudicial {
  id: string;
  tipo: TipoNotificacaoJudicial;
  data: string; // YYYY-MM-DD
  titulo: string;
  texto: string;
  link: string | null;
  situacao: SituacaoNotificacaoJudicial;
  tratamentoResumo: string | null;
}

export interface ContatoExitoJudicial {
  id: string;
  data: string; // YYYY-MM-DD
  meio: MeioContatoJudicial;
  resumo: string;
  por: string;
}

export interface ExitoJudicial {
  situacao: SituacaoExito;
  previsto: number | null;
  recebido: number | null;
  recebidoEm: string | null;
  observacao: string;
  contatos: ContatoExitoJudicial[];
}

export interface ResumoProcessoIrmao {
  id: string;
  numero: string | null;
  tipoAcaoRotulo: string;
  faseRotulo: string;
}

export interface ProcessoJudicialDetalhe {
  id: string;
  clienteId: string;
  clienteNome: string;
  clienteCpf: string;
  regiaoId: string;
  regiaoNome: string;
  localidadeNome: string | null;
  origem: OrigemJudicial;
  origemServicoId: string | null;
  origemCaminho: string | null;
  observacaoOrigem: string | null;
  numero: string | null;
  tipoAcaoId: string;
  tipoAcaoRotulo: string;
  polo: PoloJudicial;
  parteContraria: string;
  vara: string;
  comarca: string;
  tribunal: string;
  distribuidoEm: string | null;
  /** como o tribunal classifica o processo (vem do DataJud, não se edita) */
  classe?: string | null;
  assuntos?: string[];
  advogadoId: string | null;
  advogadoNome: string | null;
  valorCausa: number | null;
  faseId: string;
  faseRotulo: string;
  faseDesde: string;
  observacoes: string;
  monitorarSync: boolean;
  syncId: string;
  podeConsultarDataJud: boolean;
  andamentos: AndamentoJudicial[];
  prazos: PrazoJudicial[];
  notificacoes: NotificacaoJudicial[];
  exito: ExitoJudicial | null;
  encerradoEm: string | null;
  outrosProcessosCliente: ResumoProcessoIrmao[];
  honorarios: HonorariosProcesso;
  podeEditarHonorarios: boolean;
}

export interface PayloadNovoProcesso {
  clienteId: string;
  origemServicoId?: string | null;
  origem?: OrigemJudicial;
  numero?: string | null;
  tipoAcaoId: string;
  tipoAcaoNovoRotulo?: string;
  polo: PoloJudicial;
  parteContraria: string;
  vara?: string;
  comarca?: string;
  tribunal?: string;
  distribuidoEm?: string | null;
  advogadoId?: string | null;
  valorCausa?: number | null;
  faseId: string;
  faseDesde?: string;
  observacoes?: string;
}

export interface PayloadAtualizarProcesso {
  numero?: string | null;
  tipoAcaoId?: string;
  tipoAcaoNovoRotulo?: string;
  polo?: PoloJudicial;
  parteContraria?: string;
  vara?: string;
  comarca?: string;
  tribunal?: string;
  distribuidoEm?: string | null;
  advogadoId?: string | null;
  valorCausa?: number | null;
  faseId?: string;
  faseDesde?: string;
  observacoes?: string;
  monitorarSync?: boolean;
  syncId?: string;
}

export interface PayloadNovoPrazo {
  tipo: TipoPrazoJudicial;
  data: string;
  hora?: string | null;
  descricao: string;
}

export interface PayloadNovaNotificacao {
  tipo: TipoNotificacaoJudicial;
  data: string;
  titulo: string;
  texto: string;
  link?: string | null;
}

export interface PayloadTratarNotificacao {
  resumo: string;
  registrarAndamento: boolean;
  criarPrazo?: PayloadNovoPrazo | null;
}

export interface PayloadAtualizarExito {
  previsto?: number | null;
  recebido?: number | null;
  recebidoEm?: string | null;
  observacao?: string;
}

export interface PayloadNovoContatoExito {
  data: string;
  meio: MeioContatoJudicial;
  resumo: string;
}

export interface ItemPosicaoMensal {
  processoId: string;
  clienteId: string;
  clienteNome: string;
  clienteCpf: string;
  numero: string | null;
  tipoAcaoRotulo: string;
  faseRotulo: string;
  andamentosRecentes: Array<{ data: string; texto: string }>;
  proximoPasso: string | null;
  enviada: boolean;
  meio: MeioContatoJudicial | null;
  enviadaEm: string | null;
}

export interface OpcaoAdvogado {
  id: string;
  nome: string;
}

export interface OpcaoClienteBusca {
  id: string;
  nome: string;
  cpf: string;
  regiaoId: string;
  regiaoNome: string;
  localidadeNome: string | null;
  servicosOrigem: Array<{
    id: string;
    origem: OrigemJudicial;
    rotulo: string;
  }>;
}

/** comunicação do Diário de Justiça Eletrônico Nacional que não casou com nenhum processo */
/** um processo das publicações das OABs que ainda não está cadastrado */
export interface ProcessoEncontrado {
  numero: string;
  tribunal: string | null;
  orgao: string | null;
  classe: string | null;
  oab: string;
  publicacoes: number;
  primeira: string;
  ultima: string;
  autores: string[];
  reus: string[];
  clientes: Array<{ id: string; nome: string; polo: 'A' | 'P' }>;
}

export interface PreenchimentoEncontrado extends ProcessoEncontrado {
  vara: string | null;
  distribuidoEm: string | null;
  assuntos: string[];
  cliente: { id: string; nome: string; polo: 'A' | 'P' } | null;
  polo: PoloJudicial;
  parteContraria: string | null;
}

export interface ComunicacaoDjen {
  id: string;
  data: string;
  oab: string;
  tribunal: string | null;
  tipo: string | null;
  orgao: string | null;
  numero: string | null;
  texto: string;
  link: string | null;
}
