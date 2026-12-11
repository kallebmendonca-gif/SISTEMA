import type {
  ArquivoAcervoCliente,
  CadastroApp,
  Cliente,
  ConfiguracaoClientes,
  DadosFormularioCliente,
  EventoHistoricoCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
  RespostaCep,
  ResumoFinanceiroCliente,
} from '../tipos';

export interface ServicoClientesModulo {
  listar(
    escritorioId: string,
    filtros?: FiltrosClientes,
  ): Promise<Cliente[]>;

  obter(escritorioId: string, clienteId: string): Promise<Cliente | null>;

  buscarPorCpf(escritorioId: string, cpf: string): Promise<Cliente | null>;

  criar(
    escritorioId: string,
    dados: DadosFormularioCliente,
    autorNome: string,
  ): Promise<Cliente>;

  atualizar(
    escritorioId: string,
    clienteId: string,
    dados: DadosFormularioCliente,
    autorNome: string,
  ): Promise<Cliente>;

  obterResumosFinanceiros(
    escritorioId: string,
  ): Promise<Record<string, ResumoFinanceiroCliente>>;

  listarAcervo(
    escritorioId: string,
    clienteId: string,
  ): Promise<ArquivoAcervoCliente[]>;

  listarHistorico(
    escritorioId: string,
    clienteId: string,
  ): Promise<EventoHistoricoCliente[]>;

  revelarSenhaGov(
    escritorioId: string,
    clienteId: string,
    autorNome: string,
  ): Promise<{ senha: string; evento: EventoHistoricoCliente }>;

  listarCadastrosApp(
    escritorioId: string,
    filtros?: FiltrosCadastroApp,
  ): Promise<CadastroApp[]>;

  contarPendentesApp(escritorioId: string): Promise<number>;

  atualizarChecklistApp(
    escritorioId: string,
    cadastroId: string,
    checklist: CadastroApp['checklist'],
  ): Promise<CadastroApp>;

  aprovar(
    escritorioId: string,
    cadastroId: string,
    autorNome: string,
  ): Promise<{ cadastro: CadastroApp; cliente: Cliente; atualizado: boolean }>;

  aprovarEmLote(
    escritorioId: string,
    cadastroIds: string[],
    autorNome: string,
  ): Promise<{ aprovados: number; clientes: Cliente[] }>;

  devolver(
    escritorioId: string,
    cadastroId: string,
    observacao: string,
    autorNome: string,
  ): Promise<CadastroApp>;

  encerrar(
    escritorioId: string,
    cadastroId: string,
    motivo: string,
    autorNome: string,
  ): Promise<CadastroApp>;

  reenviarApp(
    escritorioId: string,
    cadastroId: string,
  ): Promise<CadastroApp>;

  obterConfiguracao(escritorioId: string): Promise<ConfiguracaoClientes>;

  atualizarConfiguracao(
    escritorioId: string,
    configuracao: ConfiguracaoClientes,
  ): Promise<ConfiguracaoClientes>;

  consultarCep(cep: string): Promise<RespostaCep | null>;
}
