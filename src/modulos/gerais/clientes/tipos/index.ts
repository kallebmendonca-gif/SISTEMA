export type SituacaoCliente = 'ativo' | 'inativo';

export type FiltroSituacaoCliente = 'ativo' | 'inativo' | 'todos';

export type SexoCliente = 'feminino' | 'masculino';

export type EstadoCivilCliente =
  | 'solteiro'
  | 'casado'
  | 'uniao_estavel'
  | 'divorciado'
  | 'viuvo';

export type EscolaridadeCliente =
  | 'fund1_incompleto'
  | 'fund1_completo'
  | 'fund2_incompleto'
  | 'fund2_completo'
  | 'medio_incompleto'
  | 'medio_completo'
  | 'superior_incompleto'
  | 'superior_completo'
  | 'outros';

export type NivelGov = 'ouro' | 'prata' | 'bronze' | 'nao_identificado';

export type SituacaoGov =
  | 'aguardando'
  | 'aprovado'
  | 'senha_incorreta'
  | '2fa_ativo'
  | 'conta_bronze';

export type TipoPendenciaCliente =
  | 'gov_pendente'
  | 'gov_nivel_baixo'
  | 'saldo_devedor';

export type FiltroPendenciaCliente = '' | 'qualquer' | TipoPendenciaCliente;

export interface Localidade {
  id: string;
  nome: string;
  regiaoId?: string;
  ativa: boolean;
  clientes?: number;
}

export interface EnderecoCliente {
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface DadosSenhaGov {
  definida: boolean;
  nivel: NivelGov;
  situacao: SituacaoGov;
  atualizadaEm?: string;
}

export interface ServicoClienteApiItem {
  id: string;
  modulo: string;
  tipo?: string;
  titulo: string;
  situacao: string;
  saldoRemanescente?: number;
  abertoEm?: string;
  encerradoEm?: string | null;
}

export interface EventoHistoricoCliente {
  id: string;
  clienteId: string;
  acao: string;
  entidade?: string;
  data: string;
  icone: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  titulo: string;
  detalhe?: string;
  autor: string;
}

export interface Cliente {
  id: string;
  escritorioId: string;
  nome: string;
  cpf: string;
  rg?: string;
  nascimento?: string;
  sexo?: SexoCliente;
  estadoCivil?: EstadoCivilCliente;
  naturalidade?: string;
  nomeMae?: string;
  nomePai?: string;
  alfabetizado?: boolean;
  escolaridade?: EscolaridadeCliente;
  telefone: string;
  telefone2?: string;
  email?: string;
  endereco?: EnderecoCliente;
  regiaoId: string;
  regiaoCodigo?: string;
  regiaoNome?: string;
  localidadeId?: string;
  localidadeNome?: string;
  pastaServidor?: string;
  situacao: SituacaoCliente;
  senhaGov?: DadosSenhaGov;
  pendencias: TipoPendenciaCliente[];
  saldoRemanescente?: number;
  servicos?: ServicoClienteApiItem[];
  historico?: EventoHistoricoCliente[];
  podeEditar?: boolean;
  podeVerSenha?: boolean;
  indicadoPorNome?: string;
  indicadoEm?: string;
  obs?: string;
  criadoEm: string;
  atualizadoEm?: string;
}

export interface DadosFormularioCliente {
  nome: string;
  cpf: string;
  rg?: string;
  nascimento?: string;
  sexo?: SexoCliente;
  estadoCivil?: EstadoCivilCliente;
  naturalidade?: string;
  nomeMae?: string;
  nomePai?: string;
  alfabetizado: boolean;
  escolaridade?: EscolaridadeCliente;
  telefone: string;
  telefone2?: string;
  email?: string;
  obs?: string;
  endereco: EnderecoCliente;
  regiaoId: string;
  localidadeId?: string;
  localidadeNova?: string;
  situacao: SituacaoCliente;
  senhaGovTexto?: string;
  senhaGovNivel?: NivelGov;
  senhaGovSituacao?: SituacaoGov;
  expressId?: string;
  usaSenhaExpress?: boolean;
  senhaExpressAlterada?: boolean;
}

export interface RespostaListaClientes {
  clientes: Cliente[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface ReservaExpressCpf {
  expressId: string;
  nome: string;
  telefone?: string;
  obs?: string | null;
  indicadoPorNome: string;
  respondidoEm: string;
  reservaAte?: string | null;
  emCadastroNoApp: boolean;
  temSenha: boolean;
  govNivel?: NivelGov | null;
  govSituacao?: SituacaoGov | null;
}

export interface VerificacaoCpfResposta {
  cliente: null | {
    id: string;
    nome: string;
    visivel: boolean;
  };
  reserva?: ReservaExpressCpf | null;
}

export type SituacaoCadastroApp =
  | 'em_analise'
  | 'aprovado'
  | 'devolvido'
  | 'encerrado';

export type SituacaoExpressResposta =
  | 'reservado'
  | 'reserva_vencida'
  | 'sem_reserva'
  | 'concluido';

export type FiltroSituacaoExpress = SituacaoExpressResposta | 'todas';

export interface MotivoSemReservaExpress {
  codigo?: string;
  mensagem: string;
}

export interface RespostaExpress {
  id: string;
  nome: string;
  cpf: string;
  telefone: string;
  obs?: string | null;
  indicadoPorNome: string;
  regiaoId?: string | null;
  regiaoNome?: string | null;
  respondidoEm: string;
  reservaAte?: string | null;
  situacao: SituacaoExpressResposta;
  emCadastroNoApp: boolean;
  semReserva?: MotivoSemReservaExpress | null;
  temSenha: boolean;
  govNivel?: NivelGov | null;
  govSituacao?: SituacaoGov | null;
  govConferido: boolean;
  clienteId?: string | null;
}

export interface ContagemExpressRespostas {
  reservado: number;
}

export interface FiltrosExpressRespostas {
  situacao?: FiltroSituacaoExpress;
  busca?: string;
}

export interface ItemChecklistApp {
  id: string;
  rotulo: string;
  marcado: boolean;
}

export interface ArquivoFinalCadastroApp {
  chave: string;
  nome: string;
  sha256?: string;
  tamanho?: number;
}

export interface VersaoAnteriorCadastroApp {
  versao: number;
  situacao: string;
  devolutiva?: string | null;
  analisadoEm?: string | null;
}

export interface CadastroApp {
  id: string;
  escritorioId: string;
  registroApp?: string;
  versao: number;
  recebidoEm: string;
  enviadoPorId: string;
  enviadoPorNome: string;
  regiaoId: string;
  regiaoCodigo?: string;
  regiaoNome?: string;
  localidadeId?: string;
  localidadeNome?: string;
  situacao: SituacaoCadastroApp;
  clienteExistenteId?: string;
  cpf: string;
  nome: string;
  rg?: string;
  nascimento?: string;
  sexo?: SexoCliente;
  estadoCivil?: EstadoCivilCliente;
  naturalidade?: string;
  nomeMae?: string;
  nomePai?: string;
  escolaridade?: EscolaridadeCliente;
  alfabetizado?: boolean;
  telefone: string;
  telefone2?: string;
  email?: string;
  endereco?: EnderecoCliente;
  govNivel: NivelGov;
  govSituacao: SituacaoGov;
  temSenhaGov?: boolean;
  devolutiva?: string | null;
  pastaFinal?: string | null;
  qtdArquivos?: number;
  arquivosFinais?: ArquivoFinalCadastroApp[];
  checklistModelo?: string[];
  checklist: ItemChecklistApp[];
  analisadoEm?: string | null;
  analisadoPorNome?: string | null;
  anteriores?: VersaoAnteriorCadastroApp[];
}

export interface ContagemCadastrosApp {
  emAnalise: number;
  devolvido: number;
}

export interface ResultadoAprovacaoLote {
  aprovados: Array<{ id: string; clienteId: string }>;
  recusados: Array<{ id: string; codigo: string; mensagem: string }>;
}

export interface ConfiguracaoClientesApi {
  checklistApp: string[];
  reservaExpressDias: number;
}

export interface PayloadSalvarConfiguracaoClientes {
  checklistApp?: string[];
  reservaExpressDias?: number;
}

export interface FiltrosClientes {
  busca?: string;
  regiaoId?: string;
  localidadeId?: string;
  situacao?: FiltroSituacaoCliente;
  nivelGov?: NivelGov | '';
  situacaoGov?: SituacaoGov | '';
  pendencia?: FiltroPendenciaCliente;
  pagina?: number;
  porPagina?: number;
}

export interface FiltrosCadastroApp {
  situacao?: SituacaoCadastroApp | 'todas';
  regiaoId?: string;
  enviadoPor?: string;
}

export interface RespostaCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}
