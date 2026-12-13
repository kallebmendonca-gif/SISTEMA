import type { TomSemantico } from '../../../../design-system';
import type {
  BlocoRelatorioUnidade,
  CategoriaLancamento,
  IndicadoresResultado,
  LancamentoFinanceiro,
  LinhaDre,
  PayloadLancamentoFinanceiro,
} from '../tipos';

export const CATEGORIAS_LANCAMENTO: Record<
  CategoriaLancamento,
  { rotulo: string; tom: TomSemantico }
> = {
  custo_fixo: { rotulo: 'Custo fixo', tom: 'info' },
  custo_variavel: { rotulo: 'Custo variável', tom: 'marca' },
  despesa_fixa: { rotulo: 'Despesa fixa', tom: 'alerta' },
  despesa_variavel: { rotulo: 'Despesa variável', tom: 'neutro' },
};

export const ORDEM_CATEGORIAS: CategoriaLancamento[] = [
  'custo_fixo',
  'custo_variavel',
  'despesa_fixa',
  'despesa_variavel',
];

export const ORIGENS_REPASSE: Record<
  'defeso' | 'previdenciario' | 'closer' | 'judicial',
  { rotulo: string; tom: TomSemantico }
> = {
  defeso: { rotulo: 'Defeso', tom: 'info' },
  previdenciario: { rotulo: 'Previdenciário', tom: 'marca' },
  closer: { rotulo: 'Closer', tom: 'sucesso' },
  judicial: { rotulo: 'Judicial', tom: 'alerta' },
};

const NOMES_MESES_CURTOS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const NOMES_MESES_COMPLETOS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatarCompetenciaCurta(mesIso: string): string {
  const [ano, mesStr] = mesIso.split('-');
  const idx = Number(mesStr) - 1;
  if (!ano || idx < 0 || idx > 11) return mesIso;
  return `${NOMES_MESES_CURTOS[idx]}/${ano.slice(2)}`;
}

export function formatarCompetenciaLonga(mesIso: string): string {
  const [ano, mesStr] = mesIso.split('-');
  const idx = Number(mesStr) - 1;
  if (!ano || idx < 0 || idx > 11) return mesIso;
  return `${NOMES_MESES_COMPLETOS[idx]} / ${ano}`;
}

export function mesAnteriorIso(mesIso: string): string {
  const [ano, mes] = mesIso.split('-').map(Number);
  if (!ano || !mes) return mesIso;
  const dt = new Date(Date.UTC(ano, mes - 2, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function ultimos12Meses(mesReferencia: string): string[] {
  const [ano, mes] = mesReferencia.split('-').map(Number);
  const out: string[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(ano, mes - 1 - i, 1));
    out.push(
      `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`,
    );
  }
  return out;
}

export function formatarReais(valor: number): string {
  const limpo = Math.abs(valor) < 0.005 ? 0 : valor;
  return limpo.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatarPercentual(valor: number): string {
  const limpo = Math.abs(valor) < 0.05 ? 0 : valor;
  return `${limpo.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function calcularIndicadores(params: {
  receita: number;
  custosVariaveis: number;
  despesasVariaveis: number;
  comissoes: number;
  custosFixos: number;
  despesasFixas: number;
  folha: number;
  ticketMedioCliente: number;
}): IndicadoresResultado {
  const {
    receita,
    custosVariaveis,
    despesasVariaveis,
    comissoes,
    custosFixos,
    despesasFixas,
    folha,
    ticketMedioCliente,
  } = params;

  const variaveis = custosVariaveis + despesasVariaveis + comissoes;
  const fixos = custosFixos + despesasFixas + folha;
  const saidas = variaveis + fixos;
  const resultado = receita - saidas;
  const margemLiquidaPct = receita > 0 ? (resultado / receita) * 100 : 0;

  const margemContribuicao = receita - variaveis;
  const margemContribuicaoPct =
    receita > 0 ? (margemContribuicao / receita) * 100 : 0;

  const razaoMc = receita > 0 ? margemContribuicao / receita : 0;
  const pontoEquilibrioReais = razaoMc > 0 ? fixos / razaoMc : 0;
  const pontoEquilibrioClientes =
    ticketMedioCliente > 0
      ? Math.ceil(pontoEquilibrioReais / ticketMedioCliente)
      : 0;

  const margemSegurancaPct =
    receita > 0 ? ((receita - pontoEquilibrioReais) / receita) * 100 : 0;

  return {
    receita,
    saidas,
    resultado,
    margemLiquidaPct,
    margemContribuicao,
    margemContribuicaoPct,
    pontoEquilibrioReais,
    pontoEquilibrioClientes,
    margemSegurancaPct,
  };
}

function escaparCsv(celula: string): string {
  const texto = String(celula ?? '');
  if (/[;"\n\r]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function gerarCsvDre(
  linhas: LinhaDre[],
  unidades: Array<{ id: string; nome: string }>,
): string {
  const cabecalho = ['Linha', ...unidades.map((u) => u.nome), 'Consolidado'];
  const dados = linhas.map((l) => [
    l.rotulo,
    ...unidades.map((u) =>
      l.ehPercentual
        ? formatarPercentual(l.valoresPorUnidade[u.id] ?? 0)
        : formatarReais(l.valoresPorUnidade[u.id] ?? 0),
    ),
    l.ehPercentual
      ? formatarPercentual(l.consolidado)
      : formatarReais(l.consolidado),
  ]);
  return `\uFEFF${[cabecalho, ...dados].map((r) => r.map(escaparCsv).join(';')).join('\r\n')}`;
}

export function gerarCsvLancamentos(itens: LancamentoFinanceiro[]): string {
  const cabecalho = [
    'Competência',
    'Região / Sede',
    'Categoria',
    'Subcategoria',
    'Descrição',
    'Valor',
    'Recorrente',
    'Observação',
  ];
  const dados = itens.map((i) => [
    i.competencia,
    i.unidadeNome,
    CATEGORIAS_LANCAMENTO[i.categoria].rotulo,
    i.subcategoriaRotulo,
    i.descricao,
    i.valor.toFixed(2).replace('.', ','),
    i.recorrente ? 'Sim' : 'Não',
    i.observacao,
  ]);
  return `\uFEFF${[cabecalho, ...dados].map((r) => r.map(escaparCsv).join(';')).join('\r\n')}`;
}

export function gerarModeloCsvLancamentos(): string {
  const cabecalho = [
    'competencia',
    'unidade',
    'categoria',
    'subcategoria',
    'descricao',
    'valor',
    'recorrente',
    'observacao',
  ];
  const exemplo = [
    '2026-05',
    'sede',
    'despesa_fixa',
    'aluguel',
    'Aluguel sala comercial',
    '3200,00',
    'sim',
    'Contrato anual',
  ];
  return `\uFEFF${[cabecalho, exemplo].map((r) => r.map(escaparCsv).join(';')).join('\r\n')}`;
}

export function parsearCsvLancamentos(
  conteudo: string,
  subcategoriasPadrao: Record<CategoriaLancamento, string>,
): {
  validos: PayloadLancamentoFinanceiro[];
  erros: string[];
} {
  const texto = conteudo.replace(/^\uFEFF/, '').trim();
  if (!texto) return { validos: [], erros: ['Arquivo vazio.'] };
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (linhas.length < 2) {
    return { validos: [], erros: ['Nenhuma linha de lançamento encontrada.'] };
  }

  const validos: PayloadLancamentoFinanceiro[] = [];
  const erros: string[] = [];
  const categoriasValidas = new Set<string>(ORDEM_CATEGORIAS);

  for (let i = 1; i < linhas.length; i += 1) {
    const colunas = linhas[i]
      .split(';')
      .map((c) => c.trim().replace(/^"|"$/g, ''));
    const [
      competencia,
      unidade,
      categoria,
      subcategoria,
      descricao,
      valorStr,
      recorrenteStr,
      observacao,
    ] = colunas;

    if (!/^\d{4}-\d{2}$/.test(competencia ?? '')) {
      erros.push(`Linha ${i + 1}: competência inválida (use AAAA-MM).`);
      continue;
    }
    if (!categoriasValidas.has(categoria ?? '')) {
      erros.push(`Linha ${i + 1}: categoria inválida.`);
      continue;
    }
    const valorNum = Number(
      (valorStr ?? '').replace(/\./g, '').replace(',', '.'),
    );
    if (!Number.isFinite(valorNum) || valorNum <= 0) {
      erros.push(`Linha ${i + 1}: valor inválido.`);
      continue;
    }
    if (!descricao) {
      erros.push(`Linha ${i + 1}: informe a descrição.`);
      continue;
    }

    const cat = categoria as CategoriaLancamento;
    validos.push({
      competencia,
      unidadeId: unidade || 'sede',
      categoria: cat,
      subcategoriaId: subcategoria || subcategoriasPadrao[cat],
      descricao,
      valor: valorNum,
      recorrente: ['sim', 'true', '1', 's'].includes(
        (recorrenteStr ?? '').toLowerCase(),
      ),
      observacao: observacao ?? '',
    });
  }

  return { validos, erros };
}

export function gerarCsvRelatorioAnual(
  ano: string,
  blocos: BlocoRelatorioUnidade[],
): string {
  const cabecalho = [
    'Unidade',
    'Mês',
    'Defeso',
    'Closer',
    'Êxito',
    'Total Entradas',
    'Custos Fixos',
    'Custos Variáveis',
    'Despesas Fixas',
    'Despesas Variáveis',
    'Folha',
    'Comissões',
    'Total Saídas',
    'Resultado',
  ];
  const dados: string[][] = [];
  for (const bloco of blocos) {
    for (const l of [...bloco.linhas, bloco.totalAnual]) {
      dados.push([
        bloco.nome,
        l.rotuloMes,
        formatarReais(l.entradasDefeso),
        formatarReais(l.entradasCloser),
        formatarReais(l.entradasExito),
        formatarReais(l.entradasTotal),
        formatarReais(l.saidasCustosFixos),
        formatarReais(l.saidasCustosVariaveis),
        formatarReais(l.saidasDespesasFixas),
        formatarReais(l.saidasDespesasVariaveis),
        formatarReais(l.saidasFolha),
        formatarReais(l.saidasComissoes),
        formatarReais(l.saidasTotal),
        formatarReais(l.resultado),
      ]);
    }
  }
  return `\uFEFF${[`Relatório Anual ${ano}`]
    .concat([cabecalho.map(escaparCsv).join(';')])
    .concat(dados.map((r) => r.map(escaparCsv).join(';')))
    .join('\r\n')}`;
}
