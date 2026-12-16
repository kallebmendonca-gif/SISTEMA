/* Comissões no demo: a configuração (regras, faixas da meta, datas e cancelamento), em memória. */
import { CARGOS, CONFIG_ESCRITORIO, EQUIPE, EU_ID } from '../base';
import { metasDemo, vendas } from './closer';
import { falhar, rota } from '../servidor';

type Regra = { cargo_id: string; produto: string | null; gatilho: string; recebe?: string; tipo: string; valor: number; ativo: boolean };
type Meta = { cargo_id: string; base: string; meta: number | null; faixas: Array<{ percentual: number; valor: number }>; so_com_faixa: boolean };

const FAIXAS = [70, 80, 90, 100].map((p) => ({ percentual: p, valor: p / 10 }));
let regras: Regra[] = [
  { cargo_id: 'cargo-closer', produto: null, gatilho: 'assinatura', recebe: 'vendedor', tipo: 'valor', valor: 10, ativo: true },
  { cargo_id: 'cargo-closer', produto: null, gatilho: 'pasta_fechada', recebe: 'vendedor', tipo: 'valor', valor: 10, ativo: true },
];
let metas: Meta[] = [{ cargo_id: 'cargo-closer', base: 'produtos_proprios', meta: null, faixas: FAIXAS, so_com_faixa: false }];
let config = { dia_fechamento: 0, dia_pagamento: 10, cancelamento_desconta: true, cancelamento_meta: true };

const produtos = () => ((CONFIG_ESCRITORIO.closer as { produtos?: Array<{ id: string; nome: string; valor: number; ativo: boolean }> }).produtos ?? []);
const cargos = () => CARGOS.filter((c) => !('sistema' in c && c.sistema)).map((c) => ({ id: c.id, nome: c.nome, ativo: c.ativo }));
const atual = () => ({ regras, metas, config });

export const rotasComissoes = [
  rota('GET', '/comissoes/configuracao', () => ({
    ...atual(),
    cargos: cargos(),
    produtos: produtos().map((p) => ({ id: p.id, nome: p.nome, valor: p.valor, ativo: p.ativo })),
  })),
  rota('PUT', '/comissoes/configuracao', ({ corpo }) => {
    const ids = new Set(cargos().map((c) => c.id));
    const prods = new Set(produtos().map((p) => p.id));
    const erros: Record<string, string> = {};
    const novas: Regra[] = (Array.isArray(corpo?.regras) ? corpo.regras : []).map((r: any, n: number) => {
      const tipo = r?.tipo === 'percentual' ? 'percentual' : 'valor';
      const valor = Math.round(Number(r?.valor) * 100) / 100;
      if (!ids.has(r?.cargo_id)) erros[`regras.${n}.cargo_id`] = 'Escolha o cargo.';
      if (r?.produto && !prods.has(r.produto)) erros[`regras.${n}.produto`] = 'Escolha o produto.';
      if (!['assinatura', 'pasta_fechada'].includes(r?.gatilho)) erros[`regras.${n}.gatilho`] = 'Escolha o momento.';
      if (!(valor > 0 && valor <= (tipo === 'percentual' ? 100 : 1_000_000))) erros[`regras.${n}.valor`] = 'Informe o valor.';
      return { cargo_id: r?.cargo_id, produto: r?.produto || null, gatilho: r?.gatilho, recebe: r?.recebe ?? 'vendedor', tipo, valor, ativo: r?.ativo !== false };
    });
    const vistas = new Set<string>();
    novas.forEach((r, n) => {
      const k = `${r.cargo_id}|${r.produto ?? ''}|${r.gatilho}`;
      if (vistas.has(k)) erros[`regras.${n}.gatilho`] = 'Regra repetida.';
      vistas.add(k);
    });
    const cargosMeta = new Set<string>();
    const novasMetas: Meta[] = (Array.isArray(corpo?.metas) ? corpo.metas : []).map((m: any, n: number) => {
      if (!ids.has(m?.cargo_id)) erros[`metas.${n}.cargo_id`] = 'Escolha o cargo.';
      else if (cargosMeta.has(m.cargo_id)) erros[`metas.${n}.cargo_id`] = 'Cargo repetido.';
      cargosMeta.add(m?.cargo_id);
      const meta = m?.base === 'produtos_proprios' ? null : Number(m?.meta);
      if (meta !== null && !(Number.isInteger(meta) && meta >= 1)) erros[`metas.${n}.meta`] = 'De 1 a 100.000.';
      return { cargo_id: m?.cargo_id, base: m?.base, meta, faixas: m?.faixas ?? [], so_com_faixa: m?.so_com_faixa === true };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    regras = novas;
    metas = novasMetas;
    config = { ...config, ...(corpo?.config ?? {}) };
    return atual();
  }),
];

// Meus ganhos no demo: os lançamentos saem das vendas do demo e das regras de quem vendeu (o servidor real os grava a cada momento)
const mesDe = (iso: string | null) => (iso ? iso.slice(0, 7) : null);
function lancamentosDe(pessoaId: string) {
  const cargo = EQUIPE.find((p) => p.id === pessoaId)?.cargo_id;
  const lista: Array<Record<string, unknown> & { competencia: string | null; valor: number; situacao: string }> = [];
  for (const v of vendas.filter((x) => x.closer_id === pessoaId)) {
    for (const p of v.produtos) {
      for (const r of regras.filter((x) => x.ativo && x.cargo_id === cargo && (x.recebe ?? 'vendedor') === 'vendedor' && (!x.produto || x.produto === p.produto))) {
        const valor = r.tipo === 'percentual' ? Math.round(p.valor * r.valor) / 100 : r.valor;
        const chegou = r.gatilho === 'assinatura' ? v.assinado_em : v.situacao === 'setor' ? v.validado_em : null;
        const situacao = v.situacao === 'desqualificada' ? 'cancelado' : chegou ? 'liberado' : 'aguardando';
        lista.push({
          id: `${v.id}-${p.produto}-${r.gatilho}`, venda_id: v.id, cliente_nome: v.cliente_nome, produto_nome: p.produto_nome, gatilho: r.gatilho,
          recebe: 'vendedor', tipo: 'comissao', valor, situacao,
          competencia: situacao === 'aguardando' ? null : mesDe(chegou ?? v.validado_em ?? v.assinado_em),
          data: (chegou ?? v.assinado_em).slice(0, 10),
        });
      }
    }
  }
  return lista;
}

function faixaDemo(pessoa: { id: string; cargo_id: string }, mes: string) {
  const m = metas.find((x) => x.cargo_id === pessoa.cargo_id);
  if (!m) return null;
  const realizado = vendas
    .filter((v) => v.closer_id === pessoa.id && v.situacao !== 'desqualificada' && v.assinado_em.slice(0, 7) === mes)
    .reduce((n, v) => n + v.produtos.length, 0);
  const meta = m.base === 'produtos_proprios' ? metasDemo(mes).filter((x) => x.closer_id === pessoa.id).reduce((n, x) => n + x.quantidade, 0) : m.meta ?? 0;
  const faixas = m.faixas.map((f) => {
    const marco = Math.round((meta * f.percentual) / 100);
    return { ...f, marco, atingida: meta > 0 && realizado >= marco, total: marco * f.valor };
  });
  return { base: m.base, meta, realizado, faixas, so_com_faixa: m.so_com_faixa, abaixo: m.so_com_faixa && !faixas[0]?.atingida };
}

const pagamentoDemo = (mes: string) => {
  const [a, mm] = mes.split('-').map(Number);
  return `${mm === 12 ? a + 1 : a}-${String(mm === 12 ? 1 : mm + 1).padStart(2, '0')}-${String(config.dia_pagamento).padStart(2, '0')}`;
};
const fechados = new Map<string, { por: string; em: string; itens: Array<Record<string, unknown>>; total: number }>();

function apurarDemo(mes: string) {
  const comRegra = new Set([...regras.map((r) => r.cargo_id), ...metas.map((m) => m.cargo_id)]);
  return EQUIPE.filter((p) => comRegra.has(p.cargo_id))
    .map((p) => {
      const doMes = lancamentosDe(p.id).filter((l) => l.competencia === mes && l.situacao === 'liberado');
      const faixa = faixaDemo(p, mes);
      const faixas = faixa ? faixa.faixas.filter((f) => f.atingida).reduce((t, f) => t + f.total, 0) : 0;
      const comissoes = faixa?.abaixo ? 0 : doMes.reduce((t, l) => t + l.valor, 0);
      const total = comissoes + faixas;
      return {
        pessoa_id: p.id, nome: p.nome, cargo: CARGOS.find((c) => c.id === p.cargo_id)?.nome ?? null,
        comissoes, descontos: 0, faixas, saldo_anterior: 0, total, pagar: Math.max(0, total), abaixo: faixa?.abaixo === true, lancamentos: doMes.length,
      };
    })
    .filter((i) => i.lancamentos || i.faixas);
}

function painelDemo(mes: string) {
  const [a, mm] = mes.split('-').map(Number);
  const fim = new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10);
  const f = fechados.get(mes);
  const itens = f?.itens ?? apurarDemo(mes);
  const anterior = new Date(Date.UTC(a, mm - 2, 1)).toISOString().slice(0, 7);
  const hoje = new Date().toISOString().slice(0, 10);
  const situacao = f ? 'fechado' : hoje <= fim ? 'aberto' : !fechados.has(anterior) && apurarDemo(anterior).length && anterior >= '2026-11' ? 'anterior_aberto' : 'pode_fechar';
  return {
    mes, periodo: { inicio: `${mes}-01`, fim }, situacao, pagamento_em: pagamentoDemo(mes),
    autorizacao: f ? { por: f.por, em: f.em } : null,
    total: itens.reduce((t, i) => t + Number(i.pagar), 0), itens,
  };
}

rotasComissoes.push(
  rota('GET', '/comissoes/fechamento', ({ query }) => {
    const mes = query.get('mes') ?? '';
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    return painelDemo(mes);
  }),
  rota('POST', '/comissoes/fechamento', ({ corpo }) => {
    const mes = String((corpo as Record<string, unknown>)?.mes ?? '');
    const painel = painelDemo(mes);
    if (painel.situacao === 'fechado') falhar(409, 'ja_autorizado', 'Este mês já foi autorizado.');
    if (painel.situacao === 'aberto') falhar(409, 'mes_aberto', 'O mês ainda não fechou.');
    if (painel.situacao === 'anterior_aberto') falhar(409, 'mes_anterior_aberto', 'Autorize antes o mês anterior.');
    fechados.set(mes, { por: EQUIPE.find((p) => p.id === EU_ID)?.nome ?? 'Gestor', em: new Date().toISOString().slice(0, 10), itens: painel.itens, total: painel.total });
    return painelDemo(mes);
  }),
  rota('GET', '/comissoes/ganhos', ({ query }) => {
    const mes = query.get('mes') ?? '';
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    const comRegra = new Set([...regras.map((r) => r.cargo_id), ...metas.map((m) => m.cargo_id)]);
    const pessoas = EQUIPE.filter((p) => comRegra.has(p.cargo_id)).map((p) => ({ id: p.id, nome: p.nome }));
    const alvo = query.get('pessoa_id') || (pessoas[0]?.id ?? EU_ID);
    const pessoa = EQUIPE.find((p) => p.id === alvo);
    if (!pessoa) falhar(404, 'nao_encontrado', 'Pessoa não encontrada.');
    const lancamentos = lancamentosDe(pessoa.id).filter((l) => l.competencia === mes || l.situacao === 'aguardando');
    const soma = (f: (l: (typeof lancamentos)[number]) => boolean) => Math.round(lancamentos.filter(f).reduce((t, l) => t + l.valor, 0) * 100) / 100;
    const faixa = faixaDemo(pessoa, mes);
    const comissoes = faixa?.abaixo ? 0 : soma((l) => l.situacao === 'liberado');
    const bonus = faixa ? faixa.faixas.filter((f) => f.atingida).reduce((t, f) => t + f.total, 0) : 0;
    return {
      pessoa: { id: pessoa.id, nome: pessoa.nome, cargo: CARGOS.find((c) => c.id === pessoa.cargo_id)?.nome ?? null },
      pessoas,
      mes,
      pagamento_em: pagamentoDemo(mes),
      autorizado: fechados.has(mes),
      totais: { comissoes, descontos: 0, faixas: bonus, receber: comissoes + bonus, aguardando: soma((l) => l.situacao === 'aguardando'),
        aguardando_qtd: lancamentos.filter((l) => l.situacao === 'aguardando').length },
      faixa,
      lancamentos: lancamentos.sort((x, y) => String(y.data).localeCompare(String(x.data))),
    };
  }),
);
