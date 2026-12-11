import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesCartao {
  children: ReactNode;
  className?: string;
  interativo?: boolean;
  aoClicar?: () => void;
}

export function Cartao({
  children,
  className,
  interativo = false,
  aoClicar,
}: PropriedadesCartao) {
  if (aoClicar) {
    return (
      <button
        type="button"
        onClick={aoClicar}
        className={juntarClasses(
          'w-full text-left rounded-lg border border-borda bg-superficie transition-colors duration-150',
          'hover:border-borda-forte hover:bg-superficie-elevada/40',
          className,
        )}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      className={juntarClasses(
        'rounded-lg border border-borda bg-superficie',
        interativo && 'transition-colors duration-150 hover:border-borda-forte',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface PropriedadesCabecalhoCartao {
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
  className?: string;
}

export function CabecalhoCartao({
  titulo,
  descricao,
  acoes,
  className,
}: PropriedadesCabecalhoCartao) {
  return (
    <div
      className={juntarClasses(
        'flex items-start justify-between gap-3 border-b border-borda px-5 py-4',
        className,
      )}
    >
      <div className="flex-1 min-w-0">
        <h3 className="text-base font-semibold text-texto">{titulo}</h3>
        {descricao && (
          <p className="mt-0.5 text-sm text-texto-suave">{descricao}</p>
        )}
      </div>
      {acoes && <div className="flex items-center gap-2 shrink-0">{acoes}</div>}
    </div>
  );
}

export function CorpoCartao({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={juntarClasses('p-5', className)}>{children}</div>;
}

export function RodapeCartao({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={juntarClasses(
        'flex flex-wrap items-center justify-between gap-3 border-t border-borda px-5 py-3.5',
        className,
      )}
    >
      {children}
    </div>
  );
}
