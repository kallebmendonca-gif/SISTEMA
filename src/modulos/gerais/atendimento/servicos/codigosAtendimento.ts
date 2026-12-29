import { gerarCsv } from '../../../../nucleo/servicos/exportarTabela';
import type { Agendamento, FaixaHorario, PassagemRelatorio } from '../tipos';

export const PERM_EMITIR = 'atendimento:senha:emitir';
export const PERM_ATENDER = 'atendimento:fila:atender';
export const PERM_ENCAMINHAR = 'atendimento:senha:encaminhar';
export const PERM_CANCELAR = 'atendimento:senha:cancelar';
export const PERM_RELATORIO = 'atendimento:relatorio:ver';
export const PERM_CONFIGURAR = 'atendimento:config:editar';

export const PRIORIDADE_AGENDADO = 'agendado';
export const PRIORIDADE_NORMAL = 'normal';

export const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
/** a semana na tela começa na segunda */
export const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];

const RESULTADOS: Record<string, string> = {
  atendido: 'Atendido',
  encaminhado: 'Encaminhado',
  redirecionado: 'Mudou de setor',
  ausente: 'Ausente',
  cancelado: 'Cancelado',
  expirado: 'Sem encerramento',
};

export const rotuloDe = (lista: Array<{ id: string; rotulo: string }>, id: string | null) => lista.find((x) => x.id === id)?.rotulo ?? '';

/** minutos entre dois instantes (nunca negativo) */
export const minutosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));

/** 75 → "1 h 15 min" */
export function formatarMinutos(min: number | null): string {
  if (min === null) return '—';
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** cronômetro: 65 s → "01:05" */
export function formatarCronometro(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const dois = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`;
}

/** marcado para uma hora que já passou */
export const atrasado = (a: Pick<Agendamento, 'dia' | 'hora' | 'situacao'>, hoje: string, hora: string) =>
  a.situacao === 'marcado' && (a.dia < hoje || (a.dia === hoje && a.hora < hora));

export function somarDiasIso(dia: string, n: number): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
}
/** hoje em Brasília */
export const hojeIso = (agora = Date.now()) => new Date(agora - 3 * 3600e3).toISOString().slice(0, 10);

export type PeriodoRelatorio = 'hoje' | '7' | '30' | 'mes' | 'outro';
export const PERIODOS: Record<PeriodoRelatorio, string> = { hoje: 'Hoje', '7': '7 dias', '30': '30 dias', mes: 'Este mês', outro: 'Outro período' };
export function intervaloDoPeriodo(p: Exclude<PeriodoRelatorio, 'outro'>, hoje: string): { de: string; ate: string } {
  if (p === 'mes') return { de: `${hoje.slice(0, 8)}01`, ate: hoje };
  return { de: p === 'hoje' ? hoje : somarDiasIso(hoje, 1 - Number(p)), ate: hoje };
}

/** "07:30-12:00, 14:00-17:30" ↔ faixas */
export const faixasEmTexto = (f: FaixaHorario[]) => f.map((x) => `${x.de}-${x.ate}`).join(', ');
export function lerFaixas(texto: string): FaixaHorario[] {
  const hora = (h: string) => {
    const m = h.trim().match(/^(\d{1,2})(?::|H)?(\d{2})?$/i);
    return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : h.trim();
  };
  return texto
    .split(/[,;]/)
    .filter((x) => x.trim())
    .map((x) => {
      const [de = '', ate = ''] = x.split(/-|–|ÀS|AS/i);
      return { de: hora(de), ate: hora(ate) };
    });
}

/** a planilha sai sem nome nem CPF de cliente */
export function csvRelatorio(passagens: PassagemRelatorio[]): string {
  const numero = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
  return gerarCsv(
    ['Senha', 'Data', 'Entrada', 'Base', 'Setor', 'Prioridade', 'Atendente', 'Guichê', 'Espera (min)', 'Atendimento (min)', 'Resultado'],
    passagens.map((p) => [
      p.codigo,
      p.dia.split('-').reverse().join('/'),
      new Date(p.entrouEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }),
      p.base,
      p.setor,
      p.prioridade,
      p.atendente,
      p.guiche,
      numero(p.espera),
      numero(p.duracao),
      p.resultado ? RESULTADOS[p.resultado] : 'Em aberto',
    ]),
  );
}
