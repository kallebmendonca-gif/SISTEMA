import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export interface PropriedadesEstadoVazio {
  icone?: string;
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  className?: string;
}

export function EstadoVazio({
  icone = 'inbox',
  titulo,
  descricao,
  acao,
  className,
}: PropriedadesEstadoVazio) {
  return (
    <div
      className={juntarClasses(
        'folha flex flex-col items-center justify-center rounded-lg border border-dashed border-borda-forte bg-superficie px-6 py-12 text-center',
        // dentro de um cartão, a moldura já é a do cartão
        'in-[.cartao]:border-0 in-[.cartao]:bg-transparent in-[.cartao]:py-8',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-superficie-elevada text-texto-suave">
        <Icone nome={icone} tamanho={24} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-texto">{titulo}</h3>
      {descricao && (
        <p className="mt-1.5 max-w-md text-sm text-texto-suave">{descricao}</p>
      )}
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}
