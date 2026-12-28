import type { TomSemantico } from '../../../../design-system';
import type {
  ClassificacaoContabil,
  ConfiguracaoFinanceiro,
  GrupoDre,
  GrupoFinanceiro,
  Lancamento,
  OrigemLancamento,
  RegimeDre,
  SituacaoLancamento,
  TipoLancamento,
} from '../tipos';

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
  manual: 'Lançamento manual',
  recebimento: 'Pagamento de cliente',
  comissao: 'Comissões',
  folha: 'Departamento Pessoal',
};

export const GRUPOS_PLANO: Record<GrupoFinanceiro, string> = {
  receita: 'Receitas',
  gasto: 'Gastos',
  especial: 'Operações especiais',
};

export const GRUPOS_DRE: Record<GrupoDre, string> = {
  receita: 'Receitas',
  custo: 'Custos',
  despesa: 'Despesas',
};

export const CLASSIFICACOES: Record<ClassificacaoContabil, string> = {
  custo_direto: 'Custo direto',
  custo_fixo: 'Custo fixo',
  custo_variavel: 'Custo variável',
  despesa_fixa: 'Despesa fixa',
  despesa_variavel: 'Despesa variável',
};

/** a categoria do lançamento: tipo de receita ou tipo de gasto */
export const ROTULO_CATEGORIA: Record<TipoLancamento, string> = {
  receita: 'Tipo de receita',
  despesa: 'Tipo de gasto',
};

export const REGIMES_DRE: Record<RegimeDre, string> = {
  competencia: 'Competência',
  caixa: 'Caixa',
};

/** onde o lançamento fica: o gasto no centro de custo (ou repartido entre eles), a receita na região */
export const ondeDoLancamento = (l: Pick<Lancamento, 'tipo' | 'centroRotulo' | 'regiaoNome' | 'rateado'>) =>
  l.tipo === 'receita' ? (l.regiaoNome ?? '') : l.rateado ? 'Rateado' : (l.centroRotulo ?? 'Sem centro de custo');

/** código e nome da conta do plano */
export const nomeConta = (c: { codigo: string; rotulo: string }) => (c.codigo ? `${c.codigo} ${c.rotulo}` : c.rotulo);

/** as contas salvas de um tipo, por grupo do plano: as ativas e a que já está escolhida */
export const opcoesCategorias = (cfg: ConfiguracaoFinanceiro, tipo: TipoLancamento, atual?: string | null) =>
  cfg.classes.flatMap((k) =>
    cfg.categorias
      .filter((c) => c.id && c.classe === k.chave && c.tipo === tipo && ((c.ativo && k.ativo) || c.id === atual))
      .map((c) => ({ valor: c.id!, rotulo: nomeConta(c), grupo: nomeConta(k) })),
  );

export const FORMAS_RECEBIMENTO: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
  cartao: 'Cartão',
  asaas: 'Recebimento automático',
};

/** a conta do recebimento automático, de qualquer provedor (a chave gravada ainda é a do primeiro, o Asaas) */
export const RECEBIMENTO_AUTOMATICO = { id: 'asaas', nome: 'Conta' };
/** as formas do pagamento que uma pessoa registra */
export const FORMAS_MANUAIS = ['dinheiro', 'pix', 'boleto', 'cartao'].map((id) => ({ id, nome: FORMAS_RECEBIMENTO[id] }));

/** o que é destinado a esta conta, categoria ou centro */
export function usosAutomaticos(cfg: ConfiguracaoFinanceiro, id: string | undefined): string[] {
  if (!id) return [];
  const nomes = (mapa: Record<string, string>, lista: Array<{ id: string; nome: string }>) => lista.filter((x) => mapa[x.id] === id).map((x) => x.nome);
  return [
    ...(cfg.contaPorForma[RECEBIMENTO_AUTOMATICO.id] === id ? ['Recebimento automático'] : []),
    ...nomes(cfg.contaPorForma, FORMAS_MANUAIS).map((nome) => `${nome}, registro manual`),
    ...nomes(cfg.categoriaPorModulo, cfg.modulosRecebimento),
    ...nomes(cfg.categoriaPorParte, cfg.partesRecebimento),
    ...(cfg.categoriaComissoes === id ? ['Comissões'] : []),
    ...(cfg.categoriaTarifa === id ? ['Tarifa do recebimento automático'] : []),
    ...nomes(cfg.categoriaPorFolha, cfg.partesFolha),
    ...(cfg.centroSede === id ? ['Colaboradores sem região'] : []),
  ];
}

/** quantas escolhas faltam no destino dos lançamentos */
export function pendenciasAutomaticas(cfg: ConfiguracaoFinanceiro): { entra: number; sai: number } {
  const faltam = (mapa: Record<string, string>, lista: Array<{ id: string }>) => lista.filter((x) => !mapa[x.id]).length;
  return {
    entra: faltam(cfg.contaPorForma, [RECEBIMENTO_AUTOMATICO, ...FORMAS_MANUAIS]) + faltam(cfg.categoriaPorModulo, cfg.modulosRecebimento) + Number(cfg.categoriaTarifa === null),
    sai: faltam(cfg.categoriaPorFolha, cfg.partesFolha) + Number(!cfg.categoriaComissoes) + Number(!cfg.centroSede),
  };
}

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

export const hojeIso = (hoje: Date = new Date()) => `${mesAtual(hoje)}-${String(hoje.getDate()).padStart(2, '0')}`;

export const mesAtual = (hoje: Date = new Date()) =>
  `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

/** AAAA-MM → MM/AAAA */
export const formatarCompetencia = (mes: string) => (/^\d{4}-\d{2}$/.test(mes) ? `${mes.slice(5)}/${mes.slice(0, 4)}` : mes);

/** o número do processo com pontos e traço (0000000-00.0000.0.00.0000) */
export function formatarNumeroProcesso(numero: string): string {
  const d = numero.replace(/\D/g, '');
  return d.length === 20 ? `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}` : numero;
}
