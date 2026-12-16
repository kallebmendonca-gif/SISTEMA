// Financeiro (resultado, lançamentos, relatório, repasses, configuração) e Canal Closer (produtos e vendas).
// O contrato do Financeiro é o da `servicoFinanceiroHttp` (camelCase, sem mapeador);
// o do Closer segue a API real (snake_case, lido pelos mapeadores de servicoVendasApi).
import type {
  CategoriaLancamento,
  ConfiguracaoFinanceiro,
  ItemRepasseFinanceiro,
  LancamentoFinanceiro,
  LinhaDre,
  LinhaRelatorioMensal,
  PayloadLancamentoFinanceiro,
  SubcategoriaFinanceiro,
  UnidadeFinanceiro,
} from '../../modulos/gerais/financeiro/tipos';
import {
  calcularIndicadores,
  formatarCompetenciaCurta,
  mesAnteriorIso,
  ultimos12Meses,
} from '../../modulos/gerais/financeiro/servicos/codigosFinanceiro';
import { CLIENTES, CONFIG_ESCRITORIO, EQUIPE, EU_ID, REGIOES, regiao, type ClienteBase } from '../base';
import { buscaCasa, dataIso, falhar, novoId, rota } from '../servidor';

/* ------------------------------------------------------------------------------------------------
 * utilitários locais (determinísticos por chave, sem gastar a sequência compartilhada)
 * ---------------------------------------------------------------------------------------------- */

/** número estável em [0, 1) a partir de um texto */
function sorte(chave: string) {
  let h = 2166136261;
  for (let i = 0; i < chave.length; i++) {
    h ^= chave.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
function entre(chave: string, min: number, max: number) {
  return Math.round(min + sorte(chave) * (max - min));
}
function mesIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function somarMeses(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number);
  return mesIso(new Date(a, m - 1 + n, 1));
}
function distanciaMeses(de: string, ate: string) {
  const [a1, m1] = de.split('-').map(Number);
  const [a2, m2] = ate.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}
const MES_ATUAL = mesIso(new Date());
const HOJE = dataIso(0);

/* ------------------------------------------------------------------------------------------------
 * Financeiro: unidades, subcategorias e lançamentos
 * ---------------------------------------------------------------------------------------------- */

const REGIOES_ATIVAS = REGIOES.filter((r) => r.ativa);

const UNIDADES: UnidadeFinanceiro[] = [
  ...REGIOES_ATIVAS.map((r) => ({ id: r.id, nome: r.nome, ehSede: false })),
  { id: 'sede', nome: 'Sede', ehSede: true },
];
const nomeUnidade = (id: string) => UNIDADES.find((u) => u.id === id)?.nome ?? 'Sede';

/** porte de cada região (multiplica receitas e custos) */
const PORTE: Record<string, number> = {
  'reg-braganca': 1.35,
  'reg-augusto': 1.0,
  'reg-viseu': 0.85,
  'reg-capanema': 0.7,
  'reg-salinas': 0.55,
};

let config: ConfiguracaoFinanceiro = {
  subcategorias: [
    { chave: 'sub-1', id: 'aluguel', categoria: 'custo_fixo', rotulo: 'Aluguel', ativo: true, emUso: true },
    { chave: 'sub-2', id: 'energia', categoria: 'custo_fixo', rotulo: 'Energia', ativo: true, emUso: true },
    { chave: 'sub-3', id: 'internet', categoria: 'custo_fixo', rotulo: 'Internet e telefone', ativo: true, emUso: true },
    { chave: 'sub-4', id: 'agua', categoria: 'custo_fixo', rotulo: 'Água', ativo: false, emUso: false },
    { chave: 'sub-5', id: 'combustivel', categoria: 'custo_variavel', rotulo: 'Combustível', ativo: true, emUso: true },
    { chave: 'sub-6', id: 'deslocamento_fluvial', categoria: 'custo_variavel', rotulo: 'Deslocamento fluvial', ativo: true, emUso: true },
    { chave: 'sub-7', id: 'certidoes_taxas', categoria: 'custo_variavel', rotulo: 'Certidões e taxas', ativo: true, emUso: true },
    { chave: 'sub-8', id: 'diarias_campo', categoria: 'custo_variavel', rotulo: 'Diárias de campo', ativo: true, emUso: false },
    { chave: 'sub-9', id: 'contabilidade', categoria: 'despesa_fixa', rotulo: 'Contabilidade', ativo: true, emUso: true },
    { chave: 'sub-10', id: 'sistemas_licencas', categoria: 'despesa_fixa', rotulo: 'Sistemas e licenças', ativo: true, emUso: true },
    { chave: 'sub-11', id: 'seguro_predial', categoria: 'despesa_fixa', rotulo: 'Seguro predial', ativo: true, emUso: true },
    { chave: 'sub-12', id: 'material_escritorio', categoria: 'despesa_variavel', rotulo: 'Material de escritório', ativo: true, emUso: true },
    { chave: 'sub-13', id: 'marketing', categoria: 'despesa_variavel', rotulo: 'Marketing digital', ativo: true, emUso: true },
    { chave: 'sub-14', id: 'impostos', categoria: 'despesa_variavel', rotulo: 'Impostos (Simples)', ativo: true, emUso: true },
    { chave: 'sub-15', id: 'manutencao', categoria: 'despesa_variavel', rotulo: 'Manutenção', ativo: true, emUso: true },
  ],
};
const rotuloSub = (id: string) => config.subcategorias.find((s) => s.id === id)?.rotulo ?? id;

/** receitas, folha e comissões vêm de outros módulos (Cobrança, RH): base estável por mês e unidade */
interface BaseMensal {
  defeso: number;
  closer: number;
  exito: number;
  folha: number;
  comissoes: number;
}
function baseMensal(mes: string, unidadeId: string): BaseMensal {
  const idade = distanciaMeses(mes, MES_ATUAL);
  // sem dados no futuro nem antes de 18 meses
  if (idade < 0 || idade > 18) return { defeso: 0, closer: 0, exito: 0, folha: 0, comissoes: 0 };
  const m = Number(mes.slice(5, 7));
  // o seguro-defeso paga de dez a abr: a cobrança do Defeso acompanha
  const safra = [12, 1, 2, 3, 4].includes(m) ? 1.45 : [5, 11].includes(m) ? 0.9 : 0.45;
  const ruido = (k: string) => 0.85 + sorte(`${mes}|${unidadeId}|${k}`) * 0.3;
  // mês corrente pela metade (ainda entrando)
  const parcial = idade === 0 ? 0.55 : 1;
  if (unidadeId === 'sede') {
    const closer = Math.round(11500 * ruido('closer') * parcial);
    const exito = Math.round(16800 * ruido('exito') * parcial);
    return { defeso: 0, closer, exito, folha: 24000, comissoes: Math.round(closer * 0.12) };
  }
  const p = PORTE[unidadeId] ?? 0.8;
  const defeso = Math.round(22000 * p * safra * ruido('defeso') * parcial);
  const closer = Math.round(3800 * p * ruido('closer') * parcial);
  const exito = Math.round(5200 * p * ruido('exito') * parcial);
  return {
    defeso,
    closer,
    exito,
    folha: Math.round(11000 * p),
    comissoes: Math.round(defeso * 0.06 + closer * 0.1),
  };
}

let seqLancamento = 1000;
function lancamento(
  competencia: string,
  unidadeId: string,
  categoria: CategoriaLancamento,
  subcategoriaId: string,
  descricao: string,
  valor: number,
  recorrente: boolean,
  observacao = '',
): LancamentoFinanceiro {
  seqLancamento += 1;
  return {
    id: `lan-${seqLancamento}`,
    competencia,
    unidadeId,
    unidadeNome: nomeUnidade(unidadeId),
    categoria,
    subcategoriaId,
    subcategoriaRotulo: rotuloSub(subcategoriaId),
    descricao,
    valor: Math.round(valor * 100) / 100,
    recorrente,
    observacao,
  };
}

/** fixos (recorrentes) de uma unidade num mês */
function fixosDoMes(mes: string, unidadeId: string): LancamentoFinanceiro[] {
  const k = `${mes}|${unidadeId}`;
  if (unidadeId === 'sede') {
    return [
      lancamento(mes, 'sede', 'custo_fixo', 'aluguel', 'Aluguel da sede administrativa', 4200, true, 'Vence dia 05'),
      lancamento(mes, 'sede', 'custo_fixo', 'energia', 'Energia elétrica da sede', entre(`${k}|en`, 980, 1450), true),
      lancamento(mes, 'sede', 'custo_fixo', 'internet', 'Link de fibra + telefonia', 389.9, true),
      lancamento(mes, 'sede', 'despesa_fixa', 'contabilidade', 'Honorários do escritório contábil', 1850, true, 'Vence dia 10'),
      lancamento(mes, 'sede', 'despesa_fixa', 'sistemas_licencas', 'Assinaturas de sistemas', 1240, true),
      lancamento(mes, 'sede', 'despesa_fixa', 'seguro_predial', 'Seguro predial (parcela)', 310, true),
    ];
  }
  const r = regiao(unidadeId);
  const p = PORTE[unidadeId] ?? 0.8;
  return [
    lancamento(mes, unidadeId, 'custo_fixo', 'aluguel', `Aluguel do ponto de apoio de ${r?.nome}`, Math.round(1400 * p / 50) * 50, true),
    lancamento(mes, unidadeId, 'custo_fixo', 'energia', `Energia do ponto de ${r?.nome}`, entre(`${k}|en`, 260, 520), true),
    lancamento(mes, unidadeId, 'custo_fixo', 'internet', `Internet do ponto de ${r?.nome}`, 149.9, true),
  ];
}

/** variáveis de uma unidade num mês */
function variaveisDoMes(mes: string, unidadeId: string, receita: number): LancamentoFinanceiro[] {
  const k = `${mes}|${unidadeId}`;
  const lista: LancamentoFinanceiro[] = [];
  if (unidadeId === 'sede') {
    lista.push(lancamento(mes, 'sede', 'despesa_variavel', 'marketing', 'Campanhas Meta Ads', entre(`${k}|mk`, 1800, 3600), false));
    if (sorte(`${k}|gg`) > 0.4) lista.push(lancamento(mes, 'sede', 'despesa_variavel', 'marketing', 'Campanhas Google Ads', entre(`${k}|gg2`, 600, 1400), false));
    lista.push(lancamento(mes, 'sede', 'despesa_variavel', 'material_escritorio', 'Papel, toner e expediente', entre(`${k}|mt`, 280, 720), false));
    if (sorte(`${k}|mn`) > 0.6) lista.push(lancamento(mes, 'sede', 'despesa_variavel', 'manutencao', 'Manutenção do ar-condicionado', entre(`${k}|mn2`, 250, 900), false));
  } else {
    const r = regiao(unidadeId);
    lista.push(lancamento(mes, unidadeId, 'custo_variavel', 'combustivel', `Combustível das visitas em ${r?.nome}`, entre(`${k}|cb`, 450, 1600), false));
    if (sorte(`${k}|fl`) > 0.35)
      lista.push(lancamento(mes, unidadeId, 'custo_variavel', 'deslocamento_fluvial', 'Barco para as comunidades ribeirinhas', entre(`${k}|fl2`, 300, 1200), false));
    if (sorte(`${k}|ct`) > 0.5)
      lista.push(lancamento(mes, unidadeId, 'custo_variavel', 'certidoes_taxas', 'Certidões e autenticações', entre(`${k}|ct2`, 80, 420), false, 'Cartório local'));
    if (sorte(`${k}|mt`) > 0.55)
      lista.push(lancamento(mes, unidadeId, 'despesa_variavel', 'material_escritorio', 'Material do ponto de apoio', entre(`${k}|mt2`, 90, 300), false));
  }
  if (receita > 0) lista.push(lancamento(mes, unidadeId, 'despesa_variavel', 'impostos', 'DAS do Simples Nacional', receita * 0.06, false));
  return lista;
}

function receitaMes(mes: string, unidadeId: string) {
  const b = baseMensal(mes, unidadeId);
  return b.defeso + b.closer + b.exito;
}

/** 18 meses de lançamentos; no mês corrente as regiões ainda estão sem os fixos (para "copiar fixos" ter o que trazer) */
let lancamentos: LancamentoFinanceiro[] = (() => {
  const lista: LancamentoFinanceiro[] = [];
  for (let idade = 18; idade >= 0; idade--) {
    const mes = somarMeses(MES_ATUAL, -idade);
    for (const u of UNIDADES) {
      if (idade > 0 || u.ehSede) lista.push(...fixosDoMes(mes, u.id));
      // no mês corrente, só parte dos variáveis já foi lançada
      const vars = variaveisDoMes(mes, u.id, idade === 0 ? 0 : receitaMes(mes, u.id));
      lista.push(...(idade === 0 ? vars.slice(0, 1) : vars));
    }
  }
  return lista;
})();

function sincronizarEmUso() {
  const usadas = new Set(lancamentos.map((l) => l.subcategoriaId));
  config.subcategorias = config.subcategorias.map((s) => ({ ...s, emUso: Boolean(s.id && usadas.has(s.id)) }));
}
sincronizarEmUso();

function linhaMesUnidade(mes: string, unidadeId: string): LinhaRelatorioMensal {
  const b = baseMensal(mes, unidadeId);
  const soma: Record<CategoriaLancamento, number> = { custo_fixo: 0, custo_variavel: 0, despesa_fixa: 0, despesa_variavel: 0 };
  for (const l of lancamentos) if (l.competencia === mes && l.unidadeId === unidadeId) soma[l.categoria] += l.valor;
  const entradasTotal = b.defeso + b.closer + b.exito;
  const saidasTotal = soma.custo_fixo + soma.custo_variavel + soma.despesa_fixa + soma.despesa_variavel + b.folha + b.comissoes;
  return {
    mes,
    rotuloMes: formatarCompetenciaCurta(mes),
    entradasDefeso: b.defeso,
    entradasCloser: b.closer,
    entradasExito: b.exito,
    entradasTotal,
    saidasCustosFixos: soma.custo_fixo,
    saidasCustosVariaveis: soma.custo_variavel,
    saidasDespesasFixas: soma.despesa_fixa,
    saidasDespesasVariaveis: soma.despesa_variavel,
    saidasFolha: b.folha,
    saidasComissoes: b.comissoes,
    saidasTotal: saidasTotal,
    resultado: entradasTotal - saidasTotal,
  };
}

function somarLinhas(linhas: LinhaRelatorioMensal[], rotulo: string, mes = 'total'): LinhaRelatorioMensal {
  const t: LinhaRelatorioMensal = {
    mes,
    rotuloMes: rotulo,
    entradasDefeso: 0,
    entradasCloser: 0,
    entradasExito: 0,
    entradasTotal: 0,
    saidasCustosFixos: 0,
    saidasCustosVariaveis: 0,
    saidasDespesasFixas: 0,
    saidasDespesasVariaveis: 0,
    saidasFolha: 0,
    saidasComissoes: 0,
    saidasTotal: 0,
    resultado: 0,
  };
  const campos = Object.keys(t).filter((c) => c !== 'mes' && c !== 'rotuloMes') as Array<keyof LinhaRelatorioMensal>;
  for (const l of linhas) for (const c of campos) (t[c] as number) += l[c] as number;
  for (const c of campos) (t[c] as number) = Math.round((t[c] as number) * 100) / 100;
  return t;
}

const TICKET_MEDIO_CLIENTE = 420;
function indicadoresDe(d: LinhaRelatorioMensal) {
  return calcularIndicadores({
    receita: d.entradasTotal,
    custosVariaveis: d.saidasCustosVariaveis,
    despesasVariaveis: d.saidasDespesasVariaveis,
    comissoes: d.saidasComissoes,
    custosFixos: d.saidasCustosFixos,
    despesasFixas: d.saidasDespesasFixas,
    folha: d.saidasFolha,
    ticketMedioCliente: TICKET_MEDIO_CLIENTE,
  });
}

function mesesDoPeriodo(periodo: string, referencia: string): string[] {
  if (periodo === 'mes') return [/^\d{4}-\d{2}/.test(referencia) ? referencia.slice(0, 7) : MES_ATUAL];
  if (periodo === 'ano') {
    const ano = /^\d{4}/.test(referencia) ? referencia.slice(0, 4) : MES_ATUAL.slice(0, 4);
    return Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
  }
  return ultimos12Meses(MES_ATUAL);
}

function aplicarPayload(id: string, p: PayloadLancamentoFinanceiro): LancamentoFinanceiro {
  return {
    id,
    competencia: p.competencia,
    unidadeId: p.unidadeId,
    unidadeNome: nomeUnidade(p.unidadeId),
    categoria: p.categoria,
    subcategoriaId: p.subcategoriaId,
    subcategoriaRotulo: rotuloSub(p.subcategoriaId),
    descricao: String(p.descricao ?? '').trim(),
    valor: Number(p.valor) || 0,
    recorrente: Boolean(p.recorrente),
    observacao: String(p.observacao ?? '').trim(),
  };
}

function validarPayload(p: PayloadLancamentoFinanceiro | undefined) {
  const campos: Record<string, string> = {};
  if (!p || !/^\d{4}-\d{2}$/.test(p.competencia ?? '')) campos.competencia = 'Informe a competência.';
  if (!p?.unidadeId) campos.unidadeId = 'Escolha a unidade.';
  if (!p?.categoria) campos.categoria = 'Escolha a categoria.';
  if (!p?.subcategoriaId) campos.subcategoriaId = 'Escolha a subcategoria.';
  if (!String(p?.descricao ?? '').trim()) campos.descricao = 'Informe a descrição.';
  if (!(Number(p?.valor) > 0)) campos.valor = 'Informe o valor.';
  if (Object.keys(campos).length) falhar(422, 'validacao', 'Verifique os campos destacados.', campos);
}

/** fixos do mês anterior que ainda não estão no mês destino */
function candidatosCopia(mesDestino: string) {
  const mesOrigem = mesAnteriorIso(mesDestino);
  const chave = (l: LancamentoFinanceiro) => `${l.unidadeId}|${l.subcategoriaId}|${l.descricao}`;
  const jaNoDestino = new Set(lancamentos.filter((l) => l.competencia === mesDestino).map(chave));
  const candidatos = lancamentos.filter((l) => l.competencia === mesOrigem && l.recorrente && !jaNoDestino.has(chave(l)));
  return { mesOrigem, candidatos };
}

/* ---- repasses: clientes encaminhados por outros setores para cobrança ---- */

const CRITERIOS: Record<ItemRepasseFinanceiro['origem'], string[][]> = {
  defeso: [['Parcelas em atraso > 60d', 'Saldo remanescente'], ['Recebeu o seguro e não quitou']],
  previdenciario: [['Benefício concedido', 'Honorários contratuais em aberto'], ['Retroativo pago pelo INSS']],
  closer: [['Boleto vencido', 'Acordo rompido'], ['Entrada não paga']],
  judicial: [['RPV expedida', 'Honorários de êxito'], ['Alvará levantado pelo cliente']],
};
const OBS_ORIGEM: Record<ItemRepasseFinanceiro['origem'], string[]> = {
  defeso: ['Recebeu a 3ª parcela no banco e não voltou ao ponto de apoio.', 'Prometeu pagar na próxima visita, não pagou.'],
  previdenciario: ['Aposentadoria concedida; retroativo já creditado.', 'Salário-maternidade pago em parcela única.'],
  closer: ['Segunda tentativa de acordo vencida sem retorno no WhatsApp.', 'Contrato assinado, entrada não compensou.'],
  judicial: ['RPV paga; cliente não atende as ligações.', 'Alvará levantado sem repasse dos honorários.'],
};
const ORIGENS_REPASSE: ItemRepasseFinanceiro['origem'][] = ['defeso', 'previdenciario', 'closer', 'judicial'];

const repasses: ItemRepasseFinanceiro[] = CLIENTES.slice(20, 33).map((c: ClienteBase, i) => {
  const origem = c.origem === 'digital_closer' ? 'closer' : ORIGENS_REPASSE[i % ORIGENS_REPASSE.length];
  const recebido = i % 5 >= 3; // ~40% já recebidos
  const encaminhado = 2 + i * 3;
  return {
    id: `rep-${String(i + 1).padStart(2, '0')}`,
    clienteId: c.id,
    clienteNome: c.nome,
    clienteCpf: c.cpf,
    regiaoId: c.regiao_id,
    regiaoNome: regiao(c.regiao_id)?.nome ?? '',
    origem,
    criterios: CRITERIOS[origem][i % 2],
    encaminhadoEm: dataIso(encaminhado),
    observacaoOrigem: OBS_ORIGEM[origem][i % 2],
    recebido,
    recebidoEm: recebido ? dataIso(Math.max(encaminhado - 2, 0)) : null,
    observacaoFinanceiro: recebido ? (i % 2 ? 'Pago via Pix.' : 'Acordo em 3x no boleto.') : null,
  };
});

export const rotasFinanceiro = [
  rota('GET', '/financeiro/resultado', ({ query }) => {
    const periodo = (query.get('periodo') ?? 'mes') as 'mes' | 'ano' | 'acumulado';
    const referencia = query.get('referencia') ?? (periodo === 'ano' ? MES_ATUAL.slice(0, 4) : MES_ATUAL);
    const visao = query.get('visao') ?? 'consolidado';
    const meses = mesesDoPeriodo(periodo, referencia);

    const porUnidade: Record<string, LinhaRelatorioMensal> = {};
    for (const u of UNIDADES) porUnidade[u.id] = somarLinhas(meses.map((m) => linhaMesUnidade(m, u.id)), u.nome);
    const consolidado = somarLinhas(Object.values(porUnidade), 'Consolidado');
    const alvo = visao === 'consolidado' ? consolidado : porUnidade[visao] ?? consolidado;

    const unidadesVisao = visao === 'consolidado' ? UNIDADES : UNIDADES.filter((u) => u.id === visao);
    const evolucao12Meses = ultimos12Meses(periodo === 'mes' ? meses[0] : MES_ATUAL).map((m) => {
      const t = somarLinhas(unidadesVisao.map((u) => linhaMesUnidade(m, u.id)), m);
      return { mes: m, rotuloMes: formatarCompetenciaCurta(m), receita: t.entradasTotal, saidas: t.saidasTotal, resultado: t.resultado };
    });

    const comparativoRegioes = UNIDADES.filter((u) => !u.ehSede).map((u) => {
      const d = porUnidade[u.id];
      return {
        unidadeId: u.id,
        nome: u.nome,
        receita: d.entradasTotal,
        saidas: d.saidasTotal,
        resultado: d.resultado,
        pontoEquilibrio: Math.round(indicadoresDe(d).pontoEquilibrioReais),
      };
    });

    const linha = (
      id: string,
      rotulo: string,
      nivel: 0 | 1 | 2,
      f: (d: LinhaRelatorioMensal) => number,
      op?: { destaque?: boolean; ehPercentual?: boolean; categoriaDrilldown?: CategoriaLancamento },
    ): LinhaDre => {
      const valoresPorUnidade: Record<string, number> = {};
      for (const u of UNIDADES) valoresPorUnidade[u.id] = f(porUnidade[u.id]);
      return { id, rotulo, nivel, ...op, valoresPorUnidade, consolidado: f(consolidado) };
    };
    const variaveis = (d: LinhaRelatorioMensal) => d.saidasCustosVariaveis + d.saidasDespesasVariaveis + d.saidasComissoes;
    const fixos = (d: LinhaRelatorioMensal) => d.saidasCustosFixos + d.saidasDespesasFixas + d.saidasFolha;
    const dre: LinhaDre[] = [
      linha('receita_bruta', 'Receita bruta', 0, (d) => d.entradasTotal, { destaque: true }),
      linha('rec_defeso', 'Defeso (Cobrança)', 1, (d) => d.entradasDefeso),
      linha('rec_closer', 'Closer', 1, (d) => d.entradasCloser),
      linha('rec_exito', 'Êxito judicial / previdenciário', 1, (d) => d.entradasExito),
      linha('custos_variaveis_tot', '(-) Custos e despesas variáveis', 0, (d) => -variaveis(d), { destaque: true }),
      linha('custo_variavel', 'Custos variáveis', 1, (d) => -d.saidasCustosVariaveis, { categoriaDrilldown: 'custo_variavel' }),
      linha('despesa_variavel', 'Despesas variáveis', 1, (d) => -d.saidasDespesasVariaveis, { categoriaDrilldown: 'despesa_variavel' }),
      linha('comissoes', 'Comissões', 1, (d) => -d.saidasComissoes),
      linha('margem_contribuicao', '(=) Margem de contribuição', 0, (d) => d.entradasTotal - variaveis(d), { destaque: true }),
      linha('custos_fixos_tot', '(-) Custos e despesas fixas', 0, (d) => -fixos(d), { destaque: true }),
      linha('custo_fixo', 'Custos fixos', 1, (d) => -d.saidasCustosFixos, { categoriaDrilldown: 'custo_fixo' }),
      linha('despesa_fixa', 'Despesas fixas', 1, (d) => -d.saidasDespesasFixas, { categoriaDrilldown: 'despesa_fixa' }),
      linha('folha', 'Folha de pagamento', 1, (d) => -d.saidasFolha),
      linha('resultado', '(=) Resultado líquido', 0, (d) => d.resultado, { destaque: true }),
      linha('margem_liquida', 'Margem líquida (%)', 0, (d) => (d.entradasTotal > 0 ? (d.resultado / d.entradasTotal) * 100 : 0), {
        ehPercentual: true,
      }),
    ];

    return { periodo, referencia, visao, unidades: UNIDADES, indicadores: indicadoresDe(alvo), evolucao12Meses, comparativoRegioes, dre };
  }),

  rota('GET', '/financeiro/lancamentos', ({ query }) => {
    const mes = query.get('mes');
    const reg = query.get('regiao');
    const cat = query.get('categoria');
    const busca = query.get('busca');
    return lancamentos
      .filter((l) => (!mes || l.competencia === mes) && (!reg || l.unidadeId === reg) && (!cat || l.categoria === cat))
      .filter((l) => buscaCasa(busca, l.descricao, l.subcategoriaRotulo, l.unidadeNome, l.observacao))
      .sort((a, b) => (b.competencia !== a.competencia ? b.competencia.localeCompare(a.competencia) : a.descricao.localeCompare(b.descricao, 'pt-BR')));
  }),

  rota('POST', '/financeiro/lancamentos', ({ corpo }) => {
    validarPayload(corpo);
    seqLancamento += 1;
    const novo = aplicarPayload(`lan-${seqLancamento}`, corpo);
    lancamentos.unshift(novo);
    sincronizarEmUso();
    return novo;
  }),

  rota('PATCH', '/financeiro/lancamentos/:id', ({ params, corpo }) => {
    const i = lancamentos.findIndex((l) => l.id === params.id);
    if (i === -1) falhar(404, 'nao_encontrado', 'Lançamento não encontrado.');
    validarPayload(corpo);
    lancamentos[i] = aplicarPayload(params.id, corpo);
    sincronizarEmUso();
    return lancamentos[i];
  }),

  rota('DELETE', '/financeiro/lancamentos/:id', ({ params }) => {
    if (!lancamentos.some((l) => l.id === params.id)) falhar(404, 'nao_encontrado', 'Lançamento não encontrado.');
    lancamentos = lancamentos.filter((l) => l.id !== params.id);
    sincronizarEmUso();
    return undefined;
  }),

  rota('GET', '/financeiro/lancamentos/copiar-fixos', ({ query }) => {
    const mesDestino = query.get('mes') ?? MES_ATUAL;
    const { mesOrigem, candidatos } = candidatosCopia(mesDestino);
    return { mesOrigem, mesDestino, quantidade: candidatos.length, total: Math.round(candidatos.reduce((s, l) => s + l.valor, 0) * 100) / 100 };
  }),

  rota('POST', '/financeiro/lancamentos/copiar-fixos', ({ corpo }) => {
    const mesDestino = corpo?.mes ?? MES_ATUAL;
    const { mesOrigem, candidatos } = candidatosCopia(mesDestino);
    for (const c of candidatos) {
      seqLancamento += 1;
      lancamentos.unshift({ ...c, id: `lan-${seqLancamento}`, competencia: mesDestino });
    }
    return { mesOrigem, mesDestino, quantidade: candidatos.length, total: Math.round(candidatos.reduce((s, l) => s + l.valor, 0) * 100) / 100 };
  }),

  rota('POST', '/financeiro/lancamentos/importar', ({ corpo }) => {
    const itens: PayloadLancamentoFinanceiro[] = Array.isArray(corpo?.itens) ? corpo.itens : [];
    for (const p of itens) {
      seqLancamento += 1;
      lancamentos.unshift(aplicarPayload(`lan-${seqLancamento}`, p));
    }
    sincronizarEmUso();
    return { importados: itens.length };
  }),

  rota('GET', '/financeiro/relatorio', ({ query }) => {
    const ano = /^\d{4}$/.test(query.get('ano') ?? '') ? query.get('ano')! : MES_ATUAL.slice(0, 4);
    const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
    const blocosUnidades = UNIDADES.map((u) => {
      const linhas = meses.map((m) => linhaMesUnidade(m, u.id));
      return { id: u.id, nome: u.nome, linhas, totalAnual: somarLinhas(linhas, 'Total do ano') };
    });
    const linhasConsolidado = meses.map((m, i) => somarLinhas(blocosUnidades.map((b) => b.linhas[i]), formatarCompetenciaCurta(m), m));
    const consolidado = { id: 'consolidado', nome: 'Consolidado', linhas: linhasConsolidado, totalAnual: somarLinhas(linhasConsolidado, 'Total do ano') };
    const sede = blocosUnidades.find((b) => b.id === 'sede')!;
    return { ano, blocos: [consolidado, sede, ...blocosUnidades.filter((b) => b.id !== 'sede')] };
  }),

  rota('GET', '/financeiro/repasses', ({ query }) => {
    const aba = query.get('aba') === 'recebidos' ? 'recebidos' : 'aguardando';
    const aguardando = repasses.filter((r) => !r.recebido).sort((a, b) => a.encaminhadoEm.localeCompare(b.encaminhadoEm));
    const recebidos = repasses.filter((r) => r.recebido).sort((a, b) => (b.recebidoEm ?? '').localeCompare(a.recebidoEm ?? ''));
    return {
      contagem: { aguardando: aguardando.length, recebidos: recebidos.length },
      itens: aba === 'aguardando' ? aguardando : recebidos,
    };
  }),

  rota('POST', '/financeiro/repasses/:id/receber', ({ params, corpo }) => {
    const r = repasses.find((x) => x.id === params.id);
    if (!r) falhar(404, 'nao_encontrado', 'Repasse não encontrado.');
    if (r.recebido) falhar(409, 'ja_recebido', 'Repasse já recebido.');
    r.recebido = true;
    r.recebidoEm = HOJE;
    r.observacaoFinanceiro = String(corpo?.observacao ?? '').trim() || null;
    return undefined;
  }),

  rota('GET', '/financeiro/configuracao', () => {
    sincronizarEmUso();
    return config;
  }),

  rota('PUT', '/financeiro/configuracao', ({ corpo }) => {
    const entrada: SubcategoriaFinanceiro[] = Array.isArray(corpo?.subcategorias) ? corpo.subcategorias : [];
    const campos: Record<string, string> = {};
    entrada.forEach((s, i) => {
      if (!String(s.rotulo ?? '').trim()) campos[`subcategorias.${i}.rotulo`] = 'Informe o nome.';
    });
    if (Object.keys(campos).length) falhar(422, 'validacao', 'Verifique os campos destacados.', campos);
    const slug = (t: string) =>
      t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    config = {
      subcategorias: entrada.map((s) => ({
        ...s,
        id: s.id || slug(s.rotulo) || novoId('sub'),
        rotulo: s.rotulo.trim(),
        emUso: false,
      })),
    };
    const mapa = new Map(config.subcategorias.map((s) => [s.id, s.rotulo]));
    lancamentos = lancamentos.map((l) => ({ ...l, subcategoriaRotulo: mapa.get(l.subcategoriaId) ?? l.subcategoriaRotulo }));
    sincronizarEmUso();
    return config;
  }),
];

/* ------------------------------------------------------------------------------------------------
 * Canal Closer: produtos (config do escritório) e vendas
 * ---------------------------------------------------------------------------------------------- */

type SetorProduto = 'defeso' | 'previdenciario' | 'judicial' | 'recursos';
interface Produto {
  id: string;
  nome: string;
  valor: number;
  setor: SetorProduto;
  ativo: boolean;
}

const PRODUTOS_INICIAIS: Produto[] = [
  { id: 'ri_agua_salgada', nome: 'Registro Inicial Água Salgada', valor: 4052.5, setor: 'defeso', ativo: true },
  { id: 'ri_agua_doce', nome: 'Registro Inicial Água Doce', valor: 3242, setor: 'defeso', ativo: true },
  { id: 'reativacao_carteira', nome: 'Reativação de Carteira', valor: 1000, setor: 'judicial', ativo: true },
  { id: 'dnr_agua_doce', nome: 'Defeso Não Recebido Água Doce', valor: 3242, setor: 'judicial', ativo: true },
  { id: 'dnr_agua_salgada', nome: 'Defeso Não Recebido Água Salgada', valor: 4052.5, setor: 'judicial', ativo: true },
  { id: 'auxilio_oleo', nome: 'Auxílio Óleo (Medida Provisória 908)', valor: 1621, setor: 'judicial', ativo: true },
  { id: 'auxilio_seca', nome: 'Auxílio Seca', valor: 1621, setor: 'judicial', ativo: true },
  { id: 'salario_maternidade', nome: 'Salário-Maternidade', valor: 3242, setor: 'previdenciario', ativo: true },
  { id: 'auxilio_doenca', nome: 'Auxílio-Doença', valor: 1458.9, setor: 'previdenciario', ativo: true },
  { id: 'auxilio_acidente', nome: 'Auxílio-Acidente', valor: 8000, setor: 'previdenciario', ativo: true },
  { id: 'aposentadoria_rural', nome: 'Aposentadoria Rural', valor: 10000, setor: 'previdenciario', ativo: true },
  { id: 'bpc_loas_adm', nome: 'Benefício de Prestação Continuada Administrativo', valor: 9000, setor: 'previdenciario', ativo: true },
  { id: 'bpc_loas_jud', nome: 'Benefício de Prestação Continuada Judicial', valor: 10000, setor: 'judicial', ativo: true },
  { id: 'bpc_negado', nome: 'Benefício de Prestação Continuada Negado', valor: 9000, setor: 'judicial', ativo: true },
  { id: 'recurso', nome: 'Recurso', valor: 500, setor: 'recursos', ativo: true },
];
interface MotivoDemo {
  id: string;
  rotulo: string;
  ativo: boolean;
}
const MOTIVO_DIVERSO: MotivoDemo = { id: 'diverso', rotulo: 'Motivo diverso', ativo: true };
const MOTIVOS_INICIAIS: MotivoDemo[] = [
  { id: 'litispendencia', rotulo: 'Litispendência', ativo: true },
  { id: 'ja_tem_advogado', rotulo: 'Já tem advogado', ativo: true },
  { id: 'renda', rotulo: 'Não tem direito pela renda', ativo: true },
  { id: 'documentos_medicos', rotulo: 'Não tem direito por falta de documentos médicos', ativo: true },
  { id: 'qualidade_segurado', rotulo: 'Não tem direito pela qualidade de segurado', ativo: true },
];
Object.assign(CONFIG_ESCRITORIO, {
  closer: {
    produtos: PRODUTOS_INICIAIS.map((p) => ({ ...p })),
    motivos_desqualificacao: MOTIVOS_INICIAIS.map((m) => ({ ...m })),
    marcos: [70, 80, 90, 100],
    prazo_pos_venda: 30,
  },
});

function motivosAtuais(): MotivoDemo[] {
  const c = CONFIG_ESCRITORIO.closer as { motivos_desqualificacao?: MotivoDemo[] } | undefined;
  return Array.isArray(c?.motivos_desqualificacao) ? c.motivos_desqualificacao : [];
}

function produtosAtuais(): Produto[] {
  const c = CONFIG_ESCRITORIO.closer as { produtos?: Produto[] } | undefined;
  return Array.isArray(c?.produtos) ? c.produtos : [];
}

const SETORES_PRODUTO: SetorProduto[] = ['defeso', 'previdenciario', 'judicial', 'recursos'];
const slugProduto = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

/* ---- vendas ---- */

interface ProdutoVendaDemo {
  produto: string;
  produto_nome: string;
  valor: number;
  setor: SetorProduto;
  servico_id: string | null;
  servico_setor: string | null;
  servico_situacao: string | null;
}

interface VendaDemo {
  id: string;
  entrada_id: string;
  closer_id: string;
  produtos: ProdutoVendaDemo[];
  valor: number;
  origem_lead: string;
  assinado_em: string; // 'YYYY-MM-DDTHH:MM' (horário local)
  via_ia: boolean;
  observacoes: string | null;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_cpf: string;
  regiao_id: string | null;
  situacao: 'pasta' | 'controladoria' | 'setor' | 'desqualificada';
  motivo: string | null;
  pendencia: string | null;
  pasta_fechada_em: string | null;
  pasta_fechada_por: string | null;
  motivo_desqualificacao: string | null;
  /** a pasta: documentos recebidos e a Senha Gov */
  documentos: number;
  senha_gov: boolean;
  gov_situacao: string;
  validado_em: string | null;
  validado_por: string | null;
}

function dataHoraLocal(diasAntes: number, hora: number, minuto: number) {
  const d = new Date();
  d.setDate(d.getDate() - diasAntes);
  d.setHours(hora, minuto, 0, 0);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const SETOR_SERVICO: Record<SetorProduto, string> = { defeso: 'Defeso', previdenciario: 'Previdenciário', judicial: 'Judicial', recursos: 'Recursos' };
const SITUACAO_SERVICO: Record<SetorProduto, string[]> = {
  defeso: ['Aguardando documentos', 'Requerimento protocolado', 'Benefício concedido'],
  previdenciario: ['Em análise no INSS', 'Exigência', 'Concedido'],
  judicial: ['Petição inicial', 'Aguardando audiência', 'Sentença'],
  recursos: ['Recurso protocolado', 'Aguardando julgamento', 'Provido'],
};
const OBSERVACOES = [
  'Cliente pediu contato pelo WhatsApp à tarde.',
  'Indicado pela vizinha, que já é cliente.',
  'Prefere atendimento no ponto de apoio.',
  null,
  null,
];
const ORIGENS = ['meta_ads', 'meta_ads', 'meta_ads', 'google_ads', 'indicacao', 'organico', 'site', 'outros'];

const clientesCloser = [
  ...CLIENTES.filter((c) => c.origem === 'digital_closer'),
  ...CLIENTES.filter((c) => c.origem !== 'digital_closer'),
];

const vendas: VendaDemo[] = (() => {
  const lista: VendaDemo[] = [];
  const ativos = PRODUTOS_INICIAIS.filter((p) => p.ativo);
  const diaHoje = new Date().getDate();
  // ~12 no mês corrente (nos dias já passados), o resto nos dois anteriores
  const dias = [
    ...Array.from({ length: 12 }, (_, i) => Math.floor((i * Math.max(diaHoje - 1, 0)) / 12)),
    ...Array.from({ length: 10 }, (_, i) => diaHoje + 2 + i * 5),
  ];
  dias.forEach((diasAtrasVenda, i) => {
    const dias = diasAtrasVenda;
    const c = clientesCloser[i % clientesCloser.length];
    // um em cada quatro é combo (como no histórico: Registro Inicial + Defeso Não Recebido, por exemplo)
    const prods = [ativos[(i * 7) % ativos.length], ...(i % 4 === 2 ? [ativos[(i * 7 + 3) % ativos.length]] : [])]
      .filter((p, k, a) => a.findIndex((x) => x.id === p.id) === k);
    const recente = dias <= 3;
    const r = sorte(`venda-${i}`);
    const situacao: VendaDemo['situacao'] = recente || r < 0.2 ? 'pasta' : r < 0.32 ? 'controladoria' : r < 0.8 ? 'setor' : 'desqualificada';
    const closerId = i % 6 === 5 ? EU_ID : 'pes-bruno';
    const produtos: ProdutoVendaDemo[] = prods.map((prod, k) => {
      const sitServ = SITUACAO_SERVICO[prod.setor];
      return {
        produto: prod.id,
        produto_nome: prod.nome,
        valor: prod.valor,
        setor: prod.setor,
        servico_id: situacao === 'setor' ? `srv-closer-${i + 1}-${k + 1}` : null,
        servico_setor: situacao === 'setor' ? SETOR_SERVICO[prod.setor] : null,
        servico_situacao: situacao === 'setor' ? sitServ[Math.min(Math.floor(dias / 15), sitServ.length - 1)] : null,
      };
    });
    lista.push({
      id: `venda-${String(i + 1).padStart(3, '0')}`,
      entrada_id: `ent-closer-${String(i + 1).padStart(3, '0')}`,
      closer_id: closerId,
      produtos,
      valor: produtos.reduce((t, p) => t + p.valor, 0),
      origem_lead: ORIGENS[i % ORIGENS.length],
      assinado_em: dataHoraLocal(dias, 8 + (i % 10), (i * 13) % 60),
      via_ia: i % 4 === 1,
      observacoes: OBSERVACOES[i % OBSERVACOES.length],
      cliente_id: c.id,
      cliente_nome: c.nome,
      cliente_cpf: c.cpf,
      regiao_id: c.regiao_id,
      situacao,
      motivo: situacao === 'desqualificada' ? MOTIVOS_INICIAIS[i % MOTIVOS_INICIAIS.length].rotulo : null,
      pendencia: situacao === 'pasta' && i % 3 === 2 ? 'Falta o comprovante de residência atualizado.' : null,
      pasta_fechada_em: situacao === 'controladoria' || situacao === 'setor' ? diasAntesIso(Math.max(dias - 1, 0)) : null,
      pasta_fechada_por: situacao === 'controladoria' || situacao === 'setor' ? 'Carlos Fechador' : null,
      documentos: situacao === 'pasta' && i % 3 === 1 ? 0 : 3 + (i % 4),
      senha_gov: true,
      gov_situacao: situacao === 'pasta' && i % 4 === 3 ? 'senha_incorreta' : 'aprovado',
      motivo_desqualificacao: situacao === 'desqualificada' ? MOTIVOS_INICIAIS[i % MOTIVOS_INICIAIS.length].id : null,
      validado_em: situacao === 'setor' || situacao === 'desqualificada' ? diasAntesIso(Math.max(dias - 1, 0)) : null,
      validado_por: situacao === 'setor' ? 'Ana Paula Controladoria' : situacao === 'desqualificada' ? 'Carlos Fechador' : null,
    });
  });
  return lista.sort((a, b) => b.assinado_em.localeCompare(a.assinado_em));
})();

function diasAntesIso(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(15, 20, 0, 0);
  return d.toISOString();
}

// metas do demo: o mês corrente já vem com metas para o Bruno e para o gestor
const METAS_DEMO = new Map<string, Array<{ closer_id: string; produto: string; quantidade: number }>>();
function metasDemo(mes: string) {
  if (!METAS_DEMO.has(mes)) {
    const hoje = new Date();
    const corrente = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const ativos = PRODUTOS_INICIAIS.filter((p) => p.ativo).slice(0, 6);
    METAS_DEMO.set(
      mes,
      mes === corrente
        ? ativos.flatMap((p, i) => [
            { closer_id: 'pes-bruno', produto: p.id, quantidade: 2 + (i % 3) },
            ...(i % 2 === 0 ? [{ closer_id: EU_ID, produto: p.id, quantidade: 1 + (i % 2) }] : []),
          ])
        : [],
    );
  }
  return METAS_DEMO.get(mes)!;
}
function semanasDemo(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const semanas: Array<{ numero: number; inicio: string; fim: string; dias: number }> = [];
  let ini = 1;
  for (let d = 1; d <= dias; d++) {
    if (new Date(Date.UTC(a, m - 1, d)).getUTCDay() === 0 || d === dias) {
      semanas.push({ numero: semanas.length + 1, inicio: `${mes}-${String(ini).padStart(2, '0')}`, fim: `${mes}-${String(d).padStart(2, '0')}`, dias: d - ini + 1 });
      ini = d + 1;
    }
  }
  return { dias, semanas };
}

function nomePessoa(id: string | null) {
  return EQUIPE.find((p) => p.id === id)?.nome ?? null;
}

function linhaVenda(v: VendaDemo) {
  return { ...v, closer_nome: nomePessoa(v.closer_id) };
}

function vendaDemo(id: string) {
  const v = vendas.find((x) => x.id === id);
  if (!v) falhar(404, 'nao_encontrado', 'Venda não encontrada.');
  return v;
}
function vendaNaEtapa(id: string, etapa: 'pasta' | 'controladoria') {
  const v = vendaDemo(id);
  if (v.situacao !== etapa) falhar(409, 'fora_da_etapa', etapa === 'pasta' ? 'A pasta desta venda não está aberta.' : 'Esta venda não está na Controladoria.');
  return v;
}
function prazoDemo() {
  return Number((CONFIG_ESCRITORIO.closer as { prazo_pos_venda?: number }).prazo_pos_venda) || 30;
}

function pastaDemo(v: VendaDemo) {
  const completa = v.documentos > 0 && v.senha_gov && !['senha_incorreta', '2fa_ativo', 'conta_bronze'].includes(v.gov_situacao);
  return { documentos: v.documentos, senha_gov: v.senha_gov, gov_situacao: v.gov_situacao, completa };
}

function historicoVenda(v: VendaDemo) {
  const h: Array<{ id: string; acao: string; em: string; autor: string | null; dados: Record<string, unknown> | null }> = [];
  const registrada = new Date(v.assinado_em).toISOString();
  h.push({
    id: `${v.id}-h1`,
    acao: 'registrar_venda',
    em: registrada,
    autor: nomePessoa(v.closer_id),
    dados: { produtos: v.produtos.map((p) => ({ produto: p.produto_nome, valor: p.valor })), origem_lead: v.origem_lead },
  });
  if (v.pasta_fechada_em)
    h.push({ id: `${v.id}-h2`, acao: 'fechar_pasta', em: v.pasta_fechada_em, autor: v.pasta_fechada_por, dados: null });
  if (v.situacao === 'setor' || v.situacao === 'desqualificada')
    h.push({
      id: `${v.id}-h3`,
      acao: v.situacao === 'setor' ? 'validar_pasta' : 'desqualificar',
      em: v.validado_em ?? registrada,
      autor: v.validado_por,
      dados: v.motivo ? { motivo: v.motivo } : null,
    });
  return h.sort((a, b) => b.em.localeCompare(a.em));
}

export const rotasCloser = [
  rota('GET', '/closer/produtos', () => ({ produtos: produtosAtuais() })),

  rota('GET', '/closer/metas', ({ query }) => {
    const mes = String(query.get('mes') ?? '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    const { dias, semanas } = semanasDemo(mes);
    const n = Number(query.get('semana')) || 0;
    const semana = n ? semanas.find((x) => x.numero === n) : null;
    if (n && !semana) falhar(400, 'dados_invalidos', 'Semana inválida.');
    const inicio = semana?.inicio ?? `${mes}-01`;
    const fim = semana?.fim ?? `${mes}-${String(dias).padStart(2, '0')}`;
    const fator = semana ? semana.dias / dias : 1;
    const catalogo = produtosAtuais();
    const metas = metasDemo(mes);
    const feitos: Array<{ closer_id: string; produto: string; quantidade: number; valor: number }> = [];
    for (const v of vendas) {
      const dia = v.assinado_em.slice(0, 10);
      if (v.situacao === 'desqualificada' || dia < inicio || dia > fim) continue;
      for (const p of v.produtos) {
        const f = feitos.find((x) => x.closer_id === v.closer_id && x.produto === p.produto);
        if (f) {
          f.quantidade += 1;
          f.valor += p.valor;
        } else feitos.push({ closer_id: v.closer_id, produto: p.produto, quantidade: 1, valor: p.valor });
      }
    }
    const ids = [...new Set(['pes-bruno', ...metas.map((m) => m.closer_id), ...feitos.map((f) => f.closer_id)])];
    const uma = (x: number) => Math.round(x * 10) / 10;
    const closers = ids
      .map((id) => {
        const produtos = [...new Set([...metas, ...feitos].filter((x) => x.closer_id === id).map((x) => x.produto))].map((pid) => {
          const meta = metas.find((x) => x.closer_id === id && x.produto === pid)?.quantidade ?? 0;
          const f = feitos.find((x) => x.closer_id === id && x.produto === pid);
          const valor = catalogo.find((c) => c.id === pid)?.valor ?? 0;
          return { produto: pid, meta: uma(meta * fator), realizado: f?.quantidade ?? 0, valor_meta: meta * fator * valor, valor_realizado: f?.valor ?? 0 };
        });
        const soma = (k: 'meta' | 'realizado' | 'valor_meta' | 'valor_realizado') => produtos.reduce((a, x) => a + x[k], 0);
        const meta = uma(soma('meta'));
        return {
          id,
          nome: nomePessoa(id) ?? '—',
          meta,
          realizado: soma('realizado'),
          percentual: meta > 0 ? Math.round((soma('realizado') / meta) * 100) : null,
          valor_meta: soma('valor_meta'),
          valor_realizado: soma('valor_realizado'),
          produtos,
        };
      })
      .sort((a, b) => (b.percentual ?? -1) - (a.percentual ?? -1) || b.realizado - a.realizado);
    const marcos = ((CONFIG_ESCRITORIO.closer as { marcos?: number[] }).marcos ?? [70, 80, 90, 100]);
    return {
      mes,
      semana: semana ? semana.numero : null,
      semanas: semanas.map(({ numero, inicio: i, fim: f }) => ({ numero, inicio: i, fim: f })),
      marcos,
      produtos: catalogo,
      closers,
      metas,
      pode_editar: true,
    };
  }),

  rota('PUT', '/closer/metas', ({ corpo }) => {
    const b = (corpo ?? {}) as { mes?: string; metas?: Array<{ closer_id: string; produto: string; quantidade: number }> };
    const mes = String(b.mes ?? '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    METAS_DEMO.set(mes, (b.metas ?? []).filter((m) => Number(m.quantidade) > 0).map((m) => ({ ...m, quantidade: Number(m.quantidade) })));
    return { ok: true };
  }),

  rota('PUT', '/closer/marcos', ({ corpo }) => {
    const marcos = (((corpo ?? {}) as { marcos?: unknown[] }).marcos ?? []).map(Number);
    const valido = marcos.length >= 1 && marcos.length <= 6 && marcos.every((x, i) => Number.isInteger(x) && x >= 1 && x <= 300 && (i === 0 || x > marcos[i - 1]));
    if (!valido) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { marcos: 'De 1 a 6 marcos, em ordem crescente, de 1% a 300%.' });
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), marcos } });
    return { marcos };
  }),

  rota('GET', '/closer/motivos', () => ({
    motivos: motivosAtuais().map((m) => ({ ...m, em_uso: vendas.some((v) => v.motivo_desqualificacao === m.id) })),
  })),
  rota('PUT', '/closer/motivos', ({ corpo }) => {
    const antes = motivosAtuais();
    const entrada: Array<Partial<MotivoDemo>> = Array.isArray(corpo?.motivos) ? corpo.motivos.slice(0, 50) : [];
    const erros: Record<string, string> = {};
    const ids = new Set([MOTIVO_DIVERSO.id, ...antes.map((m) => m.id)]);
    const motivos: MotivoDemo[] = [];
    entrada.forEach((x, n) => {
      const rotulo = String(x?.rotulo ?? '').trim().replace(/\s+/g, ' ');
      if (rotulo.length < 2 || rotulo.length > 80) {
        erros[`motivos.${n}.rotulo`] = 'De 2 a 80 caracteres.';
        return;
      }
      if ([MOTIVO_DIVERSO, ...motivos].some((m) => m.rotulo.toLowerCase() === rotulo.toLowerCase())) {
        erros[`motivos.${n}.rotulo`] = 'Repetido.';
        return;
      }
      const velho = antes.find((m) => m.id === x?.id);
      let id = velho?.id ?? (slugProduto(rotulo) || 'motivo');
      if (!velho) {
        const base = id;
        let i = 2;
        while (ids.has(id)) id = `${base}_${i++}`;
        ids.add(id);
      }
      motivos.push({ id, rotulo, ativo: x?.ativo !== false });
    });
    for (const m of antes)
      if (vendas.some((v) => v.motivo_desqualificacao === m.id) && !motivos.some((y) => y.id === m.id))
        erros.motivos = `"${m.rotulo}" está em uso: desative em vez de remover.`;
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), motivos_desqualificacao: motivos } });
    return { ok: true };
  }),

  rota('PUT', '/closer/produtos', ({ corpo }) => {
    const antes = produtosAtuais();
    const entrada: Array<Partial<Produto>> = Array.isArray(corpo?.produtos) ? corpo.produtos.slice(0, 100) : [];
    const erros: Record<string, string> = {};
    const nomes = new Set<string>();
    const ids = new Set(antes.map((p) => p.id));
    const produtos: Produto[] = entrada.map((e, n) => {
      const nome = String(e?.nome ?? '').trim().replace(/\s+/g, ' ');
      const chave = nome.toLowerCase();
      if (nome.length < 2 || nome.length > 60) erros[`produtos.${n}.nome`] = 'De 2 a 60 caracteres.';
      else if (nomes.has(chave)) erros[`produtos.${n}.nome`] = 'Produto repetido.';
      nomes.add(chave);
      const valor = Math.round(Number(e?.valor) * 100) / 100;
      if (!(valor > 0 && valor <= 1_000_000)) erros[`produtos.${n}.valor`] = 'Informe o valor.';
      if (!SETORES_PRODUTO.includes(e?.setor as SetorProduto)) erros[`produtos.${n}.setor`] = 'Escolha o setor.';
      const anterior = antes.find((p) => p.id === e?.id);
      let id = anterior?.id ?? (slugProduto(nome) || 'produto');
      if (!anterior) {
        const base = id;
        let i = 2;
        while (ids.has(id)) id = `${base}_${i++}`;
        ids.add(id);
      }
      return { id, nome, valor, setor: e?.setor as SetorProduto, ativo: e?.ativo !== false };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), produtos } });
    return { ok: true };
  }),

  rota('GET', '/closer/vendas', ({ query }) => {
    const mes = query.get('mes') ?? '';
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    const closerId = query.get('closer_id') ?? '';
    const termo = (query.get('busca') ?? '').trim();
    const digitos = termo.replace(/\D/g, '');
    const soCpf = digitos.length >= 3 && digitos.length === termo.replace(/[\s.\-/]/g, '').length;
    const todas = vendas
      .filter((v) => v.assinado_em.slice(0, 7) === mes)
      .filter((v) => !closerId || v.closer_id === closerId)
      .filter((v) => (soCpf ? v.cliente_cpf.startsWith(digitos) : buscaCasa(termo, v.cliente_nome)));
    const contagem: Record<string, number> = {};
    for (const v of todas) contagem[v.situacao] = (contagem[v.situacao] ?? 0) + 1;
    const soma = (s: string) => Math.round(todas.filter((v) => v.situacao === s).reduce((a, v) => a + v.valor, 0) * 100) / 100;
    const situacao = query.get('situacao') ?? '';
    const filtradas = situacao ? todas.filter((v) => v.situacao === situacao) : todas;
    const porPagina = Math.min(Math.max(Number(query.get('por_pagina')) || 50, 1), 200);
    const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
    const closers = [...new Set(vendas.map((v) => v.closer_id))]
      .map((id) => ({ id, nome: nomePessoa(id) ?? '' }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return {
      vendas: filtradas.slice((pagina - 1) * porPagina, pagina * porPagina).map(linhaVenda),
      total: filtradas.length,
      pagina,
      por_pagina: porPagina,
      contagem,
      totais: { setor: soma('setor'), pos_venda: Math.round((soma('pasta') + soma('controladoria')) * 100) / 100 },
      closers,
    };
  }),

  rota('GET', '/closer/vendas/:id', ({ params }) => {
    const v = vendaDemo(params.id);
    const pasta = pastaDemo(v);
    const aberta = v.situacao === 'pasta';
    const naControladoria = v.situacao === 'controladoria';
    return {
      venda: linhaVenda(v),
      historico: historicoVenda(v),
      pasta,
      pode_fechar: aberta && pasta.completa,
      pode_anotar: aberta,
      pode_desqualificar: aberta,
      pode_validar: naControladoria,
      pode_reprovar: naControladoria,
    };
  }),

  // o quadro do pós-venda: pastas abertas, na Controladoria e as validadas no mês
  rota('GET', '/closer/pos-venda', () => {
    const mes = new Date().toISOString().slice(0, 7);
    return {
      vendas: vendas
        .filter((v) => v.situacao === 'pasta' || v.situacao === 'controladoria' || (v.situacao === 'setor' && (v.validado_em ?? '').slice(0, 7) === mes))
        .sort((a, b) => a.assinado_em.localeCompare(b.assinado_em))
        .map(linhaVenda),
      prazo_dias: prazoDemo(),
      pode_fechar: true,
      pode_validar: true,
    };
  }),
  rota('PUT', '/closer/pos-venda/prazo', ({ corpo }) => {
    const dias = Number(corpo?.prazo_dias);
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { prazo_dias: 'De 1 a 365 dias.' });
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), prazo_pos_venda: dias } });
    return { prazo_dias: dias };
  }),

  // o Fechador de pasta fecha a pasta (vai para a Controladoria) ou anota a pendência
  rota('POST', '/closer/vendas/:id/fechar-pasta', ({ params }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    if (!pastaDemo(v).completa) falhar(409, 'pasta_incompleta', 'A pasta ainda não tem os documentos e a Senha Gov.');
    Object.assign(v, { situacao: 'controladoria', pendencia: null, pasta_fechada_em: new Date().toISOString(), pasta_fechada_por: nomePessoa(EU_ID) });
    return { situacao: 'controladoria' };
  }),
  rota('PUT', '/closer/vendas/:id/pendencia', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    const texto = String(corpo?.pendencia ?? '').trim().replace(/\s+/g, ' ');
    if (texto.length > 500) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { pendencia: 'Até 500 caracteres.' });
    v.pendencia = texto || null;
    return { pendencia: v.pendencia };
  }),
  // a Controladoria valida (abre o serviço no setor de cada produto) ou reprova com o que falta
  rota('POST', '/closer/vendas/:id/validar', ({ params }) => {
    const v = vendaNaEtapa(params.id, 'controladoria');
    Object.assign(v, { situacao: 'setor', validado_em: new Date().toISOString(), validado_por: nomePessoa(EU_ID) });
    v.produtos.forEach((p, k) =>
      Object.assign(p, { servico_id: `srv-closer-${v.id}-${k + 1}`, servico_setor: SETOR_SERVICO[p.setor], servico_situacao: SITUACAO_SERVICO[p.setor][0] }));
    return { cliente_id: v.cliente_id, atualizado: false };
  }),
  rota('POST', '/closer/vendas/:id/reprovar', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'controladoria');
    const motivo = String(corpo?.motivo ?? '').trim().replace(/\s+/g, ' ');
    if (motivo.length < 3 || motivo.length > 500) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { motivo: 'Informe o que falta.' });
    Object.assign(v, { situacao: 'pasta', pendencia: motivo, pasta_fechada_em: null, pasta_fechada_por: null });
    return { situacao: 'pasta' };
  }),
  rota('POST', '/closer/vendas/:id/desqualificar', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    const id = String(corpo?.motivo ?? '');
    const item = id === MOTIVO_DIVERSO.id ? MOTIVO_DIVERSO : motivosAtuais().find((m) => m.id === id && m.ativo);
    const detalhe = String(corpo?.detalhe ?? '').trim().replace(/\s+/g, ' ').slice(0, 500);
    if (!item) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { motivo: 'Escolha o motivo.' });
    if (item === MOTIVO_DIVERSO && detalhe.length < 3) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { detalhe: 'Informe o motivo.' });
    const motivo = item === MOTIVO_DIVERSO ? detalhe : detalhe ? `${item.rotulo}: ${detalhe}` : item.rotulo;
    Object.assign(v, { situacao: 'desqualificada', motivo, motivo_desqualificacao: item.id, validado_em: new Date().toISOString(), validado_por: nomePessoa(EU_ID) });
    return { situacao: 'desqualificada' };
  }),
];
