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
  | 'editar_cargo'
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
  lotacaoId: string | null;
  lotacao?: string | null;
  regimeId: string | null;
  regime?: string | null;
  admissao: string;
  desligamento?: string | null;
  salario: number;
  bonificacao: number;
  gratificacao: number;
  /** horas por semana */
  cargaHoraria: number | null;
  historico: EventoFolhaEquipe[];
}

export interface VinculoSistema {
  estado: EstadoVinculo;
  emailLogin: string;
  cargo?: string;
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

export interface VinculosPessoa {
  sistema?: VinculoSistema;
  servidor?: VinculoServidor;
  folha?: VinculoFolha;
}

export type TipoVinculoChave = keyof VinculosPessoa;

/** campos do cadastro guardados como a API devolve (documentos, família, banco, outro telefone) */
export const CHAVES_CADASTRO_PESSOA = [
  'telefone2', 'naturalidade', 'escolaridade', 'nome_pai', 'nome_mae', 'conjuge',
  'titulo_eleitor', 'ctps', 'pis', 'reservista',
  'banco', 'agencia', 'conta', 'tipo_conta', 'chave_pix',
] as const;
export type ChaveCadastroPessoa = (typeof CHAVES_CADASTRO_PESSOA)[number];

export interface DependenteEquipe {
  nome: string;
  /** AAAA-MM-DD ou vazio */
  nascimento: string;
}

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
  cadastro: Partial<Record<ChaveCadastroPessoa, string>>;
  dependentes: DependenteEquipe[];
  /** o cargo diz o que a pessoa pode; fora da folha = parceiro ou gestor */
  cargoId?: string | null;
  cargo?: string;
  cargoNaFolha?: boolean | null;
  naFolha?: boolean;
  ativo: boolean;
  acesso: boolean;
  temConta: boolean;
  senhaProvisoriaAte?: string | null;
  criadoEm?: string;
  regioes: RegiaoResumoEquipe[];
  /** base + responsável: a pessoa a quem esta responde (vê o que é dela) */
  responsavelId?: string | null;
  responsavelNome?: string | null;
  situacaoAcesso: SituacaoAcessoEquipe;
  folha?: FolhaEquipe | null;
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
  cadastro?: Partial<Record<ChaveCadastroPessoa, string | null>>;
  dependentes?: DependenteEquipe[];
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
  cadastro?: Partial<Record<ChaveCadastroPessoa, string | null>>;
  dependentes?: DependenteEquipe[];
}

export interface PayloadSalvarAcessoEquipe {
  regioes: string[];
  responsavel_id?: string | null;
}

export interface PayloadSalvarCargoEquipe {
  cargo_id: string | null;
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
  carga_horaria?: number | null;
  desligamento?: string | null;
}

export interface PayloadRegistrarPromocaoEquipe {
  vigencia: string;
  cargo_id: string;
  salario: number;
  regime_id?: string | null;
  observacao?: string | null;
}
