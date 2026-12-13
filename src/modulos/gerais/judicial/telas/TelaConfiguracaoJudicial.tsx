import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  RodapeCartao,
  RodapeEdicaoPagina,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ConfiguracaoJudicial } from '../tipos';

const CONFIG_VAZIA: ConfiguracaoJudicial = {
  fases: [],
  tiposAcao: [],
};

export default function TelaConfiguracaoJudicial() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('judicial:config:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoJudicial | null>(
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
      const dados = await servicoJudicialApi.obterConfiguracao();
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

  function moverFase(indice: number, direcao: -1 | 1) {
    edicao.atualizar((atual) => {
      const alvo = indice + direcao;
      if (alvo < 0 || alvo >= atual.fases.length) return atual;
      const copia = [...atual.fases];
      [copia[indice], copia[alvo]] = [copia[alvo], copia[indice]];
      return {
        ...atual,
        fases: copia.map((f, i) => ({ ...f, ordem: i + 1 })),
      };
    });
  }

  function adicionarFase() {
    seq.current += 1;
    const chave = `fase-nova-${seq.current}`;
    focoPendente.current = chave;
    edicao.atualizar((atual) => ({
      ...atual,
      fases: [
        ...atual.fases,
        {
          chave,
          rotulo: '',
          ordem: atual.fases.length + 1,
          exito: false,
          encerra: false,
          ativo: true,
          emUso: false,
        },
      ],
    }));
  }

  function adicionarTipoAcao() {
    seq.current += 1;
    const chave = `tipo-novo-${seq.current}`;
    focoPendente.current = chave;
    edicao.atualizar((atual) => ({
      ...atual,
      tiposAcao: [
        ...atual.tiposAcao,
        { chave, rotulo: '', ativo: true, emUso: false },
      ],
    }));
  }

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoJudicialApi.salvarConfiguracao(rascunho);
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  const fasesAtivas = cfg.fases.filter((f) => f.ativo).length;
  const tiposAtivos = cfg.tiposAcao.filter((t) => t.ativo).length;

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Judicial', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao
              variante="secundaria"
              icone="arrow-left"
              onClick={() => irPara('/judicial')}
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

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo={
            <span className="inline-flex items-center gap-2">
              <span>Fases</span>
              <Selo tom="neutro" semIcone>
                {fasesAtivas === 1 ? '1 ativa' : `${fasesAtivas} ativas`}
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
                onClick={adicionarFase}
              >
                Fase
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao className="space-y-2.5">
          {edicao.editando ? (
            cfg.fases.map((f, i) => (
              <div
                key={f.chave}
                className={`flex flex-wrap items-center gap-3 rounded-lg border border-borda px-3 py-2.5 ${
                  f.ativo
                    ? 'bg-superficie'
                    : 'bg-superficie-elevada/50 opacity-70'
                }`}
              >
                <div className="flex items-center gap-1">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="arrow-up"
                    apenasIcone
                    aria-label={`Subir fase ${f.rotulo || i + 1}`}
                    disabled={edicao.salvando || i === 0}
                    onClick={() => moverFase(i, -1)}
                  />
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="arrow-down"
                    apenasIcone
                    aria-label={`Descer fase ${f.rotulo || i + 1}`}
                    disabled={edicao.salvando || i === cfg.fases.length - 1}
                    onClick={() => moverFase(i, 1)}
                  />
                </div>

                <Campo
                  aria-label={`Nome da fase ${i + 1}`}
                  caixa="livre"
                  maxCaracteres={80}
                  placeholder="Nome da fase"
                  className="min-w-48 flex-1"
                  disabled={edicao.salvando}
                  valor={f.rotulo}
                  inputRef={(el) => {
                    refsInputs.current[f.chave] = el;
                  }}
                  aoMudar={(v) => {
                    edicao.atualizar((atual) => ({
                      ...atual,
                      fases: atual.fases.map((x, idx) =>
                        idx === i ? { ...x, rotulo: v } : x,
                      ),
                    }));
                    edicao.limparErro(`fases.${i}.rotulo`);
                  }}
                  erro={edicao.erros[`fases.${i}.rotulo`]}
                />

                <div className="flex flex-wrap items-center gap-4">
                  <Caixa
                    rotulo="Êxito"
                    marcado={f.exito}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) =>
                      edicao.atualizar((atual) => ({
                        ...atual,
                        fases: atual.fases.map((x, idx) =>
                          idx === i
                            ? { ...x, exito: v, encerra: v ? false : x.encerra }
                            : x,
                        ),
                      }))
                    }
                  />
                  <Caixa
                    rotulo="Encerra"
                    marcado={f.encerra}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) =>
                      edicao.atualizar((atual) => ({
                        ...atual,
                        fases: atual.fases.map((x, idx) =>
                          idx === i
                            ? { ...x, encerra: v, exito: v ? false : x.exito }
                            : x,
                        ),
                      }))
                    }
                  />
                  <Alternador
                    ariaLabel={`Fase ativa ${f.rotulo || i + 1}`}
                    ligado={f.ativo}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) =>
                      edicao.atualizar((atual) => ({
                        ...atual,
                        fases: atual.fases.map((x, idx) =>
                          idx === i ? { ...x, ativo: v } : x,
                        ),
                      }))
                    }
                  />
                  <div className="flex h-8 w-8 items-center justify-center">
                    {f.emUso ? (
                      <Dica rotulo="Em uso">Em uso</Dica>
                    ) : (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label={`Remover fase ${f.rotulo || i + 1}`}
                        disabled={edicao.salvando}
                        onClick={() =>
                          edicao.atualizar((atual) => ({
                            ...atual,
                            fases: atual.fases
                              .filter((_, idx) => idx !== i)
                              .map((x, idx) => ({ ...x, ordem: idx + 1 })),
                          }))
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : cfg.fases.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma fase</p>
          ) : (
            <ol className="space-y-2">
              {cfg.fases.map((f, i) => (
                <li
                  key={f.chave}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm ${
                    f.ativo
                      ? 'bg-superficie text-texto'
                      : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 shrink-0 text-center text-xs tabular-nums text-texto-suave">
                      {i + 1}
                    </span>
                    <span className="truncate font-medium">
                      {f.rotulo || '—'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {f.exito && (
                      <Selo tom="sucesso" semIcone>
                        Êxito
                      </Selo>
                    )}
                    {f.encerra && (
                      <Selo tom="alerta" semIcone>
                        Encerra
                      </Selo>
                    )}
                    {f.emUso && (
                      <Selo tom="neutro" semIcone>
                        Em uso
                      </Selo>
                    )}
                    <Selo tom={f.ativo ? 'sucesso' : 'neutro'} semIcone>
                      {f.ativo ? 'Ativa' : 'Inativa'}
                    </Selo>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CorpoCartao>
        {edicao.erros.fases && (
          <RodapeCartao>
            <p role="alert" className="text-sm text-perigo">
              {edicao.erros.fases}
            </p>
          </RodapeCartao>
        )}
      </Cartao>

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo={
            <span className="inline-flex items-center gap-2">
              <span>Tipos de ação</span>
              <Selo tom="neutro" semIcone>
                {tiposAtivos === 1 ? '1 ativo' : `${tiposAtivos} ativos`}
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
                onClick={adicionarTipoAcao}
              >
                Tipo de ação
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {cfg.tiposAcao.map((t, i) => (
                <div
                  key={t.chave}
                  className={`flex items-center gap-2.5 rounded-lg border border-borda px-3 py-2.5 ${
                    t.ativo
                      ? 'bg-superficie'
                      : 'bg-superficie-elevada/50 opacity-70'
                  }`}
                >
                  <Campo
                    aria-label={`Tipo de ação ${i + 1}`}
                    caixa="livre"
                    maxCaracteres={80}
                    placeholder="Nome do tipo de ação"
                    className="min-w-0 flex-1"
                    disabled={edicao.salvando}
                    valor={t.rotulo}
                    inputRef={(el) => {
                      refsInputs.current[t.chave] = el;
                    }}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({
                        ...atual,
                        tiposAcao: atual.tiposAcao.map((x, idx) =>
                          idx === i ? { ...x, rotulo: v } : x,
                        ),
                      }));
                      edicao.limparErro(`tiposAcao.${i}.rotulo`);
                    }}
                    erro={edicao.erros[`tiposAcao.${i}.rotulo`]}
                  />
                  <Alternador
                    ariaLabel={`Tipo ativo ${t.rotulo || i + 1}`}
                    ligado={t.ativo}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) =>
                      edicao.atualizar((atual) => ({
                        ...atual,
                        tiposAcao: atual.tiposAcao.map((x, idx) =>
                          idx === i ? { ...x, ativo: v } : x,
                        ),
                      }))
                    }
                  />
                  <div className="flex h-8 w-8 items-center justify-center">
                    {t.emUso ? (
                      <Dica rotulo="Em uso">Em uso</Dica>
                    ) : (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label={`Remover tipo ${t.rotulo || i + 1}`}
                        disabled={edicao.salvando}
                        onClick={() =>
                          edicao.atualizar((atual) => ({
                            ...atual,
                            tiposAcao: atual.tiposAcao.filter(
                              (_, idx) => idx !== i,
                            ),
                          }))
                        }
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : cfg.tiposAcao.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum tipo de ação</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {cfg.tiposAcao.map((t) => (
                <li
                  key={t.chave}
                  className={`flex items-center justify-between gap-2 rounded-lg border border-borda px-3 py-2 text-sm ${
                    t.ativo
                      ? 'bg-superficie text-texto'
                      : 'bg-superficie-elevada/50 text-texto-suave opacity-70'
                  }`}
                >
                  <span className="min-w-0 truncate">{t.rotulo || '—'}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {t.emUso && (
                      <Selo tom="neutro" semIcone>
                        Em uso
                      </Selo>
                    )}
                    <Selo tom={t.ativo ? 'sucesso' : 'neutro'} semIcone>
                      {t.ativo ? 'Ativo' : 'Inativo'}
                    </Selo>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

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
