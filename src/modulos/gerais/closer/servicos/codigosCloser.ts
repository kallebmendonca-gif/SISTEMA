import type { PortariaDefeso, ProdutoCloser } from '../../../../nucleo/tipos';
import {
  SERVICO_VAZIO,
  corpoServico,
  faltasServico,
  type DadosServico,
} from '../../clientes/componentes/CamposServico';
import type { ProdutoEntrada } from '../../clientes/tipos';

export const ORIGENS_LEAD = [
  { valor: 'meta_ads', rotulo: 'Meta ADS' },
  { valor: 'google_ads', rotulo: 'Google ADS' },
  { valor: 'indicacao', rotulo: 'Indicação' },
  { valor: 'organico', rotulo: 'Orgânico' },
  { valor: 'site', rotulo: 'Site' },
  { valor: 'outros', rotulo: 'Outros' },
];

/** um produto da venda enquanto a tela preenche: o valor é o do cadastro; Defeso e Previdenciário pedem o serviço */
export interface ItemVenda {
  produto: string;
  servico: DadosServico;
  /** só começa se o anterior não for possível */
  alternativa: boolean;
  /** o que a venda já tem, ao corrigir: fica com o valor em que foi vendido */
  atual?: { id: string; nome: string; valor: number | null; setor: string; inviavel: boolean };
}

/** a venda (o contrato) enquanto a tela preenche */
export interface DadosVenda {
  produtos: ItemVenda[];
  origemLead: string;
  assinadoData: string;
  assinadoHora: string;
  viaIa: boolean;
  observacoes: string;
}

export const ITEM_VAZIO: ItemVenda = { produto: '', servico: SERVICO_VAZIO, alternativa: false };

export const VENDA_VAZIA: DadosVenda = {
  produtos: [ITEM_VAZIO],
  origemLead: '',
  assinadoData: '',
  assinadoHora: '',
  viaIa: false,
  observacoes: '',
};

/** setores cujo serviço se preenche na venda */
export const pedeServico = (setor?: string): setor is 'defeso' | 'previdenciario' =>
  setor === 'defeso' || setor === 'previdenciario';

/** escolher o produto: o serviço no setor dele */
export function itemDoProduto(p: ProdutoCloser | undefined, id: string, alternativa: boolean): ItemVenda {
  return {
    produto: id,
    alternativa,
    servico: pedeServico(p?.setor) ? { ...SERVICO_VAZIO, setor: p.setor } : SERVICO_VAZIO,
  };
}

/** o primeiro da lista nunca é alternativa */
export const ordenarProdutos = (itens: ItemVenda[]): ItemVenda[] => itens.map((x, i) => (i === 0 && x.alternativa ? { ...x, alternativa: false } : x));

/** troca com o de cima: o lugar diz qual é a alternativa, não o produto */
export function subirProduto(itens: ItemVenda[], i: number): ItemVenda[] {
  const novos = [...itens];
  novos[i - 1] = { ...itens[i], alternativa: itens[i - 1].alternativa };
  novos[i] = { ...itens[i - 1], alternativa: itens[i].alternativa };
  return novos;
}

const setorDoItem = (item: ItemVenda, catalogo: ProdutoCloser[]) => item.atual?.setor ?? catalogo.find((p) => p.id === item.produto)?.setor;
const valorDoItem = (item: ItemVenda, catalogo: ProdutoCloser[]) => (item.atual ? item.atual.valor : catalogo.find((p) => p.id === item.produto)?.valor) ?? 0;

/** o que o cliente paga: em cada sequência, só o primeiro que ainda é possível */
export function valorDoContrato(itens: ItemVenda[], catalogo: ProdutoCloser[]): number {
  let ocupado = false;
  return itens.reduce((soma, item) => {
    if (!item.alternativa) ocupado = false;
    if (ocupado || item.atual?.inviavel) return soma;
    ocupado = true;
    return soma + valorDoItem(item, catalogo);
  }, 0);
}

export function faltasProdutos(produtos: ItemVenda[], catalogo: ProdutoCloser[], portarias: PortariaDefeso[]): Record<string, string> {
  const f: Record<string, string> = {};
  if (!produtos.length) f['venda.produtos'] = 'Escolha o produto.';
  produtos.forEach((item, i) => {
    const k = `venda.produtos.${i}`;
    if (item.atual) return;
    const p = catalogo.find((x) => x.id === item.produto);
    if (!p) {
      f[`${k}.produto`] = 'Escolha o produto.';
      return;
    }
    if (produtos.some((x, n) => x.produto === item.produto && (n < i || (n > i && x.atual)))) f[`${k}.produto`] = 'Produto repetido.';
    else if (p.setor === 'defeso' && produtos.some((x, n) => (n < i || (n > i && x.atual)) && setorDoItem(x, catalogo) === 'defeso'))
      f[`${k}.produto`] = 'Só um produto do Defeso por venda.';
    if (pedeServico(p.setor))
      for (const [c, m] of Object.entries(faltasServico(item.servico, portarias))) f[`${k}.${c}`] = m;
  });
  return f;
}

export function faltasVenda(v: DadosVenda, catalogo: ProdutoCloser[], portarias: PortariaDefeso[]): Record<string, string> {
  const f = faltasProdutos(v.produtos, catalogo, portarias);
  if (!v.origemLead) f['venda.origem_lead'] = 'Escolha a origem do lead.';
  if (!v.assinadoData) f['venda.assinado_data'] = 'Informe a data.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.assinadoHora)) f['venda.assinado_hora'] = 'Use HH:MM.';
  return f;
}

/** os produtos como a API recebe */
export function corpoProdutos(produtos: ItemVenda[], catalogo: ProdutoCloser[]): ProdutoEntrada[] {
  return produtos.map((item) => {
    if (item.atual) return { id: item.atual.id, produto: item.produto, alternativa: item.alternativa };
    const setor = catalogo.find((x) => x.id === item.produto)?.setor;
    return {
      produto: item.produto,
      alternativa: item.alternativa || undefined,
      servico: pedeServico(setor) ? corpoServico(item.servico) : undefined,
    };
  });
}

/** "AAAA-MM-DDTHH:MM", horário de Brasília */
export const assinadoEm = (v: DadosVenda) => `${v.assinadoData}T${v.assinadoHora}`;

export const rotuloOrigemLead = (v: string) => ORIGENS_LEAD.find((o) => o.valor === v)?.rotulo ?? v;

/** últimos 12 meses, o atual primeiro: "AAAA-MM" */
export function ultimosMeses(n = 12): Array<{ valor: string; rotulo: string }> {
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const hoje = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    return {
      valor: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      rotulo: `${nomes[d.getMonth()]}/${d.getFullYear()}`,
    };
  });
}

/** até quando a venda precisa chegar ao setor: a assinatura mais o prazo do pós-venda */
export function prazoPosVenda(assinadoEm: string, prazoDias: number): string | null {
  const [a, m, d] = assinadoEm.slice(0, 10).split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d + prazoDias));
  return Number.isNaN(data.getTime()) ? null : data.toISOString().slice(0, 10);
}

/** no último quarto do prazo ele fica vermelho */
export const proximoPosVenda = (prazoDias: number) => Math.ceil(prazoDias / 4);
