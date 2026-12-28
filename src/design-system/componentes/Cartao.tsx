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
          'cartao w-full text-left rounded-lg bg-superficie transition duration-150 hover:bg-superficie-elevada/60',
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
        'cartao rounded-lg bg-superficie',
        interativo && 'transition-colors duration-150 hover:bg-superficie-elevada/60',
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
        // sem linha: o espaço separa o título do conteúdo; tabela ou lista logo abaixo pede um respiro
        'cabecalho-cartao flex min-h-12 flex-wrap justify-between gap-3 px-5 pt-4 not-has-[+.corpo-cartao]:pb-3',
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
  return <div className={juntarClasses('corpo-cartao p-5', className)}>{children}</div>;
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
        'flex flex-wrap items-center justify-between gap-3 px-5 pt-1 pb-5',
        className,
      )}
    >
      {children}
    </div>
  );
}
