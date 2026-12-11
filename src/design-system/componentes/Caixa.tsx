import { useId } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export interface PropriedadesCaixa {
  marcado: boolean;
  aoMudar: (marcado: boolean) => void;
  rotulo?: string;
  descricao?: string;
  desabilitado?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function Caixa({
  marcado,
  aoMudar,
  rotulo,
  descricao,
  desabilitado = false,
  className,
  ariaLabel,
}: PropriedadesCaixa) {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className={juntarClasses(
        'inline-flex items-start gap-2.5 select-none',
        desabilitado ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        className,
      )}
    >
      <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
        <input
          id={id}
          type="checkbox"
          checked={marcado}
          disabled={desabilitado}
          aria-label={!rotulo ? ariaLabel : undefined}
          onChange={(e) => aoMudar(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={juntarClasses(
            'flex h-4 w-4 items-center justify-center rounded-sm border transition-colors duration-150',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-primaria peer-focus-visible:ring-offset-1',
            marcado
              ? 'border-primaria bg-primaria text-primaria-texto'
              : 'border-borda-forte bg-superficie',
          )}
        >
          {marcado && <Icone nome="check" tamanho={12} />}
        </span>
      </span>
      {(rotulo || descricao) && (
        <span className="flex flex-col">
          {rotulo && <span className="text-sm font-medium text-texto">{rotulo}</span>}
          {descricao && <span className="text-xs text-texto-suave">{descricao}</span>}
        </span>
      )}
    </label>
  );
}
