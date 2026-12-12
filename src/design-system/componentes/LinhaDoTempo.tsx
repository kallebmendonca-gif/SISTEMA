import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';

export interface EventoLinhaDoTempo {
  id: string;
  titulo: string;
  descricao?: string;
  data: string;
  autor?: string;
  tom?: TomSemantico;
  icone?: string;
}

export interface PropriedadesLinhaDoTempo {
  eventos: EventoLinhaDoTempo[];
  className?: string;
}

const CLASSE_MARCADOR: Record<TomSemantico, string> = {
  neutro: 'bg-neutro-suave text-neutro border-borda-forte',
  info: 'bg-info-suave text-info border-info/40',
  sucesso: 'bg-sucesso-suave text-sucesso border-sucesso/40',
  alerta: 'bg-alerta-suave text-alerta border-alerta/40',
  perigo: 'bg-perigo-suave text-perigo border-perigo/40',
  marca: 'bg-marca-suave text-marca border-marca/40',
};

export function LinhaDoTempo({ eventos, className }: PropriedadesLinhaDoTempo) {
  return (
    <ol className={juntarClasses('relative space-y-5', className)}>
      {eventos.map((evento, indice) => {
        const tom = evento.tom ?? 'neutro';
        const ultimo = indice === eventos.length - 1;
        return (
          <li key={evento.id} className="relative flex gap-3.5">
            <div className="flex flex-col items-center">
              <span
                className={juntarClasses(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-padrao border',
                  CLASSE_MARCADOR[tom],
                )}
              >
                <Icone nome={evento.icone ?? 'clock'} tamanho={14} />
              </span>
              {!ultimo && (
                <span
                  aria-hidden="true"
                  className="mt-1.5 w-px flex-1 bg-borda"
                />
              )}
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-texto">{evento.titulo}</p>
                <time className="text-xs text-texto-suave tabular-nums">
                  {evento.data}
                </time>
              </div>
              {evento.descricao && (
                <p className="mt-1 text-sm text-texto-suave whitespace-pre-line">
                  {evento.descricao}
                </p>
              )}
              {evento.autor && (
                <p className="mt-1 text-xs text-texto-suave">
                  Por {evento.autor}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
