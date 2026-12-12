export interface EventoAuditoria {
  id: string;
  escritorioId: string;
  titulo: string;
  descricao: string;
  autor: string;
  data: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  icone: string;
}

export type EntidadeAuditoria =
  | 'pessoa'
  | 'perfil'
  | 'regiao'
  | 'regime'
  | 'cliente'
  | 'express'
  | 'cadastro_app'
  | 'localidade'
  | 'escritorio'
  | (string & {});

export interface RegistroAuditoriaApi {
  id: string;
  entidade: EntidadeAuditoria;
  entidade_id?: string | null;
  acao: string;
  dados?: Record<string, unknown> | null;
  em: string;
  autor?: string | null;
  autor_nome?: string | null;
  alvo?: string | null;
  alvo_nome?: string | null;
}

export interface FiltrosAuditoriaApi {
  entidade?: string;
  acao?: string;
  autor?: string;
  entidade_id?: string;
  de?: string;
  ate?: string;
  antes?: string;
}

export interface RespostaAuditoriaApi {
  registros: RegistroAuditoriaApi[];
  mais: boolean;
}
