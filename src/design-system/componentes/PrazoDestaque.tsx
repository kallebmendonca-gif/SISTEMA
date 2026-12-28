import { formatarDataBr } from '../utilitarios/mascaras';
import { corPrazo, diasAtePrazo, textoPrazo } from '../utilitarios/prazos';

export interface PropriedadesPrazoDestaque {
  prazo: string;
  /** de quando o prazo começou a correr */
  desde?: string | null;
  /** a partir de quantos dias o prazo fica vermelho */
  proximo?: number;
}

/** o prazo do registro aberto: quanto falta e quanto já correu */
export function PrazoDestaque({ prazo, desde, proximo }: PropriedadesPrazoDestaque) {
  const dias = diasAtePrazo(prazo);
  const corridos = desde ? -diasAtePrazo(desde) : 0;
  return (
    <div className={corPrazo(dias, proximo)}>
      <p className="prazo-numero font-titulo text-4xl font-semibold tracking-tight tabular-nums">{textoPrazo(dias)}</p>
      <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-superficie-elevada">
        <div
          className="h-full rounded-full bg-current"
          style={{ width: `${Math.min(100, Math.max(2, (corridos / Math.max(1, corridos + dias)) * 100))}%` }}
        />
      </div>
      <p className="mt-2 text-right text-sm text-texto-suave tabular-nums">Prazo {formatarDataBr(prazo)}</p>
    </div>
  );
}
