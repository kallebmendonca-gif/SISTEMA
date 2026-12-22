import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import type { TomSemantico } from './Selo';

export interface ItemEtapa {
  rotulo: string;
  /** uma linha curta embaixo do rótulo, como a data */
  detalhe?: string;
}

export interface PropriedadesEtapas {
  itens: ItemEtapa[];
  /** posição da etapa em que se está; as anteriores contam como feitas */
  atual: number;
  /** cor da etapa atual */
  tom?: TomSemantico;
  className?: string;
}

const CLASSE_ATUAL: Record<TomSemantico, string> = {
  neutro: 'border-neutro bg-neutro-suave text-neutro',
  info: 'border-info bg-info-suave text-info',
  sucesso: 'border-sucesso bg-sucesso-suave text-sucesso',
  alerta: 'border-alerta bg-alerta-suave text-alerta',
  perigo: 'border-perigo bg-perigo-suave text-perigo',
  marca: 'border-marca bg-marca-suave text-marca',
};

/** Onde um processo está, da primeira etapa à última. Em tela estreita, só a atual mostra o nome. */
export function Etapas({ itens, atual, tom = 'info', className }: PropriedadesEtapas) {
  return (
    <div className={juntarClasses('@container', className)}>
    <ol className="flex items-start">
      {itens.map((item, i) => {
        const feita = i < atual;
        const ehAtual = i === atual;
        return (
          <li
            key={item.rotulo}
            aria-current={ehAtual ? 'step' : undefined}
            className={juntarClasses('flex items-start gap-2 @max-[44rem]:gap-1', i < itens.length - 1 && 'flex-auto')}
          >
            <span
              className={juntarClasses(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums',
                ehAtual ? CLASSE_ATUAL[tom] : feita ? 'border-borda-forte text-texto' : 'border-borda text-texto-suave',
              )}
            >
              {feita ? <Icone nome="check" tamanho={13} /> : i + 1}
            </span>
            <span className={juntarClasses('pt-0.5 whitespace-nowrap', !ehAtual && '@max-[44rem]:sr-only')}>
              <span
                className={juntarClasses(
                  'block text-sm',
                  ehAtual ? 'font-semibold text-texto' : feita ? 'text-texto' : 'text-texto-suave',
                )}
              >
                {item.rotulo}
              </span>
              {item.detalhe && <span className="block text-xs text-texto-suave tabular-nums">{item.detalhe}</span>}
            </span>
            {i < itens.length - 1 && (
              <span
                aria-hidden="true"
                className={juntarClasses('mt-3 mr-2 h-px min-w-1 flex-1 @max-[44rem]:mr-1', feita ? 'bg-borda-forte' : 'bg-borda')}
              />
            )}
          </li>
        );
      })}
    </ol>
    </div>
  );
}
