import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import {
  formatarDataBr,
  formatarMoedaBrl,
} from '../../../../design-system/utilitarios/mascaras';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { parsearMoedaBrl } from '../../../gerais/rh/servicos/regrasEquipe';
import {
  calcularParcelasHonorario,
  extrairQuantidadesParcelasAtivas,
  formatarLinhaPreviaHonorario,
  normalizarDiaMes,
  periodoDoAno,
  portariaBienio,
  ROTULO_AGUA,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type {
  CicloEditavel,
  ConfiguracaoDefesoEditavel,
  HonorariosEditaveis,
  PortariaEditavel,
} from '../tipos';

const CONFIG_VAZIA: ConfiguracaoDefesoEditavel = {
  cicloAtual: '',
  cicloEntrada: '',
  abrirDias: '',
  fecharDias: '',
  ciclos: [],
  portarias: [],
};

const ROTULO_COBRANCA_METADE = {
  dividir: 'Em cada parcela',
  primeira: 'Tudo na 1ª parcela',
} as const;

const ROTULO_COBRANCA_MANUTENCAO = {
  primeira: 'Tudo na 1ª parcela',
  dividir: 'Dividido pelas parcelas',
} as const;

const OPCOES_COBRANCA_METADE = [
  { valor: 'dividir', rotulo: ROTULO_COBRANCA_METADE.dividir },
  { valor: 'primeira', rotulo: ROTULO_COBRANCA_METADE.primeira },
];

const OPCOES_COBRANCA_MANUTENCAO = [
  { valor: 'primeira', rotulo: ROTULO_COBRANCA_MANUTENCAO.primeira },
  { valor: 'dividir', rotulo: ROTULO_COBRANCA_MANUTENCAO.dividir },
];

/** Ciclos e portarias do Defeso. Abre em leitura; edita após clicar em Editar. */
export default function TelaConfiguracaoDefeso() {
  const { config } = useConfiguracao();
  const { irPara, voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('defeso:config:editar');
  const { notificar } = useAviso();

  const [original, definirOriginal] =
    useState<ConfiguracaoDefesoEditavel | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);

  async function carregar() {
    definirErroCarga(null);
    try {
      const c = await servicoDefesoApi.obterConfiguracao();
      definirOriginal(c);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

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
  const titulo = config.escritorio.rotulos.defeso ?? 'Defeso';
  const classeCartao = edicao.editando
    ? 'border-primaria ring-1 ring-primaria/20'
    : undefined;

  const mudarCiclo = (i: number, rotulo: string) => {
    edicao.atualizar((atual) => ({
      ...atual,
      ciclos: atual.ciclos.map((c, k) => (k === i ? { ...c, rotulo } : c)),
    }));
    edicao.limparErro(`ciclos.${i}.rotulo`);
  };

  const novoCiclo = () => {
    edicao.atualizar((atual) => {
      const ultimo = Math.max(
        new Date().getFullYear() - 1,
        ...atual.ciclos.map((c) => Number(c.id) || 0),
      );
      const id = String(ultimo + 1);
      const anterior = [...atual.ciclos].sort((a, b) =>
        b.id.localeCompare(a.id),
      )[0];
      const honorarios: HonorariosEditaveis = anterior
        ? { ...anterior.honorarios }
        : {
            metade: '',
            manutencao: '',
            metadeCobranca: 'dividir',
            manutencaoCobranca: 'primeira',
          };
      return {
        ...atual,
        ciclos: [
          ...atual.ciclos,
          { id, rotulo: `Ciclo ${id}`, honorarios, emUso: false },
        ],
      };
    });
  };

  const mudarHonorarios = (i: number, m: Partial<HonorariosEditaveis>) => {
    edicao.atualizar((atual) => ({
      ...atual,
      ciclos: atual.ciclos.map((c: CicloEditavel, k) =>
        k === i ? { ...c, honorarios: { ...c.honorarios, ...m } } : c,
      ),
    }));
    edicao.limparErro(
      ...Object.keys(m).map(
        (chave) =>
          `ciclos.${i}.honorarios.${chave.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)}`,
      ),
    );
  };

  const mudarPortaria = (i: number, m: Partial<PortariaEditavel>) => {
    edicao.atualizar((atual) => ({
      ...atual,
      portarias: atual.portarias.map((p, k) => (k === i ? { ...p, ...m } : p)),
    }));
    edicao.limparErro(...Object.keys(m).map((chave) => `portarias.${i}.${chave}`));
  };

  const automatico =
    cfg.abrirDias.trim() !== '' && cfg.fecharDias.trim() !== '';
  const ciclosOrdenados = cfg.ciclos
    .map((c, i) => ({ c, i }))
    .sort((a, b) => b.c.id.localeCompare(a.c.id));

  const mapaRotuloCiclo = new Map(
    cfg.ciclos.map((c) => [c.id, c.rotulo || c.id]),
  );
  const cicloMaisAntigoId = ciclosOrdenados.map((x) => x.c.id).sort()[0] ?? '';
  const cicloEmAndamentoId = cfg.cicloAtual || cicloMaisAntigoId;
  const quantidadesParcelas = extrairQuantidadesParcelasAtivas(cfg.portarias);

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      await servicoDefesoApi.salvarConfiguracao(rascunho);
      await recarregarSessao();
      const recarregado = await servicoDefesoApi.obterConfiguracao();
      definirOriginal(recarregado);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregado;
    });
  }

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={`${titulo} · Configuração`}
        trilha={['Início', titulo, 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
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

      {/* Janela dos ciclos */}
      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Janela dos ciclos" />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Campo
                rotulo="Abre · dias antes do início"
                tipo="numero"
                disabled={edicao.salvando}
                valor={cfg.abrirDias}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({
                    ...atual,
                    abrirDias: v.replace(/\D/g, '').slice(0, 3),
                  }));
                  edicao.limparErro('abrir_dias');
                }}
                erro={edicao.erros.abrir_dias}
              />
              <Campo
                rotulo="Fecha · dias antes do fim"
                tipo="numero"
                disabled={edicao.salvando}
                valor={cfg.fecharDias}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({
                    ...atual,
                    fecharDias: v.replace(/\D/g, '').slice(0, 3),
                  }));
                  edicao.limparErro('fechar_dias');
                }}
                erro={edicao.erros.fechar_dias}
              />

              {automatico ? (
                <>
                  <dl>
                    <CampoLeitura
                      rotulo="Ciclo em andamento"
                      valor={
                        cicloEmAndamentoId
                          ? (mapaRotuloCiclo.get(cicloEmAndamentoId) ??
                            cicloEmAndamentoId)
                          : null
                      }
                    />
                  </dl>
                  <dl>
                    <CampoLeitura
                      rotulo="Recebe os clientes novos"
                      valor={
                        cfg.cicloEntrada
                          ? (mapaRotuloCiclo.get(cfg.cicloEntrada) ??
                            cfg.cicloEntrada)
                          : null
                      }
                    />
                  </dl>
                </>
              ) : (
                <>
                  <Selecao
                    rotulo="Ciclo em andamento"
                    placeholder="O mais antigo"
                    disabled={edicao.salvando}
                    valor={cfg.cicloAtual}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({ ...atual, cicloAtual: v }));
                      edicao.limparErro('ciclo_atual');
                    }}
                    opcoes={ciclosOrdenados.map(({ c }) => ({
                      valor: c.id,
                      rotulo: c.rotulo || c.id,
                    }))}
                    erro={edicao.erros.ciclo_atual}
                  />
                  <Selecao
                    rotulo="Recebe os clientes novos"
                    placeholder="Nenhum"
                    disabled={edicao.salvando}
                    valor={cfg.cicloEntrada}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({
                        ...atual,
                        cicloEntrada: v,
                      }));
                      edicao.limparErro('ciclo_entrada');
                    }}
                    opcoes={ciclosOrdenados.map(({ c }) => ({
                      valor: c.id,
                      rotulo: c.rotulo || c.id,
                    }))}
                    erro={edicao.erros.ciclo_entrada}
                  />
                </>
              )}
            </div>
          ) : (
            <ListaCamposLeitura colunas={2}>
              <CampoLeitura
                rotulo="Abre · dias antes do início"
                valor={cfg.abrirDias}
                tabular
              />
              <CampoLeitura
                rotulo="Fecha · dias antes do fim"
                valor={cfg.fecharDias}
                tabular
              />
              <CampoLeitura
                rotulo="Ciclo em andamento"
                valor={
                  cicloEmAndamentoId
                    ? (mapaRotuloCiclo.get(cicloEmAndamentoId) ??
                      cicloEmAndamentoId)
                    : null
                }
              />
              <CampoLeitura
                rotulo="Recebe os clientes novos"
                valor={
                  cfg.cicloEntrada
                    ? (mapaRotuloCiclo.get(cfg.cicloEntrada) ??
                      cfg.cicloEntrada)
                    : null
                }
              />
            </ListaCamposLeitura>
          )}
        </CorpoCartao>
      </Cartao>

      {/* Ciclos — um cartão por ciclo, do mais novo para o mais antigo */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-texto">Ciclos</h2>
          {edicao.editando && (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              onClick={novoCiclo}
              disabled={edicao.salvando}
            >
              Ciclo
            </Botao>
          )}
        </div>

        {edicao.erros.ciclos && (
          <p role="alert" className="text-sm text-perigo">
            {edicao.erros.ciclos}
          </p>
        )}

        {ciclosOrdenados.length === 0 ? (
          <Cartao className={classeCartao}>
            <CorpoCartao>
              <p className="text-sm text-texto-suave">Nenhum ciclo</p>
            </CorpoCartao>
          </Cartao>
        ) : (
          <div className="space-y-4">
            {ciclosOrdenados.map(({ c, i }) => {
              const valorMetade = c.honorarios.metade.trim()
                ? parsearMoedaBrl(c.honorarios.metade)
                : 0;
              const valorManutencao = c.honorarios.manutencao.trim()
                ? parsearMoedaBrl(c.honorarios.manutencao)
                : 0;

              const linhasPrevia: Array<{ chave: string; rotulo: string; valores: string }> = [];
              for (const n of quantidadesParcelas) {
                const pMetade = calcularParcelasHonorario(
                  'metade',
                  valorMetade,
                  c.honorarios.metadeCobranca,
                  n,
                );
                if (pMetade.length > 0) {
                  linhasPrevia.push({
                    chave: `metade-${n}`,
                    rotulo: `Metade · ${n} ${n === 1 ? 'parcela' : 'parcelas'}`,
                    valores: formatarLinhaPreviaHonorario(pMetade),
                  });
                }
                const pManutencao = calcularParcelasHonorario(
                  'manutencao',
                  valorManutencao,
                  c.honorarios.manutencaoCobranca,
                  n,
                );
                if (pManutencao.length > 0) {
                  linhasPrevia.push({
                    chave: `aditivo-${n}`,
                    rotulo: `Aditivo · ${n} ${n === 1 ? 'parcela' : 'parcelas'}`,
                    valores: formatarLinhaPreviaHonorario(pManutencao),
                  });
                }
              }

              return (
                <Cartao key={`${c.id}-${i}`} className={classeCartao}>
                  <CabecalhoCartao
                    titulo={
                      edicao.editando ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-xs font-semibold tabular-nums text-texto-suave">
                            {c.id}
                          </span>
                          <Campo
                            aria-label={`Nome do ciclo ${c.id}`}
                            caixa="livre"
                            className="w-56 sm:w-64"
                            disabled={edicao.salvando}
                            valor={c.rotulo}
                            aoMudar={(v) => mudarCiclo(i, v)}
                            erro={
                              edicao.erros[`ciclos.${i}.rotulo`] ??
                              edicao.erros[`ciclos.${i}.id`]
                            }
                          />
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <span>{c.rotulo || `Ciclo ${c.id}`}</span>
                        </span>
                      )
                    }
                    acoes={
                      <div className="flex flex-wrap items-center gap-2">
                        {automatico && c.abertura && c.fechamento && (
                          <span className="text-xs tabular-nums text-texto-suave">
                            {formatarDataBr(c.abertura)} –{' '}
                            {formatarDataBr(c.fechamento)}
                          </span>
                        )}
                        {automatico && c.situacaoJanela && (
                          <Selo
                            tom={
                              c.situacaoJanela === 'aberto'
                                ? 'sucesso'
                                : 'neutro'
                            }
                            semIcone
                          >
                            {c.situacaoJanela === 'aguardando'
                              ? 'Aguardando'
                              : c.situacaoJanela === 'aberto'
                                ? 'Aberto'
                                : 'Fechado'}
                          </Selo>
                        )}
                        {cicloEmAndamentoId === c.id && (
                          <Selo tom="info" semIcone>
                            Em andamento
                          </Selo>
                        )}
                        {cfg.cicloEntrada === c.id && (
                          <Selo tom="sucesso" semIcone>
                            Recebe novos clientes
                          </Selo>
                        )}
                        {edicao.editando &&
                          (c.emUso ? (
                            <Dica rotulo="Em uso">Em uso</Dica>
                          ) : (
                            <Botao
                              variante="fantasma"
                              tamanho="sm"
                              icone="trash"
                              apenasIcone
                              aria-label={`Remover ciclo ${c.id}`}
                              disabled={edicao.salvando}
                              onClick={() =>
                                edicao.atualizar((atual) => ({
                                  ...atual,
                                  ciclos: atual.ciclos.filter(
                                    (_, k) => k !== i,
                                  ),
                                  cicloEntrada:
                                    atual.cicloEntrada === c.id
                                      ? ''
                                      : atual.cicloEntrada,
                                  cicloAtual:
                                    atual.cicloAtual === c.id
                                      ? ''
                                      : atual.cicloAtual,
                                }))
                              }
                            />
                          ))}
                      </div>
                    }
                  />

                  <CorpoCartao className="space-y-4">
                    <div className="overflow-x-auto rounded-lg border border-borda">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-borda bg-superficie-elevada/60 text-left text-xs font-medium text-texto-suave">
                            <th className="px-4 py-2.5">Classificação</th>
                            <th className="px-4 py-2.5">Valor</th>
                            <th className="px-4 py-2.5">Cobrança</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-borda">
                          <tr>
                            <td className="px-4 py-3 font-medium text-texto whitespace-nowrap">
                              Metade
                            </td>
                            <td className="px-4 py-3">
                              {edicao.editando ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <Campo
                                    aria-label={`Valor Metade ciclo ${c.id}`}
                                    tipo="moeda"
                                    className="w-36"
                                    disabled={edicao.salvando}
                                    valor={c.honorarios.metade}
                                    aoMudar={(v) =>
                                      mudarHonorarios(i, { metade: v })
                                    }
                                    erro={
                                      edicao.erros[
                                        `ciclos.${i}.honorarios.metade`
                                      ]
                                    }
                                  />
                                  <span className="text-xs text-texto-suave whitespace-nowrap">
                                    por parcela
                                  </span>
                                </div>
                              ) : valorMetade > 0 ? (
                                <span className="tabular-nums text-texto">
                                  {formatarMoedaBrl(valorMetade)}{' '}
                                  <span className="font-medium text-texto-suave">
                                    por parcela
                                  </span>
                                </span>
                              ) : (
                                <span className="text-texto-suave">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {edicao.editando ? (
                                <Selecao
                                  aria-label={`Cobrança Metade ciclo ${c.id}`}
                                  className="min-w-48"
                                  disabled={edicao.salvando}
                                  valor={c.honorarios.metadeCobranca}
                                  aoMudar={(v) =>
                                    mudarHonorarios(i, {
                                      metadeCobranca:
                                        v === 'primeira'
                                          ? 'primeira'
                                          : 'dividir',
                                    })
                                  }
                                  opcoes={OPCOES_COBRANCA_METADE}
                                />
                              ) : (
                                <span className="text-texto">
                                  {
                                    ROTULO_COBRANCA_METADE[
                                      c.honorarios.metadeCobranca
                                    ]
                                  }
                                </span>
                              )}
                            </td>
                          </tr>

                          <tr>
                            <td className="px-4 py-3 font-medium text-texto whitespace-nowrap">
                              Aditivo/Manutenção
                            </td>
                            <td className="px-4 py-3">
                              {edicao.editando ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <Campo
                                    aria-label={`Valor Aditivo/Manutenção ciclo ${c.id}`}
                                    tipo="moeda"
                                    className="w-36"
                                    disabled={edicao.salvando}
                                    valor={c.honorarios.manutencao}
                                    aoMudar={(v) =>
                                      mudarHonorarios(i, { manutencao: v })
                                    }
                                    erro={
                                      edicao.erros[
                                        `ciclos.${i}.honorarios.manutencao`
                                      ]
                                    }
                                  />
                                  <span className="text-xs text-texto-suave whitespace-nowrap">
                                    no ciclo
                                  </span>
                                </div>
                              ) : valorManutencao > 0 ? (
                                <span className="tabular-nums text-texto">
                                  {formatarMoedaBrl(valorManutencao)}{' '}
                                  <span className="font-medium text-texto-suave">
                                    no ciclo
                                  </span>
                                </span>
                              ) : (
                                <span className="text-texto-suave">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {edicao.editando ? (
                                <Selecao
                                  aria-label={`Cobrança Aditivo/Manutenção ciclo ${c.id}`}
                                  className="min-w-48"
                                  disabled={edicao.salvando}
                                  valor={c.honorarios.manutencaoCobranca}
                                  aoMudar={(v) =>
                                    mudarHonorarios(i, {
                                      manutencaoCobranca:
                                        v === 'dividir'
                                          ? 'dividir'
                                          : 'primeira',
                                    })
                                  }
                                  opcoes={OPCOES_COBRANCA_MANUTENCAO}
                                />
                              ) : (
                                <span className="text-texto">
                                  {
                                    ROTULO_COBRANCA_MANUTENCAO[
                                      c.honorarios.manutencaoCobranca
                                    ]
                                  }
                                </span>
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {linhasPrevia.length > 0 && (
                      <div className="rounded-lg bg-superficie-elevada/50 px-3.5 py-2.5">
                        <dl className="space-y-1 text-xs tabular-nums">
                          {linhasPrevia.map((linha) => (
                            <div
                              key={linha.chave}
                              className="flex flex-wrap items-baseline gap-x-2"
                            >
                              <dt className="text-texto-suave">
                                {linha.rotulo}:
                              </dt>
                              <dd className="font-medium text-texto">
                                {linha.valores}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </CorpoCartao>
                </Cartao>
              );
            })}
          </div>
        )}
      </section>

      {/* Portarias */}
      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Portarias"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicao.salvando}
                onClick={() =>
                  edicao.atualizar((atual) => ({
                    ...atual,
                    portarias: [
                      ...atual.portarias,
                      {
                        numero: '',
                        agua: 'doce',
                        inicio: '',
                        fim: '',
                        ativa: true,
                        periodos: [],
                        parcelas: '',
                        emUso: false,
                      },
                    ],
                  }))
                }
              >
                Portaria
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao className="space-y-3">
          {edicao.editando ? (
            <>
              {cfg.portarias.map((p, i) => {
                const bienio = portariaBienio({
                  inicio: normalizarDiaMes(p.inicio),
                  fim: normalizarDiaMes(p.fim),
                });
                const completa =
                  normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim);
                return (
                  <div
                    key={p.id ?? `nova-${i}`}
                    className={`grid grid-cols-2 items-start gap-3 rounded-lg border border-borda p-3 md:grid-cols-[7rem_10rem_7rem_7rem_6rem_1fr] ${p.ativa ? '' : 'opacity-60'}`}
                  >
                    <Campo
                      rotulo="Número"
                      caixa="livre"
                      inputMode="numeric"
                      maxCaracteres={4}
                      disabled={edicao.salvando}
                      valor={p.numero}
                      aoMudar={(v) =>
                        mudarPortaria(i, { numero: v.replace(/\D/g, '') })
                      }
                      erro={edicao.erros[`portarias.${i}.numero`]}
                    />
                    <Selecao
                      rotulo="Água"
                      disabled={edicao.salvando}
                      valor={p.agua}
                      aoMudar={(v) =>
                        mudarPortaria(i, {
                          agua: v as PortariaEditavel['agua'],
                        })
                      }
                      opcoes={[
                        { valor: 'doce', rotulo: ROTULO_AGUA.doce },
                        { valor: 'salgada', rotulo: ROTULO_AGUA.salgada },
                      ]}
                      erro={edicao.erros[`portarias.${i}.agua`]}
                    />
                    <CampoDiaMes
                      rotulo="Início"
                      valor={p.inicio}
                      desabilitado={edicao.salvando}
                      aoMudar={(v) => mudarPortaria(i, { inicio: v })}
                      erro={edicao.erros[`portarias.${i}.inicio`]}
                    />
                    <CampoDiaMes
                      rotulo="Fim"
                      valor={p.fim}
                      desabilitado={edicao.salvando}
                      aoMudar={(v) => mudarPortaria(i, { fim: v })}
                      erro={edicao.erros[`portarias.${i}.fim`]}
                    />
                    <Campo
                      rotulo="Parcelas"
                      caixa="livre"
                      inputMode="numeric"
                      maxCaracteres={2}
                      disabled={edicao.salvando}
                      valor={p.parcelas}
                      aoMudar={(v) =>
                        mudarPortaria(i, { parcelas: v.replace(/\D/g, '') })
                      }
                      erro={edicao.erros[`portarias.${i}.parcelas`]}
                    />
                    <Periodos
                      portaria={p}
                      completa={Boolean(completa)}
                      desabilitado={edicao.salvando}
                      erro={edicao.erros[`portarias.${i}.periodos`]}
                      aoMudar={(periodos) => mudarPortaria(i, { periodos })}
                    />
                    <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 md:col-span-1 md:pt-7">
                      {completa ? (
                        <Selo tom="info" semIcone>
                          {bienio ? 'Biênio' : 'Ano único'}
                        </Selo>
                      ) : (
                        <Selo tom="alerta" semIcone>
                          Falta início e fim
                        </Selo>
                      )}
                      <div className="flex items-center gap-2">
                        <Alternador
                          rotulo="Ativa"
                          ligado={p.ativa}
                          desabilitado={edicao.salvando}
                          aoMudar={(ativa) => mudarPortaria(i, { ativa })}
                        />
                        {!p.emUso && (
                          <Botao
                            variante="fantasma"
                            tamanho="sm"
                            icone="trash"
                            apenasIcone
                            aria-label={`Remover portaria ${p.numero}`}
                            disabled={edicao.salvando}
                            onClick={() =>
                              edicao.atualizar((atual) => ({
                                ...atual,
                                portarias: atual.portarias.filter(
                                  (_, k) => k !== i,
                                ),
                              }))
                            }
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {edicao.erros.portarias && (
                <p className="text-sm text-perigo">{edicao.erros.portarias}</p>
              )}
              {cfg.portarias.length === 0 && (
                <p className="text-sm text-texto-suave">Nenhuma portaria</p>
              )}
            </>
          ) : cfg.portarias.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma portaria</p>
          ) : (
            cfg.portarias.map((p, i) => {
              const bienio = portariaBienio({
                inicio: normalizarDiaMes(p.inicio),
                fim: normalizarDiaMes(p.fim),
              });
              const completa =
                normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim);
              const periodosOrdenados = [...p.periodos].sort();
              return (
                <div
                  key={p.id ?? `leitura-${i}`}
                  className={`space-y-3 rounded-lg border border-borda p-3 ${p.ativa ? '' : 'opacity-60'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-texto">
                        Portaria {p.numero || '—'}
                      </span>
                      <Selo tom="neutro" semIcone>
                        {ROTULO_AGUA[p.agua]}
                      </Selo>
                      {completa ? (
                        <Selo tom="info" semIcone>
                          {bienio ? 'Biênio' : 'Ano único'}
                        </Selo>
                      ) : (
                        <Selo tom="alerta" semIcone>
                          Falta início e fim
                        </Selo>
                      )}
                    </div>
                    <Selo tom={p.ativa ? 'sucesso' : 'neutro'} semIcone>
                      {p.ativa ? 'Ativa' : 'Inativa'}
                    </Selo>
                  </div>

                  <ListaCamposLeitura colunas={4}>
                    <CampoLeitura rotulo="Início" valor={p.inicio} tabular />
                    <CampoLeitura rotulo="Fim" valor={p.fim} tabular />
                    <CampoLeitura
                      rotulo="Parcelas"
                      valor={p.parcelas}
                      tabular
                    />
                    <CampoLeitura
                      rotulo={
                        completa
                          ? bienio
                            ? 'Biênios do primeiro recebimento'
                            : 'Anos do primeiro recebimento'
                          : 'Primeiro recebimento'
                      }
                      valor={
                        periodosOrdenados.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {periodosOrdenados.map((x) => (
                              <Selo key={x} tom="neutro" semIcone>
                                {x}
                              </Selo>
                            ))}
                          </div>
                        ) : null
                      }
                    />
                  </ListaCamposLeitura>
                </div>
              );
            })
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

      {!edicao.editando && (
        <div className="flex justify-end">
          <Botao
            variante="fantasma"
            onClick={() => irPara(`/defeso/${config.defeso.cicloEntrada ?? ''}`)}
          >
            Ir para o ciclo
          </Botao>
        </div>
      )}
    </div>
  );
}

/** DD/MM: põe a barra sozinho e corrige "1/2" para "01/02" ao sair */
function CampoDiaMes({
  rotulo,
  valor,
  aoMudar,
  erro,
  desabilitado,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  desabilitado?: boolean;
}) {
  return (
    <Campo
      rotulo={rotulo}
      caixa="livre"
      inputMode="numeric"
      placeholder="DD/MM"
      maxCaracteres={5}
      disabled={desabilitado}
      valor={valor}
      aoMudar={(v) => {
        const d = v.replace(/\D/g, '').slice(0, 4);
        aoMudar(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
      }}
      onBlur={() => {
        const n = normalizarDiaMes(valor);
        if (n && n !== valor) aoMudar(n);
      }}
      erro={erro}
    />
  );
}

/** períodos do 1º recebimento: digita o ano; na portaria de biênio vira "2028-2029" */
function Periodos({
  portaria,
  completa,
  desabilitado,
  erro,
  aoMudar,
}: {
  portaria: PortariaEditavel;
  completa: boolean;
  desabilitado?: boolean;
  erro?: string;
  aoMudar: (periodos: string[]) => void;
}) {
  const [ano, definirAno] = useState('');
  const datas = {
    inicio: normalizarDiaMes(portaria.inicio),
    fim: normalizarDiaMes(portaria.fim),
  };
  const bienio = portariaBienio(datas);
  const forma = bienio ? /^\d{4}-\d{4}$/ : /^\d{4}$/;
  const ordenados = [...portaria.periodos].sort();

  function acrescentar() {
    const n = Number(ano);
    if (!/^20\d{2}$/.test(ano)) return;
    const periodo = periodoDoAno(datas, n);
    if (!portaria.periodos.includes(periodo)) {
      aoMudar([...portaria.periodos, periodo].sort());
    }
    definirAno('');
  }

  return (
    <div className="order-last col-span-full space-y-2 border-t border-borda pt-3">
      <p className="text-sm font-medium text-texto">
        {completa
          ? bienio
            ? 'Biênios do primeiro recebimento'
            : 'Anos do primeiro recebimento'
          : 'Primeiro recebimento'}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {ordenados.map((x) => (
          <span
            key={x}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs tabular-nums ${
              completa && !forma.test(x)
                ? 'border-perigo text-perigo'
                : 'border-borda text-texto'
            }`}
          >
            {x}
            <button
              type="button"
              aria-label={`Remover ${x}`}
              disabled={desabilitado}
              className="text-texto-suave hover:text-perigo"
              onClick={() => aoMudar(portaria.periodos.filter((y) => y !== x))}
            >
              ×
            </button>
          </span>
        ))}
        <div className="flex items-center gap-1">
          <Campo
            aria-label="Ano"
            caixa="livre"
            inputMode="numeric"
            placeholder="Ano"
            maxCaracteres={4}
            className="w-20"
            disabled={desabilitado || !completa}
            valor={ano}
            aoMudar={(v) => definirAno(v.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                acrescentar();
              }
            }}
          />
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="plus"
            apenasIcone
            aria-label="Acrescentar período"
            disabled={desabilitado || !completa || !/^20\d{2}$/.test(ano)}
            onClick={acrescentar}
          />
        </div>
      </div>
      {erro && <p className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
