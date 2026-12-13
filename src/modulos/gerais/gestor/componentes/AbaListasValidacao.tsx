import { useCallback, useEffect, useState } from 'react';
import {
  Abas,
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoClientes } from '../../clientes/servicos/provedorClientes';
import type { ModuloValidacao } from '../../clientes/tipos';

const MODULOS: Array<{ id: ModuloValidacao; rotulo: string }> = [
  { id: 'defeso', rotulo: 'Defeso' },
  { id: 'previdenciario', rotulo: 'Previdenciário' },
];

interface ItemEdicao {
  chave: string;
  id?: string;
  rotulo: string;
  documentos: string[];
}

let sequencia = 0;
const novaChave = () => `novo-${++sequencia}`;

export function AbaListasValidacao({ podeEditar }: { podeEditar: boolean }) {
  const [modulo, definirModulo] = useState<ModuloValidacao>('defeso');
  return (
    <div className="space-y-4">
      <Abas
        itens={MODULOS.map((m) => ({ id: m.id, rotulo: m.rotulo }))}
        ativa={modulo}
        aoSelecionar={(id) => definirModulo(id as ModuloValidacao)}
      />
      <EditorLista key={modulo} modulo={modulo} podeEditar={podeEditar} />
    </div>
  );
}

function EditorLista({ modulo, podeEditar }: { modulo: ModuloValidacao; podeEditar: boolean }) {
  const { notificar } = useAviso();
  const [itens, definirItens] = useState<ItemEdicao[]>([]);
  const [documentos, definirDocumentos] = useState<string[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [alterado, definirAlterado] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const r = await servicoClientes.obterListaValidacao(modulo);
      definirItens(r.itens.map((i) => ({ ...i, chave: i.id })));
      definirDocumentos(r.documentos);
      definirErros({});
      definirAlterado(false);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [modulo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function mudar(proximos: ItemEdicao[]) {
    definirItens(proximos);
    definirAlterado(true);
  }

  function atualizar(chave: string, parcial: Partial<ItemEdicao>) {
    mudar(itens.map((i) => (i.chave === chave ? { ...i, ...parcial } : i)));
  }

  function mover(indice: number, passo: -1 | 1) {
    const destino = indice + passo;
    if (destino < 0 || destino >= itens.length) return;
    const copia = [...itens];
    const [item] = copia.splice(indice, 1);
    copia.splice(destino, 0, item);
    mudar(copia);
    definirErros({});
  }

  async function salvar() {
    definirSalvando(true);
    definirErros({});
    try {
      const r = await servicoClientes.salvarListaValidacao(
        modulo,
        itens.map((i) => ({ ...(i.id ? { id: i.id } : {}), rotulo: i.rotulo.trim(), documentos: i.documentos })),
      );
      definirItens(r.itens.map((i) => ({ ...i, chave: i.id })));
      definirDocumentos(r.documentos);
      definirAlterado(false);
      notificar({ tom: 'sucesso', titulo: 'Lista salva' });
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Lista de validação"
        acoes={
          podeEditar ? (
            <div className="flex items-center gap-2">
              {alterado && (
                <Botao variante="fantasma" tamanho="sm" icone="rotate-ccw" disabled={salvando} onClick={() => void carregar()}>
                  Descartar
                </Botao>
              )}
              <Botao
                variante="primaria"
                tamanho="sm"
                icone="check"
                carregando={salvando}
                disabled={carregando || !alterado}
                onClick={() => void salvar()}
              >
                Salvar
              </Botao>
            </div>
          ) : undefined
        }
      />
      <CorpoCartao>
        {carregando ? (
          <EstadoCarregando variante="linhas" quantidade={5} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
        ) : (
          <div className="space-y-3">
            {erros.itens && (
              <p role="alert" className="text-sm text-perigo">
                {erros.itens}
              </p>
            )}
            {itens.length === 0 ? (
              <EstadoVazio icone="check-circle" titulo="Nenhum item" />
            ) : (
              <ol className="space-y-2">
                {itens.map((item, n) => (
                  <li key={item.chave} className="flex items-start gap-2 rounded-padrao border border-borda bg-superficie-elevada/40 p-2.5">
                    <span className="mt-2 w-6 shrink-0 text-center text-xs tabular-nums text-texto-suave">{n + 1}</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <Campo
                        aria-label={`Item ${n + 1}`}
                        valor={item.rotulo}
                        maxLength={80}
                        disabled={!podeEditar}
                        erro={erros[`itens.${n}.rotulo`]}
                        aoMudar={(rotulo) => atualizar(item.chave, { rotulo })}
                      />
                      {documentos.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1.5">
                            {documentos.map((d) => {
                              const marcado = item.documentos.includes(d);
                              return (
                                <button
                                  key={d}
                                  type="button"
                                  aria-pressed={marcado}
                                  disabled={!podeEditar}
                                  onClick={() =>
                                    atualizar(item.chave, {
                                      documentos: marcado ? item.documentos.filter((x) => x !== d) : [...item.documentos, d],
                                    })
                                  }
                                  className={`rounded-full border px-2 py-0.5 text-xs transition-colors disabled:cursor-default ${
                                    marcado
                                      ? 'border-primaria bg-primaria/10 text-primaria'
                                      : 'border-borda text-texto-suave hover:border-primaria/50 hover:text-texto'
                                  }`}
                                >
                                  {d}
                                </button>
                              );
                            })}
                          </div>
                          {erros[`itens.${n}.documentos`] && (
                            <p className="text-xs text-perigo">{erros[`itens.${n}.documentos`]}</p>
                          )}
                        </div>
                      )}
                    </div>
                    {podeEditar && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Botao variante="fantasma" tamanho="sm" icone="chevron-up" apenasIcone aria-label="Subir" disabled={n === 0} onClick={() => mover(n, -1)} />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="chevron-down"
                          apenasIcone
                          aria-label="Descer"
                          disabled={n === itens.length - 1}
                          onClick={() => mover(n, 1)}
                        />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label="Remover"
                          onClick={() => {
                            mudar(itens.filter((i) => i.chave !== item.chave));
                            definirErros({});
                          }}
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {podeEditar && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={itens.length >= 30}
                onClick={() => mudar([...itens, { chave: novaChave(), rotulo: '', documentos: [] }])}
              >
                Item
              </Botao>
            )}
          </div>
        )}
      </CorpoCartao>
    </Cartao>
  );
}
