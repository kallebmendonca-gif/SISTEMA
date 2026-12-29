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
  | 'nao_alfabetizado'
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

import type { OrigemCliente } from '../../../../nucleo/tipos';
export type { OrigemCliente };

export type CanalCliente = 'app' | 'express' | 'sistema';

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

export type TomServico = 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo';

/** Serviço do cliente: o mesmo formato para todos os módulos (Defeso, Previdenciário…). */
export interface ServicoClienteApiItem {
  id: string;
  modulo: string;
  tipo?: string;
  chave?: string;
  titulo: string;
  situacao: string;
  tom: TomServico;
  setor?: string | null;
  subpasta?: string | null;
  abertoEm?: string;
  atualizadoEm?: string;
  encerradoEm?: string | null;
  /** cadastrado pelo Financeiro (antes do sistema): não abre no módulo */
  doFinanceiro?: boolean;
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
  /** evento de um serviço: quem o descreve é o módulo dele */
  servico?: { id: string; modulo: string; titulo: string; dados: Record<string, unknown> | null };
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
  servicos?: ServicoClienteApiItem[];
  /** serviços pedidos que esperam a validação */
  pedidos?: PedidoValidacao[];
  podeValidar?: boolean;
  historico?: EventoHistoricoCliente[];
  podeEditar?: boolean;
  podeVerSenha?: boolean;
  origem: OrigemCliente;
  canal: CanalCliente;
  indicadoPorId?: string;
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

export interface CadastroExpressResumo {
  id: string;
  situacao: SituacaoCadastroApp;
  versao: number;
  devolutiva: string | null;
  recebidoEm: string;
  analisadoEm: string | null;
  analisadoPor: string | null;
  govSituacao: SituacaoGov | null;
  govNivel: NivelGov | null;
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
  /** quando a edição no APP começou */
  usadoEm?: string | null;
  semReserva?: MotivoSemReservaExpress | null;
  temSenha: boolean;
  govNivel?: NivelGov | null;
  govSituacao?: SituacaoGov | null;
  govConferido: boolean;
  clienteId?: string | null;
  cadastro?: CadastroExpressResumo | null;
}

export interface ContagemExpressRespostas {
  reservado: number;
}

export interface FiltrosExpressRespostas {
  situacao?: FiltroSituacaoExpress;
  busca?: string;
}

export type SituacaoItemValidacao = 'pendente' | 'aprovado' | 'reprovado';

/** Item da lista de validação do módulo (o gestor cadastra). `documentos`: o que ele confere no acervo. */
export interface ItemListaValidacao {
  id: string;
  rotulo: string;
  documentos: string[];
  /** campos do cadastro comparados com o documento; sem a escolha do gestor, vale o padrão do item */
  campos?: string[];
}

export interface ItemChecklistApp extends ItemListaValidacao {
  situacao: SituacaoItemValidacao;
  motivo: string | null;
}

export type ModuloValidacao = 'defeso' | 'previdenciario';

export interface ListaValidacao {
  itens: ItemListaValidacao[];
  /** documentos que o APP envia (o item pode apontar para eles no acervo) */
  documentos: string[];
}

/** o que vai para a API: só os itens que não estão pendentes */
export interface MarcacaoChecklist {
  id: string;
  situacao: Exclude<SituacaoItemValidacao, 'pendente'>;
  motivo?: string;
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
  /** o que foi reprovado nesta versão, por item da lista: aparece na etapa que originou */
  reprovados?: Array<{ id: string; motivo: string }>;
}

export interface CadastroApp {
  id: string;
  escritorioId: string;
  /** app, base ou ficha (Novo serviço); a venda do closer é qualificada no Canal Closer */
  origem: Exclude<OrigemEntrada, 'closer'>;
  /** o serviço pedido; o do APP chega vazio e quem valida completa */
  servico?: NovoServicoCliente | null;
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
  checklistModelo?: ItemListaValidacao[];
  checklist: ItemChecklistApp[];
  analisadoEm?: string | null;
  analisadoPorNome?: string | null;
  anteriores?: VersaoAnteriorCadastroApp[];
}

export interface ContagemCadastrosApp {
  emAnalise: number;
  devolvido: number;
}

export interface ConfiguracaoClientesApi {
  reservaExpressDias: number;
  tiposDocumento: TipoDocumento[];
}

export interface PayloadSalvarConfiguracaoClientes {
  reservaExpressDias?: number;
  tiposDocumento?: TipoDocumento[];
}

export interface FiltrosClientes {
  busca?: string;
  regiaoId?: string;
  localidadeId?: string;
  situacao?: FiltroSituacaoCliente;
  nivelGov?: NivelGov | '';
  situacaoGov?: SituacaoGov | '';
  pendencia?: FiltroPendenciaCliente;
  origem?: OrigemCliente | '';
  indicadoPor?: string;
  pagina?: number;
  porPagina?: number;
}

export interface FiltrosCadastroApp {
  situacao?: SituacaoCadastroApp | 'todas';
  regiaoId?: string;
  enviadoPor?: string;
}

/** De onde vem a autorização de leitura do acervo. */
export type OrigemAcervo = { tipo: 'cadastro' | 'cliente'; id: string };

/** a situação do RGP ao entrar no Defeso: ativo e em rascunho levam tipo e data */
export type RgpServico = { situacao: string; tipo?: string; data?: string };

export type NovoServicoCliente =
  | { modulo: 'defeso'; tipo_cliente: 'metade' | 'manutencao'; portaria: string; primeiro_recebimento: string; rgp: RgpServico }
  | { modulo: 'previdenciario'; beneficio: string; categoria: string; provas: string[] }
  /** vendido pelo closer: o setor recebe e define o resto */
  | { modulo: 'judicial' }
  | { modulo: 'recursos' };

/** Autorização da API para ler UMA pasta direto no servidor de arquivos (vale 1 hora). */
export interface PedidoValidacao {
  id: string;
  modulo: string | null;
  situacao: SituacaoCadastroApp;
  recebidoEm: string;
}

export interface AcessoAcervo {
  pasta: string;
  /** a foto 3x4 enquadrada na validação, quando existe */
  foto?: string;
  listaUrl: string;
  arquivoUrl: string;
  token: string;
  expiraEm: string;
}

export interface ArquivoAcervo {
  caminho: string;
  nome: string;
  subpasta: string;
  tamanho: number;
  modificado: string;
  tipo: string;
}

export interface ListaAcervo {
  pasta: string;
  existe: boolean;
  arquivos: ArquivoAcervo[];
  /** as subpastas, mesmo vazias; ausente no servidor de arquivos que ainda não grava em subpasta */
  subpastas?: string[];
  cortado: boolean;
}

/** documento enviado pela ficha: o tipo (da configuração) dá o nome do arquivo na pasta */
export interface DocumentoParaEnviar {
  arquivo: File;
  tipo: string;
  subpasta: string;
}

export interface TipoDocumento {
  /** ausente no item novo, até salvar */
  id?: string;
  rotulo: string;
  ativo: boolean;
}

export interface RespostaCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/** de onde veio o cadastro que está na fila de validação */
export type OrigemEntrada = 'app' | 'base' | 'ficha' | 'closer';

/** os documentos que vão para a pasta do cliente (os mesmos do APP) */
export type DocumentoEntrada = 'identificacao' | 'video_aceite' | 'contrato' | 'foto';
export type TipoIdentificacao = 'rg' | 'cin' | 'cnh';

export interface ArquivoEntrada {
  documento: DocumentoEntrada;
  tipoIdentificacao?: TipoIdentificacao;
  arquivo: File;
}

/** um produto da venda do closer: valor (o da tabela ou o negociado) e, no Defeso e no Previdenciário, o serviço */
export interface ProdutoEntrada {
  /** já está na venda: fica como está */
  id?: string;
  produto: string;
  /** só começa se o anterior não for possível */
  alternativa?: boolean;
  servico?: NovoServicoCliente;
}

/** o que o closer informa da venda (o contrato) */
export interface VendaEntrada {
  produtos: ProdutoEntrada[];
  origemLead: string;
  assinadoEm: string;
  viaIa: boolean;
  observacoes: string;
}

/** cadastro novo (base ou closer) ou serviço novo de quem já é cliente (ficha) */
export interface NovaEntrada {
  origem: 'base' | 'ficha' | 'closer';
  cliente?: DadosFormularioCliente;
  clienteId?: string;
  /** base e ficha; a venda do closer leva o serviço em cada produto */
  servico?: NovoServicoCliente;
  venda?: VendaEntrada;
  arquivos: ArquivoEntrada[];
}
