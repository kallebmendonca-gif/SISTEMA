export type Escopo = 'todas' | 'minhas-unidades' | 'proprios';

export interface DefinicaoPermissao {
  chave: string; // Ex.: 'defeso:pagamento:ver'
  rotulo: string;
  descricao?: string;
}

export interface PermissaoAtribuida {
  chave: string;
  escopo: Escopo;
}

export interface Perfil {
  id: string;
  escritorioId: string;
  nome: string;
  descricao: string;
  permissoes: PermissaoAtribuida[];
}

export interface UsuarioAtual {
  pessoaId: string;
  escritorioId: string;
  nome: string;
  emailLogin: string;
  perfis: string[];
  unidades: string[];
}
