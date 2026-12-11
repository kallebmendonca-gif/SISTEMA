export type EstadoVinculo = 'ativo' | 'pendente' | 'desativado';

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
  tipo: 'prospectador' | 'closer';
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
  vinculos: VinculosPessoa;
}
