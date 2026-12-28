import { juntarClasses } from '../utilitarios/classes';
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
  neutro: 'bg-neutro',
  info: 'bg-info',
  sucesso: 'bg-sucesso',
  alerta: 'bg-alerta',
  perigo: 'bg-perigo',
  marca: 'bg-marca',
};

/** Onde um processo está, da primeira etapa à última: a linha liga as etapas. Em tela estreita, só a atual mostra o nome. */
export function Etapas({ itens, atual, tom = 'info', className }: PropriedadesEtapas) {
  return (
    <div className={juntarClasses('@container', className)}>
      <ol className="flex">
        {itens.map((item, i) => {
          const feita = i < atual;
          const ehAtual = i === atual;
          const ultima = i === itens.length - 1;
          return (
            <li key={item.rotulo} aria-current={ehAtual ? 'step' : undefined} data-estado={ehAtual ? 'atual' : feita ? 'feita' : undefined} className={juntarClasses('etapa min-w-0', ultima ? 'flex-none' : 'flex-1')}>
              <div aria-hidden="true" className="etapa-trilho flex h-5 items-center">
                <span
                  className={juntarClasses(
                    'etapa-marca shrink-0 rounded-full',
                    ehAtual ? `h-5 w-5 ${CLASSE_ATUAL[tom]}` : feita ? 'h-3 w-3 bg-texto' : 'h-3 w-3 bg-borda-forte',
                  )}
                />
                {!ultima && <span className={juntarClasses('h-1 flex-1', feita ? 'bg-texto' : 'bg-superficie-elevada')} />}
              </div>
              <p
                className={juntarClasses(
                  'mt-2 pr-3 text-sm',
                  ehAtual
                    ? 'font-semibold whitespace-nowrap text-texto'
                    : juntarClasses('@max-[40rem]:sr-only', feita ? 'text-texto' : 'text-texto-suave'),
                )}
              >
                {item.rotulo}
              </p>
              {item.detalhe && <p className="text-xs text-texto-suave tabular-nums">{item.detalhe}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
