import type { ListaBoletos, ListaCobranca, SituacaoCobranca } from './servicoCobrancaApi';

/** as etapas do Receber: primeiro o que falta resolver, depois a consulta */
export type EtapaReceber = 'atrasada' | 'sem_boleto' | 'lembretes' | 'a_confirmar' | 'restricoes' | 'a_vencer' | 'boletos' | 'outras' | 'todos';

export interface ResumoReceber {
  lista: Pick<ListaCobranca, 'contagem' | 'indicadores' | 'modulos' | 'ciclos'> | null;
  boletos: ListaBoletos['resumo'] | null;
  lembretes: number | null;
  /** o saldo vencido, com multa e juros */
  vencido: number | null;
  outras: { quantas: number; valor: number } | null;
  /** negativação e protesto em andamento; retirar: os que têm de sair */
  restricoes: { quantas: number; valor: number; retirar: number } | null;
}

export interface CartaoReceber {
  id: EtapaReceber;
  rotulo: string;
  /** undefined: ainda não chegou */
  quantos: number | undefined;
  valor: number | null;
  /** pede atenção, em vermelho */
  alerta?: boolean;
}

const SITUACOES: SituacaoCobranca[] = ['atrasada', 'a_vencer', 'devendo', 'aguardando', 'em_dia', 'sem_cobranca'];

/** os cartões, com quantos e quanto; etapa de trabalho sem ninguém não ocupa a linha, a não ser a aberta */
export function cartoesReceber(r: ResumoReceber, aberta: EtapaReceber, veReceitas: boolean): CartaoReceber[] {
  const contagem = r.lista?.contagem;
  const de = (s: SituacaoCobranca | 'a_confirmar') => (contagem ? (contagem[s] ?? 0) : undefined);
  const emitidos = r.boletos && r.boletos.em_aberto.quantos + r.boletos.vencido.quantos + r.boletos.pago.quantos + r.boletos.cancelado.quantos;
  const trabalho: CartaoReceber[] = [
    { id: 'atrasada', rotulo: 'Atrasados', quantos: de('atrasada'), valor: r.vencido, alerta: Boolean(de('atrasada')) },
    { id: 'sem_boleto', rotulo: 'Sem boleto', quantos: r.boletos?.a_gerar.quantos, valor: r.boletos?.a_gerar.valor ?? null },
    { id: 'lembretes', rotulo: 'Lembretes de hoje', quantos: r.lembretes ?? undefined, valor: null },
    { id: 'a_confirmar', rotulo: 'A confirmar', quantos: de('a_confirmar'), valor: null },
    { id: 'restricoes', rotulo: 'Negativação e protesto', quantos: r.restricoes?.quantas, valor: r.restricoes?.valor ?? null, alerta: Boolean(r.restricoes?.retirar) },
    {
      id: 'a_vencer',
      rotulo: 'A vencer',
      quantos: de('a_vencer'),
      // o que já é devido menos o que venceu
      valor: r.lista && r.vencido !== null ? Math.max(0, Math.round((r.lista.indicadores.aReceber - r.vencido) * 100) / 100) : null,
    },
  ];
  return [
    ...trabalho.filter((c) => c.id === aberta || Boolean(c.quantos)),
    { id: 'boletos', rotulo: 'Boletos', quantos: emitidos ?? undefined, valor: null },
    ...(veReceitas ? [{ id: 'outras' as const, rotulo: 'Outras receitas', quantos: r.outras?.quantas, valor: r.outras?.valor ?? null }] : []),
    { id: 'todos', rotulo: 'Todos os clientes', quantos: contagem && SITUACOES.reduce((n, s) => n + (contagem[s] ?? 0), 0), valor: null },
  ];
}

/** a situação pedida pelo Início: a etapa dela ou, sem etapa própria, o filtro de Todos */
export function etapaDaSituacao(pedida: string): { etapa: EtapaReceber; situacao: SituacaoCobranca | '' } {
  if (pedida === 'atrasada' || pedida === 'a_vencer') return { etapa: pedida, situacao: '' };
  return { etapa: 'todos', situacao: SITUACOES.includes(pedida as SituacaoCobranca) ? (pedida as SituacaoCobranca) : '' };
}
