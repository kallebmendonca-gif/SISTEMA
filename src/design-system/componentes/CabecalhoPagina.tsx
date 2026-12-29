import { createContext, useContext, type ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { NoTopo } from './NoTopo';

/**
 * Com as funções do módulo em abas na página, o topo diz só o módulo: a função já está marcada nelas.
 */
export const TituloModulo = createContext<{ modulo: string } | null>(null);

/** O nome do módulo que a moldura já mostra: não se repete na trilha. */
export const ModuloNaMoldura = createContext('');

export interface PropriedadesCabecalhoPagina {
  titulo: string;
  descricao?: string;
  trilha?: string[];
  /** seta ao lado do título, na barra superior */
  aoVoltar?: () => void;
  /** o que escolhe o que a página mostra (mês, ciclo): fica na barra superior */
  seletores?: ReactNode;
  /** botões de ação: nunca na barra superior; ficam numa linha no alto do conteúdo */
  acoes?: ReactNode;
  className?: string;
}

// a logo já leva ao início: "Início" não se repete na trilha
const semInicio = (trilha?: string[]) => (trilha ?? []).filter((e) => e !== 'Início');

export interface PropriedadesTrilhaTopo {
  trilha?: string[];
  // o último nível; vira o título da página quando `comoTitulo`
  titulo?: string;
  comoTitulo?: boolean;
  aoVoltar?: () => void;
  rotuloVoltar?: string;
}

// Trilha e título na barra superior: "Canal Closer / Produtos"
export function TrilhaTopo({ trilha, titulo, comoTitulo = true, aoVoltar, rotuloVoltar = 'Voltar' }: PropriedadesTrilhaTopo) {
  // nada repetido: some da trilha o que o título já diz
  const noTitulo = (e: string) => !!titulo && titulo.toLocaleLowerCase('pt-BR').includes(e.toLocaleLowerCase('pt-BR'));
  const naMoldura = useContext(ModuloNaMoldura);
  const pais = semInicio(trilha).filter((e) => !noTitulo(e) && e !== naMoldura);
  return (
    <div className="flex min-w-0 items-center gap-2">
      {aoVoltar && (
        <Botao variante="fantasma" tamanho="sm" apenasIcone icone="arrow-left" aria-label={rotuloVoltar} title={rotuloVoltar} onClick={aoVoltar} />
      )}
      <nav aria-label="Navegação estrutural" className="flex min-w-0 items-center gap-2 text-sm">
        {pais.map((etapa, indice) => (
          <span key={`${etapa}-${indice}`} className="hidden shrink-0 items-center gap-2 text-texto-suave lg:inline-flex">
            <span>{etapa}</span>
            <span aria-hidden="true" className="text-borda-forte">/</span>
          </span>
        ))}
        {titulo &&
          (comoTitulo ? (
            <h1 className="truncate font-titulo text-xl font-semibold tracking-tight text-texto">{titulo}</h1>
          ) : (
            <span className="truncate font-medium text-texto">{titulo}</span>
          ))}
      </nav>
    </div>
  );
}

export function CabecalhoPagina({ titulo, descricao, trilha, aoVoltar, seletores, acoes, className }: PropriedadesCabecalhoPagina) {
  const daLinha = useContext(TituloModulo);
  return (
    <>
      <NoTopo
        lugar="titulo"
        semTopo={
          <div className={juntarClasses('flex flex-wrap sm:flex-nowrap items-start justify-between gap-4', className)}>
            <div className="flex-1 min-w-0">
              <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">{titulo}</h1>
              {descricao && <p className="mt-1 text-sm text-texto-suave">{descricao}</p>}
            </div>
            {seletores && <div className="flex flex-wrap items-center gap-2 shrink-0">{seletores}</div>}
          </div>
        }
      >
        {daLinha ? (
          <TrilhaTopo titulo={daLinha.modulo} />
        ) : (
          <TrilhaTopo trilha={trilha} titulo={titulo} aoVoltar={aoVoltar} />
        )}
      </NoTopo>
      {seletores && (
        <NoTopo lugar="seletores">
          <div className="flex items-center gap-2">{seletores}</div>
        </NoTopo>
      )}
      {acoes && <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden">{acoes}</div>}
    </>
  );
}
