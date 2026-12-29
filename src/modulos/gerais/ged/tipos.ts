import type { TipoDocumento } from '../clientes/tipos';

export type RecorteGed = 'preparacao' | 'abertos' | 'todos';
/** nao_conferida: o servidor de arquivos não respondeu */
export type EstadoPasta = 'completa' | 'incompleta' | 'sem_pasta' | 'repetida' | 'sem_exigencia' | 'nao_conferida';
export type TipoComId = TipoDocumento & { id: string };
export interface FaltaPasta {
  documentos: string[];
  motivo: 'ausente' | 'vencido';
}
export interface ClienteGed {
  cliente_id: string;
  nome: string;
  cpf: string;
  regiao_nome: string;
  pode_identificar: boolean;
}
export interface PastaServico extends ClienteGed {
  servico_id: string;
  modulo: string;
  titulo: string;
  situacao: string;
  aberto_em: string;
  liberado: boolean;
  antes: boolean;
  /** cada item aceita um dos documentos */
  itens: string[][];
  falta: FaltaPasta[] | null;
  pasta: EstadoPasta;
  a_identificar: number;
}
export interface DocumentoGed {
  caminho: string;
  tamanho: number;
  tipo: string | null;
  sugestao: string | null;
  data: string;
  data_informada: boolean;
  vence_em: string | null;
  vencido: boolean;
}
export interface ClienteIdentificar extends ClienteGed {
  abertos: number;
  arquivos: DocumentoGed[];
}
export type VencimentoGed = ClienteGed & DocumentoGed & { abertos: number };
export interface PainelGed {
  bloqueio: boolean;
  tipos_documento: TipoComId[];
  validades: Record<string, number>;
  pastas: PastaServico[];
  identificar: ClienteIdentificar[];
  vencimentos: VencimentoGed[];
  hoje: string;
}
export interface PastaDoServicoApi {
  antes: boolean;
  bloqueia: boolean;
  pasta: EstadoPasta;
  itens: string[][];
  falta: FaltaPasta[] | null;
  aviso: string | null;
  liberacao: { motivo: string; faltava: string[] | null; em: string; autor: string | null } | null;
  pode_liberar: boolean;
  tipos_documento: TipoComId[];
}
export interface ConfiguracaoGed {
  bloqueio: boolean;
  validades: Record<string, number>;
  tipos_documento: TipoComId[];
  servicos: Array<{ id: string; modulo: string; rotulo: string; itens: string[][] }>;
}
export interface PastaExplorador {
  cliente_id: string;
  nome: string;
  cpf: string;
  regiao_id: string;
  regiao_nome: string;
  repetida: boolean;
  /** caminho, tamanho e data de cada arquivo */
  arquivos: Array<[string, number, string]>;
}
