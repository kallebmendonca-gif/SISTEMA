import type { TomSemantico } from '../../../../design-system';
import type { GrupoFinanceiro, Lancamento, NaturezaFinanceiro, OrigemLancamento, RegimeDre, SituacaoLancamento, TipoLancamento } from '../tipos';

export const TIPOS_LANCAMENTO: Record<TipoLancamento, string> = {
  receita: 'Receita',
  despesa: 'Despesa',
};

export const SITUACOES_LANCAMENTO: Record<SituacaoLancamento, { rotulo: string; tom: TomSemantico }> = {
  aberto: { rotulo: 'Em aberto', tom: 'alerta' },
  atrasado: { rotulo: 'Atrasado', tom: 'perigo' },
  pago: { rotulo: 'Pago', tom: 'sucesso' },
};

export const ORIGENS_LANCAMENTO: Record<OrigemLancamento, string> = {
  manual: 'Lançado aqui',
  recebimento: 'Cobrança',
  comissao: 'Comissões',
  folha: 'Departamento Pessoal',
};

/** os grupos do plano de contas, na ordem do DRE */
export const GRUPOS_PLANO: Record<GrupoFinanceiro, string> = {
  receita: 'Receitas',
  custo: 'Custos',
  despesa: 'Despesas',
};

export const NATUREZAS: Record<NaturezaFinanceiro, string> = {
  fixa: 'Fixa',
  variavel: 'Variável',
};

export const REGIMES_DRE: Record<RegimeDre, string> = {
  competencia: 'Competência',
  caixa: 'Caixa',
};

/** o centro de custo sem região */
export const SEDE = 'Sede';

/** o centro de custo do lançamento: a região, Sede ou repartido entre regiões */
export const centroDoLancamento = (l: Pick<Lancamento, 'regiaoNome' | 'rateado'>) => (l.rateado ? 'Rateado' : (l.regiaoNome ?? SEDE));

export const FORMAS_RECEBIMENTO: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
  cartao: 'Cartão',
  asaas: 'Asaas',
};

/** quem está do outro lado do lançamento */
export const ROTULO_BENEFICIARIO: Record<TipoLancamento, string> = {
  receita: 'Pagador',
  despesa: 'Beneficiário',
};

export const NOMES_MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** o primeiro e o último dia do mês (AAAA-MM) */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

/** os últimos 12 meses e os próximos 6, do mais recente ao mais antigo */
export function opcoesMeses(hoje: Date = new Date()): Array<{ valor: string; rotulo: string }> {
  const nomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const out: Array<{ valor: string; rotulo: string }> = [];
  for (let i = 6; i >= -12; i -= 1) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1);
    out.push({ valor: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, rotulo: `${nomes[d.getMonth()]} / ${d.getFullYear()}` });
  }
  return out;
}

export const mesAtual = (hoje: Date = new Date()) =>
  `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

/** AAAA-MM → MM/AAAA */
export const formatarCompetencia = (mes: string) => (/^\d{4}-\d{2}$/.test(mes) ? `${mes.slice(5)}/${mes.slice(0, 4)}` : mes);

/** o número do processo com pontos e traço (0000000-00.0000.0.00.0000) */
export function formatarNumeroProcesso(numero: string): string {
  const d = numero.replace(/\D/g, '');
  return d.length === 20 ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}` : numero;
}
