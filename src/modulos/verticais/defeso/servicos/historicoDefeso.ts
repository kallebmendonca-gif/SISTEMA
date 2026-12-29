import type { EventoLinhaDoTempo, TomSemantico } from '../../../../design-system';
import { detalheLiberacao, formatarDataIsoBr, tituloAcaoHistorico } from '../../../gerais/clientes/servicos/codigosClientes';
import type { SituacaoDefeso } from '../tipos';
import { ROTULO_TIPO_CLIENTE, SITUACOES_DEFESO, descreverEventoTratamento, rotuloCiclo } from './codigosDefeso';

type Mudanca = { de: unknown; para: unknown };

const ROTULO_CAMPO: Record<string, string> = {
  ciclo: 'Ciclo',
  tipo_cliente: 'Classificação',
  portaria: 'Portaria',
  primeiro_recebimento: '1º recebimento',
  situacao: 'Situação',
  reap: 'REAP',
  gps: 'GPS',
  requerimento_em: 'Requerimento',
  protocolo: 'Protocolo',
  notificado_em: 'Notificação',
  exigencia: 'Exigência',
  deferido_em: 'Deferimento',
  motivo: 'Motivo',
  parcelas: 'Parcelas',
};

function valorLegivel(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (campo === 'situacao')
    return SITUACOES_DEFESO[v as SituacaoDefeso]?.rotulo ?? String(v);
  if (campo === 'ciclo') return rotuloCiclo(String(v));
  if (campo === 'tipo_cliente')
    return ROTULO_TIPO_CLIENTE[v as keyof typeof ROTULO_TIPO_CLIENTE] ?? String(v);
  if (campo.endsWith('_em')) return formatarDataIsoBr(String(v));
  return String(v);
}

/** só eles mudaram: foi a entrada no ciclo, não o requerimento */
const CAMPOS_ENTRADA = ['ciclo', 'tipo_cliente', 'portaria', 'primeiro_recebimento'];

const ORDEM_MUDANCA = [
  'situacao', 'parcelas', 'requerimento_em', 'protocolo', 'notificado_em', 'exigencia', 'deferido_em', 'motivo',
  'reap', 'gps', 'ciclo', 'tipo_cliente', 'portaria', 'primeiro_recebimento',
];
const ordemCampo = (campo: string) => {
  const i = ORDEM_MUDANCA.indexOf(campo);
  return i < 0 ? ORDEM_MUDANCA.length : i;
};

function tomDaMudanca(campo: string, d: { de?: unknown; para?: unknown }): TomSemantico | undefined {
  if (campo === 'situacao') return SITUACOES_DEFESO[d.para as SituacaoDefeso]?.tom;
  if (campo === 'reap' || campo === 'gps') return d.para ? 'sucesso' : 'alerta';
  if (campo === 'parcelas' && Number(d.para) < Number(d.de)) return Number(d.para) === 0 ? 'perigo' : 'alerta';
  return undefined;
}

export function descreverEventoDefeso(ev: { acao: string; dados: Record<string, unknown> | null }): Pick<EventoLinhaDoTempo, 'titulo' | 'descricao' | 'mudancas' | 'tom' | 'compacto'> {
  if (ev.acao === 'editar_rgp' || ev.acao === 'encaminhar')
    return descreverEventoTratamento({ acao: ev.acao, dados: ev.dados as Record<string, Mudanca> | null });
  if (ev.acao === 'liberar_requerimento') return { titulo: tituloAcaoHistorico(ev.acao), descricao: detalheLiberacao(ev.dados), tom: 'alerta' };
  const titulo =
    ev.acao === 'editar_requerimento'
      ? Object.keys(ev.dados ?? {}).every((k) => CAMPOS_ENTRADA.includes(k))
        ? 'Entrada no ciclo alterada'
        : 'Requerimento alterado'
      : ev.acao === 'abrir_servico'
        ? 'Entrou no ciclo'
        : tituloAcaoHistorico(ev.acao);
  const mudancas = Object.entries(ev.dados ?? {})
    .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
    // a mesma ordem em todo evento, com a situação primeiro
    .sort(([a], [b]) => ordemCampo(a) - ordemCampo(b))
    .map(([k, bruto]) => {
      const d = bruto as Mudanca;
      const de = valorLegivel(k, d.de);
      return {
        campo: ROTULO_CAMPO[k] ?? k,
        // preenchido pela primeira vez: só o valor novo
        de: de === '—' ? undefined : de,
        para: valorLegivel(k, d.para),
        tom: tomDaMudanca(k, d),
      };
    });
  const situacao = ev.dados?.situacao as Mudanca | undefined;
  return { titulo, mudancas, compacto: mudancas.length === 0, tom: situacao ? tomDaMudanca('situacao', situacao) : undefined };
}
