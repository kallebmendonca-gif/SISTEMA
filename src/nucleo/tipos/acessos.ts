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

export interface PermissaoPerfilApi {
  chave: string;
  escopo: EscopoPermissao;
}

export interface PerfilApi {
  id: string;
  nome: string;
  permissoes: Array<
    | string
    | {
        chave: string;
        escopo?: string;
      }
  >;
  sistema?: boolean;
  pessoas?: number;
  pode_dar?: boolean;
}

export interface RegimeApi {
  id: string;
  nome: string;
  ativo: boolean;
}

export interface CargoPerfilResumoApi {
  id: string;
  nome: string;
}

/** De onde vêm os clientes (carimbada pela API no cadastro, pelo vínculo de quem indicou). */
export type OrigemCliente = 'organico_base' | 'organico_prospectador' | 'digital_closer';

export interface CargoApi {
  id: string;
  nome: string;
  /** origem dos clientes que quem ocupa o cargo indica; null = o cargo não faz cadastro */
  origem: OrigemCliente | null;
  ativo: boolean;
  perfis: CargoPerfilResumoApi[];
  pessoas: number;
}

export interface PayloadCriarPerfilApi {
  nome: string;
  permissoes: PermissaoPerfilApi[];
}

export interface PayloadEditarPerfilApi {
  nome?: string;
  permissoes?: PermissaoPerfilApi[];
}

export interface PayloadCriarCargoApi {
  nome: string;
  origem: OrigemCliente | null;
  perfis: string[];
}

export interface PayloadEditarCargoApi {
  nome?: string;
  origem?: OrigemCliente | null;
  perfis?: string[];
  ativo?: boolean;
}

export interface PayloadCriarRegiaoApi {
  codigo: string;
  nome: string;
}

export interface PayloadEditarRegiaoApi {
  nome?: string;
  ativa?: boolean;
}

export interface PayloadCriarRegimeApi {
  nome: string;
}

export interface PayloadEditarRegimeApi {
  nome?: string;
  ativo?: boolean;
}

export interface RespostaLoginApi {
  access_token: string;
  refresh_token: string;
  expira_em: number | string;
  trocar_senha?: boolean;
  usuario?: {
    id: string;
    nome: string;
    email?: string | null;
    cpf?: string | null;
  };
}

export interface RespostaEuApi {
  trocar_senha?: boolean;
  usuario: {
    id: string;
    nome: string;
    email?: string | null;
    cpf?: string | null;
    trocar_senha?: boolean;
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
