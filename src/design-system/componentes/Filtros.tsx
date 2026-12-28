import { useState } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Modal } from './Modal';
import { Selecao } from './Selecao';
import type { OpcaoSelecao } from './Selecao';

export interface FiltroSelecao {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: OpcaoSelecao[];
  aoMudar: (valor: string) => void;
  /** valor que não conta como filtro ativo (padrão: vazio) */
  padrao?: string;
}

/** uma saída de exportação ou entrada de importação, mostrada no diálogo */
export interface OpcaoTransferencia {
  id: string;
  rotulo: string;
  icone: string;
  aoEscolher: () => void | Promise<void>;
  carregando?: boolean;
  desabilitada?: boolean;
}

export interface PropriedadesFiltros {
  /** o recorte da tela que não tem busca (período, ano): à esquerda, no lugar dela */
  recorte?: ReactNode;
  busca?: string;
  aoMudarBusca?: (valor: string) => void;
  placeholderBusca?: string;
  selecoes?: FiltroSelecao[];
  aoLimpar?: () => void;
  temFiltroAtivo?: boolean;
  /** botão principal da tela (ex.: Cadastrar), à direita, depois dos filtros */
  acoes?: ReactNode;
  exportar?: OpcaoTransferencia[];
  importar?: OpcaoTransferencia[];
  className?: string;
}

/**
 * Barra da lista: busca à esquerda ocupando o resto da largura; os botões que a acompanham à direita.
 * Filtros, exportação e importação ficam em diálogos, nunca espalhados pela tela.
 */
export function Filtros({
  recorte,
  busca,
  aoMudarBusca,
  placeholderBusca = 'Buscar...',
  selecoes = [],
  aoLimpar,
  temFiltroAtivo = false,
  acoes,
  exportar = [],
  importar = [],
  className,
}: PropriedadesFiltros) {
  const [dialogo, definirDialogo] = useState<'filtros' | 'transferir' | null>(null);
  const ativos = selecoes.filter((f) => f.valor !== (f.padrao ?? ''));
  const transferencias = [...exportar, ...importar];
  const ocupado = transferencias.some((t) => t.carregando);

  return (
    <div className={juntarClasses('space-y-2', className)}>
    <div className="barra-ferramentas flex flex-wrap items-center gap-2 sm:flex-nowrap">
      {recorte && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{recorte}</div>}

      {aoMudarBusca && (
        <div className="min-w-0 flex-1 basis-56">
          <Campo
            tipo="busca"
            valor={busca ?? ''}
            aoMudar={aoMudarBusca}
            placeholder={placeholderBusca}
            aria-label={placeholderBusca}
          />
        </div>
      )}

      {selecoes.length > 0 && (
        <Botao
          variante="secundaria"
          icone="filter"
          className="shrink-0"
          onClick={() => definirDialogo('filtros')}
        >
          Filtros
        </Botao>
      )}

      {aoLimpar && temFiltroAtivo && (
        <Botao
          variante="fantasma"
          icone="x"
          apenasIcone
          aria-label="Limpar filtros"
          title="Limpar filtros"
          className="shrink-0"
          onClick={aoLimpar}
        />
      )}

      {transferencias.length > 0 && (
        <Botao
          variante="secundaria"
          icone={exportar.length ? 'download' : 'upload'}
          className="shrink-0"
          carregando={ocupado}
          onClick={() => definirDialogo('transferir')}
        >
          {exportar.length && importar.length ? 'Exportar e importar' : exportar.length ? 'Exportar' : 'Importar'}
        </Botao>
      )}

      {acoes && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">{acoes}</div>}
    </div>

      {/* o que está filtrando fica à vista, e sai com um clique */}
      {ativos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {ativos.map((f) => {
            const rotulo = f.opcoes.find((o) => o.valor === f.valor)?.rotulo ?? f.rotulo;
            return (
              <Botao key={f.id} variante="secundaria" tamanho="sm" iconeDireita="x" aria-label={`Tirar o filtro ${rotulo}`} onClick={() => f.aoMudar(f.padrao ?? '')}>
                {rotulo}
              </Botao>
            );
          })}
        </div>
      )}

      <Modal
        aberto={dialogo === 'filtros'}
        aoFechar={() => definirDialogo(null)}
        titulo="Filtros"
        tamanho="md"
        rodape={
          <>
            {aoLimpar && (
              <Botao variante="fantasma" icone="x" disabled={!temFiltroAtivo} onClick={aoLimpar}>
                Limpar
              </Botao>
            )}
            <Botao variante="primaria" onClick={() => definirDialogo(null)}>
              Ver resultados
            </Botao>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {selecoes.map((filtro, i) => (
            <Selecao
              key={filtro.id}
              // em quantidade ímpar, o último ocupa a linha: nada de espaço vazio ao lado
              className={selecoes.length % 2 === 1 && i === selecoes.length - 1 ? 'sm:col-span-2' : undefined}
              aria-label={filtro.rotulo}
              placeholder={filtro.rotulo}
              valor={filtro.valor}
              opcoes={filtro.opcoes}
              aoMudar={filtro.aoMudar}
            />
          ))}
        </div>
      </Modal>

      <Modal
        aberto={dialogo === 'transferir'}
        aoFechar={() => definirDialogo(null)}
        titulo={exportar.length && importar.length ? 'Exportar e importar' : exportar.length ? 'Exportar' : 'Importar'}
        tamanho="sm"
      >
        <div className="flex flex-col gap-4">
          {[
            { titulo: 'Exportar', lista: exportar },
            { titulo: 'Importar', lista: importar },
          ]
            .filter((g) => g.lista.length > 0)
            .map((g) => (
              <div key={g.titulo} className="flex flex-col gap-2">
                {exportar.length > 0 && importar.length > 0 && (
                  <p className="text-sm font-medium text-texto">{g.titulo}</p>
                )}
                {g.lista.map((t) => (
                  <Botao
                    key={t.id}
                    variante="secundaria"
                    icone={t.icone}
                    className="w-full justify-start"
                    carregando={t.carregando}
                    disabled={t.desabilitada || (ocupado && !t.carregando)}
                    onClick={async () => {
                      await t.aoEscolher();
                      definirDialogo(null);
                    }}
                  >
                    {t.rotulo}
                  </Botao>
                ))}
              </div>
            ))}
        </div>
      </Modal>
    </div>
  );
}
