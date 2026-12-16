import type { TomSemantico } from '../../../../design-system';
import type { OrigemLancamento, SituacaoLancamento, TipoLancamento } from '../tipos';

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
};

export const FORMAS_RECEBIMENTO: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
  cartao: 'Cartão',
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
