import { useId } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesAlternador {
  ligado: boolean;
  aoMudar: (ligado: boolean) => void;
  rotulo?: string;
  descricao?: string;
  desabilitado?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function Alternador({
  ligado,
  aoMudar,
  rotulo,
  descricao,
  desabilitado = false,
  className,
  ariaLabel,
}: PropriedadesAlternador) {
  const id = useId();

  return (
    <div
      className={juntarClasses(
        'inline-flex items-center justify-between gap-3',
        desabilitado && 'opacity-50',
        className,
      )}
    >
      {(rotulo || descricao) && (
        <label
          htmlFor={id}
          className={juntarClasses(
            'flex flex-col',
            desabilitado ? 'cursor-not-allowed' : 'cursor-pointer',
          )}
        >
          {rotulo && <span className="text-sm font-medium text-texto">{rotulo}</span>}
          {descricao && <span className="text-xs text-texto-suave">{descricao}</span>}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={!rotulo ? ariaLabel ?? 'Alternar opção' : undefined}
        disabled={desabilitado}
        onClick={() => aoMudar(!ligado)}
        className={juntarClasses(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150',
          'disabled:cursor-not-allowed',
          ligado
            ? 'border-primaria bg-primaria'
            : 'border-borda-forte bg-superficie-elevada',
        )}
      >
        <span
          className={juntarClasses(
            'inline-block h-4 w-4 rounded-full transition-transform duration-150',
            ligado
              ? 'translate-x-5 bg-primaria-texto'
              : 'translate-x-1 bg-texto-suave',
          )}
        />
      </button>
    </div>
  );
}
