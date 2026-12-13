import { useCallback, useEffect, useState } from 'react';
import {
  Abas,
  Botao,
  Campo,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { servicoClientes } from '../../clientes/servicos/provedorClientes';
import { CAMPOS_CONFERENCIA, camposDoItem, rotuloCampo } from '../../clientes/servicos/camposConferencia';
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
  campos?: string[];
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

function EditorLista({
  modulo,
  podeEditar,
}: {
  modulo: ModuloValidacao;
  podeEditar: boolean;
}) {
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ItemEdicao[]>([]);
  const [documentos, definirDocumentos] = useState<string[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const edicao = useModoEdicao(original);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const r = await servicoClientes.obterListaValidacao(modulo);
      definirOriginal(r.itens.map((i) => ({ ...i, chave: i.id })));
      definirDocumentos(r.documentos);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [modulo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function atualizar(chave: string, parcial: Partial<ItemEdicao>) {
    edicao.atualizar((atual) =>
      atual.map((i) => (i.chave === chave ? { ...i, ...parcial } : i)),
    );
  }

  function mover(indice: number, passo: -1 | 1) {
    edicao.atualizar((atual) => {
      const destino = indice + passo;
      if (destino < 0 || destino >= atual.length) return atual;
      const copia = [...atual];
      const [item] = copia.splice(indice, 1);
      copia.splice(destino, 0, item);
      return copia;
    });
    edicao.definirErros({});
  }

  async function salvar() {
    await edicao.executarSalvamento(async (itens) => {
      const r = await servicoClientes.salvarListaValidacao(
        modulo,
        itens.map((i) => ({
          ...(i.id ? { id: i.id } : {}),
          rotulo: i.rotulo.trim(),
          documentos: i.documentos,
          campos: camposDoItem({ ...i, id: i.id ?? i.chave }),
        })),
      );
      const proximos = r.itens.map((i) => ({ ...i, chave: i.id }));
      definirOriginal(proximos);
      definirDocumentos(r.documentos);
      notificar({ tom: 'sucesso', titulo: 'Lista salva' });
      return proximos;
    });
  }

  const itens = edicao.editando ? edicao.rascunho : original;

  return (
    <CartaoEditavel
      titulo="Lista de validação"
      podeEditar={podeEditar && !carregando && !erro}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        carregando ? (
          <EstadoCarregando variante="linhas" quantidade={5} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
        ) : itens.length === 0 ? (
          <EstadoVazio icone="check-circle" titulo="Nenhum item" />
        ) : (
          <ol className="space-y-2">
            {itens.map((item, n) => (
              <li
                key={item.chave}
                className="flex items-start gap-3 rounded-padrao border border-borda bg-superficie px-3 py-2.5"
              >
                <span className="mt-0.5 w-6 shrink-0 text-center text-xs tabular-nums text-texto-suave">
                  {n + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-sm font-medium text-texto">
                    {item.rotulo || '—'}
                  </p>
                  {item.documentos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.documentos.map((d) => (
                        <Selo key={d} tom="neutro" semIcone>
                          {d}
                        </Selo>
                      ))}
                    </div>
                  )}
                  {camposDoItem({ ...item, id: item.chave }).length > 0 && (
                    <p className="text-xs text-texto-suave">{camposDoItem({ ...item, id: item.chave }).map(rotuloCampo).join(' · ')}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )
      }
      edicao={
        <div className="space-y-3">
          {edicao.erros.itens && (
            <p role="alert" className="text-sm text-perigo">
              {edicao.erros.itens}
            </p>
          )}
          {itens.length === 0 ? (
            <EstadoVazio icone="check-circle" titulo="Nenhum item" />
          ) : (
            <ol className="space-y-2">
              {itens.map((item, n) => (
                <li
                  key={item.chave}
                  className="flex items-start gap-2 rounded-padrao border border-borda bg-superficie-elevada/40 p-2.5"
                >
                  <span className="mt-2 w-6 shrink-0 text-center text-xs tabular-nums text-texto-suave">
                    {n + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <Campo
                      aria-label={`Item ${n + 1}`}
                      valor={item.rotulo}
                      maxLength={80}
                      disabled={edicao.salvando}
                      erro={edicao.erros[`itens.${n}.rotulo`]}
                      aoMudar={(rotulo) => {
                        atualizar(item.chave, { rotulo });
                        edicao.limparErro(`itens.${n}.rotulo`);
                      }}
                    />
                    {documentos.length > 0 && (
                      <Alternaveis
                        rotulo="Documentos"
                        opcoes={documentos.map((d) => ({ id: d, rotulo: d }))}
                        marcados={item.documentos}
                        desabilitado={edicao.salvando}
                        erro={edicao.erros[`itens.${n}.documentos`]}
                        aoMudar={(docs) => atualizar(item.chave, { documentos: docs })}
                      />
                    )}
                    <Alternaveis
                      rotulo="Campos"
                      opcoes={CAMPOS_CONFERENCIA.map((c) => ({ id: c.id, rotulo: c.rotulo }))}
                      marcados={camposDoItem({ ...item, id: item.id ?? item.chave })}
                      desabilitado={edicao.salvando}
                      erro={edicao.erros[`itens.${n}.campos`]}
                      aoMudar={(campos) => atualizar(item.chave, { campos })}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="chevron-up"
                      apenasIcone
                      aria-label="Subir"
                      disabled={edicao.salvando || n === 0}
                      onClick={() => mover(n, -1)}
                    />
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="chevron-down"
                      apenasIcone
                      aria-label="Descer"
                      disabled={edicao.salvando || n === itens.length - 1}
                      onClick={() => mover(n, 1)}
                    />
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label="Remover"
                      disabled={edicao.salvando}
                      onClick={() => {
                        edicao.atualizar((atual) =>
                          atual.filter((i) => i.chave !== item.chave),
                        );
                        edicao.definirErros({});
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="plus"
            disabled={edicao.salvando || itens.length >= 30}
            onClick={() =>
              edicao.atualizar((atual) => [
                ...atual,
                { chave: novaChave(), rotulo: '', documentos: [] },
              ])
            }
          >
            Item
          </Botao>
        </div>
      }
    />
  );
}

function Alternaveis({
  rotulo,
  opcoes,
  marcados,
  desabilitado,
  erro,
  aoMudar,
}: {
  rotulo: string;
  opcoes: Array<{ id: string; rotulo: string }>;
  marcados: string[];
  desabilitado?: boolean;
  erro?: string;
  aoMudar: (marcados: string[]) => void;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium text-texto-suave">{rotulo}</p>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map((o) => {
          const marcado = marcados.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={marcado}
              disabled={desabilitado}
              onClick={() =>
                aoMudar(marcado ? marcados.filter((x) => x !== o.id) : opcoes.map((x) => x.id).filter((x) => x === o.id || marcados.includes(x)))
              }
              className={`cursor-pointer rounded-full border px-2 py-0.5 text-xs transition-colors disabled:cursor-default ${
                marcado
                  ? 'border-primaria bg-primaria/10 text-primaria'
                  : 'border-borda text-texto-suave hover:border-primaria/50 hover:text-texto'
              }`}
            >
              {o.rotulo}
            </button>
          );
        })}
      </div>
      {erro && <p className="text-xs text-perigo">{erro}</p>}
    </div>
  );
}
