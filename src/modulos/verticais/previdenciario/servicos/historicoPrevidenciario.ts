import type { EventoLinhaDoTempo } from '../../../../design-system';
import { detalheLiberacao, formatarDataIsoBr, tituloAcaoHistorico } from '../../../gerais/clientes/servicos/codigosClientes';
import { SITUACOES_PREV, type SituacaoPrev } from './servicoPrevidenciarioApi';

const ROTULO_CAMPO: Record<string, string> = {
  situacao: 'Situação',
  requerimento_em: 'Requerimento',
  protocolo: 'Protocolo',
  exigencia: 'Exigência',
  exigencia_em: 'Data da exigência',
  exigencia_prazo: 'Prazo da exigência',
  concedido_em: 'Concessão',
  motivo: 'Motivo',
};

const ORDEM = Object.keys(ROTULO_CAMPO);

function valorLegivel(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (campo === 'situacao')
    return SITUACOES_PREV[v as SituacaoPrev]?.rotulo ?? String(v);
  if (campo === 'requerimento_em')
    return `${formatarDataIsoBr(String(v).slice(0, 10))} ${String(v).slice(11, 16)}`;
  if (['concedido_em', 'exigencia_em', 'exigencia_prazo'].includes(campo)) return formatarDataIsoBr(String(v));
  return String(v);
}

type Mudanca = { de?: unknown; para?: unknown };

export function descreverEventoPrev(ev: {
  acao: string;
  dados: Record<string, unknown> | null;
}): Pick<EventoLinhaDoTempo, 'titulo' | 'descricao' | 'mudancas' | 'tom' | 'compacto'> {
  if (ev.acao === 'liberar_requerimento') return { titulo: tituloAcaoHistorico(ev.acao), descricao: detalheLiberacao(ev.dados), tom: 'alerta' };
  const mudancas = Object.entries(ev.dados ?? {})
    .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
    // a mesma ordem em todo evento, com a situação primeiro
    .sort(([a], [b]) => ORDEM.indexOf(a) - ORDEM.indexOf(b))
    .map(([k, bruto]) => {
      const d = bruto as Mudanca;
      const de = valorLegivel(k, d.de);
      return {
        campo: ROTULO_CAMPO[k] ?? k,
        // preenchido pela primeira vez: só o valor novo
        de: de === '—' ? undefined : de,
        para: valorLegivel(k, d.para),
        tom: k === 'situacao' ? SITUACOES_PREV[d.para as SituacaoPrev]?.tom : undefined,
      };
    });
  return {
    titulo: ev.acao === 'editar_beneficio' ? 'Benefício alterado' : tituloAcaoHistorico(ev.acao),
    mudancas,
    compacto: mudancas.length === 0,
    tom: mudancas.find((m) => m.tom)?.tom,
  };
}
