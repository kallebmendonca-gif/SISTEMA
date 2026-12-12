import type { TomSemantico } from '../../../design-system';

export type SituacaoDefeso =
  | 'em_preparacao'
  | 'preparado'
  | 'em_analise'
  | 'notificado'
  | 'deferido'
  | 'indeferido';

export type TipoClienteDefeso = 'metade' | 'manutencao';

/** um cliente dentro de um ciclo do Defeso */
export interface ServicoDefeso {
  id: string;
  clienteId: string;
  nome: string;
  cpf: string;
  regiaoCodigo: number | null;
  regiaoNome: string;
  localidadeNome: string;
  situacao: SituacaoDefeso;
  tom: TomSemantico;
  tipoCliente: TipoClienteDefeso | null;
  reap: boolean;
  gps: boolean;
  requerimentoEm: string | null;
  protocolo: string | null;
  notificadoEm: string | null;
  prazoNotificacao: string | null;
  exigencia: string | null;
  deferidoEm: string | null;
  motivo: string | null;
  govNivel: string;
  govSituacao: string;
  deve: boolean;
  /** só para quem vê pagamentos */
  saldo: number | null;
}

export interface AvisosCicloDefeso {
  notificados: number;
  vencidos: number;
  devem: number;
  saldo: number | null;
}

export interface ListaCicloDefeso {
  servicos: ServicoDefeso[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoDefeso, number>>;
  avisos: AvisosCicloDefeso;
}

export interface FiltrosCicloDefeso {
  ciclo: string;
  situacao?: SituacaoDefeso | '';
  regiaoId?: string;
  tipo?: TipoClienteDefeso | '';
  pendencia?: 'reap' | 'gps' | '';
  saldo?: boolean;
  vencidos?: boolean;
  busca?: string;
  pagina?: number;
}
