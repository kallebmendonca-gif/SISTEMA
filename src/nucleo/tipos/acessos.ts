export type EscopoPermissao = 'todas' | 'minhas-unidades' | 'proprios';

export interface PermissaoAtribuida {
  chave: string;
  escopo: EscopoPermissao | string;
}

export interface Perfil {
  id: string;
  escritorioId: string;
  nome: string;
  descricao: string;
  padraoSistema?: boolean;
  permissoes: PermissaoAtribuida[];
}

export interface UsuarioAtual {
  pessoaId: string;
  escritorioId: string;
  nome: string;
  emailLogin: string;
  permissoes: PermissaoAtribuida[];
  unidades: string[];
}

export interface EscritorioApi {
  id: string;
  nome: string;
  slug?: string;
  config?: Record<string, unknown> | null;
}

export interface RegiaoApi {
  id: string;
  codigo: string;
  nome: string;
  ativa: boolean;
}

export interface RespostaLoginApi {
  access_token: string;
  refresh_token: string;
  expira_em: number | string;
  usuario?: {
    id: string;
    nome: string;
    email: string;
  };
}

export interface RespostaEuApi {
  usuario: {
    id: string;
    nome: string;
    email: string;
    permissoes: Array<{
      chave: string;
      escopo?: string;
    }>;
    regioes?: string[];
  };
  escritorio: EscritorioApi;
}

export interface DefinicaoPermissao {
  chave: string;
  rotulo: string;
  descricao?: string;
}

export type PermissaoDeclarada = DefinicaoPermissao;
