import { Cartao } from './Cartao';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesKpi {
  rotulo: string;
  valor: string | number;
  /** abaixo do número: a base dele (ex.: 13/21) */
  descricao?: string;
  /** ao lado do número, na cor do tom */
  variacao?: string;
  tom?: TomSemantico;
  /** número em vermelho: só quando há o que resolver (vencido, atrasado, negativo) */
  critico?: boolean;
  /** leva a outra tela */
  aoClicar?: () => void;
  className?: string;
}

const CLASSE_VARIACAO: Record<TomSemantico, string> = {
  neutro: 'text-texto-suave',
  info: 'text-info',
  sucesso: 'text-sucesso',
  alerta: 'text-alerta',
  perigo: 'text-perigo',
  marca: 'text-marca',
};

/** um número: rótulo em cima, valor embaixo; clicável quando leva a outra tela */
export function Kpi({ rotulo, valor, descricao, variacao, tom = 'neutro', critico, aoClicar, className }: PropriedadesKpi) {
  return (
    <Cartao aoClicar={aoClicar} className={juntarClasses('flex flex-col gap-1 p-5', className)}>
      <span className="flex items-center justify-between gap-3 text-sm text-texto-suave">
        {rotulo}
        {aoClicar && <Icone nome="arrow-right" tamanho={16} className="shrink-0" />}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={juntarClasses('numero-kpi font-titulo text-2xl font-semibold tracking-tight tabular-nums', critico ? 'text-perigo' : 'text-texto')}>
          {valor}
        </span>
        {variacao && <span className={juntarClasses('whitespace-nowrap text-xs font-medium tabular-nums', CLASSE_VARIACAO[tom])}>{variacao}</span>}
      </span>
      {descricao && <span className="text-xs tabular-nums text-texto-suave">{descricao}</span>}
    </Cartao>
  );
}
