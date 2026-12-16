import { requisitarApi } from '../servicos/api/clienteApi';

export type IdIntegracao = 'datajud' | 'djen' | 'asaas' | 'whatsapp' | 'sms' | 'email';

export interface OabDjen {
  numero: string;
  uf: string;
}

/** a config de cada integração, como o servidor guarda */
export interface ConfigsIntegracao {
  datajud: { ativo: boolean; porRotina: number };
  djen: { ativo: boolean; dias: number; oabs: OabDjen[]; historicoDesde: string };
  asaas: { ativo: boolean; ambiente: 'sandbox' | 'producao'; tipo: 'UNDEFINED' | 'PIX' | 'BOLETO' };
  whatsapp: { ativo: boolean; telefoneId: string; idioma: string };
  sms: { ativo: boolean; remetente: string };
  email: { ativo: boolean; remetente: string; assunto: string };
}

export interface EstadoIntegracao {
  executadoEm: string;
  ok: boolean;
  detalhe: string | null;
}

export interface Integracao<K extends IdIntegracao = IdIntegracao> {
  id: K;
  config: ConfigsIntegracao[K];
  /** a chave está nos segredos do sistema (null: não precisa) */
  chave: boolean | null;
  estado: EstadoIntegracao | null;
}

export const NOME_INTEGRACAO: Record<IdIntegracao, string> = {
  datajud: 'DataJud',
  djen: 'Diário de Justiça Eletrônico Nacional',
  asaas: 'Asaas',
  whatsapp: 'WhatsApp oficial',
  sms: 'SMS pelo httpSMS',
  email: 'E-mail',
};

export const servicoIntegracoes = {
  async listar(): Promise<{ integracoes: Integracao[]; ufs: string[] }> {
    const r = await requisitarApi<{ integracoes: Record<string, any>[]; ufs: string[] }>('/integracoes');
    return {
      integracoes: r.integracoes.map((i) => ({
        id: i.id,
        config: i.config,
        chave: i.chave,
        estado: i.estado ? { executadoEm: i.estado.executado_em, ok: i.estado.ok, detalhe: i.estado.detalhe ?? null } : null,
      })),
      ufs: r.ufs,
    };
  },

  async salvar<K extends IdIntegracao>(id: K, config: ConfigsIntegracao[K]): Promise<ConfigsIntegracao[K]> {
    const r = await requisitarApi<{ config: ConfigsIntegracao[K] }>(`/integracoes/${id}`, { metodo: 'PUT', corpo: config });
    return r.config;
  },
};
