import type { BeneficioPrev, SituacaoPrev } from './servicoPrevidenciarioApi';

/** de quem se espera o próximo passo do benefício */
export type VezPrev = 'escritorio' | 'cliente' | 'inss' | 'decididos';

export const VEZES: Array<{ id: VezPrev; rotulo: string; situacoes: SituacaoPrev[]; vazio: string }> = [
  { id: 'escritorio', rotulo: 'Vez do escritório', situacoes: ['em_preparacao', 'exigencia'], vazio: 'Nada a requerer nem a cumprir' },
  { id: 'cliente', rotulo: 'Vez do cliente', situacoes: ['pendente_cliente'], vazio: 'Nenhum cliente pendente' },
  { id: 'inss', rotulo: 'Vez do INSS', situacoes: ['em_analise', 'em_recurso'], vazio: 'Nenhum benefício no INSS' },
  { id: 'decididos', rotulo: 'Decididos', situacoes: ['concedido', 'indeferido'], vazio: 'Nenhum benefício decidido' },
];

export const vezDaSituacao = (s: SituacaoPrev): VezPrev => VEZES.find((v) => v.situacoes.includes(s))!.id;

/** o que a situação pede, como título do benefício aberto */
export const ACAO_PREV: Record<SituacaoPrev, string> = {
  em_preparacao: 'Requerer o benefício',
  exigencia: 'Cumprir a exigência',
  pendente_cliente: 'Aguardando o cliente',
  em_analise: 'Em análise no INSS',
  em_recurso: 'Em recurso no INSS',
  concedido: 'Benefício concedido',
  indeferido: 'Benefício indeferido',
};

type Datas = Pick<
  BeneficioPrev,
  'situacao' | 'nome' | 'abertoEm' | 'prazoRequerimento' | 'requerimentoEm' | 'exigenciaEm' | 'exigenciaPrazo' | 'concedidoEm' | 'encerradoEm'
>;

export const somarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** o fim do prazo que corre agora: o de requerer (com hora) ou o de cumprir a exigência (o dia) */
export function prazoDoBeneficio(b: Datas): string | null {
  if (b.situacao === 'em_preparacao') return b.prazoRequerimento || null;
  if (b.situacao === 'exigencia' || b.situacao === 'pendente_cliente') return b.exigenciaPrazo;
  return null;
}

/** desde quando se espera, ou quando foi decidido */
export function desdeQuando(b: Datas): string | null {
  if (b.situacao === 'em_preparacao') return b.abertoEm || null;
  if (b.situacao === 'exigencia' || b.situacao === 'pendente_cliente') return b.exigenciaEm ?? b.requerimentoEm;
  if (b.situacao === 'concedido') return b.concedidoEm ?? b.encerradoEm;
  if (b.situacao === 'indeferido') return b.encerradoEm;
  return b.requerimentoEm;
}

/** um dia vale até o fim dele, no horário de quem usa */
const instante = (v: string, fim = false) => new Date(v.length === 10 ? `${v}T${fim ? '23:59:59' : '00:00:00'}` : v).getTime();

/** quanto do prazo já passou, de 0 a 1; nulo quando não há prazo */
export function parteDoPrazo(b: Datas, agora = Date.now()): number | null {
  const prazo = prazoDoBeneficio(b);
  const inicio = desdeQuando(b);
  if (!prazo || !inicio) return null;
  const de = instante(inicio);
  const ate = instante(prazo, true);
  if (!(ate > de)) return 1;
  return Math.min(1, Math.max(0, (agora - de) / (ate - de)));
}

export const prazoVencido = (b: Datas, agora = Date.now()) => {
  const prazo = prazoDoBeneficio(b);
  return prazo !== null && instante(prazo, true) < agora;
};

/** em cada vez: o prazo que vence antes, depois quem espera há mais tempo; nos decididos, o mais recente */
export function ordenarPorVez<T extends Datas>(itens: T[]): T[] {
  const chave = (v: string | null, fim = false) => (v ? instante(v, fim) : Number.POSITIVE_INFINITY);
  const comparar = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);
  return itens
    .map((b) => {
      const vez = VEZES.findIndex((v) => v.situacoes.includes(b.situacao));
      const desde = chave(desdeQuando(b));
      const decidido = VEZES[vez].id === 'decididos';
      return { b, vez, prazo: chave(prazoDoBeneficio(b), true), desde: decidido && Number.isFinite(desde) ? -desde : desde };
    })
    .sort((x, y) => x.vez - y.vez || comparar(x.prazo, y.prazo) || comparar(x.desde, y.desde) || x.b.nome.localeCompare(y.b.nome, 'pt-BR'))
    .map((x) => x.b);
}
