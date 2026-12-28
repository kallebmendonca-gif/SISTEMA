import { useEffect, useId, useRef, useState } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Campo } from './Campo';
import { Icone } from './Icone';
import { ListaFlutuante, OpcaoFlutuante } from './ListaFlutuante';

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
        <div className={juntarClasses('absolute right-2 flex h-campo items-center', rotulo ? 'top-[26px]' : 'top-0')}>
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
        <ListaFlutuante mensagem={opcoes.length === 0 ? 'Nada encontrado' : undefined}>
          {opcoes.map((o) => (
            <OpcaoFlutuante key={o.valor} detalhe={o.detalhe} aoEscolher={() => escolher(o)}>
              {o.rotulo}
            </OpcaoFlutuante>
          ))}
        </ListaFlutuante>
      )}
    </div>
  );
}
