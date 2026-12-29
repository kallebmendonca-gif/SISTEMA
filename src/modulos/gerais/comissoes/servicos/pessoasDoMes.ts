import type { Fechamento, Ganhos } from './servicoComissoesApi';

export interface PessoaDoMes {
  id: string;
  nome: string;
  cargo: string | null;
  /** nulo para quem não vê o fechamento */
  valor: number | null;
}

/** quem aparece no mês: os do fechamento e os que a pessoa pode consultar; quem recebe mais vem antes */
export function listarPessoas(fechamento: Fechamento | null, ganhos: Ganhos | null, eu: string): PessoaDoMes[] {
  const lista = new Map<string, PessoaDoMes>();
  for (const i of fechamento?.itens ?? []) lista.set(i.pessoaId, { id: i.pessoaId, nome: i.nome, cargo: i.cargo, valor: i.total < 0 ? i.total : i.pagar });
  const outras = [...(ganhos?.pessoas ?? [])];
  // a própria pessoa entra quando também recebe
  if (ganhos && ganhos.pessoa.id === eu && (ganhos.lancamentos.length || ganhos.faixa)) outras.push(ganhos.pessoa);
  for (const p of outras) if (!lista.has(p.id)) lista.set(p.id, { id: p.id, nome: p.nome, cargo: null, valor: fechamento ? 0 : null });
  return [...lista.values()].sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export interface ContaDoMes {
  nome: string;
  cargo: string | null;
  receber: number;
  pagamentoEm: string;
  autorizado: boolean;
  abaixo: boolean;
  partes: Array<{ rotulo: string; valor: number }>;
  /** só para quem pode ver os ganhos da pessoa */
  detalhe: Pick<Ganhos, 'faixa' | 'lancamentos'> & { aguardando: number; aguardandoQtd: number } | null;
}

/** a conta da pessoa no mês; sem os ganhos dela (ainda chegando, ou fora do alcance), vale o que está no fechamento */
export function contaDaPessoa(id: string, mes: string, ganhos: Ganhos | null, fechamento: Fechamento | null): ContaDoMes | null {
  const partes = (t: { comissoes: number; faixas: number; descontos: number; saldoAnterior: number }) => [
    { rotulo: 'Comissões', valor: t.comissoes },
    { rotulo: 'Faixas da meta', valor: t.faixas },
    { rotulo: 'Descontos', valor: t.descontos },
    ...(t.saldoAnterior ? [{ rotulo: 'Saldo anterior', valor: t.saldoAnterior }] : []),
  ];
  if (ganhos?.pessoa.id === id && ganhos.mes === mes) {
    const t = ganhos.totais;
    return {
      nome: ganhos.pessoa.nome,
      cargo: ganhos.pessoa.cargo,
      receber: t.receber,
      pagamentoEm: ganhos.pagamentoEm,
      autorizado: ganhos.autorizado,
      abaixo: ganhos.faixa?.abaixo === true,
      partes: partes(t),
      detalhe: { faixa: ganhos.faixa, lancamentos: ganhos.lancamentos, aguardando: t.aguardando, aguardandoQtd: t.aguardandoQtd },
    };
  }
  const i = fechamento?.mes === mes ? fechamento.itens.find((x) => x.pessoaId === id) : undefined;
  if (!i || !fechamento) return null;
  return {
    nome: i.nome,
    cargo: i.cargo,
    receber: i.pagar,
    pagamentoEm: fechamento.pagamentoEm,
    autorizado: fechamento.situacao === 'fechado',
    abaixo: i.abaixo,
    partes: partes(i),
    detalhe: null,
  };
}
