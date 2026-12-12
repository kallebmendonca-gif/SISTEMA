export type EstadoVinculo = 'ativo' | 'pendente' | 'desativado';

export type SituacaoAcessoEquipe =
  | 'sem_acesso'
  | 'aguardando_primeiro_acesso'
  | 'provisoria_vencida'
  | 'ativo'
  | 'desativado';

export type FiltroAcessoEquipe =
  | 'todos'
  | 'com_acesso'
  | 'sem_acesso'
  | 'desativado';

export type EstadoCivilEquipe =
  | 'solteiro'
  | 'casado'
  | 'uniao_estavel'
  | 'divorciado'
  | 'viuvo';

export type TipoParceiroEquipe = 'prospectador' | 'closer';

export type MotivoHistoricoFolha = 'admissao' | 'promocao' | (string & {});

export interface PerfilResumoEquipe {
  id: string;
  nome: string;
  podeDar?: boolean;
}

export interface RegiaoResumoEquipe {
  id: string;
  codigo: string;
  nome: string;
  ativa?: boolean;
}

export type AcaoHistoricoEquipe =
  | 'criar'
  | 'editar'
  | 'apagar'
  | 'editar_acesso'
  | 'dar_acesso'
  | 'gerar_senha_provisoria'
  | 'trocar_senha'
  | 'desativar_acesso'
  | 'reativar_acesso'
  | 'incluir_folha'
  | 'editar_folha'
  | 'promocao'
  | 'incluir_parceiro'
  | 'editar_parceiro'
  | (string & {});

export interface EventoHistoricoEquipe {
  id: string;
  acao: AcaoHistoricoEquipe;
  dados?: Record<string, unknown> | null;
  em: string;
  autor?: string | null;
}

export interface EventoFolhaEquipe {
  id: string;
  vigencia: string;
  motivo: MotivoHistoricoFolha;
  cargoId?: string | null;
  cargo: string;
  salario: number;
  regimeId?: string | null;
  regime?: string | null;
  observacao?: string | null;
  em?: string | null;
  autor?: string | null;
}

export interface FolhaEquipe {
  cargoId: string | null;
  cargo: string;
  perfisDoCargo: PerfilResumoEquipe[];
  lotacaoId: string | null;
  lotacao?: string | null;
  regimeId: string | null;
  regime?: string | null;
  admissao: string;
  desligamento?: string | null;
  salario: number;
  bonificacao: number;
  gratificacao: number;
  historico: EventoFolhaEquipe[];
}

/** As regiões em que o parceiro trabalha são as do acesso dele; o APP marca a região de cada cliente. */
export interface ParceiroEquipe {
  tipo: TipoParceiroEquipe;
  ativo: boolean;
}

export interface VinculoSistema {
  estado: EstadoVinculo;
  emailLogin: string;
  perfis: string[];
  unidades: string[];
}

export interface VinculoServidor {
  estado: EstadoVinculo;
  usuarioRede: string;
  pastas: string[];
}

export interface VinculoFolha {
  estado: EstadoVinculo;
  cargo: string;
  admissao: string;
  desligamento?: string;
  salarioReferencia?: number;
  chavePix?: string;
}

export interface VinculoParceiro {
  estado: EstadoVinculo;
  tipo: TipoParceiroEquipe;
  unidade: string;
  comissaoPadrao?: string;
}

export interface VinculosPessoa {
  sistema?: VinculoSistema;
  servidor?: VinculoServidor;
  folha?: VinculoFolha;
  parceiro?: VinculoParceiro;
}

export type TipoVinculoChave = keyof VinculosPessoa;

export interface PessoaEquipe {
  id: string;
  escritorioId: string;
  nome: string;
  cpf: string;
  telefone?: string;
  email?: string;
  rg?: string;
  nascimento?: string;
  estadoCivil?: EstadoCivilEquipe;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  chavePix?: string;
  observacoes?: string;
  cargo?: string;
  naFolha?: boolean;
  parceiroTipo?: TipoParceiroEquipe | null;
  parceiroAtivo?: boolean;
  ativo: boolean;
  acesso: boolean;
  temConta: boolean;
  senhaProvisoriaAte?: string | null;
  criadoEm?: string;
  perfis: PerfilResumoEquipe[];
  regioes: RegiaoResumoEquipe[];
  situacaoAcesso: SituacaoAcessoEquipe;
  folha?: FolhaEquipe | null;
  parceiro?: ParceiroEquipe | null;
  historico?: EventoHistoricoEquipe[];
  vinculos: VinculosPessoa;
}

export interface FiltrosEquipe {
  busca?: string;
  acesso?: FiltroAcessoEquipe;
}

export interface PayloadCriarPessoaEquipe {
  nome: string;
  cpf: string;
  telefone?: string;
  email?: string;
  rg?: string;
  nascimento?: string;
  estado_civil?: EstadoCivilEquipe;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  chave_pix?: string;
  observacoes?: string;
}

export interface PayloadEditarPessoaEquipe {
  nome?: string;
  telefone?: string | null;
  email?: string | null;
  rg?: string | null;
  nascimento?: string | null;
  estado_civil?: EstadoCivilEquipe | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  chave_pix?: string | null;
  observacoes?: string | null;
}

export interface PayloadSalvarAcessoEquipe {
  perfis: string[];
  regioes: string[];
}

export interface RespostaSalvarAcessoEquipe {
  pessoa: PessoaEquipe;
  senhaProvisoria?: string;
  validaAte?: string;
}

export interface RespostaSenhaProvisoriaEquipe {
  pessoa?: PessoaEquipe;
  senhaProvisoria: string;
  validaAte: string;
}

export interface PayloadSalvarFolhaEquipe {
  cargo_id: string;
  lotacao_id: string | null;
  regime_id: string | null;
  admissao: string;
  salario: number;
  bonificacao: number;
  gratificacao: number;
  desligamento?: string | null;
}

export interface PayloadRegistrarPromocaoEquipe {
  vigencia: string;
  cargo_id: string;
  salario: number;
  regime_id?: string | null;
  observacao?: string | null;
}

export interface PayloadSalvarParceiroEquipe {
  tipo: TipoParceiroEquipe;
  ativo: boolean;
}
