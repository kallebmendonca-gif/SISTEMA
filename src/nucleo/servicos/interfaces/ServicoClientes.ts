import type { ClienteResumo } from '../../tipos';

export interface ServicoClientes {
  listarClientes(escritorioId: string): Promise<ClienteResumo[]>;
  buscarClientes(escritorioId: string, termo: string): Promise<ClienteResumo[]>;
}
