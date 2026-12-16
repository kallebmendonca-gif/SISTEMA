import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

/** quando a regra paga: na assinatura do contrato, no fechamento da pasta ou na validação da Controladoria */
export type GatilhoComissao = 'assinatura' | 'pasta_fechada' | 'validacao';
export const GATILHOS: Array<{ valor: GatilhoComissao; rotulo: string }> = [
  { valor: 'assinatura', rotulo: 'Assinatura' },
  { valor: 'pasta_fechada', rotulo: 'Pasta fechada' },
  { valor: 'validacao', rotulo: 'Validação da Controladoria' },
];

/** sobre o que a meta do cargo é contada */
export type BaseMeta = 'produtos_proprios' | 'produtos_canal' | 'pastas_fechadas';
export const BASES: Array<{ valor: BaseMeta; rotulo: string }> = [
  { valor: 'produtos_proprios', rotulo: 'Produtos do próprio closer' },
  { valor: 'produtos_canal', rotulo: 'Produtos do Canal Closer' },
  { valor: 'pastas_fechadas', rotulo: 'Pastas fechadas' },
];

export interface RegraComissao {
  cargoId: string;
  /** nulo = todos os produtos */
  produto: string | null;
  gatilho: GatilhoComissao;
  tipo: 'valor' | 'percentual';
  valor: number;
  ativo: boolean;
}

export interface FaixaMeta {
  percentual: number;
  valor: number;
}

export interface MetaCargo {
  cargoId: string;
  base: BaseMeta;
  /** nulo quando a base é o próprio closer: a meta vem da tela de Metas */
  meta: number | null;
  faixas: FaixaMeta[];
  /** abaixo da 1ª faixa, o cargo não recebe as regras */
  soComFaixa: boolean;
}

export interface ConfigComissoes {
  /** 0 = último dia do mês */
  diaFechamento: number;
  /** no mês seguinte */
  diaPagamento: number;
  cancelamentoDesconta: boolean;
  cancelamentoMeta: boolean;
}

export interface ConfiguracaoComissoes {
  regras: RegraComissao[];
  metas: MetaCargo[];
  config: ConfigComissoes;
  cargos: Array<{ id: string; nome: string; ativo: boolean }>;
  produtos: Array<{ id: string; nome: string; valor: number; ativo: boolean }>;
}

function mapear(r: Record<string, any>): Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'> {
  const c = r.config ?? {};
  return {
    regras: (r.regras ?? []).map((x: Record<string, any>) => ({
      cargoId: x.cargo_id,
      produto: x.produto ?? null,
      gatilho: x.gatilho,
      tipo: x.tipo === 'percentual' ? 'percentual' : 'valor',
      valor: Number(x.valor) || 0,
      ativo: x.ativo !== false,
    })),
    metas: (r.metas ?? []).map((m: Record<string, any>) => ({
      cargoId: m.cargo_id,
      base: m.base,
      meta: m.meta === null || m.meta === undefined ? null : Number(m.meta),
      faixas: (Array.isArray(m.faixas) ? m.faixas : []).map((f: Record<string, any>) => ({ percentual: Number(f.percentual), valor: Number(f.valor) })),
      soComFaixa: m.so_com_faixa === true,
    })),
    config: {
      diaFechamento: Number(c.dia_fechamento ?? 0),
      diaPagamento: Number(c.dia_pagamento ?? 10),
      cancelamentoDesconta: c.cancelamento_desconta !== false,
      cancelamentoMeta: c.cancelamento_meta !== false,
    },
  };
}

export const servicoComissoesApi = {
  async obter(): Promise<ConfiguracaoComissoes> {
    const r = await requisitarApi<Record<string, any>>('/comissoes/configuracao');
    return { ...mapear(r), cargos: r.cargos ?? [], produtos: r.produtos ?? [] };
  },

  async salvar(c: Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'>) {
    const r = await requisitarApi<Record<string, any>>('/comissoes/configuracao', {
      metodo: 'PUT',
      corpo: {
        regras: c.regras.map((x) => ({ cargo_id: x.cargoId, produto: x.produto, gatilho: x.gatilho, tipo: x.tipo, valor: x.valor, ativo: x.ativo })),
        metas: c.metas.map((m) => ({ cargo_id: m.cargoId, base: m.base, meta: m.meta, faixas: m.faixas, so_com_faixa: m.soComFaixa })),
        config: {
          dia_fechamento: c.config.diaFechamento,
          dia_pagamento: c.config.diaPagamento,
          cancelamento_desconta: c.config.cancelamentoDesconta,
          cancelamento_meta: c.config.cancelamentoMeta,
        },
      },
    });
    return mapear(r);
  },
};
