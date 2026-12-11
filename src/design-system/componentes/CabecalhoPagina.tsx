import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesCabecalhoPagina {
  titulo: string;
  descricao?: string;
  trilha?: string[];
  acoes?: ReactNode;
  className?: string;
}

export function CabecalhoPagina({
  titulo,
  descricao,
  trilha,
  acoes,
  className,
}: PropriedadesCabecalhoPagina) {
  return (
    <div
      className={juntarClasses(
        'flex flex-wrap sm:flex-nowrap items-start justify-between gap-4',
        className,
      )}
    >
      <div className="flex-1 min-w-0">
        {trilha && trilha.length > 0 && (
          <nav
            aria-label="Navegação estrutural"
            className="mb-1 flex items-center gap-1.5 text-xs text-texto-suave"
          >
            {trilha.map((etapa, indice) => (
              <span key={`${etapa}-${indice}`} className="inline-flex items-center gap-1.5">
                {indice > 0 && <span aria-hidden="true">/</span>}
                <span>{etapa}</span>
              </span>
            ))}
          </nav>
        )}
        <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">
          {titulo}
        </h1>
        {descricao && (
          <p className="mt-1 text-sm text-texto-suave">{descricao}</p>
        )}
      </div>

      {acoes && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {acoes}
        </div>
      )}
    </div>
  );
}
