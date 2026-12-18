import type { ReactNode } from 'react';
import { Abas, Botao, NoTopo, TrilhaTopo } from '../componentes';
import type { ItemAba } from '../componentes';

export interface PropriedadesModeloFicha {
  titulo: string;
  subtitulo?: string;
  trilha?: string[];
  metadados?: string[];
  selos?: ReactNode;
  acoes?: ReactNode;
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  abas?: {
    itens: ItemAba[];
    ativa: string;
    aoSelecionar: (id: string) => void;
  };
  children: ReactNode;
}

export function ModeloFicha({
  titulo,
  subtitulo,
  trilha,
  metadados,
  selos,
  acoes,
  aoVoltar,
  rotuloVoltar = 'Voltar',
  abas,
  children,
}: PropriedadesModeloFicha) {
  return (
    <div className="space-y-6">
      {/* trilha e Voltar na barra superior; o cartão fica só com quem é */}
      <NoTopo
        lugar="titulo"
        semTopo={
          aoVoltar && (
            <Botao variante="fantasma" tamanho="sm" icone="arrow-left" onClick={aoVoltar}>
              {rotuloVoltar}
            </Botao>
          )
        }
      >
        <TrilhaTopo trilha={trilha} titulo={titulo} comoTitulo={false} aoVoltar={aoVoltar} rotuloVoltar={rotuloVoltar} />
      </NoTopo>
      <div className="rounded-lg border border-borda bg-superficie p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">
                {titulo}
              </h1>
              {selos}
            </div>
            {subtitulo && (
              <p className="text-sm text-texto-suave">{subtitulo}</p>
            )}
            {metadados && metadados.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-texto-suave tabular-nums">
                {metadados.map((item, indice) => (
                  <span key={`${item}-${indice}`} className="inline-flex items-center gap-2">
                    {indice > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* as ações ficam na linha das abas, fora do cartão de quem é */}
      {((abas && abas.itens.length > 0) || acoes) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {abas && abas.itens.length > 0 && (
            <Abas className="min-w-0 max-w-full" itens={abas.itens} ativa={abas.ativa} aoSelecionar={abas.aoSelecionar} />
          )}
          {acoes && <div className="ml-auto flex flex-wrap items-center gap-2">{acoes}</div>}
        </div>
      )}

      <div className="space-y-5">{children}</div>
    </div>
  );
}
