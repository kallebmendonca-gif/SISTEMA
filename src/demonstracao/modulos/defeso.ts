/*
 * Demonstração dos módulos Defeso, Previdenciário e Cobrança: ciclos (atual e anterior), portarias, honorários,
 * requerimentos em todas as situações, aba "A tratar" (RGP), parcelas e pagamentos, benefícios no INSS e a fila do Financeiro.
 */
import { CLIENTES, CONFIG_ESCRITORIO, EQUIPE, LOCALIDADES, REGIOES, type ClienteBase } from '../base';
import { RespostaDemo, buscaCasa, falhar, rota } from '../servidor';
import { rotuloCiclo } from '../../modulos/verticais/defeso/servicos/codigosDefeso';

/* ---------------------------------------------------------------------------------------------- */
/* datas                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, '0');
const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** AAAA-MM-DD a N dias de hoje (positivo = passado) */
function dia(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoLocal(d);
}
/** instante ISO a N dias de hoje, numa hora fixa */
function momento(n: number, hora = 10, minuto = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hora, minuto, 0, 0);
  return d.toISOString();
}
const hoje = () => isoLocal(new Date());
const somarDias = (iso: string, dias: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
const centavos = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/* ---------------------------------------------------------------------------------------------- */
/* configuração (vai em /eu → escritorio.config)                                                  */
/* ---------------------------------------------------------------------------------------------- */

const agora = new Date();
/** o ciclo N é o defeso que termina em N: de setembro em diante já corre o do ano seguinte */
const ANO_ATUAL = agora.getMonth() >= 8 ? agora.getFullYear() + 1 : agora.getFullYear();
const CICLO_ATUAL = String(ANO_ATUAL);
const CICLO_ANTERIOR = String(ANO_ATUAL - 1);

interface Honorarios {
  metade: number | null;
  manutencao: number | null;
  metade_cobranca: 'primeira' | 'dividir';
  manutencao_cobranca: 'primeira' | 'dividir';
}
interface CicloCfg {
  id: string;
  campanha: { ativa: boolean; contaParaMeta: 'clientes' | 'validados-no-prazo' } | null;
  campos: string[];
  itemDeMenuProprio: boolean;
  honorarios: Honorarios;
}
interface Portaria {
  id: string;
  numero: string;
  agua: 'doce' | 'salgada';
  inicio: string | null;
  fim: string | null;
  ativa: boolean;
  periodos: string[];
  parcelas: number | null;
}
interface DefesoCfg {
  menuUnificado: boolean;
  ciclos: CicloCfg[];
  cicloEntrada: string | null;
  cicloAtual: string | null;
  abrirDias: number | null;
  fecharDias: number | null;
  portarias: Portaria[];
}
interface OpcaoPrev {
  id: string;
  rotulo: string;
  ativo: boolean;
}
interface PrevCfg {
  beneficios: OpcaoPrev[];
  categorias: OpcaoPrev[];
  provas: OpcaoPrev[];
}
interface CobrancaCfg {
  prazoHoras: number;
  multa: number;
  jurosMes: number;
}

const A = ANO_ATUAL;

const DEFESO: DefesoCfg = {
  menuUnificado: true,
  ciclos: [
    {
      id: CICLO_ANTERIOR,
      campanha: null,
      campos: [],
      itemDeMenuProprio: false,
      honorarios: { metade: 280, manutencao: 500, metade_cobranca: 'dividir', manutencao_cobranca: 'dividir' },
    },
    {
      id: CICLO_ATUAL,
      campanha: { ativa: true, contaParaMeta: 'clientes' },
      campos: [],
      itemDeMenuProprio: false,
      honorarios: { metade: 300, manutencao: 600, metade_cobranca: 'dividir', manutencao_cobranca: 'primeira' },
    },
  ],
  cicloEntrada: CICLO_ATUAL,
  cicloAtual: CICLO_ATUAL,
  abrirDias: 60,
  fecharDias: 30,
  portarias: [
    {
      id: '48', numero: '48', agua: 'doce', inicio: '15/11', fim: '15/03', ativa: true,
      periodos: [`${A - 3}-${A - 2}`, `${A - 2}-${A - 1}`, `${A - 1}-${A}`], parcelas: 4,
    },
    { id: '6', numero: '6', agua: 'salgada', inicio: '01/02', fim: '31/05', ativa: true, periodos: [String(A - 1), String(A)], parcelas: 3 },
    { id: '35', numero: '35', agua: 'doce', inicio: '01/11', fim: '28/02', ativa: false, periodos: [`${A - 4}-${A - 3}`], parcelas: 4 },
  ],
};

const PREVIDENCIARIO: PrevCfg = {
  beneficios: [
    { id: 'salario_maternidade', rotulo: 'Salário-Maternidade', ativo: true },
    { id: 'aposentadoria_idade_rural', rotulo: 'Aposentadoria por Idade Rural', ativo: true },
    { id: 'auxilio_doenca', rotulo: 'Auxílio por Incapacidade Temporária', ativo: true },
    { id: 'bpc_loas', rotulo: 'Benefício de Prestação Continuada', ativo: true },
    { id: 'pensao_morte', rotulo: 'Pensão por Morte', ativo: true },
    { id: 'auxilio_reclusao', rotulo: 'Auxílio-Reclusão', ativo: false },
  ],
  categorias: [
    { id: 'segurado_especial', rotulo: 'Segurado especial (pescador)', ativo: true },
    { id: 'rural', rotulo: 'Trabalhador rural', ativo: true },
    { id: 'urbano', rotulo: 'Urbano', ativo: true },
    { id: 'contribuinte_individual', rotulo: 'Contribuinte individual', ativo: false },
  ],
  provas: [
    { id: 'carteira_pescador', rotulo: 'Carteira de pescador', ativo: true },
    { id: 'declaracao_sindicato', rotulo: 'Declaração da colônia', ativo: true },
    { id: 'notas_venda', rotulo: 'Notas de venda do pescado', ativo: true },
    { id: 'certidao_nascimento', rotulo: 'Certidão de nascimento', ativo: true },
    { id: 'laudo_medico', rotulo: 'Laudo médico', ativo: true },
    { id: 'cadunico', rotulo: 'CadÚnico', ativo: true },
    { id: 'contrato_comodato', rotulo: 'Contrato de comodato', ativo: false },
  ],
};

const COBRANCA: CobrancaCfg = { prazoHoras: 48, multa: 2, jurosMes: 1 };

Object.assign(CONFIG_ESCRITORIO, { defeso: DEFESO, previdenciario: PREVIDENCIARIO, cobranca: COBRANCA });

/* ---------------------------------------------------------------------------------------------- */
/* regras copiadas da API (portaria, janela do ciclo, parcelas)                                   */
/* ---------------------------------------------------------------------------------------------- */

const mmdd = (d: string) => d.slice(3, 5) + d.slice(0, 2);
const portariaBienio = (p: Portaria) => !!p.inicio && !!p.fim && mmdd(p.fim) < mmdd(p.inicio);

function janelaCiclo(id: string) {
  if (DEFESO.abrirDias === null || DEFESO.fecharDias === null) return null;
  const n = Number(id);
  const ativas = DEFESO.portarias.filter((p) => p.ativa && p.inicio && p.fim);
  if (!Number.isInteger(n) || !ativas.length) return null;
  const iso = (dm: string, ano: number) => `${ano}-${dm.slice(3, 5)}-${dm.slice(0, 2)}`;
  const abrir = DEFESO.abrirDias;
  const fechar = DEFESO.fecharDias;
  const portarias = ativas
    .map((p) => {
      const inicio = iso(p.inicio!, portariaBienio(p) ? n - 1 : n);
      return { portaria: p.id, abertura: somarDias(inicio, -abrir), fechamento: somarDias(inicio, fechar) };
    })
    .sort((a, b) => a.abertura.localeCompare(b.abertura));
  const abertura = portarias[0].abertura;
  const fechamento = portarias.map((x) => x.fechamento).sort().at(-1)!;
  const h = hoje();
  return { abertura, fechamento, portarias, situacao: (h < abertura ? 'aguardando' : h < fechamento ? 'aberto' : 'fechado') as 'aguardando' | 'aberto' | 'fechado' };
}

function estadoCiclos() {
  const automatico = DEFESO.abrirDias !== null && DEFESO.fecharDias !== null;
  const janelas: Record<string, NonNullable<ReturnType<typeof janelaCiclo>>> = {};
  if (automatico) for (const c of DEFESO.ciclos) { const j = janelaCiclo(c.id); if (j) janelas[c.id] = j; }
  const ids = Object.keys(janelas).sort();
  const cicloAtual = automatico && ids.length ? (ids.filter((id) => janelas[id].situacao !== 'aguardando').at(-1) ?? null) : DEFESO.cicloAtual;
  const cicloEntrada = automatico && ids.length ? (ids.find((id) => janelas[id].situacao !== 'fechado') ?? null) : DEFESO.cicloEntrada;
  return { automatico, janelas, cicloAtual, cicloEntrada };
}

function etapaTravada(ciclo: string) {
  const e = estadoCiclos();
  if (e.automatico && e.janelas[ciclo]) return e.janelas[ciclo].situacao === 'aguardando';
  const atual = e.cicloAtual ?? DEFESO.ciclos.map((c) => c.id).sort()[0] ?? null;
  return atual !== null && ciclo > atual;
}

function valoresDasParcelas(n: number, tipo: string | null, h: Honorarios): (number | null)[] {
  const nulos = () => Array.from({ length: n }, () => null);
  const naPrimeira = (total: number) => Array.from({ length: n }, (_, i) => (i === 0 ? centavos(total) : 0));
  if (tipo === 'metade') {
    if (h.metade === null) return nulos();
    return h.metade_cobranca === 'primeira' ? naPrimeira(h.metade * n) : Array.from({ length: n }, () => h.metade);
  }
  if (tipo !== 'manutencao' || h.manutencao === null) return nulos();
  if (h.manutencao_cobranca !== 'dividir') return naPrimeira(h.manutencao);
  const cada = Math.floor((h.manutencao * 100) / n) / 100;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? centavos(h.manutencao! - cada * (n - 1)) : cada));
}

interface Parcela {
  numero: number;
  valor: number | null;
  recebido_em: string | null;
}
interface Pagamento {
  id: string;
  parcela: number | null;
  valor: number;
  pago_em: string;
  forma: 'dinheiro' | 'pix' | 'boleto';
  criado_em: string;
  registrado_por: string | null;
}

function calcularParcelas(parcelas: Parcela[], pagamentos: Pagamento[]) {
  const regra = COBRANCA;
  const h = hoje();
  return parcelas.map((p) => {
    const pags = pagamentos.filter((x) => x.parcela === p.numero);
    const pago = centavos(pags.reduce((a, x) => a + x.valor, 0));
    const ultimo = pags.map((x) => x.pago_em).sort().at(-1) ?? null;
    const vencimento = p.recebido_em ? somarDias(p.recebido_em, Math.ceil(regra.prazoHoras / 24)) : null;
    const calcular = (ate: string) => {
      const dias = vencimento ? Math.max(0, diasEntre(vencimento, ate)) : 0;
      const valor = p.valor ?? 0;
      const multa = dias > 0 ? centavos((valor * regra.multa) / 100) : 0;
      const juros = dias > 0 ? centavos((((valor * regra.jurosMes) / 100) * dias) / 30) : 0;
      return { dias, multa, juros, total: centavos(valor + multa + juros) };
    };
    let conta = calcular(h);
    if (ultimo && p.valor !== null && pago >= calcular(ultimo).total) conta = calcular(ultimo);
    const quitada = p.valor !== null && p.recebido_em !== null && pago >= conta.total;
    const situacao = !p.recebido_em
      ? p.valor !== null && p.valor > 0 && pago >= p.valor ? 'paga' : 'aguardando'
      : quitada || p.valor === 0 ? 'paga' : conta.dias > 0 ? 'atrasada' : 'a_vencer';
    const semValor = p.valor === null;
    return {
      numero: p.numero, valor: p.valor, recebido_em: p.recebido_em, vencimento, situacao, dias_atraso: situacao === 'atrasada' ? conta.dias : 0,
      multa: semValor ? null : conta.multa, juros: semValor ? null : conta.juros, total: semValor ? null : conta.total, pago,
      saldo: semValor || !p.recebido_em ? null : centavos(Math.max(0, conta.total - pago)),
    };
  });
}

/* ---------------------------------------------------------------------------------------------- */
/* auxiliares comuns                                                                              */
/* ---------------------------------------------------------------------------------------------- */

interface Evento {
  id: string;
  acao: string;
  dados: Record<string, unknown> | null;
  em: string;
  autor: string | null;
}

let seqEvento = 0;
const novoEvento = (acao: string, dados: Record<string, unknown> | null, em: string, autor: string | null): Evento => ({
  id: `ev-${++seqEvento}`, acao, dados, em, autor,
});
const nomePessoa = (id: string) => EQUIPE.find((p) => p.id === id)?.nome ?? null;
const AUTORES = ['pes-lucia', 'pes-marcos', 'pes-gestor', 'pes-rafael'].map(nomePessoa);
const autorDe = (n: number) => AUTORES[n % AUTORES.length];
const EU = nomePessoa('pes-gestor');

const regiaoCodigo = (id: string) => {
  const i = REGIOES.findIndex((r) => r.id === id);
  return i >= 0 ? i + 1 : null;
};
const regiaoNome = (id: string) => REGIOES.find((r) => r.id === id)?.nome ?? '';
const localidadeNome = (id: string | null) => LOCALIDADES.find((l) => l.id === id)?.nome ?? '';

function paginar<T>(lista: T[], query: URLSearchParams) {
  const porPagina = Math.min(Math.max(Number(query.get('por_pagina')) || 50, 1), 200);
  const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
  return { itens: lista.slice((pagina - 1) * porPagina, pagina * porPagina), pagina, por_pagina: porPagina, total: lista.length };
}

const dataValida = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? v : null;
const texto = (v: unknown, max: number) => {
  const t = String(v ?? '').trim().replace(/\s+/g, ' ');
  return t ? t.slice(0, max) : null;
};
const vazio = (v: unknown) => v === null || v === undefined || v === '';
const chave = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/* ---------------------------------------------------------------------------------------------- */
/* Defeso: serviços                                                                               */
/* ---------------------------------------------------------------------------------------------- */

type SituacaoDef = 'em_preparacao' | 'preparado' | 'em_analise' | 'notificado' | 'deferido' | 'indeferido';
type SituacaoRgp = 'ativo' | 'aguardando_analise' | 'suspenso' | 'cancelado' | 'rascunho' | 'sem_registro';
type Setor = 'Sucesso do Cliente' | 'Judicial';

const TOM_DEF: Record<SituacaoDef, string> = {
  em_preparacao: 'neutro', preparado: 'info', em_analise: 'info', notificado: 'alerta', deferido: 'sucesso', indeferido: 'perigo',
};
const SETOR_DO_RGP: Record<SituacaoRgp, Setor | null> = {
  ativo: null, suspenso: 'Judicial', cancelado: 'Judicial', rascunho: 'Sucesso do Cliente', aguardando_analise: 'Sucesso do Cliente', sem_registro: 'Sucesso do Cliente',
};
const CODIGO_SETOR: Record<Setor, 'sucesso_cliente' | 'judicial'> = { 'Sucesso do Cliente': 'sucesso_cliente', Judicial: 'judicial' };
const SETOR_DO_CODIGO: Record<string, Setor> = { sucesso_cliente: 'Sucesso do Cliente', judicial: 'Judicial' };
const PRAZO_NOTIFICACAO_DIAS = 120;

interface ServicoDef {
  id: string;
  cliente: ClienteBase;
  ciclo: string;
  situacao: SituacaoDef;
  tipo_cliente: 'metade' | 'manutencao' | null;
  portaria: string;
  primeiro_recebimento: string | null;
  rgp_situacao: SituacaoRgp | null;
  rgp_tipo: string | null;
  rgp_data: string | null;
  rgp_numero: string | null;
  setor: Setor | null;
  setor_em: string | null;
  tratamento_obs: string | null;
  reap: boolean;
  gps: boolean;
  requerimento_em: string | null;
  protocolo: string | null;
  notificado_em: string | null;
  exigencia: string | null;
  deferido_em: string | null;
  motivo: string | null;
  saldo: number;
  aberto_em: string;
  gov_nivel: string;
  gov_situacao: string;
  parcelas: Parcela[];
  pagamentos: Pagamento[];
  historico: Evento[];
}

/** como cada serviço foi montado: situação, pendências e o dinheiro */
interface Spec {
  c: number;
  sit: SituacaoDef;
  tipo?: 'metade' | 'manutencao' | null;
  portaria?: string;
  reap?: boolean;
  gps?: boolean;
  rgp?: SituacaoRgp | null;
  setorDias?: number;
  obs?: string;
  saldo?: number;
  gov?: [string, string];
  /** dias atrás: abertura, requerimento, notificação, deferimento */
  dias?: { aberto?: number; req?: number; notif?: number; defer?: number };
  /** dias atrás em que o cliente recebeu cada parcela (null = ainda não) */
  receb?: Array<number | null>;
  /** [parcela, valor ou 'cheio', dias atrás, forma] */
  pags?: Array<[number, number | 'cheio', number, Pagamento['forma']]>;
}

const EXIGENCIAS = [
  'Apresentar notas fiscais de venda do pescado do último período.',
  'Comprovar residência no município da colônia.',
  'Atualizar o CadÚnico e reenviar o comprovante.',
  'Apresentar o RGP atualizado (recadastramento).',
];
const MOTIVOS = [
  'Não comprovou a atividade pesqueira ininterrupta no período.',
  'Possui outra fonte de renda incompatível com o benefício.',
  'Registro geral da pesca com data posterior ao início do defeso.',
];
const OBS_TRATAMENTO = [
  'Cliente vai à colônia na sexta para assinar o requerimento do RGP.',
  'Aguardando o cliente mandar foto do documento com o número do protocolo.',
  'RGP suspenso pelo MPA por falta de relatório anual; ação de reativação em preparo.',
  'Cancelamento indevido; procuração assinada, aguardando documentos.',
  null,
];

const SPECS_ATUAL: Spec[] = [
  // em preparação (com todas as pendências possíveis)
  { c: 0, sit: 'em_preparacao', tipo: 'metade', reap: false, gps: false },
  { c: 1, sit: 'em_preparacao', tipo: 'manutencao', reap: true, gps: false },
  { c: 2, sit: 'em_preparacao', tipo: 'metade', reap: false, gps: true, gov: ['bronze', 'conta_bronze'] },
  { c: 3, sit: 'em_preparacao', tipo: 'metade', reap: true, gps: true },
  { c: 4, sit: 'em_preparacao', tipo: null, reap: false, gps: false, saldo: 180, gov: ['nao_identificado', 'aguardando'] },
  { c: 5, sit: 'em_preparacao', tipo: 'metade', reap: false, gps: false, gov: ['prata', 'senha_incorreta'] },
  // preparado
  { c: 6, sit: 'preparado', tipo: 'metade' },
  { c: 7, sit: 'preparado', tipo: 'manutencao', gov: ['ouro', 'aprovado'] },
  { c: 8, sit: 'preparado', tipo: 'metade', saldo: 95.4 },
  { c: 9, sit: 'preparado', tipo: 'metade', portaria: '6' },
  // em análise
  { c: 10, sit: 'em_analise', tipo: 'metade' },
  { c: 11, sit: 'em_analise', tipo: 'manutencao' },
  { c: 12, sit: 'em_analise', tipo: 'metade', gov: ['prata', '2fa_ativo'] },
  { c: 13, sit: 'em_analise', tipo: 'metade', saldo: 320 },
  { c: 14, sit: 'em_analise', tipo: 'manutencao', portaria: '6' },
  // notificado (dois com prazo vencido)
  { c: 15, sit: 'notificado', tipo: 'metade', dias: { notif: 20 } },
  { c: 16, sit: 'notificado', tipo: 'metade', dias: { aberto: 170, req: 150, notif: 125 } },
  { c: 17, sit: 'notificado', tipo: 'manutencao', dias: { notif: 60 } },
  { c: 18, sit: 'notificado', tipo: 'metade', saldo: 140, dias: { aberto: 175, req: 155, notif: 131 } },
  // deferido (parcelas em todas as situações)
  { c: 19, sit: 'deferido', tipo: 'metade', receb: [20, 1, null, null], pags: [[1, 'cheio', 19, 'pix']] },
  { c: 20, sit: 'deferido', tipo: 'metade', receb: [25, null, null, null] },
  { c: 21, sit: 'deferido', tipo: 'metade', receb: [32, 4, null, null], pags: [[1, 150, 12, 'dinheiro']] },
  { c: 22, sit: 'deferido', tipo: 'manutencao', receb: [12, null, null, null], pags: [[1, 'cheio', 11, 'pix']] },
  { c: 23, sit: 'deferido', tipo: null, receb: [8, null, null, null] },
  { c: 24, sit: 'deferido', tipo: 'metade', receb: [null, null, null, null] },
  { c: 25, sit: 'deferido', tipo: 'metade', saldo: 210, receb: [40, 10, null, null], pags: [[1, 'cheio', 39, 'boleto'], [2, 'cheio', 9, 'pix']] },
  { c: 26, sit: 'deferido', tipo: 'manutencao', portaria: '6', receb: [2, null, null] },
  // indeferido
  { c: 27, sit: 'indeferido', tipo: 'metade' },
  { c: 28, sit: 'indeferido', tipo: 'manutencao', saldo: 60 },
  // a tratar: RGP em cada situação, nos dois setores
  { c: 29, sit: 'em_preparacao', tipo: 'metade', rgp: 'rascunho', setorDias: 5 },
  { c: 30, sit: 'em_preparacao', tipo: 'metade', rgp: 'rascunho', setorDias: 41 },
  { c: 31, sit: 'em_preparacao', tipo: 'manutencao', rgp: 'sem_registro', setorDias: 12 },
  { c: 32, sit: 'em_preparacao', tipo: 'metade', rgp: 'sem_registro', setorDias: 47 },
  { c: 33, sit: 'em_preparacao', tipo: 'metade', rgp: 'suspenso', setorDias: 8 },
  { c: 34, sit: 'em_preparacao', tipo: 'manutencao', rgp: 'suspenso', setorDias: 35 },
  { c: 35, sit: 'em_preparacao', tipo: 'metade', rgp: 'cancelado', setorDias: 0 },
  { c: 36, sit: 'em_preparacao', tipo: 'metade', rgp: 'cancelado', setorDias: 62 },
];

const ANT = { aberto: 430, req: 390, notif: 360, defer: 330 };
const SPECS_ANTERIOR: Spec[] = [
  { c: 0, sit: 'deferido', tipo: 'metade', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 299, 'pix'], [2, 'cheio', 269, 'pix'], [3, 'cheio', 239, 'dinheiro'], [4, 'cheio', 209, 'pix']] },
  { c: 1, sit: 'deferido', tipo: 'manutencao', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 300, 'boleto'], [2, 'cheio', 270, 'boleto'], [3, 'cheio', 240, 'boleto']] },
  { c: 2, sit: 'deferido', tipo: 'metade', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 299, 'dinheiro'], [2, 'cheio', 269, 'dinheiro'], [3, 120, 230, 'dinheiro']] },
  { c: 3, sit: 'deferido', tipo: 'metade', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 300, 'pix'], [2, 'cheio', 270, 'pix'], [3, 'cheio', 240, 'pix'], [4, 'cheio', 210, 'pix']] },
  { c: 4, sit: 'deferido', tipo: 'metade', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 299, 'pix'], [2, 'cheio', 269, 'pix'], [3, 'cheio', 239, 'pix']] },
  { c: 5, sit: 'deferido', tipo: 'metade', portaria: '6', dias: ANT, receb: [230, 200, 170], pags: [[1, 'cheio', 229, 'pix'], [2, 'cheio', 199, 'pix'], [3, 'cheio', 169, 'boleto']] },
  { c: 6, sit: 'deferido', tipo: 'manutencao', dias: ANT, receb: [300, 270, 240, 210], pags: [[1, 'cheio', 299, 'pix'], [2, 'cheio', 269, 'pix'], [3, 'cheio', 239, 'pix'], [4, 'cheio', 209, 'pix']] },
  { c: 7, sit: 'indeferido', tipo: 'metade', dias: ANT },
  { c: 8, sit: 'notificado', tipo: 'metade', dias: ANT },
  { c: 9, sit: 'em_analise', tipo: 'manutencao', dias: ANT },
  { c: 37, sit: 'em_preparacao', tipo: 'metade', rgp: 'suspenso', setorDias: 200, dias: ANT },
  { c: 38, sit: 'em_preparacao', tipo: 'metade', rgp: 'sem_registro', setorDias: 150, dias: ANT },
];

const ORDEM_DEF: SituacaoDef[] = ['em_preparacao', 'preparado', 'em_analise', 'notificado', 'deferido', 'indeferido'];
const alcancou = (s: SituacaoDef, etapa: SituacaoDef) => {
  if (etapa === 'notificado') return s === 'notificado';
  if (etapa === 'deferido' || etapa === 'indeferido') return s === etapa;
  return ORDEM_DEF.indexOf(s) >= ORDEM_DEF.indexOf(etapa);
};

function montarServico(sp: Spec, ciclo: string): ServicoDef {
  const cli = CLIENTES[sp.c];
  const portaria = DEFESO.portarias.find((p) => p.id === (sp.portaria ?? '48'))!;
  const anoCiclo = Number(ciclo);
  const id = `def-${ciclo}-${String(sp.c).padStart(3, '0')}`;
  const d = {
    aberto: sp.dias?.aberto ?? 60 + (sp.c % 25),
    req: sp.dias?.req ?? 42 - (sp.c % 8),
    notif: sp.dias?.notif ?? 25,
    defer: sp.dias?.defer ?? Math.max(...(sp.receb ?? [0]).map((x) => x ?? 0), 0) + 5,
  };
  const rgp: SituacaoRgp | null = sp.rgp === undefined ? (sp.c === 14 ? null : 'ativo') : sp.rgp;
  const avancou = sp.sit !== 'em_preparacao';
  const reap = sp.reap ?? avancou;
  const gps = sp.gps ?? avancou;
  const pedeReq = ['em_analise', 'notificado', 'deferido', 'indeferido'].includes(sp.sit);
  const protocolo = pedeReq ? String(1_000_000_000 + ((sp.c + 1) * 7_919_337 + anoCiclo) % 900_000_000) : null;
  const setor = rgp ? SETOR_DO_RGP[rgp] : null;

  const s: ServicoDef = {
    id,
    cliente: cli,
    ciclo,
    situacao: sp.sit,
    tipo_cliente: sp.tipo === undefined ? 'metade' : sp.tipo,
    portaria: portaria.id,
    primeiro_recebimento: portaria.periodos[sp.c % portaria.periodos.length] ?? null,
    rgp_situacao: rgp,
    rgp_tipo: rgp === 'sem_registro' ? null : rgp === 'rascunho' ? 'protocolo' : sp.c % 3 === 0 ? 'inicial' : 'recadastramento',
    rgp_data: rgp === 'sem_registro' ? null : rgp === 'rascunho' ? dia((sp.setorDias ?? 0) + 3) : dia(400 + sp.c * 11),
    rgp_numero: rgp === 'ativo' || rgp === 'suspenso' || rgp === 'cancelado' ? `PA${String(41_000_000 + sp.c * 13_577).padStart(9, '0')}` : null,
    setor,
    setor_em: setor ? momento(sp.setorDias ?? 0, 9 + (sp.c % 8), (sp.c * 7) % 60) : null,
    tratamento_obs: setor ? (sp.obs ?? OBS_TRATAMENTO[sp.c % OBS_TRATAMENTO.length]) : null,
    reap,
    gps,
    requerimento_em: pedeReq ? dia(d.req) : null,
    protocolo,
    notificado_em: sp.sit === 'notificado' ? dia(d.notif) : null,
    exigencia: sp.sit === 'notificado' ? EXIGENCIAS[sp.c % EXIGENCIAS.length] : null,
    deferido_em: sp.sit === 'deferido' ? dia(d.defer) : null,
    motivo: sp.sit === 'indeferido' ? MOTIVOS[sp.c % MOTIVOS.length] : null,
    saldo: sp.saldo ?? 0,
    aberto_em: momento(d.aberto, 9, (sp.c * 13) % 60),
    gov_nivel: sp.gov?.[0] ?? (sp.c % 4 === 0 ? 'ouro' : 'prata'),
    gov_situacao: sp.gov?.[1] ?? 'aprovado',
    parcelas: [],
    pagamentos: [],
    historico: [],
  };

  // parcelas: nascem no deferimento, com o honorário do ciclo
  if (sp.sit === 'deferido' && portaria.parcelas) {
    const h = DEFESO.ciclos.find((c) => c.id === ciclo)!.honorarios;
    const valores = valoresDasParcelas(portaria.parcelas, s.tipo_cliente, h);
    s.parcelas = valores.map((v, i) => ({ numero: i + 1, valor: v, recebido_em: typeof sp.receb?.[i] === 'number' ? dia(sp.receb[i] as number) : null }));
    s.pagamentos = (sp.pags ?? []).map(([parcela, valor, dias, forma], i) => ({
      id: `pag-${id}-${i + 1}`,
      parcela,
      valor: valor === 'cheio' ? (s.parcelas[parcela - 1]?.valor ?? 0) : valor,
      pago_em: dia(dias),
      forma,
      criado_em: momento(dias, 15),
      registrado_por: nomePessoa('pes-patricia'),
    })).filter((g) => g.valor > 0);
  }

  // histórico: o caminho do cliente até a situação de hoje
  const ev: Evento[] = [];
  ev.push(novoEvento('abrir', null, s.aberto_em, autorDe(sp.c)));
  if (reap) ev.push(novoEvento('editar_requerimento', { reap: { de: false, para: true } }, momento(d.aberto - 2, 11), autorDe(sp.c + 1)));
  if (gps) ev.push(novoEvento('editar_requerimento', { gps: { de: false, para: true } }, momento(d.aberto - 4, 14), autorDe(sp.c + 1)));
  if (alcancou(sp.sit, 'preparado'))
    ev.push(novoEvento('editar_requerimento', { situacao: { de: 'em_preparacao', para: 'preparado' } }, momento(d.aberto - 5, 16), autorDe(sp.c + 2)));
  if (pedeReq)
    ev.push(novoEvento('editar_requerimento', {
      situacao: { de: 'preparado', para: 'em_analise' }, requerimento_em: { de: null, para: s.requerimento_em }, protocolo: { de: null, para: protocolo },
    }, momento(d.req, 10), autorDe(sp.c + 3)));
  if (sp.sit === 'notificado')
    ev.push(novoEvento('editar_requerimento', {
      situacao: { de: 'em_analise', para: 'notificado' }, notificado_em: { de: null, para: s.notificado_em }, exigencia: { de: null, para: s.exigencia },
    }, momento(d.notif, 11), autorDe(sp.c)));
  if (sp.sit === 'deferido')
    ev.push(novoEvento('editar_requerimento', { situacao: { de: 'em_analise', para: 'deferido' }, deferido_em: { de: null, para: s.deferido_em } }, momento(d.defer, 9), autorDe(sp.c)));
  if (sp.sit === 'indeferido')
    ev.push(novoEvento('editar_requerimento', { situacao: { de: 'em_analise', para: 'indeferido' }, motivo: { de: null, para: s.motivo } }, momento(Math.max(d.req - 20, 1), 9), autorDe(sp.c)));
  for (const p of s.parcelas) {
    if (p.recebido_em) ev.push(novoEvento('editar_parcela', { parcela: p.numero, recebido_em: { de: null, para: p.recebido_em } }, `${p.recebido_em}T13:00:00.000Z`, autorDe(sp.c)));
  }
  for (const g of s.pagamentos) {
    ev.push(novoEvento('registrar_pagamento', { parcela: g.parcela, valor: g.valor, pago_em: g.pago_em, forma: g.forma }, g.criado_em, g.registrado_por));
  }
  if (setor && rgp) {
    ev.push(novoEvento('editar_rgp', { situacao: { de: null, para: rgp }, ...(s.tratamento_obs ? { observacao: { de: null, para: s.tratamento_obs } } : {}) }, s.setor_em!, autorDe(sp.c + 1)));
    ev.push(novoEvento('encaminhar', { setor: { de: null, para: setor } }, s.setor_em!, autorDe(sp.c + 1)));
  }
  s.historico = ev.sort((a, b) => b.em.localeCompare(a.em));
  return s;
}

const SERVICOS_DEF: ServicoDef[] = [
  ...SPECS_ATUAL.map((sp) => montarServico(sp, CICLO_ATUAL)),
  ...SPECS_ANTERIOR.map((sp) => montarServico(sp, CICLO_ANTERIOR)),
];

function servicoDef(id: string) {
  const s = SERVICOS_DEF.find((x) => x.id === id);
  if (!s) falhar(404, 'nao_encontrado', 'Requerimento não encontrado.');
  return s;
}

const prazoNotificacao = (s: ServicoDef) => (s.notificado_em ? somarDias(s.notificado_em, PRAZO_NOTIFICACAO_DIAS) : null);
const notificacaoVencida = (s: ServicoDef) => s.situacao === 'notificado' && !!s.notificado_em && prazoNotificacao(s)! < hoje();

function auditar(s: ServicoDef, acao: string, dados: Record<string, unknown>) {
  s.historico.unshift(novoEvento(acao, dados, new Date().toISOString(), EU));
}

function exigirCiclo(query: URLSearchParams) {
  const ciclo = query.get('ciclo') ?? '';
  if (!/^[0-9]{4}$/.test(ciclo)) falhar(400, 'dados_invalidos', 'Informe o ciclo.');
  return ciclo;
}

function linhaServico(s: ServicoDef) {
  const c = s.cliente;
  return {
    id: s.id, cliente_id: c.id, nome: c.nome, cpf: c.cpf,
    regiao_codigo: regiaoCodigo(c.regiao_id), regiao_nome: regiaoNome(c.regiao_id), localidade_nome: localidadeNome(c.localidade_id),
    situacao: s.situacao, tom: TOM_DEF[s.situacao], saldo: s.saldo, deve: s.saldo > 0, tipo_cliente: s.tipo_cliente,
    reap: s.reap, gps: s.gps, rgp_situacao: s.rgp_situacao, setor: s.setor,
    requerimento_em: s.requerimento_em, protocolo: s.protocolo, notificado_em: s.notificado_em, prazo_notificacao: prazoNotificacao(s),
    exigencia: s.exigencia, deferido_em: s.deferido_em, motivo: s.motivo, gov_nivel: s.gov_nivel, gov_situacao: s.gov_situacao, aberto_em: s.aberto_em,
  };
}

function cobrancaDoServico(s: ServicoDef) {
  const contas = calcularParcelas(s.parcelas, s.pagamentos);
  const devendo = contas.reduce((a, c) => a + (c.saldo ?? 0), 0);
  return {
    parcelas: contas,
    pagamentos: [...s.pagamentos].sort((a, b) => a.pago_em.localeCompare(b.pago_em) || a.criado_em.localeCompare(b.criado_em))
      .map((g) => ({ id: g.id, parcela: g.parcela, valor: g.valor, pago_em: g.pago_em, forma: g.forma, criado_em: g.criado_em, registrado_por: g.registrado_por })),
    saldo_anterior: s.saldo,
    deve: centavos(devendo + s.saldo),
    regra: { ...COBRANCA },
  };
}

function configuracaoDefesoApi() {
  const e = estadoCiclos();
  const usados = SERVICOS_DEF.map((s) => ({ ciclo: s.ciclo, portaria: s.portaria }));
  return {
    ciclos: DEFESO.ciclos.map((x) => ({
      id: x.id, honorarios: { ...x.honorarios }, em_uso: usados.some((z) => z.ciclo === x.id),
      abertura: e.janelas[x.id]?.abertura ?? null, fechamento: e.janelas[x.id]?.fechamento ?? null, situacao: e.janelas[x.id]?.situacao ?? null, janelas_portarias: e.janelas[x.id]?.portarias ?? [],
    })),
    ciclo_entrada: e.cicloEntrada,
    ciclo_atual: e.cicloAtual,
    abrir_dias: DEFESO.abrirDias,
    fechar_dias: DEFESO.fecharDias,
    automatico: e.automatico,
    portarias: DEFESO.portarias.map((p) => ({ ...p, periodos: [...p.periodos], em_uso: usados.some((z) => z.portaria === p.id) })),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function salvarConfiguracaoDefeso(corpo: any) {
  const erros: Record<string, string> = {};
  const anos = new Set<string>();
  const ciclosEntrada: Array<Record<string, unknown>> = Array.isArray(corpo?.ciclos) ? corpo.ciclos : [];
  const ciclos: CicloCfg[] = ciclosEntrada.map((e, n): CicloCfg => {
    const id = String(e?.id ?? '').trim();
    if (!/^20\d{2}$/.test(id)) erros[`ciclos.${n}.id`] = 'Informe o ano.';
    else if (anos.has(id)) erros[`ciclos.${n}.id`] = 'Ciclo repetido.';
    anos.add(id);
    const atual = DEFESO.ciclos.find((x) => x.id === id);
    const h = (e?.honorarios ?? {}) as Record<string, unknown>;
    const valor = (v: unknown, k: string) => {
      if (vazio(v)) return null;
      const x = Math.round(Number(v) * 100) / 100;
      if (!Number.isFinite(x) || x <= 0 || x > 100000) { erros[`ciclos.${n}.honorarios.${k}`] = 'Valor inválido.'; return null; }
      return x;
    };
    return {
      id,
      campanha: atual?.campanha ?? null, campos: atual?.campos ?? [], itemDeMenuProprio: atual?.itemDeMenuProprio ?? false,
      honorarios: {
        metade: valor(h.metade, 'metade'), manutencao: valor(h.manutencao, 'manutencao'),
        metade_cobranca: h.metade_cobranca === 'primeira' ? 'primeira' : 'dividir',
        manutencao_cobranca: h.manutencao_cobranca === 'dividir' ? 'dividir' : 'primeira',
      },
    };
  }).sort((a, b) => a.id.localeCompare(b.id));
  for (const x of DEFESO.ciclos) {
    if (!anos.has(x.id) && SERVICOS_DEF.some((s) => s.ciclo === x.id)) erros.ciclos = `O ciclo ${rotuloCiclo(x.id)} tem clientes e não pode sair.`;
  }
  const lerCiclo = (v: unknown, k: string) => {
    if (vazio(v)) return null;
    if (!anos.has(String(v))) erros[k] = 'Escolha um dos ciclos.';
    return String(v);
  };
  const cicloEntrada = lerCiclo(corpo?.ciclo_entrada, 'ciclo_entrada');
  const cicloAtual = lerCiclo(corpo?.ciclo_atual, 'ciclo_atual');
  const lerDias = (v: unknown, k: string) => {
    if (vazio(v)) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 365) { erros[k] = 'De 0 a 365 dias.'; return null; }
    return n;
  };
  const abrirDias = lerDias(corpo?.abrir_dias, 'abrir_dias');
  const fecharDias = lerDias(corpo?.fechar_dias, 'fechar_dias');
  if ((abrirDias === null) !== (fecharDias === null) && !erros.abrir_dias && !erros.fechar_dias)
    erros[abrirDias === null ? 'abrir_dias' : 'fechar_dias'] = 'Informe os dois prazos.';

  const diaMes = (v: unknown) => {
    const m = /^(\d{2})\/(\d{2})$/.exec(String(v ?? '').trim());
    if (!m) return null;
    const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(m[2]) - 1];
    return max && Number(m[1]) >= 1 && Number(m[1]) <= max ? `${m[1]}/${m[2]}` : null;
  };
  const numeros = new Set<string>();
  const portariasEntrada: Array<Record<string, unknown>> = Array.isArray(corpo?.portarias) ? corpo.portarias : [];
  const portarias: Portaria[] = portariasEntrada.map((e, n) => {
    const numero = String(e?.numero ?? '').trim();
    if (!/^\d{1,4}$/.test(numero)) erros[`portarias.${n}.numero`] = 'Informe o número.';
    else if (numeros.has(numero)) erros[`portarias.${n}.numero`] = 'Portaria repetida.';
    numeros.add(numero);
    if (e?.agua !== 'doce' && e?.agua !== 'salgada') erros[`portarias.${n}.agua`] = 'Escolha a água.';
    const inicio = diaMes(e?.inicio);
    const fim = diaMes(e?.fim);
    if (!inicio) erros[`portarias.${n}.inicio`] = 'Use DD/MM.';
    if (!fim) erros[`portarias.${n}.fim`] = 'Use DD/MM.';
    else if (inicio && inicio === fim) erros[`portarias.${n}.fim`] = 'O fim precisa ser outro dia.';
    const anterior = DEFESO.portarias.find((p) => p.id === e?.id);
    const p: Portaria = {
      id: anterior?.id ?? numero, numero, agua: e?.agua === 'salgada' ? 'salgada' : 'doce', inicio, fim, ativa: e?.ativa !== false, periodos: [], parcelas: null,
    };
    const parcelas = Number(e?.parcelas);
    if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 12) erros[`portarias.${n}.parcelas`] = 'De 1 a 12.';
    else p.parcelas = parcelas;
    const periodos = [...new Set((Array.isArray(e?.periodos) ? e.periodos : []).map((x: unknown) => String(x).trim()))].sort() as string[];
    const bienio = portariaBienio(p);
    const valido = (v: string) => {
      const m = /^(20\d{2})(?:-(20\d{2}))?$/.exec(v);
      if (!m) return false;
      return bienio ? !!m[2] && Number(m[2]) === Number(m[1]) + 1 : !m[2];
    };
    if (inicio && fim && periodos.some((x) => !valido(x))) erros[`portarias.${n}.periodos`] = bienio ? 'Use biênios: 2028-2029.' : 'Use anos: 2028.';
    p.periodos = periodos;
    return p;
  });
  for (const p of DEFESO.portarias) {
    if (!portarias.some((x) => x.id === p.id) && SERVICOS_DEF.some((s) => s.portaria === p.id))
      erros.portarias = `A portaria ${p.numero} tem clientes: desative em vez de remover.`;
  }
  if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);

  const eraAutomatico = DEFESO.abrirDias !== null && DEFESO.fecharDias !== null;
  DEFESO.ciclos = ciclos;
  DEFESO.portarias = portarias;
  // no automático a tela devolve os calculados: o manual guardado não muda
  if (!(abrirDias !== null && eraAutomatico)) {
    DEFESO.cicloEntrada = cicloEntrada;
    DEFESO.cicloAtual = cicloAtual;
  }
  DEFESO.abrirDias = abrirDias;
  DEFESO.fecharDias = fecharDias;
  return { ok: true };
}

export const rotasDefeso = [
  rota('GET', '/defeso/configuracao', () => configuracaoDefesoApi()),
  rota('PUT', '/defeso/configuracao', ({ corpo }) => salvarConfiguracaoDefeso(corpo)),

  // clientes do ciclo: quem está num setor fica na aba "A tratar"
  rota('GET', '/defeso/servicos', ({ query }) => {
    const ciclo = exigirCiclo(query);
    const busca = query.get('busca');
    const regiaoId = query.get('regiao_id');
    const tipo = query.get('tipo');
    const pendencia = query.get('pendencia');
    const base = SERVICOS_DEF.filter((s) => {
      if (s.ciclo !== ciclo || s.setor) return false;
      if (!buscaCasa(busca, s.cliente.nome, s.cliente.cpf, s.protocolo)) return false;
      if (regiaoId && s.cliente.regiao_id !== regiaoId) return false;
      if ((tipo === 'metade' || tipo === 'manutencao') && s.tipo_cliente !== tipo) return false;
      if (pendencia === 'reap' && !(s.situacao === 'em_preparacao' && !s.reap)) return false;
      if (pendencia === 'gps' && !(s.situacao === 'em_preparacao' && !s.gps)) return false;
      if (query.get('saldo') === '1' && !(s.saldo > 0)) return false;
      if (query.get('vencidos') === '1' && !notificacaoVencida(s)) return false;
      return true;
    });
    const contagem: Record<string, number> = {};
    for (const s of base) contagem[s.situacao] = (contagem[s.situacao] ?? 0) + 1;
    const avisos = {
      notificados: base.filter((s) => s.situacao === 'notificado').length,
      vencidos: base.filter(notificacaoVencida).length,
      devem: base.filter((s) => s.saldo > 0).length,
      saldo: centavos(base.reduce((a, s) => a + s.saldo, 0)),
    };
    const situacao = query.get('situacao');
    const lista = (situacao && situacao in TOM_DEF ? base.filter((s) => s.situacao === situacao) : base)
      .sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome));
    const p = paginar(lista, query);
    return { servicos: p.itens.map(linhaServico), total: p.total, pagina: p.pagina, por_pagina: p.por_pagina, contagem, avisos };
  }),

  // aba "A tratar"
  rota('GET', '/defeso/tratamento', ({ query }) => {
    const ciclo = exigirCiclo(query);
    const busca = query.get('busca');
    const regiaoId = query.get('regiao');
    const rgp = query.get('rgp') ?? '';
    const base = SERVICOS_DEF.filter((s) => {
      if (s.ciclo !== ciclo || !s.setor) return false;
      if (!buscaCasa(busca, s.cliente.nome, s.cliente.cpf)) return false;
      if (regiaoId && s.cliente.regiao_id !== regiaoId) return false;
      if (['rascunho', 'aguardando_analise', 'sem_registro', 'suspenso', 'cancelado'].includes(rgp) && s.rgp_situacao !== rgp) return false;
      return true;
    });
    const contagem = {
      sucesso_cliente: base.filter((s) => s.setor === 'Sucesso do Cliente').length,
      judicial: base.filter((s) => s.setor === 'Judicial').length,
    };
    const setor = SETOR_DO_CODIGO[query.get('setor') ?? ''];
    const lista = (setor ? base.filter((s) => s.setor === setor) : base)
      .sort((a, b) => a.setor_em!.localeCompare(b.setor_em!) || a.cliente.nome.localeCompare(b.cliente.nome));
    const p = paginar(lista, query);
    return {
      total: p.total, pagina: p.pagina, por_pagina: p.por_pagina, contagem,
      itens: p.itens.map((s) => ({
        servico_id: s.id, cliente_id: s.cliente.id, nome: s.cliente.nome, cpf: s.cliente.cpf,
        regiao: { id: s.cliente.regiao_id, nome: regiaoNome(s.cliente.regiao_id) }, localidade: localidadeNome(s.cliente.localidade_id) || null,
        ciclo: s.ciclo, rgp: { situacao: s.rgp_situacao, tipo: s.rgp_tipo, data: s.rgp_data },
        setor: CODIGO_SETOR[s.setor!], desde: s.setor_em, dias: Math.max(0, diasEntre(s.setor_em!.slice(0, 10), hoje())),
      })),
    };
  }),

  // grava o RGP; a situação decide o setor (ativo = volta para o ciclo)
  rota('PATCH', '/defeso/servicos/:id/rgp', ({ params, corpo }) => {
    const s = servicoDef(params.id);
    const erros: Record<string, string> = {};
    const situacao = String(corpo?.situacao ?? '') as SituacaoRgp;
    if (!(situacao in SETOR_DO_RGP)) erros.situacao = 'Escolha a situação do RGP.';
    const pede = situacao !== 'sem_registro';
    const tipo = pede ? (['recadastramento', 'protocolo', 'inicial'].includes(corpo?.tipo) ? String(corpo.tipo) : null) : null;
    const data = pede ? dataValida(corpo?.data) : null;
    if (pede && !tipo) erros.tipo = 'Escolha o tipo.';
    if (pede && !data) erros.data = 'Informe a data de 1º registro.';
    const numero = corpo && 'numero' in corpo ? texto(corpo.numero, 30) : s.rgp_numero;
    const observacao = corpo && 'observacao' in corpo ? texto(corpo.observacao, 500) : s.tratamento_obs;
    if (corpo?.observacao && String(corpo.observacao).trim().length > 500) erros.observacao = 'Use até 500 caracteres.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);

    const antes: Record<string, unknown> = { situacao: s.rgp_situacao, tipo: s.rgp_tipo, data: s.rgp_data, numero: s.rgp_numero, observacao: s.tratamento_obs };
    const para: Record<string, unknown> = { situacao, tipo, data, numero, observacao };
    const diff: Record<string, unknown> = {};
    for (const k of Object.keys(para)) if ((antes[k] ?? null) !== (para[k] ?? null)) diff[k] = { de: antes[k] ?? null, para: para[k] ?? null };
    Object.assign(s, { rgp_situacao: situacao, rgp_tipo: tipo, rgp_data: data, rgp_numero: numero, tratamento_obs: observacao });
    if (Object.keys(diff).length) auditar(s, 'editar_rgp', diff);
    const setor = SETOR_DO_RGP[situacao];
    if (setor !== s.setor) {
      auditar(s, 'encaminhar', { setor: { de: s.setor, para: setor } });
      s.setor = setor;
      s.setor_em = setor ? new Date().toISOString() : null;
    }
    return { setor: setor ? CODIGO_SETOR[setor] : null };
  }),

  // o requerimento: dados do ciclo, etapa, histórico e cobrança
  rota('GET', '/defeso/servicos/:id', ({ params }) => {
    const s = servicoDef(params.id);
    const c = s.cliente;
    const e = estadoCiclos();
    return {
      servico: {
        id: s.id, cliente_id: c.id, nome: c.nome, cpf: c.cpf, regiao_id: c.regiao_id, regiao_codigo: regiaoCodigo(c.regiao_id),
        regiao_nome: regiaoNome(c.regiao_id), localidade_nome: localidadeNome(c.localidade_id),
        situacao: s.situacao, tom: TOM_DEF[s.situacao], setor: s.setor, saldo: s.saldo, deve: s.saldo > 0, aberto_em: s.aberto_em,
        ciclo: s.ciclo, tipo_cliente: s.tipo_cliente, portaria: s.portaria, primeiro_recebimento: s.primeiro_recebimento,
        rgp_situacao: s.rgp_situacao, rgp_tipo: s.rgp_tipo, rgp_data: s.rgp_data, rgp_numero: s.rgp_numero, tratamento_obs: s.tratamento_obs,
        setor_em: s.setor_em, reap: s.reap, gps: s.gps, requerimento_em: s.requerimento_em, protocolo: s.protocolo,
        notificado_em: s.notificado_em, prazo_notificacao: prazoNotificacao(s), exigencia: s.exigencia, deferido_em: s.deferido_em, motivo: s.motivo,
        etapa_travada: etapaTravada(s.ciclo),
        recurso_id: null,
        ciclo_fechado: e.janelas[s.ciclo]?.situacao === 'fechado',
        tratamento: s.setor ? { setor: CODIGO_SETOR[s.setor], desde: s.setor_em, observacao: s.tratamento_obs } : null,
        pode_editar: true,
        pode_receber: true,
        pode_baixar: true,
      },
      historico: s.historico,
      cobranca: cobrancaDoServico(s),
    };
  }),

  // muda a etapa: cada situação pede os seus dados
  rota('PATCH', '/defeso/servicos/:id', ({ params, corpo }) => {
    const s = servicoDef(params.id);
    const situacao = String(corpo?.situacao ?? s.situacao) as SituacaoDef;
    const erros: Record<string, string> = {};
    if (!(situacao in TOM_DEF)) erros.situacao = 'Escolha a situação.';
    else if (situacao !== s.situacao && etapaTravada(s.ciclo)) erros.situacao = `O ciclo ${rotuloCiclo(s.ciclo)} ainda não está em andamento.`;
    const data = (v: unknown) => (vazio(v) ? null : dataValida(v));
    const tem = (k: string) => corpo && k in corpo;
    const d = {
      reap: tem('reap') ? corpo.reap === true : s.reap,
      gps: tem('gps') ? corpo.gps === true : s.gps,
      requerimento_em: tem('requerimento_em') ? data(corpo.requerimento_em) : s.requerimento_em,
      protocolo: tem('protocolo') ? texto(corpo.protocolo, 60) : s.protocolo,
      notificado_em: tem('notificado_em') ? data(corpo.notificado_em) : s.notificado_em,
      exigencia: tem('exigencia') ? texto(corpo.exigencia, 500) : s.exigencia,
      deferido_em: tem('deferido_em') ? data(corpo.deferido_em) : s.deferido_em,
      motivo: tem('motivo') ? texto(corpo.motivo, 500) : s.motivo,
    };
    for (const k of ['requerimento_em', 'notificado_em', 'deferido_em'] as const) if (tem(k) && corpo[k] && !d[k]) erros[k] = 'Data inválida.';
    // a entrada no ciclo se corrige até o requerimento sair (como o servidor)
    const valorOu = (k: 'ciclo' | 'tipo_cliente' | 'portaria' | 'primeiro_recebimento') => (tem(k) ? (corpo[k] ? String(corpo[k]) : null) : (s[k] ?? null));
    const e = { ciclo: valorOu('ciclo'), tipo_cliente: valorOu('tipo_cliente'), portaria: valorOu('portaria'), primeiro_recebimento: valorOu('primeiro_recebimento') };
    const entradaMudou = (Object.keys(e) as Array<keyof typeof e>).some((k) => e[k] !== (s[k] ?? null));
    if (entradaMudou) {
      if (![s.situacao, situacao].every((x) => x === 'em_preparacao' || x === 'preparado')) erros.portaria = 'A entrada no ciclo só muda antes do requerimento.';
      if (!DEFESO.ciclos.some((c) => c.id === e.ciclo)) erros.ciclo = 'Escolha o ciclo.';
      if (!['metade', 'manutencao'].includes(String(e.tipo_cliente))) erros.tipo_cliente = 'Escolha a classificação.';
      const port = DEFESO.portarias.find((x) => x.id === e.portaria && x.ativa && x.inicio && x.fim);
      if (!port) erros.portaria ??= 'Escolha a portaria.';
      else if (!port.periodos.includes(String(e.primeiro_recebimento))) erros.primeiro_recebimento = 'Escolha o período do primeiro recebimento.';
    }
    if (['preparado', 'em_analise', 'notificado', 'deferido', 'indeferido'].includes(situacao)) {
      if (!d.reap) erros.reap = 'Falta o REAP.';
      if (!d.gps) erros.gps = 'Faltam as GPS.';
    }
    if (['em_analise', 'notificado', 'deferido', 'indeferido'].includes(situacao)) {
      if (!d.requerimento_em && !erros.requerimento_em) erros.requerimento_em = 'Informe a data do requerimento.';
      if (!d.protocolo) erros.protocolo = 'Informe o protocolo.';
    }
    if (situacao === 'notificado') {
      if (!d.notificado_em && !erros.notificado_em) erros.notificado_em = 'Informe a data da notificação.';
      if (!d.exigencia) erros.exigencia = 'Informe a exigência.';
    }
    if (situacao === 'deferido' && !d.deferido_em && !erros.deferido_em) erros.deferido_em = 'Informe a data do deferimento.';
    if (situacao === 'indeferido' && (!d.motivo || d.motivo.length < 3)) erros.motivo = 'Informe o motivo.';
    if (situacao === 'deferido' && !Object.keys(erros).length && !s.parcelas.length) {
      const portaria = DEFESO.portarias.find((p) => p.id === s.portaria);
      if (!portaria) erros.situacao = 'Escolha a portaria do cliente antes de deferir.';
      else if (!portaria.parcelas) erros.situacao = `Informe as parcelas da portaria ${portaria.numero} na configuração.`;
      else {
        const h = DEFESO.ciclos.find((c) => c.id === s.ciclo)?.honorarios ?? { metade: null, manutencao: null, metade_cobranca: 'dividir', manutencao_cobranca: 'primeira' };
        s.parcelas = valoresDasParcelas(portaria.parcelas, s.tipo_cliente, h).map((v, i) => ({ numero: i + 1, valor: v, recebido_em: null }));
      }
    }
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);

    const antes: Record<string, unknown> = { situacao: s.situacao, reap: s.reap, gps: s.gps, requerimento_em: s.requerimento_em, protocolo: s.protocolo,
      notificado_em: s.notificado_em, exigencia: s.exigencia, deferido_em: s.deferido_em, motivo: s.motivo,
      ciclo: s.ciclo, tipo_cliente: s.tipo_cliente, portaria: s.portaria, primeiro_recebimento: s.primeiro_recebimento };
    const para: Record<string, unknown> = { situacao, ...d, ...e };
    const diff: Record<string, unknown> = {};
    for (const k of Object.keys(para)) if ((antes[k] ?? null) !== (para[k] ?? null)) diff[k] = { de: antes[k] ?? null, para: para[k] ?? null };
    Object.assign(s, d, { situacao }, entradaMudou ? e : {});
    if (Object.keys(diff).length) auditar(s, 'editar_requerimento', diff);
    return { ok: true };
  }),

  // a parcela: dia em que o cliente recebeu e o valor
  rota('PATCH', '/defeso/servicos/:id/parcelas/:numero', ({ params, corpo }) => {
    const s = servicoDef(params.id);
    const p = s.parcelas.find((x) => x.numero === Number(params.numero));
    if (!p) falhar(404, 'nao_encontrado', 'Parcela não encontrada.');
    const erros: Record<string, string> = {};
    let recebido = p.recebido_em;
    if (corpo && 'recebido_em' in corpo) {
      recebido = vazio(corpo.recebido_em) ? null : dataValida(corpo.recebido_em);
      if (corpo.recebido_em && !recebido) erros.recebido_em = 'Data inválida.';
    }
    let valor = p.valor;
    if (corpo && 'valor' in corpo) {
      valor = vazio(corpo.valor) ? null : Math.round(Number(corpo.valor) * 100) / 100;
      if (valor !== null && (!Number.isFinite(valor) || valor < 0 || valor > 100000)) erros.valor = 'Valor inválido.';
    }
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const diff: Record<string, unknown> = {};
    if (recebido !== p.recebido_em) diff.recebido_em = { de: p.recebido_em, para: recebido };
    if (valor !== p.valor) diff.valor = { de: p.valor, para: valor };
    p.recebido_em = recebido;
    p.valor = valor;
    if (Object.keys(diff).length) auditar(s, 'editar_parcela', { parcela: p.numero, ...diff });
    return { ok: true };
  }),

  rota('POST', '/defeso/servicos/:id/pagamentos', ({ params, corpo }) => {
    const s = servicoDef(params.id);
    const erros: Record<string, string> = {};
    const parcela = Number(corpo?.parcela);
    if (!s.parcelas.some((p) => p.numero === parcela)) erros.parcela = 'Escolha a parcela.';
    const valor = Math.round(Number(corpo?.valor) * 100) / 100;
    if (!Number.isFinite(valor) || valor <= 0 || valor > 100000) erros.valor = 'Informe o valor.';
    const pagoEm = dataValida(corpo?.pago_em);
    if (!pagoEm) erros.pago_em = 'Informe a data.';
    const forma = String(corpo?.forma ?? '');
    if (!['dinheiro', 'pix', 'boleto'].includes(forma)) erros.forma = 'Escolha a forma.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const g: Pagamento = {
      id: `pag-${s.id}-${Date.now().toString(36)}`, parcela, valor, pago_em: pagoEm!, forma: forma as Pagamento['forma'],
      criado_em: new Date().toISOString(), registrado_por: EU,
    };
    s.pagamentos.push(g);
    auditar(s, 'registrar_pagamento', { parcela, valor, pago_em: pagoEm, forma });
    return new RespostaDemo(201, { id: g.id });
  }),

  rota('DELETE', '/defeso/servicos/:id/pagamentos/:pagamentoId', ({ params }) => {
    const s = servicoDef(params.id);
    const i = s.pagamentos.findIndex((g) => g.id === params.pagamentoId);
    if (i < 0) falhar(404, 'nao_encontrado', 'Pagamento não encontrado.');
    const [g] = s.pagamentos.splice(i, 1);
    auditar(s, 'excluir_pagamento', { parcela: g.parcela, valor: g.valor, pago_em: g.pago_em, forma: g.forma });
    return { ok: true };
  }),
];

/* ---------------------------------------------------------------------------------------------- */
/* Previdenciário                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

type SituacaoPrev = 'em_preparacao' | 'em_analise' | 'exigencia' | 'pendente_cliente' | 'em_recurso' | 'concedido' | 'indeferido';
const TOM_PREV: Record<SituacaoPrev, string> = {
  em_preparacao: 'neutro', em_analise: 'info', exigencia: 'alerta', pendente_cliente: 'alerta', em_recurso: 'info', concedido: 'sucesso', indeferido: 'perigo',
};
const PRAZO_REQUERIMENTO_H = 24;

interface ServicoPrev {
  id: string;
  cliente: ClienteBase;
  situacao: SituacaoPrev;
  aberto_em: string;
  beneficio: string;
  categoria: string;
  provas: string[];
  requerimento_em: string | null;
  protocolo: string | null;
  exigencia: string | null;
  concedido_em: string | null;
  motivo: string | null;
  historico: Evento[];
}

interface SpecPrev {
  c: number;
  sit: SituacaoPrev;
  ben: string;
  cat: string;
  provas: string[];
  /** horas desde a aprovação na validação */
  horas: number;
}

const SPECS_PREV: SpecPrev[] = [
  { c: 40, sit: 'em_preparacao', ben: 'salario_maternidade', cat: 'segurado_especial', provas: ['Certidão de nascimento', 'Carteira de pescador'], horas: 5 },
  { c: 41, sit: 'em_preparacao', ben: 'aposentadoria_idade_rural', cat: 'segurado_especial', provas: ['Carteira de pescador', 'Declaração da colônia'], horas: 30 },
  { c: 42, sit: 'em_preparacao', ben: 'bpc_loas', cat: 'urbano', provas: ['CadÚnico', 'Laudo médico'], horas: 80 },
  { c: 43, sit: 'em_analise', ben: 'aposentadoria_idade_rural', cat: 'rural', provas: ['Declaração da colônia', 'Notas de venda do pescado'], horas: 24 * 40 },
  { c: 44, sit: 'em_analise', ben: 'salario_maternidade', cat: 'segurado_especial', provas: ['Certidão de nascimento'], horas: 24 * 12 },
  { c: 45, sit: 'exigencia', ben: 'auxilio_doenca', cat: 'segurado_especial', provas: ['Laudo médico', 'Carteira de pescador'], horas: 24 * 55 },
  { c: 46, sit: 'exigencia', ben: 'pensao_morte', cat: 'urbano', provas: [], horas: 24 * 70 },
  { c: 47, sit: 'pendente_cliente', ben: 'aposentadoria_idade_rural', cat: 'segurado_especial', provas: ['Carteira de pescador', 'Notas de venda do pescado', 'Declaração da colônia'], horas: 24 * 90 },
  { c: 48, sit: 'em_recurso', ben: 'bpc_loas', cat: 'urbano', provas: ['CadÚnico', 'Laudo médico'], horas: 24 * 160 },
  { c: 49, sit: 'concedido', ben: 'salario_maternidade', cat: 'segurado_especial', provas: ['Certidão de nascimento', 'Carteira de pescador'], horas: 24 * 75 },
  { c: 50, sit: 'concedido', ben: 'aposentadoria_idade_rural', cat: 'rural', provas: ['Declaração da colônia', 'Contrato de comodato'], horas: 24 * 200 },
  { c: 51, sit: 'indeferido', ben: 'auxilio_doenca', cat: 'urbano', provas: ['Laudo médico'], horas: 24 * 120 },
  { c: 52, sit: 'em_analise', ben: 'auxilio_reclusao', cat: 'contribuinte_individual', provas: [], horas: 24 * 25 },
];

const EXIGENCIAS_PREV = [
  'Apresentar laudo médico atualizado com CID e assinatura do especialista.',
  'Juntar certidão de óbito e comprovante de dependência econômica.',
  'Assinar a autodeclaração do segurado especial e reconhecer firma.',
];

function horaBrasilia(iso: string) {
  const d = new Date(Date.parse(iso) - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}

function montarPrev(sp: SpecPrev, n: number): ServicoPrev {
  const aberto = new Date(Date.now() - sp.horas * 3600_000);
  aberto.setMinutes((n * 17) % 60, 0, 0);
  const abertoEm = aberto.toISOString();
  const temReq = sp.sit !== 'em_preparacao';
  const reqIso = new Date(aberto.getTime() + (18 + (n % 5)) * 3600_000).toISOString();
  const pedeExig = sp.sit === 'exigencia' || sp.sit === 'pendente_cliente';
  const s: ServicoPrev = {
    id: `prev-${String(sp.c).padStart(3, '0')}`,
    cliente: CLIENTES[sp.c],
    situacao: sp.sit,
    aberto_em: abertoEm,
    beneficio: sp.ben,
    categoria: sp.cat,
    provas: sp.provas,
    requerimento_em: temReq ? horaBrasilia(reqIso) : null,
    protocolo: temReq ? String(2_000_000_000 + ((sp.c + 3) * 9_871_213) % 900_000_000) : null,
    exigencia: pedeExig ? EXIGENCIAS_PREV[n % EXIGENCIAS_PREV.length] : null,
    concedido_em: sp.sit === 'concedido' ? dia(Math.round(sp.horas / 24) - 40) : null,
    motivo: sp.sit === 'indeferido' ? 'Perícia médica não constatou incapacidade para o trabalho.' : sp.sit === 'em_recurso' ? 'Renda per capita acima do limite.' : null,
    historico: [],
  };
  const ev: Evento[] = [novoEvento('abrir', null, abertoEm, autorDe(n))];
  if (temReq)
    ev.push(novoEvento('editar_beneficio', {
      situacao: { de: 'em_preparacao', para: 'em_analise' }, requerimento_em: { de: null, para: s.requerimento_em }, protocolo: { de: null, para: s.protocolo },
    }, reqIso, autorDe(n + 1)));
  const depois = new Date(aberto.getTime() + (sp.horas * 3600_000) / 2).toISOString();
  if (pedeExig)
    ev.push(novoEvento('editar_beneficio', { situacao: { de: 'em_analise', para: sp.sit }, exigencia: { de: null, para: s.exigencia } }, depois, autorDe(n + 2)));
  if (sp.sit === 'em_recurso') {
    ev.push(novoEvento('editar_beneficio', { situacao: { de: 'em_analise', para: 'indeferido' }, motivo: { de: null, para: s.motivo } }, depois, autorDe(n + 2)));
    ev.push(novoEvento('editar_beneficio', { situacao: { de: 'indeferido', para: 'em_recurso' } }, momento(10), autorDe(n + 3)));
  }
  if (sp.sit === 'concedido')
    ev.push(novoEvento('editar_beneficio', { situacao: { de: 'em_analise', para: 'concedido' }, concedido_em: { de: null, para: s.concedido_em } }, `${s.concedido_em}T14:00:00.000Z`, autorDe(n + 2)));
  if (sp.sit === 'indeferido')
    ev.push(novoEvento('editar_beneficio', { situacao: { de: 'em_analise', para: 'indeferido' }, motivo: { de: null, para: s.motivo } }, depois, autorDe(n + 2)));
  s.historico = ev.sort((a, b) => b.em.localeCompare(a.em));
  return s;
}

const SERVICOS_PREV: ServicoPrev[] = SPECS_PREV.map(montarPrev);

const prazoPrev = (s: ServicoPrev) => new Date(Date.parse(s.aberto_em) + PRAZO_REQUERIMENTO_H * 3600_000).toISOString();
const vencidoPrev = (s: ServicoPrev) => s.situacao === 'em_preparacao' && Date.parse(prazoPrev(s)) < Date.now();
const rotuloOpcao = (lista: OpcaoPrev[], id: string) => lista.find((x) => x.id === id)?.rotulo ?? id;

function linhaPrev(s: ServicoPrev) {
  const c = s.cliente;
  return {
    id: s.id, cliente_id: c.id, nome: c.nome, cpf: c.cpf, regiao_id: c.regiao_id, regiao_codigo: regiaoCodigo(c.regiao_id),
    regiao_nome: regiaoNome(c.regiao_id), localidade_nome: localidadeNome(c.localidade_id),
    situacao: s.situacao, tom: TOM_PREV[s.situacao], titulo: rotuloOpcao(PREVIDENCIARIO.beneficios, s.beneficio), aberto_em: s.aberto_em,
    prazo_requerimento: prazoPrev(s), vencido: vencidoPrev(s), beneficio: s.beneficio, categoria: s.categoria, provas: [...s.provas],
    requerimento_em: s.requerimento_em, protocolo: s.protocolo, exigencia: s.exigencia, concedido_em: s.concedido_em, motivo: s.motivo,
  };
}

function servicoPrev(id: string) {
  const s = SERVICOS_PREV.find((x) => x.id === id);
  if (!s) falhar(404, 'nao_encontrado', 'Benefício não encontrado.');
  return s;
}

function configuracaoPrevApi() {
  const usados = {
    beneficios: SERVICOS_PREV.map((s) => s.beneficio),
    categorias: SERVICOS_PREV.map((s) => s.categoria),
    provas: SERVICOS_PREV.flatMap((s) => s.provas).map(chave),
  };
  const lista = (k: 'beneficios' | 'categorias' | 'provas') =>
    PREVIDENCIARIO[k].map((x) => ({
      id: x.id, rotulo: x.rotulo, ativo: x.ativo !== false, em_uso: k === 'provas' ? usados.provas.includes(chave(x.rotulo)) : usados[k].includes(x.id),
    }));
  return { beneficios: lista('beneficios'), categorias: lista('categorias'), provas: lista('provas') };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function salvarConfiguracaoPrev(corpo: any) {
  const atual = configuracaoPrevApi();
  const erros: Record<string, string> = {};
  const novo: Partial<PrevCfg> = {};
  for (const k of ['beneficios', 'categorias', 'provas'] as const) {
    const entrada: Array<Record<string, unknown>> | null = Array.isArray(corpo?.[k]) ? corpo[k] : null;
    if (!entrada) { erros[k] = 'Lista inválida.'; continue; }
    const antes = PREVIDENCIARIO[k];
    const lista: OpcaoPrev[] = [];
    entrada.forEach((x, i) => {
      const rotulo = String(x?.rotulo ?? '').trim().replace(/\s+/g, ' ');
      if (rotulo.length < 2 || rotulo.length > 80) { erros[`${k}.${i}.rotulo`] = 'De 2 a 80 caracteres.'; return; }
      if (lista.some((y) => chave(y.rotulo) === chave(rotulo))) { erros[`${k}.${i}.rotulo`] = 'Repetido.'; return; }
      const velho = antes.find((y) => y.id === x?.id);
      let id = velho?.id ?? (chave(rotulo).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'item');
      if (!velho) { const base = id; let n = 2; while ([...antes, ...lista].some((y) => y.id === id)) id = `${base}_${n++}`; }
      const emUso = atual[k].find((y) => y.id === velho?.id)?.em_uso;
      if (k === 'provas' && velho && emUso && chave(velho.rotulo) !== chave(rotulo)) erros[`${k}.${i}.rotulo`] = 'Prova em uso: não muda de nome.';
      lista.push({ id, rotulo, ativo: x?.ativo !== false });
    });
    for (const v of atual[k]) if (v.em_uso && !lista.some((y) => y.id === v.id)) erros[k] = `"${v.rotulo}" está em uso: desative em vez de remover.`;
    if (k !== 'provas' && !lista.some((y) => y.ativo)) erros[k] = 'Deixe pelo menos um ativo.';
    novo[k] = lista;
  }
  if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
  Object.assign(PREVIDENCIARIO, novo);
  return configuracaoPrevApi();
}

export const rotasPrevidenciario = [
  rota('GET', '/previdenciario/configuracao', () => configuracaoPrevApi()),
  rota('PUT', '/previdenciario/configuracao', ({ corpo }) => salvarConfiguracaoPrev(corpo)),

  rota('GET', '/previdenciario/servicos', ({ query }) => {
    const busca = query.get('busca');
    const regiaoId = query.get('regiao_id');
    const beneficio = query.get('beneficio');
    const categoria = query.get('categoria');
    const base = SERVICOS_PREV.filter((s) => {
      if (!buscaCasa(busca, s.cliente.nome, s.cliente.cpf, s.protocolo)) return false;
      if (regiaoId && s.cliente.regiao_id !== regiaoId) return false;
      if (beneficio && s.beneficio !== beneficio) return false;
      if (categoria && s.categoria !== categoria) return false;
      if (query.get('vencidos') === '1' && !vencidoPrev(s)) return false;
      return true;
    });
    const contagem: Record<string, number> = {};
    for (const s of base) contagem[s.situacao] = (contagem[s.situacao] ?? 0) + 1;
    const avisos = {
      vencidos: base.filter(vencidoPrev).length,
      exigencias: base.filter((s) => s.situacao === 'exigencia' || s.situacao === 'pendente_cliente').length,
    };
    const situacao = query.get('situacao');
    const lista = (situacao && situacao in TOM_PREV ? base.filter((s) => s.situacao === situacao) : base)
      .sort((a, b) => Number(vencidoPrev(b)) - Number(vencidoPrev(a)) || a.aberto_em.localeCompare(b.aberto_em));
    const p = paginar(lista, query);
    return { servicos: p.itens.map(linhaPrev), total: p.total, pagina: p.pagina, por_pagina: p.por_pagina, contagem, avisos };
  }),

  rota('GET', '/previdenciario/servicos/:id', ({ params }) => {
    const s = servicoPrev(params.id);
    return { servico: { ...linhaPrev(s), recurso_id: null, pode_editar: true, etapa_travada: false }, historico: s.historico };
  }),

  rota('PATCH', '/previdenciario/servicos/:id', ({ params, corpo }) => {
    const s = servicoPrev(params.id);
    const situacao = String(corpo?.situacao ?? s.situacao) as SituacaoPrev;
    const erros: Record<string, string> = {};
    if (!(situacao in TOM_PREV)) erros.situacao = 'Escolha a situação.';
    const tem = (k: string) => corpo && k in corpo;
    let requerimentoEm = s.requerimento_em;
    if (tem('requerimento_em')) {
      const m = String(corpo.requerimento_em ?? '').match(/^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/);
      requerimentoEm = vazio(corpo.requerimento_em) ? null : m && dataValida(m[1]) ? `${m[1]}T${m[2]}:${m[3]}` : null;
      if (!vazio(corpo.requerimento_em) && !requerimentoEm) erros.requerimento_em = 'Data inválida.';
    }
    const d = {
      protocolo: tem('protocolo') ? texto(corpo.protocolo, 60) : s.protocolo,
      exigencia: tem('exigencia') ? texto(corpo.exigencia, 500) : s.exigencia,
      concedido_em: tem('concedido_em') ? (vazio(corpo.concedido_em) ? null : dataValida(corpo.concedido_em)) : s.concedido_em,
      motivo: tem('motivo') ? texto(corpo.motivo, 500) : s.motivo,
    };
    if (tem('concedido_em') && !vazio(corpo.concedido_em) && !d.concedido_em) erros.concedido_em = 'Data inválida.';
    if (situacao !== 'em_preparacao') {
      if (!requerimentoEm && !erros.requerimento_em) erros.requerimento_em = 'Informe a data e a hora do requerimento.';
      if (!d.protocolo) erros.protocolo = 'Informe o protocolo.';
    }
    if ((situacao === 'exigencia' || situacao === 'pendente_cliente') && !d.exigencia) erros.exigencia = 'Informe o que falta.';
    if (situacao === 'concedido' && !d.concedido_em && !erros.concedido_em) erros.concedido_em = 'Informe a data da concessão.';
    if (situacao === 'indeferido' && (!d.motivo || d.motivo.length < 3)) erros.motivo = 'Informe o motivo.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);

    const antes: Record<string, unknown> = { situacao: s.situacao, requerimento_em: s.requerimento_em, protocolo: s.protocolo, exigencia: s.exigencia,
      concedido_em: s.concedido_em, motivo: s.motivo };
    const para: Record<string, unknown> = { situacao, requerimento_em: requerimentoEm, ...d };
    const diff: Record<string, unknown> = {};
    for (const k of Object.keys(para)) if ((antes[k] ?? null) !== (para[k] ?? null)) diff[k] = { de: antes[k] ?? null, para: para[k] ?? null };
    Object.assign(s, d, { situacao, requerimento_em: requerimentoEm });
    if (Object.keys(diff).length) s.historico.unshift(novoEvento('editar_beneficio', diff, new Date().toISOString(), EU));
    return { ok: true };
  }),
];

/* ---------------------------------------------------------------------------------------------- */
/* Cobrança: a fila do Financeiro e a regra de atraso                                             */
/* ---------------------------------------------------------------------------------------------- */

export const rotasCobranca = [
  rota('GET', '/cobranca/defeso', ({ query }) => {
    const ciclo = exigirCiclo(query);
    const busca = query.get('busca');
    const regiaoId = query.get('regiao_id');
    const todos = SERVICOS_DEF.filter((s) => s.ciclo === ciclo && s.parcelas.length > 0)
      .filter((s) => buscaCasa(busca, s.cliente.nome, s.cliente.cpf))
      .filter((s) => !regiaoId || s.cliente.regiao_id === regiaoId)
      .sort((a, b) => a.cliente.nome.localeCompare(b.cliente.nome))
      .map((s) => {
        const contas = calcularParcelas(s.parcelas, s.pagamentos);
        const atrasadas = contas.filter((c) => c.situacao === 'atrasada');
        const aVencer = contas.filter((c) => c.situacao === 'a_vencer');
        const deve = centavos(contas.reduce((a, c) => a + (c.saldo ?? 0), 0) + s.saldo);
        const situacao = atrasadas.length ? 'atrasada' : aVencer.length ? 'a_vencer' : deve > 0 ? 'devendo'
          : contas.every((c) => c.situacao === 'paga') ? 'em_dia' : 'aguardando';
        const c = s.cliente;
        return {
          id: s.id, nome: c.nome, cpf: c.cpf, regiao_codigo: regiaoCodigo(c.regiao_id), localidade_nome: localidadeNome(c.localidade_id),
          tipo_cliente: s.tipo_cliente, parcelas: contas.length, pagas: contas.filter((x) => x.situacao === 'paga').length,
          atrasadas: atrasadas.length, maior_atraso: Math.max(0, ...atrasadas.map((x) => x.dias_atraso)), a_vencer: aVencer.length,
          sem_valor: contas.some((x) => x.valor === null),
          encargos: centavos(atrasadas.reduce((a, x) => a + (x.multa ?? 0) + (x.juros ?? 0), 0)),
          deve, situacao,
        };
      });
    const contagem: Record<string, number> = {};
    for (const t of todos) contagem[t.situacao] = (contagem[t.situacao] ?? 0) + 1;
    const indicadores = {
      atrasados: todos.filter((t) => t.atrasadas > 0).length,
      a_receber: centavos(todos.reduce((a, t) => a + t.deve, 0)),
      encargos: centavos(todos.reduce((a, t) => a + t.encargos, 0)),
      a_vencer: todos.reduce((a, t) => a + t.a_vencer, 0),
    };
    const situacao = query.get('situacao');
    const ordem: Record<string, number> = { atrasada: 0, a_vencer: 1, devendo: 2, aguardando: 3, em_dia: 4 };
    const filtrados = (situacao ? todos.filter((t) => t.situacao === situacao) : todos)
      .sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || b.maior_atraso - a.maior_atraso);
    const p = paginar(filtrados, query);
    return { clientes: p.itens, total: p.total, pagina: p.pagina, por_pagina: p.por_pagina, contagem, indicadores };
  }),

  rota('GET', '/cobranca/configuracao', () => ({ prazo_horas: COBRANCA.prazoHoras, multa: COBRANCA.multa, juros_mes: COBRANCA.jurosMes })),

  rota('PUT', '/cobranca/configuracao', ({ corpo }) => {
    const erros: Record<string, string> = {};
    const num = (v: unknown, k: string, max: number, inteiro = false) => {
      const x = Number(v);
      if (vazio(v) || !Number.isFinite(x) || x < 0 || x > max || (inteiro && !Number.isInteger(x))) { erros[k] = 'Valor inválido.'; return 0; }
      return Math.round(x * 100) / 100;
    };
    const nova: CobrancaCfg = { prazoHoras: num(corpo?.prazo_horas, 'prazo_horas', 720, true), multa: num(corpo?.multa, 'multa', 100), jurosMes: num(corpo?.juros_mes, 'juros_mes', 100) };
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    Object.assign(COBRANCA, nova);
    return { ok: true };
  }),
];
