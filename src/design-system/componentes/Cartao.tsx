import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesCartao {
  children: ReactNode;
  className?: string;
  /** marca: a cor do escritório, para o destaque da tela (um por tela) */
  variante?: 'superficie' | 'marca';
  interativo?: boolean;
  aoClicar?: () => void;
}

const CLASSES_VARIANTE = {
  superficie: 'border border-borda bg-superficie',
  marca: 'sobre-marca relative overflow-hidden border border-transparent bg-lateral',
};

const CLASSES_CLICAVEL = {
  superficie: 'hover:border-borda-forte hover:bg-superficie-elevada/40',
  marca: 'hover:brightness-110',
};

export function Cartao({
  children,
  className,
  variante = 'superficie',
  interativo = false,
  aoClicar,
}: PropriedadesCartao) {
  if (aoClicar) {
    return (
      <button
        type="button"
        onClick={aoClicar}
        className={juntarClasses(
          'cartao w-full text-left rounded-lg transition duration-150',
          CLASSES_VARIANTE[variante],
          CLASSES_CLICAVEL[variante],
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
        'cartao rounded-lg',
        CLASSES_VARIANTE[variante],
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
        'flex min-h-16 flex-wrap justify-between gap-3 border-b border-borda px-5 py-3',
        descricao ? 'items-start' : 'items-center',
        className,
      )}
    >
      {/* sem largura para o título inteiro, os botões descem em vez de cobri-lo */}
      <div className="min-w-32 flex-[1_1_8rem]">
        <h3 className="text-base font-semibold text-texto">{titulo}</h3>
        {descricao && (
          <p className="mt-0.5 text-sm text-texto-suave">{descricao}</p>
        )}
      </div>
      {acoes && <div className="flex max-w-full flex-wrap items-center gap-2">{acoes}</div>}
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
