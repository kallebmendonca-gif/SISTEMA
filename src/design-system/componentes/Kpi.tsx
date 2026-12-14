import { CartaoAlto, type TomLingueta } from './CartaoAlto';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesKpi {
  rotulo: string;
  valor: string | number;
  /** abaixo do rótulo: a base do número (ex.: 13/21) */
  descricao?: string;
  /** ao lado do número, na cor do tom */
  variacao?: string;
  tom?: TomSemantico;
  icone?: string;
  lingueta?: TomLingueta;
  /** leva a outra tela */
  aoClicar?: () => void;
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

/** um número no cartão do sistema (o do Início); clicável quando leva a outra tela */
export function Kpi({ rotulo, valor, descricao, variacao, tom = 'neutro', icone, lingueta, aoClicar, className }: PropriedadesKpi) {
  return (
    <CartaoAlto lingueta={lingueta} aoClicar={aoClicar} className={className}>
      {(icone || aoClicar) && (
        <span className="flex items-start justify-between gap-3">
          {icone ? (
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primaria-suave text-primaria">
              <Icone nome={icone} tamanho={18} />
            </span>
          ) : (
            <span />
          )}
          {aoClicar && (
            <Icone nome="arrow-right" tamanho={16} className="text-texto-suave transition-transform group-hover:translate-x-0.5" />
          )}
        </span>
      )}
      <span className="block">
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-titulo text-3xl font-semibold tracking-tight tabular-nums text-texto">{valor}</span>
          {variacao && (
            <span
              className={juntarClasses(
                'inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium tabular-nums',
                CLASSE_DESTAQUE_TOM[tom],
              )}
            >
              <Icone nome={ICONE_VARIACAO[tom]} tamanho={13} />
              {variacao}
            </span>
          )}
        </span>
        <span className="mt-1 block text-sm font-medium text-texto">{rotulo}</span>
        {descricao && <span className="block text-xs tabular-nums text-texto-suave">{descricao}</span>}
      </span>
    </CartaoAlto>
  );
}
