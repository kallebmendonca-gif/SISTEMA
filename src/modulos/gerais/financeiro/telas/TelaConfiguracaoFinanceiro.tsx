import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  Modal,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  CATEGORIAS_LANCAMENTO,
  ORDEM_CATEGORIAS,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { CategoriaLancamento, ConfiguracaoFinanceiro } from '../tipos';

export default function TelaConfiguracaoFinanceiro() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoFinanceiro | null>(
    null,
  );
  const [cfg, definirCfg] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [confirmarSaida, definirConfirmarSaida] = useState(false);

  const seq = useRef(0);
  const focoPendente = useRef<string | null>(null);
  const refsInputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await servicoFinanceiroApi.obterConfiguracao();
      definirOriginal(dados);
      definirCfg(dados);
      definirErros({});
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
  }, [cfg]);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!cfg || !original) return <EstadoCarregando />;

  const mudou = JSON.stringify(cfg) !== JSON.stringify(original);

  function adicionarSubcategoria(categoria: CategoriaLancamento) {
    if (!cfg) return;
    seq.current += 1;
    const chave = `sub-nova-${seq.current}`;
    focoPendente.current = chave;
    definirCfg({
      subcategorias: [
        ...cfg.subcategorias,
        { chave, categoria, rotulo: '', ativo: true, emUso: false },
      ],
    });
  }

  async function salvar() {
    if (!cfg) return;
    definirSalvando(true);
    definirErros({});
    try {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(cfg);
      definirOriginal(salvo);
      definirCfg(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao salvar',
      });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Financeiro', 'Configuração']}
        acoes={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() =>
              mudou ? definirConfirmarSaida(true) : irPara('/financeiro')
            }
          >
            Voltar
          </Botao>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ORDEM_CATEGORIAS.map((cat) => {
          const itens = cfg.subcategorias
            .map((sub, indiceGlobal) => ({ sub, indiceGlobal }))
            .filter(({ sub }) => sub.categoria === cat);
          const ativos = itens.filter(({ sub }) => sub.ativo).length;

          return (
            <Cartao key={cat}>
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
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="plus"
                    disabled={salvando}
                    onClick={() => adicionarSubcategoria(cat)}
                  >
                    Subcategoria
                  </Botao>
                }
              />
              <CorpoCartao className="space-y-2.5">
                {itens.length === 0 ? (
                  <p className="text-sm text-texto-suave">
                    Nenhuma subcategoria
                  </p>
                ) : (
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
                        disabled={salvando}
                        valor={sub.rotulo}
                        inputRef={(el) => {
                          refsInputs.current[sub.chave] = el;
                        }}
                        aoMudar={(v) =>
                          definirCfg({
                            subcategorias: cfg.subcategorias.map((x, idx) =>
                              idx === indiceGlobal ? { ...x, rotulo: v } : x,
                            ),
                          })
                        }
                        erro={erros[`subcategorias.${indiceGlobal}.rotulo`]}
                      />
                      <Alternador
                        ariaLabel={`Ativa ${sub.rotulo || indiceGlobal + 1}`}
                        ligado={sub.ativo}
                        desabilitado={salvando}
                        aoMudar={(v) =>
                          definirCfg({
                            subcategorias: cfg.subcategorias.map((x, idx) =>
                              idx === indiceGlobal ? { ...x, ativo: v } : x,
                            ),
                          })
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
                            disabled={salvando}
                            onClick={() =>
                              definirCfg({
                                subcategorias: cfg.subcategorias.filter(
                                  (_, idx) => idx !== indiceGlobal,
                                ),
                              })
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CorpoCartao>
            </Cartao>
          );
        })}
      </div>

      <div className="flex justify-end border-t border-borda pt-4">
        <Botao
          variante="primaria"
          icone="save"
          disabled={!mudou || salvando}
          carregando={salvando}
          onClick={() => void salvar()}
        >
          Salvar
        </Botao>
      </div>

      <Modal
        aberto={confirmarSaida}
        aoFechar={() => definirConfirmarSaida(false)}
        titulo="Alterações não salvas"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirConfirmarSaida(false)}
            >
              Continuar editando
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                definirConfirmarSaida(false);
                irPara('/financeiro');
              }}
            >
              Sair sem salvar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          As alterações feitas ainda não foram salvas.
        </p>
      </Modal>
    </div>
  );
}
