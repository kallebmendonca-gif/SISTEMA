import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Caixa } from './Caixa';
import { EstadoCarregando } from './EstadoCarregando';
import { EstadoErro } from './EstadoErro';
import { EstadoVazio } from './EstadoVazio';
import { Icone } from './Icone';

export interface ColunaTabela<T> {
  id: string;
  cabecalho: string;
  alinhamento?: 'esquerda' | 'direita' | 'centro';
  ordenavel?: boolean;
  valorOrdenacao?: (item: T) => string | number;
  classeCabecalho?: string;
  classeCelula?: string;
  renderizar: (item: T) => ReactNode;
}

export interface PaginacaoExternaTabela {
  pagina: number;
  porPagina: number;
  total: number;
  aoMudarPagina: (pagina: number) => void;
}

export interface PropriedadesTabela<T> {
  dados: T[];
  colunas: ColunaTabela<T>[];
  obterChave: (item: T) => string;
  itensPorPagina?: number;
  paginacaoExterna?: PaginacaoExternaTabela;
  selecionavel?: boolean;
  selecionados?: string[];
  aoMudarSelecao?: (ids: string[]) => void;
  acoesLinha?: (item: T) => ReactNode;
  aoClicarLinha?: (item: T) => void;
  carregando?: boolean;
  erro?: string | null;
  aoTentarNovamente?: () => void;
  vazioTitulo?: string;
  vazioDescricao?: string;
  vazioAcao?: ReactNode;
  /** false quando o total já aparece na página (ex.: contador da aba): o rodapé não o repete */
  contagem?: boolean;
  compacta?: boolean;
  className?: string;
}

export function Tabela<T>({
  dados,
  colunas,
  obterChave,
  itensPorPagina = 8,
  paginacaoExterna,
  selecionavel = false,
  selecionados = [],
  aoMudarSelecao,
  acoesLinha,
  aoClicarLinha,
  carregando = false,
  erro = null,
  aoTentarNovamente,
  vazioTitulo = 'Nenhum registro encontrado',
  vazioDescricao,
  vazioAcao,
  compacta = false,
  contagem = true,
  className,
}: PropriedadesTabela<T>) {
  const [ordenacao, definirOrdenacao] = useState<{
    colunaId: string;
    direcao: 'asc' | 'desc';
  } | null>(null);
  const [paginaAtual, definirPaginaAtual] = useState(1);

  const dadosOrdenados = useMemo(() => {
    if (!ordenacao) return dados;
    const coluna = colunas.find((c) => c.id === ordenacao.colunaId);
    if (!coluna || !coluna.valorOrdenacao) return dados;
    const extrair = coluna.valorOrdenacao;
    return [...dados].sort((a, b) => {
      const va = extrair(a);
      const vb = extrair(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return ordenacao.direcao === 'asc' ? va - vb : vb - va;
      }
      const comparacao = String(va).localeCompare(String(vb), 'pt-BR', {
        numeric: true,
        sensitivity: 'base',
      });
      return ordenacao.direcao === 'asc' ? comparacao : -comparacao;
    });
  }, [dados, colunas, ordenacao]);

  const totalRegistros = paginacaoExterna
    ? paginacaoExterna.total
    : dadosOrdenados.length;
  const porPaginaEfetivo = paginacaoExterna
    ? Math.max(1, paginacaoExterna.porPagina)
    : itensPorPagina;
  const totalPaginas = Math.max(
    1,
    Math.ceil(totalRegistros / porPaginaEfetivo),
  );
  const paginaSegura = paginacaoExterna
    ? Math.min(Math.max(1, paginacaoExterna.pagina), totalPaginas)
    : Math.min(paginaAtual, totalPaginas);
  const inicio = (paginaSegura - 1) * porPaginaEfetivo;
  const itensPagina = paginacaoExterna
    ? dadosOrdenados
    : dadosOrdenados.slice(inicio, inicio + porPaginaEfetivo);
  const fim = paginacaoExterna
    ? Math.min(inicio + itensPagina.length, totalRegistros)
    : Math.min(inicio + porPaginaEfetivo, totalRegistros);

  function irParaPagina(novaPagina: number) {
    const segura = Math.min(Math.max(1, novaPagina), totalPaginas);
    if (paginacaoExterna) {
      paginacaoExterna.aoMudarPagina(segura);
    } else {
      definirPaginaAtual(segura);
    }
  }

  function alternarOrdenacao(colunaId: string) {
    if (!paginacaoExterna) {
      definirPaginaAtual(1);
    }
    definirOrdenacao((atual) => {
      if (!atual || atual.colunaId !== colunaId) {
        return { colunaId, direcao: 'asc' };
      }
      if (atual.direcao === 'asc') {
        return { colunaId, direcao: 'desc' };
      }
      return null;
    });
  }

  const chavesPagina = itensPagina.map(obterChave);
  const todosPaginaSelecionados =
    chavesPagina.length > 0 &&
    chavesPagina.every((chave) => selecionados.includes(chave));

  function alternarTodosPagina(marcar: boolean) {
    if (!aoMudarSelecao) return;
    if (marcar) {
      const conjunto = new Set([...selecionados, ...chavesPagina]);
      aoMudarSelecao(Array.from(conjunto));
    } else {
      aoMudarSelecao(selecionados.filter((id) => !chavesPagina.includes(id)));
    }
  }

  function alternarLinha(chave: string, marcar: boolean) {
    if (!aoMudarSelecao) return;
    if (marcar) {
      aoMudarSelecao([...selecionados, chave]);
    } else {
      aoMudarSelecao(selecionados.filter((id) => id !== chave));
    }
  }

  if (carregando) {
    return <EstadoCarregando variante="tabela" quantidade={6} className={className} />;
  }

  if (erro) {
    return (
      <EstadoErro
        mensagem={erro}
        aoTentarNovamente={aoTentarNovamente}
        className={className}
      />
    );
  }

  if (totalRegistros === 0) {
    return (
      <EstadoVazio
        titulo={vazioTitulo}
        descricao={vazioDescricao}
        acao={vazioAcao}
        className={className}
      />
    );
  }

  return (
    <div
      className={juntarClasses(
        'folha rounded-lg border border-borda bg-superficie overflow-hidden',
        // direto no cartão, sem segunda moldura
        '[.cartao>&]:rounded-t-none [.cartao>&]:border-0',
        className,
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-borda bg-primaria-suave">
              {selecionavel && (
                <th className="w-10 px-4 py-2.5">
                  <Caixa
                    marcado={todosPaginaSelecionados}
                    aoMudar={alternarTodosPagina}
                    ariaLabel="Selecionar todos desta página"
                  />
                </th>
              )}
              {colunas.map((coluna) => {
                const ordenada = ordenacao?.colunaId === coluna.id;
                const alinhamento =
                  coluna.alinhamento === 'direita'
                    ? 'text-right'
                    : coluna.alinhamento === 'centro'
                      ? 'text-center'
                      : 'text-left';

                return (
                  <th
                    key={coluna.id}
                    scope="col"
                    className={juntarClasses(
                      compacta ? 'px-2.5 py-2.5' : 'px-4 py-2.5',
                      'text-xs font-medium text-texto-suave whitespace-nowrap',
                      alinhamento,
                      coluna.classeCabecalho,
                    )}
                  >
                    {coluna.ordenavel && coluna.valorOrdenacao ? (
                      <button
                        type="button"
                        onClick={() => alternarOrdenacao(coluna.id)}
                        className={juntarClasses(
                          'inline-flex items-center gap-1.5 hover:text-texto transition-colors',
                          coluna.alinhamento === 'direita' && 'ml-auto',
                        )}
                      >
                        <span>{coluna.cabecalho}</span>
                        <Icone
                          nome={
                            ordenada
                              ? ordenacao.direcao === 'asc'
                                ? 'arrow-up'
                                : 'arrow-down'
                              : 'arrow-up-down'
                          }
                          tamanho={13}
                        />
                      </button>
                    ) : (
                      coluna.cabecalho
                    )}
                  </th>
                );
              })}
              {acoesLinha && (
                <th
                  scope="col"
                  className="px-4 py-2.5 text-right text-xs font-medium text-texto-suave whitespace-nowrap"
                >
                  Ações
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-borda">
            {itensPagina.map((item) => {
              const chave = obterChave(item);
              const marcada = selecionados.includes(chave);
              return (
                <tr
                  key={chave}
                  onClick={aoClicarLinha ? () => aoClicarLinha(item) : undefined}
                  className={juntarClasses(
                    'transition-colors duration-150',
                    aoClicarLinha && 'cursor-pointer',
                    marcada
                      ? 'bg-primaria-suave/60'
                      : 'hover:bg-primaria-suave/50',
                  )}
                >
                  {selecionavel && (
                    <td
                      className="px-4 py-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Caixa
                        marcado={marcada}
                        aoMudar={(m) => alternarLinha(chave, m)}
                        ariaLabel={`Selecionar registro ${chave}`}
                      />
                    </td>
                  )}
                  {colunas.map((coluna, idx) => {
                    const alinhamento =
                      coluna.alinhamento === 'direita'
                        ? 'text-right tabular-nums'
                        : coluna.alinhamento === 'centro'
                          ? 'text-center'
                          : 'text-left';

                    return (
                      <td
                        key={coluna.id}
                        className={juntarClasses(
                          'h-tabela-linha text-texto',
                          compacta ? 'px-2.5 py-2' : 'px-4 py-3',
                          alinhamento,
                          coluna.classeCelula,
                        )}
                      >
                        {idx === 0 && aoClicarLinha ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              aoClicarLinha(item);
                            }}
                            // o botão ocupa a célula e não passa dela: o texto longo trunca em vez de cobrir a coluna seguinte
                            className="block w-full min-w-0 max-w-full text-left font-medium text-texto hover:text-primaria hover:underline transition-colors cursor-pointer"
                          >
                            {coluna.renderizar(item)}
                          </button>
                        ) : (
                          coluna.renderizar(item)
                        )}
                      </td>
                    );
                  })}
                  {acoesLinha && (
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        {acoesLinha(item)}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {(contagem || totalPaginas > 1 || (selecionavel && selecionados.length > 0)) && (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borda px-4 py-3 text-xs text-texto-suave">
        <span className="tabular-nums">
          {contagem
            ? `Mostrando ${inicio + 1}–${fim} de ${totalRegistros} ${totalRegistros === 1 ? 'registro' : 'registros'}`
            : totalPaginas > 1
              ? `${inicio + 1}–${fim}`
              : ''}
          {selecionavel && selecionados.length > 0
            ? `${contagem || totalPaginas > 1 ? ' · ' : ''}${selecionados.length} selecionado(s)`
            : ''}
        </span>

        {totalPaginas > 1 && (
          <div className="flex items-center gap-1.5">
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="chevron-left"
              disabled={paginaSegura <= 1}
              onClick={() => irParaPagina(paginaSegura - 1)}
            >
              Anterior
            </Botao>
            <span className="px-2 font-medium text-texto tabular-nums">
              {paginaSegura} / {totalPaginas}
            </span>
            <Botao
              variante="secundaria"
              tamanho="sm"
              iconeDireita="chevron-right"
              disabled={paginaSegura >= totalPaginas}
              onClick={() => irParaPagina(paginaSegura + 1)}
            >
              Próxima
            </Botao>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
