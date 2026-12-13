import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

export interface ItemRegra {
  titulo?: string;
  texto: string;
}

export interface VersaoRegras {
  numero: number;
  itens: ItemRegra[];
  publicadoEm: string;
  publicadoPor: string | null;
}

export interface ResumoVersao {
  numero: number;
  publicadoEm: string;
  publicadoPor: string | null;
}

type VersaoDto = { numero: number; itens?: ItemRegra[]; publicado_em: string; publicado_por?: string | null };

const mapear = (v: VersaoDto): VersaoRegras => ({
  numero: Number(v.numero),
  itens: Array.isArray(v.itens)
    ? v.itens.map((i) => ({ ...(i.titulo ? { titulo: String(i.titulo) } : {}), texto: String(i.texto ?? '') }))
    : [],
  publicadoEm: String(v.publicado_em),
  publicadoPor: v.publicado_por ?? null,
});

export const servicoRegrasApi = {
  async obter(): Promise<{ versao: VersaoRegras | null; versoes: ResumoVersao[] }> {
    const r = await requisitarApi<{ versao: VersaoDto | null; versoes?: VersaoDto[] }>('/regras');
    return {
      versao: r.versao ? mapear(r.versao) : null,
      versoes: (r.versoes ?? []).map((v) => ({
        numero: Number(v.numero),
        publicadoEm: String(v.publicado_em),
        publicadoPor: v.publicado_por ?? null,
      })),
    };
  },

  async obterVersao(numero: number): Promise<VersaoRegras> {
    const r = await requisitarApi<{ versao: VersaoDto }>(`/regras/versoes/${numero}`);
    return mapear(r.versao);
  },

  async publicar(itens: ItemRegra[]): Promise<number> {
    const r = await requisitarApi<{ numero: number }>('/regras', {
      metodo: 'POST',
      corpo: { itens: itens.map((i) => ({ titulo: i.titulo?.trim() || null, texto: i.texto.trim() })) },
    });
    return r.numero;
  },
};
