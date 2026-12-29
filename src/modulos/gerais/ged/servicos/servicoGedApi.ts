import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { ConfiguracaoGed, PainelGed, PastaDoServicoApi, PastaExplorador, RecorteGed } from '../tipos';

export const servicoGed = {
  painel: (clientes: RecorteGed) => requisitarApi<PainelGed>(`/ged/painel?clientes=${clientes}`),
  explorador: () => requisitarApi<{ pastas: PastaExplorador[] }>('/ged/explorador'),
  doServico: (id: string) => requisitarApi<PastaDoServicoApi>(`/ged/servicos/${encodeURIComponent(id)}`),
  liberar: (id: string, motivo: string) => requisitarApi(`/ged/servicos/${encodeURIComponent(id)}/liberacao`, { metodo: 'POST', corpo: { motivo } }),
  /** tipo null: volta a valer o nome do arquivo */
  identificar: (dados: { cliente_id: string; caminho: string; tipo: string | null; emitido_em?: string | null }) =>
    requisitarApi('/ged/documentos', { metodo: 'PUT', corpo: dados }),
  configuracao: () => requisitarApi<ConfiguracaoGed>('/ged/configuracao'),
  salvarConfiguracao: (dados: { bloqueio?: boolean; validades?: Record<string, number>; exigencias?: Record<string, string[][]> }) =>
    requisitarApi<ConfiguracaoGed>('/ged/configuracao', { metodo: 'PUT', corpo: dados }),
};
