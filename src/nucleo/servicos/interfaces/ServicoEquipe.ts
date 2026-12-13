import type {
  CargoApi,
  FiltrosEquipe,
  FolhaEquipe,
  PayloadCriarPessoaEquipe,
  PayloadEditarPessoaEquipe,
  PayloadRegistrarPromocaoEquipe,
  PayloadSalvarAcessoEquipe,
  PayloadSalvarFolhaEquipe,
  PayloadSalvarCargoEquipe,
  PessoaEquipe,
  RegimeApi,
  RespostaSalvarAcessoEquipe,
  RespostaSenhaProvisoriaEquipe,
} from '../../tipos';

export interface ServicoEquipe {
  listarPessoas(
    escritorioId: string,
    filtros?: FiltrosEquipe,
  ): Promise<PessoaEquipe[]>;
  obterPessoa(
    escritorioId: string,
    pessoaId: string,
  ): Promise<PessoaEquipe | null>;
  criarPessoa(
    escritorioId: string,
    dados: PayloadCriarPessoaEquipe,
  ): Promise<{ pessoaId: string }>;
  editarPessoa(
    escritorioId: string,
    pessoaId: string,
    dados: PayloadEditarPessoaEquipe,
  ): Promise<PessoaEquipe>;
  listarRegimes(): Promise<RegimeApi[]>;
  listarCargos(): Promise<CargoApi[]>;
  salvarAcesso(
    escritorioId: string,
    pessoaId: string,
    dados: PayloadSalvarAcessoEquipe,
  ): Promise<RespostaSalvarAcessoEquipe>;
  gerarSenhaProvisoria(
    escritorioId: string,
    pessoaId: string,
  ): Promise<RespostaSenhaProvisoriaEquipe>;
  desativarAcesso(
    escritorioId: string,
    pessoaId: string,
  ): Promise<PessoaEquipe>;
  reativarAcesso(
    escritorioId: string,
    pessoaId: string,
  ): Promise<PessoaEquipe>;
  salvarFolha(
    pessoaId: string,
    dados: PayloadSalvarFolhaEquipe,
  ): Promise<FolhaEquipe>;
  registrarPromocao(
    pessoaId: string,
    dados: PayloadRegistrarPromocaoEquipe,
  ): Promise<FolhaEquipe | null>;
  /** cargo fora da folha; quem está na folha troca pela promoção */
  salvarCargo(escritorioId: string, pessoaId: string, dados: PayloadSalvarCargoEquipe): Promise<PessoaEquipe>;
}
