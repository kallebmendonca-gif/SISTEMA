import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { formatarDataBr } from '../utilitarios/mascaras';
import { iniciais } from '../utilitarios/iniciais';
import { corPrazo, diaLocal, diasAtePrazo, textoDias, textoPrazo } from '../utilitarios/prazos';

export interface PropriedadesPrazoFila {
  data: string | null | undefined;
  /** prazo: quanto falta; espera: há quanto tempo aguarda; feito: só a data */
  tipo?: 'prazo' | 'espera' | 'feito';
  hora?: string | null;
  /** a partir de quantos dias o prazo fica vermelho */
  proximo?: number;
  /** numa linha só, sem a data (embaixo do nome, no celular) */
  curto?: boolean;
}

/** o tempo de um registro da fila; vermelho só no prazo vencido ou perto */
export function PrazoFila({ data, tipo = 'prazo', hora, proximo, curto }: PropriedadesPrazoFila) {
  if (!data) return curto ? null : <span className="text-texto-suave">—</span>;
  const soDia = data.length > 10 ? diaLocal(data) : data;
  const dias = diasAtePrazo(soDia);
  const texto = tipo === 'prazo' ? textoPrazo(dias) : tipo === 'espera' ? (dias >= 0 ? 'Desde hoje' : `Aguarda há ${textoDias(-dias)}`) : null;
  const dia = `${formatarDataBr(soDia)}${hora ? ` · ${hora}` : ''}`;
  const cor = tipo === 'prazo' ? `font-semibold ${corPrazo(dias, proximo)}` : 'text-texto';
  if (curto) return <span className={juntarClasses('tabular-nums', cor)}>{texto ?? dia}</span>;
  return (
    <div className="whitespace-nowrap tabular-nums">
      {texto && <p className={cor}>{texto}</p>}
      <p className="text-xs text-texto-suave">{dia}</p>
    </div>
  );
}

/** quem é o registro; no celular, a etapa e o prazo descem para baixo do nome, porque as outras colunas não cabem */
export function ClienteFila({ nome, apoio, noCelular }: { nome: ReactNode; apoio?: ReactNode; noCelular?: ReactNode }) {
  return (
    <span className="cliente-fila block">
      {typeof nome === 'string' && (
        <span className="avatar-fila" aria-hidden="true">
          {iniciais(nome)}
        </span>
      )}
      <span className="block truncate font-medium text-texto">{nome}</span>
      {apoio && <span className="block truncate text-xs font-normal text-texto-suave tabular-nums">{apoio}</span>}
      {noCelular && <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-normal md:hidden">{noCelular}</span>}
    </span>
  );
}

/** no celular a coluna do cliente ocupa a tela e as demais somem */
export const COLUNA_CLIENTE_FILA = 'max-md:w-full max-md:max-w-0';
export const COLUNA_FILA = 'hidden md:table-cell';
