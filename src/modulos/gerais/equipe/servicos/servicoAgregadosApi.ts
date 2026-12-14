import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

/** agregado: indicador de quem indica, sem acesso; indica só pelo link fixo e é pago por quem o cadastrou */
export interface Agregado {
  id: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  ativo: boolean;
  criado_em: string;
  /** clientes cadastrados pela indicação dele */
  clientes: number;
  /** respostas do link ainda reservadas */
  reservas: number;
  /** só para quem cadastrou */
  link?: string | null;
  /** nunca trouxe resposta nem cliente */
  pode_excluir?: boolean;
}

export interface DadosAgregado {
  nome?: string;
  cpf?: string | null;
  telefone?: string | null;
  ativo?: boolean;
}

export const servicoAgregadosApi = {
  async listar(): Promise<Agregado[]> {
    const r = await requisitarApi<{ agregados?: Agregado[] }>('/agregados');
    return Array.isArray(r?.agregados) ? r.agregados : [];
  },
  async criar(dados: DadosAgregado): Promise<Agregado> {
    const r = await requisitarApi<{ agregado: Agregado }>('/agregados', { metodo: 'POST', corpo: dados });
    return r.agregado;
  },
  async editar(id: string, dados: DadosAgregado): Promise<Agregado> {
    const r = await requisitarApi<{ agregado: Agregado }>(`/agregados/${id}`, { metodo: 'PATCH', corpo: dados });
    return r.agregado;
  },
  async excluir(id: string): Promise<void> {
    await requisitarApi(`/agregados/${id}`, { metodo: 'DELETE' });
  },
  /** os agregados de uma pessoa da equipe (sem o link) */
  async listarDaPessoa(pessoaId: string): Promise<Agregado[]> {
    const r = await requisitarApi<{ agregados?: Agregado[] }>(`/equipe/${pessoaId}/agregados`);
    return Array.isArray(r?.agregados) ? r.agregados : [];
  },
};
