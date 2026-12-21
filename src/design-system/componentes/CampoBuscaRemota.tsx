import { useEffect, useId, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Campo } from './Campo';
import { Icone } from './Icone';

export interface OpcaoBuscaRemota {
  valor: string;
  rotulo: string;
  detalhe?: string;
}

export interface PropriedadesCampoBuscaRemota {
  rotulo?: string;
  /** o que está escolhido (rótulo); vazio: nada */
  escolhido: string;
  buscar: (termo: string) => Promise<OpcaoBuscaRemota[]>;
  aoEscolher: (opcao: OpcaoBuscaRemota | null) => void;
  /** caracteres antes de buscar */
  minimo?: number;
  placeholder?: string;
  erro?: string;
}

/** campo que busca as opções no servidor enquanto se digita (ex.: o processo pelo número ou pelo cliente) */
export function CampoBuscaRemota({
  rotulo,
  escolhido,
  buscar,
  aoEscolher,
  minimo = 3,
  placeholder,
  erro,
}: PropriedadesCampoBuscaRemota) {
  const idCampo = useId();
  const caixaRef = useRef<HTMLDivElement>(null);
  const [texto, definirTexto] = useState(escolhido);
  const [aberto, definirAberto] = useState(false);
  const [opcoes, definirOpcoes] = useState<OpcaoBuscaRemota[]>([]);
  const [carregando, definirCarregando] = useState(false);

  useEffect(() => definirTexto(escolhido), [escolhido]);

  useEffect(() => {
    if (!aberto || texto.trim().length < minimo || texto === escolhido) {
      definirOpcoes([]);
      return;
    }
    let cancelado = false;
    const t = window.setTimeout(() => {
      definirCarregando(true);
      buscar(texto.trim())
        .then((x) => !cancelado && definirOpcoes(x))
        .catch(() => !cancelado && definirOpcoes([]))
        .finally(() => !cancelado && definirCarregando(false));
    }, 300);
    return () => {
      cancelado = true;
      window.clearTimeout(t);
    };
  }, [texto, aberto, minimo, escolhido, buscar]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixaRef.current?.contains(e.target as Node)) {
        definirAberto(false);
        definirTexto(escolhido);
      }
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto, escolhido]);

  const escolher = (o: OpcaoBuscaRemota | null) => {
    aoEscolher(o);
    definirTexto(o?.rotulo ?? '');
    definirAberto(false);
  };

  const mostrarLista = aberto && texto.trim().length >= minimo && texto !== escolhido;

  return (
    <div ref={caixaRef} className="relative">
      <Campo
        id={idCampo}
        rotulo={rotulo}
        tipo="texto"
        caixa="livre"
        validarAoSair={false}
        role="combobox"
        aria-expanded={mostrarLista}
        aria-autocomplete="list"
        valor={texto}
        erro={erro}
        inputClassName="pr-9"
        placeholder={placeholder}
        aoMudar={(v) => {
          definirTexto(v);
          definirAberto(true);
          if (!v.trim() && escolhido) aoEscolher(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            definirAberto(false);
            definirTexto(escolhido);
          } else if (e.key === 'Enter' && opcoes.length === 1) {
            e.preventDefault();
            escolher(opcoes[0]);
          }
        }}
      />
      {(texto || carregando) && (
        <div className={juntarClasses('absolute right-2', rotulo ? 'top-[30px]' : 'top-1.5')}>
          {carregando ? (
            <Icone nome="loader" tamanho={14} className="m-1 animate-spin text-texto-suave" />
          ) : (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar"
              onClick={() => escolher(null)}
              className="p-1 text-texto-suave transition-colors hover:text-texto cursor-pointer"
            >
              <Icone nome="x" tamanho={14} />
            </button>
          )}
        </div>
      )}
      {mostrarLista && !carregando && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-padrao border border-borda bg-superficie py-1 shadow-md"
        >
          {opcoes.length === 0 ? (
            <li className="px-3 py-2 text-xs text-texto-suave">Nada encontrado</li>
          ) : (
            opcoes.map((o) => (
              <li key={o.valor} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => escolher(o)}
                  className="flex w-full flex-col items-start px-3 py-2 text-left text-sm text-texto transition-colors hover:bg-superficie-elevada cursor-pointer"
                >
                  <span className="truncate tabular-nums">{o.rotulo}</span>
                  {o.detalhe && <span className="truncate text-xs text-texto-suave">{o.detalhe}</span>}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
