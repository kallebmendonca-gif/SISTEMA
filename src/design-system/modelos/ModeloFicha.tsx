import type { ReactNode } from 'react';
import { Abas, Botao, NoTopo, TrilhaTopo } from '../componentes';
import type { ItemAba } from '../componentes';
import { juntarClasses } from '../utilitarios/classes';

export interface PropriedadesModeloFicha {
  titulo: string;
  /** o retrato de quem é a ficha, à esquerda do nome */
  foto?: ReactNode;
  /** o que identifica o registro, à vista em todas as abas; sem valor, não aparece */
  dados?: { rotulo: string; valor?: string | null }[];
  selos?: ReactNode;
  /** o que troca de registro sem voltar à lista: na barra superior */
  seletores?: ReactNode;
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
  foto,
  dados = [],
  selos,
  seletores,
  aoVoltar,
  rotuloVoltar = 'Voltar',
  abas,
  children,
}: PropriedadesModeloFicha) {
  return (
    <div className="ficha space-y-6">
      {/* na barra superior, só de onde se veio; o nome aparece uma vez, aqui */}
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
        <TrilhaTopo titulo={rotuloVoltar} comoTitulo={false} aoVoltar={aoVoltar} rotuloVoltar={rotuloVoltar} />
      </NoTopo>
      {seletores && <NoTopo lugar="seletores">{seletores}</NoTopo>}
      {/* a capa: quem é e as partes da ficha */}
      <div className="capa space-y-6">
        {/* no celular a foto fica só com o nome, e os dados usam a largura toda em duas colunas */}
        <header className={juntarClasses('grid gap-4 md:gap-x-5', Boolean(foto) && 'grid-cols-[auto_minmax(0,1fr)]')}>
          {foto && <div className="md:row-span-2">{foto}</div>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 max-md:self-center">
            <h1 className="font-titulo text-xl font-semibold tracking-tight text-texto md:text-3xl">{titulo}</h1>
            {selos}
          </div>
          <dl className={juntarClasses('grid grid-cols-2 gap-x-4 gap-y-3 md:flex md:flex-wrap md:gap-x-10', Boolean(foto) && 'max-md:col-span-2')}>
            {dados
              .filter((d) => d.valor)
              .map((d) => (
                <div key={d.rotulo} className="min-w-0">
                  <dt className="text-xs text-texto-suave">{d.rotulo}</dt>
                  <dd className="mt-0.5 text-sm font-medium break-words text-texto tabular-nums md:text-base">{d.valor}</dd>
                </div>
              ))}
          </dl>
        </header>

        {abas && abas.itens.length > 0 && (
          <Abas itens={abas.itens} ativa={abas.ativa} aoSelecionar={abas.aoSelecionar} />
        )}
      </div>

      <div className="space-y-5">{children}</div>
    </div>
  );
}
