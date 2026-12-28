import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';
import { useGuardaEdicao } from './ModoEdicao';

export interface ItemAba {
  id: string;
  rotulo: string;
  icone?: string;
  contador?: ReactNode;
  /** só nas etapas: o valor em dinheiro da etapa, embaixo do nome */
  apoio?: string;
  /** o número pede atenção (prazo vencido ou perto) */
  alerta?: boolean;
  desabilitada?: boolean;
}

export interface PropriedadesAbas {
  itens: ItemAba[];
  ativa: string;
  aoSelecionar: (id: string) => void;
  /**
   * abas: as funções do módulo ou as partes de uma ficha, no alto da página;
   * internas: a escolha dentro da página que já tem abas no alto (mesmo desenho, seleção discreta);
   * etapas: o número em destaque e o nome embaixo; escolher uma filtra a lista
   */
  variante?: 'abas' | 'internas' | 'etapas';
  className?: string;
}

/**
 * A escolhida fica em neutro forte (a cor do escritório não marca seleção).
 * Preenchem a linha inteira, e nenhum botão fica ao lado delas.
 */

export function Abas({
  itens,
  ativa,
  aoSelecionar,
  variante = 'abas',
  className,
}: PropriedadesAbas) {
  const refAtiva = useRef<HTMLButtonElement | null>(null);
  const etapas = variante === 'etapas';
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();

  // a escolhida fica à vista rolando só o trilho: scrollIntoView moveria a página junto
  useEffect(() => {
    const aba = refAtiva.current;
    const trilho = aba?.parentElement;
    if (!aba || !trilho) return;
    const a = aba.getBoundingClientRect();
    const t = trilho.getBoundingClientRect();
    if (a.left < t.left || a.right > t.right) trilho.scrollLeft += a.left - t.left - (t.width - a.width) / 2;
  }, [ativa]);

  return (
    <div
      role="tablist"
      className={juntarClasses(
        'flex w-full min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        etapas ? 'etapas gap-2' : 'abas gap-1 max-sm:gap-0 rounded-full bg-superficie p-1',
        className,
      )}
    >
      {itens.map((item) => {
        const selecionada = item.id === ativa;
        return (
          <button
            key={item.id}
            ref={selecionada ? refAtiva : undefined}
            type="button"
            role="tab"
            aria-selected={selecionada}
            disabled={item.desabilitada}
            onClick={() => {
              if (item.id === ativa) return;
              confirmarSaidaSeAlterado(() => aoSelecionar(item.id));
            }}
            className={juntarClasses(
              'text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer',
              etapas
                ? 'flex min-w-fit flex-1 flex-col items-start gap-0.5 rounded-lg px-4 py-3'
                : 'inline-flex flex-[1_0_auto] items-center justify-center gap-2 rounded-full px-4 py-2 max-sm:gap-1 max-sm:px-2',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              selecionada
                ? variante === 'internas'
                  ? 'bg-texto/15 text-texto'
                  : 'bg-texto text-fundo'
                : etapas
                  ? 'bg-superficie text-texto-suave hover:bg-superficie-elevada hover:text-texto'
                  : 'text-texto-suave hover:bg-superficie-elevada hover:text-texto',
            )}
          >
            {etapas && (
              <span
                className={juntarClasses(
                  'etapa-numero font-titulo text-2xl leading-tight font-semibold tabular-nums',
                  !selecionada && (item.alerta ? 'text-perigo' : 'text-texto'),
                )}
              >
                {item.contador ?? '—'}
              </span>
            )}
            {!etapas && item.icone && <Icone nome={item.icone} tamanho={15} className="max-sm:hidden" />}
            <span className={etapas ? 'etapa-nome' : undefined}>{item.rotulo}</span>
            {etapas && item.apoio && <span className={juntarClasses('text-xs font-normal tabular-nums', selecionada ? 'opacity-70' : 'text-texto-suave')}>{item.apoio}</span>}
            {!etapas && item.contador != null && (
              <span className={juntarClasses('text-xs font-normal tabular-nums', selecionada ? 'opacity-70' : 'text-texto-suave')}>{item.contador}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
