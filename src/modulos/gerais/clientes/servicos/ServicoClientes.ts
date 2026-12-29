import type {
  DocumentoParaEnviar,
  AcessoAcervo,
  ItemChecklistApp,
  ListaValidacao,
  MarcacaoChecklist,
  ModuloValidacao,
  NovoServicoCliente,
  OrigemAcervo,
  RgpServico,
  NovaEntrada,
} from '../tipos';
import type {
  CadastroApp,
  Cliente,
  ConfiguracaoClientesApi,
  ContagemCadastrosApp,
  ContagemExpressRespostas,
  DadosFormularioCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
  FiltrosExpressRespostas,
  Localidade,
  NivelGov,
  PayloadSalvarConfiguracaoClientes,
  RespostaCep,
  RespostaExpress,
  RespostaListaClientes,
  SituacaoGov,
  VerificacaoCpfResposta,
} from '../tipos';

export interface ServicoClientes {
  listar(
    escritorioId: string,
    filtros?: FiltrosClientes & { signal?: AbortSignal },
  ): Promise<RespostaListaClientes>;

  listarTodosParaExportacao(
    escritorioId: string,
    filtros?: Omit<FiltrosClientes, 'pagina' | 'porPagina'>,
  ): Promise<Cliente[]>;

  verificarCpf(
    escritorioId: string,
    cpf: string,
  ): Promise<VerificacaoCpfResposta>;

  obter(escritorioId: string, clienteId: string): Promise<Cliente | null>;

  criar(
    escritorioId: string,
    dados: DadosFormularioCliente,
  ): Promise<{ clienteId: string }>;

  atualizar(
    escritorioId: string,
    clienteId: string,
    dados: DadosFormularioCliente,
    anterior?: Cliente | null,
  ): Promise<{ clienteId: string }>;

  atualizarSenhaGov(
    escritorioId: string,
    clienteId: string,
    payload: { senha?: string; nivel?: NivelGov; situacao?: SituacaoGov },
  ): Promise<void>;

  revelarSenhaGov(
    escritorioId: string,
    clienteId: string,
  ): Promise<{ senha: string }>;

  listarLocalidades(
    escritorioId: string,
    regiaoId: string,
    opcoes?: { todas?: boolean; signal?: AbortSignal },
  ): Promise<Localidade[]>;

  criarLocalidade(
    escritorioId: string,
    regiaoId: string,
    nome: string,
  ): Promise<Localidade>;

  atualizarLocalidade(
    escritorioId: string,
    localidadeId: string,
    payload: { nome?: string; ativa?: boolean },
  ): Promise<Localidade>;

  contarCadastrosApp(escritorioId: string): Promise<ContagemCadastrosApp>;

  listarCadastrosApp(
    escritorioId: string,
    filtros?: FiltrosCadastroApp & { signal?: AbortSignal },
  ): Promise<CadastroApp[]>;

  obterCadastroApp(
    escritorioId: string,
    cadastroId: string,
  ): Promise<CadastroApp | null>;

  salvarChecklistApp(
    escritorioId: string,
    cadastroId: string,
    checklist: MarcacaoChecklist[],
  ): Promise<ItemChecklistApp[]>;

  /** manda para a fila de validação: grava a entrada e sobe os documentos para a pasta do cliente */
  enviarEntrada(entrada: NovaEntrada, aoProgredir?: (enviados: number, total: number) => void): Promise<{ entradaId: string }>;

  /** sobe documentos para a pasta de quem já é cliente; devolve os nomes com que ficaram */
  enviarDocumentos(clienteId: string, documentos: DocumentoParaEnviar[], aoProgredir?: (enviados: number, total: number) => void): Promise<string[]>;

  /** grava a foto 3x4 enquadrada na pasta do cadastro em análise; a original não muda */
  enviarFotoEnquadrada(cadastroId: string, foto: File): Promise<string>;

  aprovar(
    escritorioId: string,
    cadastroId: string,
    opcoes?: { checklist?: MarcacaoChecklist[]; localidadeId?: string; localidadeNova?: string; rgp?: RgpServico; servico?: NovoServicoCliente },
  ): Promise<{ clienteId: string; atualizado?: boolean }>;

  devolver(
    escritorioId: string,
    cadastroId: string,
    texto: string,
    checklist?: MarcacaoChecklist[],
  ): Promise<{ situacao: string }>;

  encerrar(
    escritorioId: string,
    cadastroId: string,
    texto: string,
  ): Promise<{ situacao: string }>;

  contarExpressRespostas(
    escritorioId: string,
  ): Promise<ContagemExpressRespostas>;

  listarExpressRespostas(
    escritorioId: string,
    filtros?: FiltrosExpressRespostas & { signal?: AbortSignal },
  ): Promise<RespostaExpress[]>;

  obterExpressResposta(
    escritorioId: string,
    respostaId: string,
  ): Promise<RespostaExpress | null>;

  atualizarRegiaoExpressResposta(
    escritorioId: string,
    respostaId: string,
    regiaoId: string,
  ): Promise<RespostaExpress>;

  revelarSenhaExpress(
    escritorioId: string,
    respostaId: string,
  ): Promise<{ senhaGov: string }>;

  /** a Senha Gov do cadastro em validação (registrado) */
  revelarSenhaCadastroApp(
    escritorioId: string,
    cadastroId: string,
  ): Promise<{ senhaGov: string }>;

  obterConfiguracao(escritorioId: string): Promise<ConfiguracaoClientesApi>;

  salvarConfiguracao(
    escritorioId: string,
    payload: PayloadSalvarConfiguracaoClientes,
  ): Promise<ConfiguracaoClientesApi>;

  consultarCep(cep: string): Promise<RespostaCep | null>;

  obterAcessoAcervo(origem: OrigemAcervo): Promise<AcessoAcervo>;

  /** abre o serviço do cliente no setor escolhido */
  abrirServico(clienteId: string, dados: NovoServicoCliente): Promise<string>;

  obterListaValidacao(modulo: ModuloValidacao): Promise<ListaValidacao>;

  salvarListaValidacao(
    modulo: ModuloValidacao,
    itens: Array<{ id?: string; rotulo: string; documentos: string[]; campos?: string[] }>,
  ): Promise<ListaValidacao>;
}
