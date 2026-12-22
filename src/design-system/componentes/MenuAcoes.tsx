import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { juntarClasses } from '../utilitarios/classes';
import { Botao, type TamanhoBotao } from './Botao';
import { Icone } from './Icone';

export interface ItemMenuAcoes {
  id?: string;
  rotulo: string;
  icone?: string;
  tom?: 'padrao' | 'perigo';
  desabilitado?: boolean;
  aoClicar: () => void;
}

export interface PropriedadesMenuAcoes {
  itens: ItemMenuAcoes[];
  rotuloBotao?: string;
  icone?: string;
  tamanho?: TamanhoBotao;
  alinhamento?: 'esquerda' | 'direita';
  desabilitado?: boolean;
  className?: string;
}

export function MenuAcoes({
  itens,
  rotuloBotao = 'Mais ações',
  icone = 'more-horizontal',
  tamanho = 'sm',
  alinhamento = 'direita',
  desabilitado = false,
  className,
}: PropriedadesMenuAcoes) {
  const [aberto, definirAberto] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [posicao, definirPosicao] = useState<{ top: number; left: number } | null>(null);

  // o menu abre por cima da página (a tabela rolável não o corta); sem espaço embaixo, abre para cima
  useLayoutEffect(() => {
    if (!aberto) return definirPosicao(null);
    const botao = containerRef.current?.getBoundingClientRect();
    const menu = menuRef.current?.getBoundingClientRect();
    if (!botao || !menu) return;
    const folga = 6;
    const cabeEmbaixo = botao.bottom + folga + menu.height <= window.innerHeight;
    const left = alinhamento === 'esquerda' ? botao.left : botao.right - menu.width;
    definirPosicao({
      top: cabeEmbaixo ? botao.bottom + folga : Math.max(folga, botao.top - folga - menu.height),
      left: Math.max(folga, Math.min(left, window.innerWidth - menu.width - folga)),
    });
  }, [aberto, alinhamento]);

  useEffect(() => {
    if (!aberto) return;

    function aoClicarFora(evento: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(evento.target as Node) &&
        !menuRef.current?.contains(evento.target as Node)
      ) {
        definirAberto(false);
      }
    }

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        definirAberto(false);
        containerRef.current
          ?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')
          ?.focus();
      }
    }

    const fechar = () => definirAberto(false);
    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('scroll', fechar, true);
    window.addEventListener('resize', fechar);
    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('scroll', fechar, true);
      window.removeEventListener('resize', fechar);
      document.removeEventListener('keydown', aoPressionarTecla);
    };
  }, [aberto]);

  useEffect(() => {
    if (!posicao) return;
    const primeiro = menuRef.current?.querySelector<HTMLButtonElement>(
      '[role="menuitem"]:not(:disabled)',
    );
    primeiro?.focus({ preventScroll: true });
  }, [posicao]);

  if (itens.length === 0) return null;

  function navegarItens(evento: React.KeyboardEvent<HTMLDivElement>) {
    const botoes = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (botoes.length === 0) return;
    const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);

    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      botoes[(atual + 1) % botoes.length]?.focus();
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      botoes[(atual - 1 + botoes.length) % botoes.length]?.focus();
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      botoes[0]?.focus();
    } else if (evento.key === 'End') {
      evento.preventDefault();
      botoes[botoes.length - 1]?.focus();
    } else if (evento.key === 'Tab') {
      definirAberto(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className={juntarClasses('relative inline-flex', className)}
    >
      <Botao
        variante="secundaria"
        tamanho={tamanho}
        icone={icone}
        apenasIcone
        disabled={desabilitado}
        aria-label={rotuloBotao}
        title={rotuloBotao}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? menuId : undefined}
        onClick={() => definirAberto((v) => !v)}
      />

      {aberto && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={rotuloBotao}
          onKeyDown={navegarItens}
          className={juntarClasses(
            'fora-da-marca',
            'fixed z-50 min-w-[180px] rounded-padrao border border-borda bg-superficie py-1 shadow-flutuante',
          )}
          style={posicao ?? { top: 0, left: 0, visibility: 'hidden' }}
        >
          {itens.map((item, indice) => {
            const perigo = item.tom === 'perigo';
            return (
              <button
                key={item.id ?? `${item.rotulo}-${indice}`}
                type="button"
                role="menuitem"
                disabled={item.desabilitado}
                onClick={() => {
                  definirAberto(false);
                  item.aoClicar();
                }}
                className={juntarClasses(
                  'flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors duration-150 focus:outline-none',
                  item.desabilitado
                    ? 'cursor-not-allowed opacity-50'
                    : 'cursor-pointer',
                  perigo
                    ? 'text-perigo hover:bg-perigo-suave/60 focus:bg-perigo-suave/60'
                    : 'text-texto hover:bg-superficie-elevada focus:bg-superficie-elevada',
                )}
              >
                {item.icone && (
                  <Icone
                    nome={item.icone}
                    tamanho={15}
                    className={juntarClasses(
                      'shrink-0',
                      perigo ? 'text-perigo' : 'text-texto-suave',
                    )}
                  />
                )}
                <span className="truncate">{item.rotulo}</span>
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
