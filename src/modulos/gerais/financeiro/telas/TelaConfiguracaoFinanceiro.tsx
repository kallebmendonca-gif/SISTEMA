import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  RodapeEdicaoPagina,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  CATEGORIAS_LANCAMENTO,
  ORDEM_CATEGORIAS,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { CategoriaLancamento, ConfiguracaoFinanceiro } from '../tipos';

const CONFIG_VAZIA: ConfiguracaoFinanceiro = {
  subcategorias: [],
};

export default function TelaConfiguracaoFinanceiro() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('financeiro:config:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoFinanceiro | null>(
    null,
  );
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);

  const seq = useRef(0);
  const focoPendente = useRef<string | null>(null);
  const refsInputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await servicoFinanceiroApi.obterConfiguracao();
      definirOriginal(dados);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  useEffect(() => {
    const chave = focoPendente.current;
    if (!chave) return;
    focoPendente.current = null;
    requestAnimationFrame(() => refsInputs.current[chave]?.focus());
  }, [edicao.rascunho]);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) return <EstadoCarregando />;

  const cfg = edicao.editando ? edicao.rascunho : original;
  const classeCartao = edicao.editando
    ? 'border-primaria ring-1 ring-primaria/20'
    : undefined;

  function adicionarSubcategoria(categoria: CategoriaLancamento) {
    seq.current += 1;
    const chave = `sub-nova-${seq.current}`;
    focoPendente.current = chave;
    edicao.atualizar((atual) => ({
      subcategorias: [
        ...atual.subcategorias,
        { chave, categoria, rotulo: '', ativo: true, emUso: false },
      ],
    }));
  }

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(rascunho);
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Financeiro', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao
              variante="secundaria"
              icone="arrow-left"
              onClick={() => irPara('/financeiro')}
            >
              Voltar
            </Botao>
            <BotaoEditarPagina
              podeEditar={podeEditar}
              editando={edicao.editando}
              outroEmEdicao={edicao.outroEmEdicao}
              aoEditar={edicao.editar}
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ORDEM_CATEGORIAS.map((cat) => {
          const itens = cfg.subcategorias
            .map((sub, indiceGlobal) => ({ sub, indiceGlobal }))
            .filter(({ sub }) => sub.categoria === cat);
          const ativos = itens.filter(({ sub }) => sub.ativo).length;

          return (
            <Cartao key={cat} className={classeCartao}>
              <CabecalhoCartao
                titulo={
                  <span className="inline-flex items-center gap-2">
                    <span>{CATEGORIAS_LANCAMENTO[cat].rotulo}</span>
                    <Selo tom="neutro" semIcone>
                      {ativos === 1 ? '1 ativa' : `${ativos} ativas`}
                    </Selo>
                  </span>
                }
                acoes={
                  edicao.editando ? (
                    <Botao
                      variante="secundaria"
                      tamanho="sm"
                      icone="plus"
                      disabled={edicao.salvando}
                      onClick={() => adicionarSubcategoria(cat)}
                    >
                      Subcategoria
                    </Botao>
                  ) : undefined
                }
              />
              <CorpoCartao className="space-y-2.5">
                {itens.length === 0 ? (
                  <p className="text-sm text-texto-suave">
                    Nenhuma subcategoria
                  </p>
                ) : edicao.editando ? (
                  itens.map(({ sub, indiceGlobal }) => (
                    <div
                      key={sub.chave}
                      className={`flex items-center gap-2.5 rounded-lg border border-borda px-3 py-2.5 ${
                        sub.ativo
                          ? 'bg-superficie'
                          : 'bg-superficie-elevada/50 opacity-70'
                      }`}
                    >
                      <Campo
                        aria-label={`Subcategoria ${sub.rotulo || indiceGlobal + 1}`}
                        caixa="livre"
                        maxCaracteres={80}
                        placeholder="Nome da subcategoria"
                        className="min-w-0 flex-1"
                        disabled={edicao.salvando}
                        valor={sub.rotulo}
                        inputRef={(el) => {
                          refsInputs.current[sub.chave] = el;
                        }}
                        aoMudar={(v) => {
                          edicao.atualizar((atual) => ({
                            subcategorias: atual.subcategorias.map((x, idx) =>
                              idx === indiceGlobal ? { ...x, rotulo: v } : x,
                            ),
                          }));
                          edicao.limparErro(
                            `subcategorias.${indiceGlobal}.rotulo`,
                          );
                        }}
                        erro={
                          edicao.erros[`subcategorias.${indiceGlobal}.rotulo`]
                        }
                      />
                      <Alternador
                        ariaLabel={`Ativa ${sub.rotulo || indiceGlobal + 1}`}
                        ligado={sub.ativo}
                        desabilitado={edicao.salvando}
                        aoMudar={(v) =>
                          edicao.atualizar((atual) => ({
                            subcategorias: atual.subcategorias.map((x, idx) =>
                              idx === indiceGlobal ? { ...x, ativo: v } : x,
                            ),
                          }))
                        }
                      />
                      <div className="flex h-8 w-8 items-center justify-center">
                        {sub.emUso ? (
                          <Dica rotulo="Em uso">Em uso</Dica>
                        ) : (
                          <Botao
                            variante="fantasma"
                            tamanho="sm"
                            icone="trash"
                            apenasIcone
                            aria-label={`Remover ${sub.rotulo || 'subcategoria'}`}
                            disabled={edicao.salvando}
                            onClick={() =>
                              edicao.atualizar((atual) => ({
                                subcategorias: atual.subcategorias.filter(
                                  (_, idx) => idx !== indiceGlobal,
                                ),
                              }))
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <ul className="space-y-2">
                    {itens.map(({ sub }) => (
                      <li
                        key={sub.chave}
                        className={`flex items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm ${
                          sub.ativo
                            ? 'bg-superficie text-texto'
                            : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                        }`}
                      >
                        <span className="min-w-0 truncate">
                          {sub.rotulo || '—'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {sub.emUso && (
                            <Selo tom="neutro" semIcone>
                              Em uso
                            </Selo>
                          )}
                          <Selo tom={sub.ativo ? 'sucesso' : 'neutro'} semIcone>
                            {sub.ativo ? 'Ativa' : 'Inativa'}
                          </Selo>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CorpoCartao>
            </Cartao>
          );
        })}
      </div>

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}
