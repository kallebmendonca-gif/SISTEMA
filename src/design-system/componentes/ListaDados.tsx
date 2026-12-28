import type { ReactNode } from 'react';

export interface DadoLista {
  rotulo: string;
  /** vazio vira traço; uma lista mostra um valor por linha */
  valor?: ReactNode;
}

/** dados para ler e comparar numa coluna estreita: o rótulo à esquerda e os valores alinhados à direita dele */
export function ListaDados({ dados }: { dados: DadoLista[] }) {
  return (
    <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2">
      {dados.map((d) => {
        const valores = (Array.isArray(d.valor) ? d.valor : [d.valor]).filter((v) => v !== undefined && v !== null && v !== '');
        return (
          <div key={d.rotulo} className="contents">
            <dt className="text-xs text-texto-suave">{d.rotulo}</dt>
            <dd className="text-sm font-medium break-words text-pretty text-texto tabular-nums">
              {valores.length > 0 ? valores.map((v, i) => <span key={i} className="block">{v}</span>) : '—'}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
