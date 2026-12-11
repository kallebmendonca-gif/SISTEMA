export type NivelGov = 'bronze' | 'prata' | 'ouro' | 'nao_identificado';

export type SituacaoGov =
  | 'aguardando'
  | 'aprovado'
  | 'senha_incorreta'
  | '2fa_ativo'
  | 'conta_bronze';

export interface EnderecoCliente {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
}

export interface SenhaGovResumo {
  definida: boolean;
  nivel: NivelGov;
  situacao: SituacaoGov;
}

export interface Cliente {
  id: string;
  escritorioId: string;
  cpf: string;
  nome: string;
  rg?: string;
  sexo?: 'feminino' | 'masculino';
  nascimento?: string;
  estadoCivil?: string;
  naturalidade?: string;
  nomeMae?: string;
  nomePai?: string;
  alfabetizado?: boolean;
  escolaridade?: string;
  telefone: string;
  telefone2?: string;
  email?: string;
  endereco: EnderecoCliente;
  regiaoId: string;
  localidade?: string;
  origem?: string;
  senhaGov?: SenhaGovResumo;
  pasta: string;
  situacao: 'ativo' | 'inativo';
  criadoEm: string;
  criadoPor: string;
}

export type SituacaoCadastroApp =
  | 'em_analise'
  | 'aprovado'
  | 'devolvido'
  | 'encerrado';

export interface ArquivoCadastroApp {
  tipo: string;
  situacao: 'recebido' | 'faltando';
  nomeArquivo?: string;
  url?: string;
  categoria?: 'imagem' | 'video' | 'documento';
}

export interface ItemChecklistApp {
  id: string;
  rotulo: string;
  marcado: boolean;
}

export interface CadastroApp {
  id: string;
  versao: number;
  escritorioId: string;
  dados: Partial<Cliente>;
  funcionarioId: string;
  funcionarioNome: string;
  regiaoId: string;
  arquivos: ArquivoCadastroApp[];
  checklist: ItemChecklistApp[];
  situacao: SituacaoCadastroApp;
  observacaoDevolucao?: string;
  motivoEncerramento?: string;
  clienteExistenteId?: string;
  recebidoEm: string;
}

export interface ServicoResumo {
  id: string;
  moduloId: string;
  modulo: string;
  titulo: string;
  situacao: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  atualizadoEm: string;
  saldoRemanescente?: number;
  caminho?: string;
  icone?: string;
}

export type TipoPendenciaCliente =
  | 'sem_senha_gov'
  | 'conta_bronze'
  | 'saldo_devedor';

export interface FiltrosClientes {
  busca?: string;
  regiaoId?: string;
  situacao?: '' | 'ativo' | 'inativo';
  nivelGov?: '' | NivelGov | 'sem_senha';
  comPendencia?: boolean;
  unidadesPermitidas?: string[];
}

export interface FiltrosCadastroApp {
  situacao?: '' | SituacaoCadastroApp;
  regiaoId?: string;
  funcionarioId?: string;
}

export interface DadosFormularioCliente {
  cpf: string;
  nome: string;
  rg?: string;
  sexo?: 'feminino' | 'masculino';
  nascimento?: string;
  estadoCivil?: string;
  naturalidade?: string;
  nomeMae?: string;
  nomePai?: string;
  alfabetizado?: boolean;
  escolaridade?: string;
  telefone: string;
  telefone2?: string;
  email?: string;
  endereco: EnderecoCliente;
  regiaoId: string;
  localidade?: string;
  origem?: string;
  situacao: 'ativo' | 'inativo';
  senhaGovTexto?: string;
  senhaGovNivel?: NivelGov;
  senhaGovSituacao?: SituacaoGov;
}

export interface ConfiguracaoClientes {
  checklistApp: { id: string; rotulo: string }[];
  localidadesPorRegiao: Record<string, string[]>;
  origens: string[];
}

export interface ArquivoAcervoCliente {
  id: string;
  servico: string;
  nomeArquivo: string;
  tipo: string;
  atualizadoEm: string;
}

export interface EventoHistoricoCliente {
  id: string;
  titulo: string;
  descricao?: string;
  data: string;
  autor: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  icone: string;
}

export interface RespostaCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface ResumoFinanceiroCliente {
  saldoRemanescente: number;
  servicosAtivos: string[];
}
