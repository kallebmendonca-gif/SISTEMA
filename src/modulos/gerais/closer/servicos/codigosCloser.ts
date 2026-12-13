export const ORIGENS_LEAD = [
  { valor: 'meta_ads', rotulo: 'Meta ADS' },
  { valor: 'google_ads', rotulo: 'Google ADS' },
  { valor: 'indicacao', rotulo: 'Indicação' },
  { valor: 'organico', rotulo: 'Orgânico' },
  { valor: 'site', rotulo: 'Site' },
  { valor: 'outros', rotulo: 'Outros' },
];

/** a venda enquanto a tela preenche */
export interface DadosVenda {
  produto: string;
  origemLead: string;
  assinadoData: string;
  assinadoHora: string;
  viaIa: boolean;
  observacoes: string;
}

export const VENDA_VAZIA: DadosVenda = {
  produto: '',
  origemLead: '',
  assinadoData: '',
  assinadoHora: '',
  viaIa: false,
  observacoes: '',
};

export function faltasVenda(v: DadosVenda): Record<string, string> {
  const f: Record<string, string> = {};
  if (!v.produto) f['venda.produto'] = 'Escolha o produto.';
  if (!v.origemLead) f['venda.origem_lead'] = 'Escolha a origem do lead.';
  if (!v.assinadoData) f['venda.assinado_data'] = 'Informe a data.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.assinadoHora)) f['venda.assinado_hora'] = 'Use HH:MM.';
  return f;
}

/** "AAAA-MM-DDTHH:MM", horário de Brasília */
export const assinadoEm = (v: DadosVenda) => `${v.assinadoData}T${v.assinadoHora}`;
