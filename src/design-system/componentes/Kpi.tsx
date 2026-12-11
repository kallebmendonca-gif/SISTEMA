import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';

export interface PropriedadesKpi {
  rotulo: string;
  valor: string | number;
  variacao?: string;
  tom?: TomSemantico;
  icone?: string;
  descricao?: string;
  className?: string;
}

const CLASSE_DESTAQUE_TOM: Record<TomSemantico, string> = {
  neutro: 'text-texto-suave',
  info: 'text-info',
  sucesso: 'text-sucesso',
  alerta: 'text-alerta',
  perigo: 'text-perigo',
  marca: 'text-marca',
};

const ICONE_VARIACAO: Record<TomSemantico, string> = {
  neutro: 'info',
  info: 'info',
  sucesso: 'trending-up',
  alerta: 'alerta',
  perigo: 'trending-down',
  marca: 'award',
};

export function Kpi({
  rotulo,
  valor,
  variacao,
  tom = 'neutro',
  icone,
  descricao,
  className,
}: PropriedadesKpi) {
  return (
    <div
      className={juntarClasses(
        'rounded-lg border border-borda bg-superficie p-5 flex flex-col gap-2',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-texto-suave">{rotulo}</span>
        {icone && (
          <span className="text-texto-suave">
            <Icone nome={icone} tamanho={16} />
          </span>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <span className="font-titulo text-2xl font-semibold tracking-tight text-texto tabular-nums">
          {valor}
        </span>
        {variacao && (
          <span
            className={juntarClasses(
              'inline-flex items-center gap-1 text-xs font-medium tabular-nums whitespace-nowrap',
              CLASSE_DESTAQUE_TOM[tom],
            )}
          >
            <Icone nome={ICONE_VARIACAO[tom]} tamanho={13} />
            <span>{variacao}</span>
          </span>
        )}
      </div>

      {descricao && <p className="text-xs text-texto-suave">{descricao}</p>}
    </div>
  );
}
