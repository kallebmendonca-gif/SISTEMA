import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import { Selo } from './Selo';
import type { TomSemantico } from './Selo';

/** um campo que mudou: "antes → depois"; o tom põe o valor novo num selo */
export interface MudancaLinhaDoTempo {
  campo: string;
  de?: string;
  para: string;
  tom?: TomSemantico;
}

export interface EventoLinhaDoTempo {
  id: string;
  titulo: string;
  descricao?: string;
  mudancas?: MudancaLinhaDoTempo[];
  /** evento sem detalhe: uma linha só, com o autor ao lado do título */
  compacto?: boolean;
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

const ehLonga = (m: MudancaLinhaDoTempo) => m.para.length + (m.de?.length ?? 0) > 28;

export function LinhaDoTempo({ eventos, className }: PropriedadesLinhaDoTempo) {
  return (
    <ol className={juntarClasses('relative space-y-5', className)}>
      {eventos.map((evento, indice) => {
        const tom = evento.tom ?? 'neutro';
        // sem descrição em texto, o autor cabe ao lado do título
        const autorNoTitulo = evento.compacto || Boolean(evento.mudancas);
        const ultimo = indice === eventos.length - 1;
        return (
          <li key={evento.id} className="relative flex gap-3.5">
            <div className="flex flex-col items-center">
              <span
                className={juntarClasses(
                  'flex shrink-0 items-center justify-center border',
                  evento.compacto ? 'mx-2 mt-1 h-3 w-3 rounded-full' : 'h-7 w-7 rounded-padrao',
                  CLASSE_MARCADOR[tom],
                )}
              >
                {!evento.compacto && <Icone nome={evento.icone ?? 'clock'} tamanho={14} />}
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
                <p className="text-sm font-medium text-texto">
                  {evento.titulo}
                  {autorNoTitulo && evento.autor && (
                    <span className="ml-2 inline-block whitespace-nowrap text-xs font-normal text-texto-suave">Por {evento.autor}</span>
                  )}
                </p>
                <time className="text-xs text-texto-suave tabular-nums">
                  {evento.data}
                </time>
              </div>
              {evento.descricao && (
                <p className="mt-1 text-sm text-texto-suave whitespace-pre-line">
                  {evento.descricao}
                </p>
              )}
              {evento.mudancas && evento.mudancas.length > 0 && (
                // colunas sempre alinhadas, quantas couberem; o texto longo fica por último, na linha inteira
                <dl className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-x-4 gap-y-1 text-sm">
                  {[...evento.mudancas]
                    .sort((a, b) => Number(ehLonga(a)) - Number(ehLonga(b)))
                    .map((m) => (
                      <div
                        key={m.campo}
                        className={juntarClasses('grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-2', ehLonga(m) && 'col-span-full')}
                      >
                        <dt className="text-texto-suave">{m.campo}</dt>
                        <dd className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-texto tabular-nums">
                          {m.de && (
                            <>
                              <span className="text-texto-suave">{m.de}</span>
                              <span aria-label="para" className="text-texto-suave">→</span>
                            </>
                          )}
                          {m.tom ? <Selo tom={m.tom}>{m.para}</Selo> : <span>{m.para}</span>}
                        </dd>
                      </div>
                    ))}
                </dl>
              )}
              {!autorNoTitulo && evento.autor && (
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
