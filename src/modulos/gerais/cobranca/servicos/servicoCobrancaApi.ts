import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

export type SituacaoCobranca = 'atrasada' | 'a_vencer' | 'devendo' | 'aguardando' | 'em_dia';

export const ROTULO_SITUACAO_COBRANCA: Record<SituacaoCobranca, string> = {
  atrasada: 'Atrasados',
  a_vencer: 'A vencer',
  devendo: 'Devendo',
  aguardando: 'Aguardando',
  em_dia: 'Em dia',
};

export interface ClienteCobranca {
  id: string;
  nome: string;
  cpf: string;
  regiaoCodigo: number | null;
  localidadeNome: string;
  parcelas: number;
  pagas: number;
  atrasadas: number;
  maiorAtraso: number;
  aVencer: number;
  semValor: boolean;
  deve: number;
  situacao: SituacaoCobranca;
}

export interface ListaCobranca {
  clientes: ClienteCobranca[];
  total: number;
  pagina: number;
  porPagina: number;
  contagem: Partial<Record<SituacaoCobranca, number>>;
  indicadores: { atrasados: number; aReceber: number; encargos: number; aVencer: number };
}

export interface FiltrosCobranca {
  ciclo: string;
  situacao: SituacaoCobranca | '';
  regiaoId: string;
  busca: string;
  pagina: number;
}

export interface RegraCobrancaEditavel {
  prazoHoras: string;
  multa: string;
  jurosMes: string;
}

const numero = (v: string) => Number(v.replace(',', '.'));
const texto = (v: number) => String(v).replace('.', ',');

export const servicoCobrancaApi = {
  async listar(f: FiltrosCobranca): Promise<ListaCobranca> {
    const q = new URLSearchParams({ ciclo: f.ciclo, pagina: String(f.pagina) });
    if (f.situacao) q.set('situacao', f.situacao);
    if (f.regiaoId) q.set('regiao_id', f.regiaoId);
    if (f.busca.trim()) q.set('busca', f.busca.trim());
    const r = await requisitarApi<Record<string, any>>(`/cobranca/defeso?${q}`);
    return {
      clientes: (r.clientes ?? []).map((c: Record<string, any>) => ({
        id: c.id,
        nome: c.nome,
        cpf: c.cpf,
        regiaoCodigo: c.regiao_codigo ?? null,
        localidadeNome: c.localidade_nome ?? '',
        parcelas: c.parcelas,
        pagas: c.pagas,
        atrasadas: c.atrasadas,
        maiorAtraso: c.maior_atraso,
        aVencer: c.a_vencer,
        semValor: Boolean(c.sem_valor),
        deve: Number(c.deve) || 0,
        situacao: c.situacao,
      })),
      total: r.total ?? 0,
      pagina: r.pagina ?? 1,
      porPagina: r.por_pagina ?? 50,
      contagem: r.contagem ?? {},
      indicadores: {
        atrasados: r.indicadores?.atrasados ?? 0,
        aReceber: r.indicadores?.a_receber ?? 0,
        encargos: r.indicadores?.encargos ?? 0,
        aVencer: r.indicadores?.a_vencer ?? 0,
      },
    };
  },

  async obterRegra(): Promise<RegraCobrancaEditavel> {
    const r = await requisitarApi<{ prazo_horas: number; multa: number; juros_mes: number }>('/cobranca/configuracao');
    return { prazoHoras: String(r.prazo_horas), multa: texto(r.multa), jurosMes: texto(r.juros_mes) };
  },

  async salvarRegra(r: RegraCobrancaEditavel): Promise<void> {
    await requisitarApi('/cobranca/configuracao', {
      metodo: 'PUT',
      corpo: { prazo_horas: numero(r.prazoHoras), multa: numero(r.multa), juros_mes: numero(r.jurosMes) },
    });
  },
};
