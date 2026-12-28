import { tituloAcaoHistorico } from '../../../gerais/clientes/servicos/codigosClientes';
import type { TomSemantico } from '../../../../design-system';
import type { ConfigEscritorio, PortariaDefeso } from '../../../../nucleo/tipos';
import type { FormaPagamento, SituacaoDefeso, SituacaoMeta, SituacaoParcela, TipoClienteDefeso } from '../tipos';

export { corPrazo, diasAtePrazo, textoDias, textoPrazo } from '../../../../design-system/utilitarios/prazos';

/** a ordem é a do caminho do cliente no ciclo */
export const SITUACOES_DEFESO: Record<SituacaoDefeso, { rotulo: string; tom: TomSemantico }> = {
  em_preparacao: { rotulo: 'Em preparação', tom: 'neutro' },
  preparado: { rotulo: 'Preparado', tom: 'info' },
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  notificado: { rotulo: 'Notificado', tom: 'alerta' },
  deferido: { rotulo: 'Deferido', tom: 'sucesso' },
  indeferido: { rotulo: 'Indeferido', tom: 'perigo' },
};

export const ORDEM_SITUACOES = Object.keys(SITUACOES_DEFESO) as SituacaoDefeso[];

export const ROTULO_TIPO_CLIENTE: Record<TipoClienteDefeso, string> = {
  metade: 'Metade',
  manutencao: 'Aditivo/Manutenção',
};

/** a notificação venceu? (prazo em AAAA-MM-DD, comparado com a data de hoje) */
export function notificacaoVencida(prazo: string | null, hoje = new Date()): boolean {
  if (!prazo) return false;
  const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  return prazo < dia;
}

/** o que falta para o cliente em preparação ficar preparado */
export function pendenciasPreparacao(s: { situacao: SituacaoDefeso; reap: boolean; gps: boolean }): string[] {
  if (s.situacao !== 'em_preparacao') return [];
  return [...(s.reap ? [] : ['REAP']), ...(s.gps ? [] : ['GPS'])];
}

export const ROTULO_AGUA: Record<PortariaDefeso['agua'], string> = { doce: 'Água Doce', salgada: 'Água Salgada' };

export const rotuloPortaria = (p: Pick<PortariaDefeso, 'numero' | 'agua'>) => `${p.numero} - ${ROTULO_AGUA[p.agua]}`;

const mmdd = (d: string) => d.slice(3, 5) + d.slice(0, 2);

/** o fim cai antes do início no calendário: o defeso atravessa o ano e se conta em biênio */
export function portariaBienio(p: Pick<PortariaDefeso, 'inicio' | 'fim'>): boolean {
  return !!p.inicio && !!p.fim && mmdd(p.fim) < mmdd(p.inicio);
}

/** um ano digitado vira o período no formato da portaria: 2028 → "2028" ou "2028-2029" */
export function periodoDoAno(p: Pick<PortariaDefeso, 'inicio' | 'fim'>, ano: number): string {
  return portariaBienio(p) ? `${ano}-${ano + 1}` : String(ano);
}

/** "1502" ou "15/2" → "15/02"; o que não for dia/mês válido volta null */
export function normalizarDiaMes(v: string): string | null {
  const m = /^(\d{1,2})\/?(\d{2})$/.exec(v.trim()) ?? /^(\d{1,2})\/(\d{1,2})$/.exec(v.trim());
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
  if (!max || dia < 1 || dia > max) return null;
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
}

export type SituacaoRgp = 'ativo' | 'aguardando_analise' | 'suspenso' | 'cancelado' | 'rascunho' | 'sem_registro';
export type TipoRgp = 'recadastramento' | 'protocolo' | 'inicial';

export const ROTULO_SITUACAO_RGP: Record<SituacaoRgp, string> = {
  ativo: 'Ativo',
  aguardando_analise: 'Aguardando análise',
  suspenso: 'Suspenso',
  cancelado: 'Cancelado',
  rascunho: 'Em rascunho',
  sem_registro: 'Sem registro',
};

export const TOM_SITUACAO_RGP: Record<SituacaoRgp, TomSemantico> = {
  ativo: 'sucesso',
  aguardando_analise: 'alerta',
  suspenso: 'perigo',
  cancelado: 'perigo',
  rascunho: 'alerta',
  sem_registro: 'alerta',
};

export const ROTULO_TIPO_RGP: Record<TipoRgp, string> = {
  recadastramento: 'Recadastramento',
  protocolo: 'Protocolo',
  inicial: 'Inicial',
};

/** o RGP como a API recebe: toda situação com registro leva tipo e data de 1º registro; sem registro, só a situação */
export interface DadosRgp {
  situacao: SituacaoRgp | '';
  tipo: TipoRgp | '';
  data: string;
}

export const RGP_VAZIO: DadosRgp = { situacao: '', tipo: '', data: '' };

export const rgpPedeTipoEData = (s: SituacaoRgp | '') => s !== '' && s !== 'sem_registro';


/** o que falta preencher, com as chaves de erro da API */
export function faltasRgp(r: DadosRgp): Record<string, string> {
  const f: Record<string, string> = {};
  if (!r.situacao) f['rgp.situacao'] = 'Escolha a situação do RGP.';
  else if (rgpPedeTipoEData(r.situacao)) {
    if (!r.tipo) f['rgp.tipo'] = 'Escolha o tipo.';
    if (!r.data) f['rgp.data'] = 'Informe a data de 1º registro.';
  }
  return f;
}

export function corpoRgp(r: DadosRgp) {
  return rgpPedeTipoEData(r.situacao) ? { situacao: r.situacao, tipo: r.tipo, data: r.data } : { situacao: r.situacao };
}

export const ROTULO_SITUACAO_PARCELA: Record<SituacaoParcela, string> = {
  aguardando: 'Aguardando',
  a_vencer: 'A vencer',
  atrasada: 'Atrasada',
  paga: 'Paga',
  renegociada: 'Em acordo',
};

export const TOM_SITUACAO_PARCELA: Record<SituacaoParcela, TomSemantico> = {
  aguardando: 'neutro',
  a_vencer: 'alerta',
  atrasada: 'perigo',
  paga: 'sucesso',
  renegociada: 'info',
};

export const ROTULO_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
  cartao: 'Cartão',
};

/** a etapa só mostra o que ela pede e o que veio antes */
export const ETAPA_PEDE: Record<SituacaoDefeso, Array<'requerimento' | 'notificacao' | 'deferimento' | 'motivo'>> = {
  em_preparacao: [],
  preparado: [],
  em_analise: ['requerimento'],
  notificado: ['requerimento', 'notificacao'],
  deferido: ['requerimento', 'deferimento'],
  indeferido: ['requerimento', 'motivo'],
};

/** nomes que podem mudar depois — centralizados aqui */
export const ID_ABA_TRATAR = 'tratar';
export const ROTULO_ABA_TRATAR = 'A tratar';
export const ID_ABA_METAS = 'metas';
export const ROTULO_ABA_METAS = 'Metas';

export const SITUACOES_META: Record<SituacaoMeta, { rotulo: string; tom: TomSemantico }> = {
  batida: { rotulo: 'Meta batida', tom: 'sucesso' },
  no_ritmo: { rotulo: 'No ritmo', tom: 'info' },
  atencao: { rotulo: 'Atenção', tom: 'alerta' },
  critico: { rotulo: 'Crítico', tom: 'perigo' },
  nao_batida: { rotulo: 'Não batida', tom: 'perigo' },
  sem_historico: { rotulo: 'Sem histórico', tom: 'neutro' },
  sem_meta: { rotulo: 'Sem meta', tom: 'neutro' },
};

export type SetorTratamentoDefeso = 'sucesso_cliente' | 'judicial';

export const ROTULO_SETOR_TRATAMENTO: Record<SetorTratamentoDefeso, string> = {
  sucesso_cliente: 'Sucesso do Cliente',
  judicial: 'Judicial',
};

export const TOM_SETOR_TRATAMENTO: Record<SetorTratamentoDefeso, TomSemantico> = {
  sucesso_cliente: 'info',
  judicial: 'alerta',
};

export const SITUACOES_RGP_TRATAMENTO: SituacaoRgp[] = [
  'rascunho',
  'aguardando_analise',
  'sem_registro',
  'suspenso',
  'cancelado',
];

export const ACOES_HISTORICO_TRATAMENTO = ['editar_rgp', 'encaminhar'] as const;
export const LIMITE_OBSERVACAO_RGP = 500;
export const DIAS_ALERTA_TRATAMENTO = 30;

export function ehSetorTratamento(v: unknown): v is SetorTratamentoDefeso {
  return v === 'sucesso_cliente' || v === 'judicial';
}

export function rotuloSetorTratamento(setor: string | null | undefined): string | null {
  if (!setor) return null;
  if (ehSetorTratamento(setor)) return ROTULO_SETOR_TRATAMENTO[setor];
  return setor;
}

export function tomSetorTratamento(setor: string | null | undefined): TomSemantico {
  if (ehSetorTratamento(setor)) return TOM_SETOR_TRATAMENTO[setor];
  return 'neutro';
}

/** dias corridos entre uma data ISO (AAAA-MM-DD ou timestamp) e hoje */
export function calcularDiasDesde(dataIso: string | null | undefined, hoje = new Date()): number | null {
  if (!dataIso) return null;
  const trecho = dataIso.slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trecho);
  if (!m) return null;
  const inicio = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const atual = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const diff = Math.floor((atual - inicio) / 86_400_000);
  return Math.max(0, diff);
}

export function formatarDiasTratamento(dias: number): string {
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

export function ordenarTratamentoMaisAntigo<T extends { desde: string }>(itens: T[]): T[] {
  return [...itens].sort((a, b) => a.desde.localeCompare(b.desde));
}

export interface FormularioRgpTratamento {
  rgp: DadosRgp;
  numero: string;
  observacao: string;
}

export function validarFormularioRgpTratamento(dados: FormularioRgpTratamento): Record<string, string> {
  const erros = faltasRgp(dados.rgp);
  if (dados.observacao.trim().length > LIMITE_OBSERVACAO_RGP) {
    erros.observacao = `Máximo de ${LIMITE_OBSERVACAO_RGP} caracteres.`;
  }
  return erros;
}

export function montarCorpoSalvarRgp(dados: FormularioRgpTratamento): {
  situacao: SituacaoRgp | '';
  tipo: TipoRgp | null;
  data: string | null;
  numero: string | null;
  observacao: string | null;
} {
  const pede = rgpPedeTipoEData(dados.rgp.situacao);
  return {
    situacao: dados.rgp.situacao,
    tipo: pede && dados.rgp.tipo ? dados.rgp.tipo : null,
    data: pede && dados.rgp.data ? dados.rgp.data : null,
    numero: dados.numero.trim() || null,
    observacao: dados.observacao.trim() || null,
  };
}

export function normalizarErrosSalvarRgp(campos: Record<string, string> | undefined): Record<string, string> {
  if (!campos) return {};
  const mapa: Record<string, string> = {};
  for (const [k, v] of Object.entries(campos)) {
    if (k === 'situacao') mapa['rgp.situacao'] = v;
    else if (k === 'tipo') mapa['rgp.tipo'] = v;
    else if (k === 'data') mapa['rgp.data'] = v;
    else mapa[k] = v;
  }
  return mapa;
}

const ROTULO_CAMPO_TRATAMENTO: Record<string, string> = {
  rgp_situacao: 'Situação do RGP',
  situacao: 'Situação do RGP',
  rgp_tipo: 'Tipo',
  tipo: 'Tipo',
  rgp_data: 'Data',
  data: 'Data',
  rgp_numero: 'Número do RGP',
  numero: 'Número do RGP',
  observacao: 'Observação',
  setor: 'Setor',
};

function formatarDataIsoSimples(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (!m) return v;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function valorLegivelTratamento(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  const s = String(v);
  if ((campo === 'rgp_situacao' || campo === 'situacao') && s in ROTULO_SITUACAO_RGP) {
    return ROTULO_SITUACAO_RGP[s as SituacaoRgp];
  }
  if ((campo === 'rgp_tipo' || campo === 'tipo') && s in ROTULO_TIPO_RGP) {
    return ROTULO_TIPO_RGP[s as TipoRgp];
  }
  if (campo === 'setor') {
    return rotuloSetorTratamento(s) ?? s;
  }
  if (campo === 'rgp_data' || campo === 'data' || campo.endsWith('_em')) {
    return formatarDataIsoSimples(s);
  }
  return s;
}

export function filtrarHistoricoTratamento<T extends { acao: string }>(historico: T[]): T[] {
  return historico.filter((ev) => (ACOES_HISTORICO_TRATAMENTO as readonly string[]).includes(ev.acao));
}

export function descreverEventoTratamento(ev: {
  acao: string;
  dados: Record<string, { de: unknown; para: unknown }> | null;
}): { titulo: string; descricao?: string } {
  const titulo =
    ev.acao === 'editar_rgp'
      ? 'RGP alterado'
      : ev.acao === 'encaminhar'
        ? 'Encaminhado'
        : tituloAcaoHistorico(ev.acao);
  const descricao = ev.dados
    ? Object.entries(ev.dados)
        .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
        .map(
          ([k, d]) =>
            `${ROTULO_CAMPO_TRATAMENTO[k] ?? k}: ${valorLegivelTratamento(k, d.de)} → ${valorLegivelTratamento(k, d.para)}`,
        )
        .join('\n')
    : undefined;
  return { titulo, descricao: descricao || undefined };
}

export type CobrancaHonorario = 'dividir' | 'primeira';

/**
 * Calcula o valor de cada uma das `nParcelas` conforme classificação e cobrança.
 * Toda divisão é feita em centavos inteiros; os centavos que sobram vão para a última parcela.
 */
export function calcularParcelasHonorario(
  classificacao: TipoClienteDefeso,
  valor: number,
  cobranca: CobrancaHonorario,
  nParcelas: number,
): number[] {
  const n = Math.floor(nParcelas);
  if (!Number.isFinite(valor) || valor <= 0 || n < 1) return [];

  const centavos = Math.round(valor * 100);

  // Metade tudo na 1ª: valor por parcela vezes as parcelas (em cada parcela, cada uma tem o seu valor na configuração)
  if (classificacao === 'metade') {
    const primeira = (centavos * n) / 100;
    return [primeira, ...Array<number>(n - 1).fill(0)];
  }

  // Aditivo / Manutenção (valor é total do ciclo)
  if (cobranca === 'primeira') {
    return [centavos / 100, ...Array<number>(n - 1).fill(0)];
  }

  const base = Math.floor(centavos / n);
  const resto = centavos - base * n;
  return Array.from({ length: n }, (_, idx) =>
    idx === n - 1 ? (base + resto) / 100 : base / 100,
  );
}

/** Formata valor numérico da prévia: inteiro sem casas decimais (690, 0), fracionário com 2 casas (85,71). */
export function formatarValorPreviaHonorario(valor: number): string {
  const centavos = Math.round(valor * 100);
  const inteiro = centavos % 100 === 0;
  return (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: inteiro ? 0 : 2,
    maximumFractionDigits: inteiro ? 0 : 2,
  });
}

export function formatarLinhaPreviaHonorario(parcelas: number[]): string {
  return parcelas.map(formatarValorPreviaHonorario).join(' · ');
}

export function extrairQuantidadesParcelasAtivas(
  portarias: ReadonlyArray<{ ativa: boolean; parcelas: string | number }>,
): number[] {
  const unicas = new Set<number>();
  for (const p of portarias) {
    if (!p.ativa) continue;
    const n =
      typeof p.parcelas === 'number'
        ? Math.floor(p.parcelas)
        : Number.parseInt(p.parcelas.trim(), 10);
    if (Number.isFinite(n) && n >= 1) unicas.add(n);
  }
  return Array.from(unicas).sort((a, b) => a - b);
}


/** o nome do ciclo: o biênio do defeso (o ciclo 2027 vai de 2026 a 2027) */
export function rotuloCiclo(id: string): string {
  return /^\d{4}$/.test(id) ? `${Number(id) - 1}-${id}` : id;
}

/** o ciclo com o nome do módulo: "Defeso 2026-2027" */
export function rotuloCicloDefeso(config: ConfigEscritorio, id: string): string {
  return `${config.escritorio.rotulos.defeso ?? 'Defeso'} ${rotuloCiclo(id)}`;
}

const ORDEM_FILA: Record<SituacaoDefeso, number> = {
  notificado: 0,
  em_preparacao: 1,
  preparado: 2,
  em_analise: 3,
  indeferido: 4,
  deferido: 5,
};

/** a fila de trabalho: prazo que vence primeiro, depois quem espera há mais tempo; concluídos por último */
export function ordenarFilaDefeso<
  T extends { situacao: SituacaoDefeso; nome: string; prazoNotificacao: string | null; requerimentoEm: string | null },
>(itens: T[]): T[] {
  const data = (i: T) => (i.situacao === 'notificado' ? i.prazoNotificacao : i.situacao === 'em_analise' ? i.requerimentoEm : null) ?? '9999';
  return [...itens].sort(
    (a, b) =>
      ORDEM_FILA[a.situacao] - ORDEM_FILA[b.situacao] ||
      data(a).localeCompare(data(b)) ||
      a.nome.localeCompare(b.nome, 'pt-BR'),
  );
}
