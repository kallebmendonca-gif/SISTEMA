import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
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
  normalizarDiaMes,
  periodoDoAno,
  portariaBienio,
  ROTULO_AGUA,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type {
  CicloEditavel,
  ClassificacaoTaxa,
  ConfiguracaoDefesoEditavel,
  HonorariosEditaveis,
  PortariaEditavel,
  TaxaCicloEditavel,
} from '../tipos';

const ROTULO_CLASSIFICACAO_TAXA: Record<ClassificacaoTaxa, string> = {
  metade: 'Metade',
  manutencao: 'Aditivo/Manutenção',
  todas: 'Todos',
};
import { rotuloCiclo } from '../servicos/codigosDefeso';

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
        ? { ...anterior.honorarios, metadeParcelas: [...anterior.honorarios.metadeParcelas], taxas: anterior.honorarios.taxas.map((t) => ({ ...t })) }
        : {
            metade: '',
            metadeParcelas: [''],
            manutencao: '',
            metadeCobranca: 'dividir',
            manutencaoCobranca: 'primeira',
            taxas: [],
          };
      return {
        ...atual,
        ciclos: [
          ...atual.ciclos,
          { id, honorarios, emUso: false },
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

  /** muda (ou, com null, remove; com k além da lista, inclui) uma taxa do ciclo */
  const mudarTaxa = (i: number, k: number, m: Partial<TaxaCicloEditavel> | null) => {
    edicao.atualizar((atual) => ({
      ...atual,
      ciclos: atual.ciclos.map((c: CicloEditavel, j) => {
        if (j !== i) return c;
        const lista = c.honorarios.taxas;
        const nova = m === null ? lista.filter((_, x) => x !== k)
          : k < lista.length ? lista.map((t, x) => (x === k ? { ...t, ...m } : t))
          : [...lista, { descricao: '', valor: '', classificacao: 'todas' as const, parcela: '1', ...m }];
        return { ...c, honorarios: { ...c.honorarios, taxas: nova } };
      }),
    }));
    if (m) edicao.limparErro(...Object.keys(m).map((chave) => `ciclos.${i}.honorarios.taxas.${k}.${chave}`));
  };

  const mudarParcelaMetade = (i: number, k: number, valor: string | null) => {
    edicao.atualizar((atual) => ({
      ...atual,
      ciclos: atual.ciclos.map((c: CicloEditavel, j) => {
        if (j !== i) return c;
        const lista = c.honorarios.metadeParcelas;
        const nova = valor === null ? lista.filter((_, x) => x !== k) : k < lista.length ? lista.map((v, x) => (x === k ? valor : v)) : [...lista, valor];
        return { ...c, honorarios: { ...c.honorarios, metadeParcelas: nova } };
      }),
    }));
    edicao.limparErro(`ciclos.${i}.honorarios.metade_parcelas.${k}`);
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

  const cicloMaisAntigoId = ciclosOrdenados.map((x) => x.c.id).sort()[0] ?? '';
  const cicloEmAndamentoId = cfg.cicloAtual || cicloMaisAntigoId;
  /** cada portaria ativa tem a sua divisão do honorário, conforme as parcelas que paga */
  const portariasComParcelas = cfg.portarias
    .filter((p) => p.ativa && Number(p.parcelas) > 0)
    .map((p) => ({
      titulo: `Portaria ${p.numero || '—'} · ${ROTULO_AGUA[p.agua]}`,
      n: Math.floor(Number(p.parcelas)),
    }));
  const maxParcelas = Math.max(0, ...portariasComParcelas.map((p) => p.n));

  /** uma situação por ciclo: em andamento, recebe os novos, aguardando ou fechado */
  function situacaoDoCiclo(c: CicloEditavel): { texto: string; tom: 'sucesso' | 'info' | 'neutro' } {
    const atual = c.id === cicloEmAndamentoId;
    const entrada = c.id === cfg.cicloEntrada;
    if (atual && entrada) return { texto: 'Em andamento · recebe novos', tom: 'sucesso' };
    if (atual) return { texto: 'Em andamento', tom: 'info' };
    if (entrada) return { texto: 'Recebe novos', tom: 'sucesso' };
    const aguardando = automatico
      ? c.situacaoJanela === 'aguardando'
      : c.id > cicloEmAndamentoId;
    return { texto: aguardando ? 'Aguardando' : 'Fechado', tom: 'neutro' };
  }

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

      {/* Ciclos: prazos da janela e um ciclo por linha, do mais novo ao mais antigo */}
      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Ciclos"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                onClick={novoCiclo}
                disabled={edicao.salvando}
              >
                Ciclo
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao className="space-y-5">
          {edicao.editando ? (
            <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
              <CampoPrazo
                rotulo="Abertura"
                sufixo="antes do início"
                valor={cfg.abrirDias}
                desabilitado={edicao.salvando}
                erro={edicao.erros.abrir_dias}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({ ...atual, abrirDias: v }));
                  edicao.limparErro('abrir_dias');
                }}
              />
              <CampoPrazo
                rotulo="Fechamento"
                sufixo="depois do início"
                valor={cfg.fecharDias}
                desabilitado={edicao.salvando}
                erro={edicao.erros.fechar_dias}
                aoMudar={(v) => {
                  edicao.atualizar((atual) => ({ ...atual, fecharDias: v }));
                  edicao.limparErro('fechar_dias');
                }}
              />
              {!automatico && (
                <>
                  <Selecao
                    rotulo="Em andamento"
                    placeholder="O mais antigo"
                    className="w-48"
                    disabled={edicao.salvando}
                    valor={cfg.cicloAtual}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({ ...atual, cicloAtual: v }));
                      edicao.limparErro('ciclo_atual');
                    }}
                    opcoes={ciclosOrdenados.map(({ c }) => ({
                      valor: c.id,
                      rotulo: rotuloCiclo(c.id),
                    }))}
                    erro={edicao.erros.ciclo_atual}
                  />
                  <Selecao
                    rotulo="Recebe novos"
                    placeholder="Nenhum"
                    className="w-48"
                    disabled={edicao.salvando}
                    valor={cfg.cicloEntrada}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({ ...atual, cicloEntrada: v }));
                      edicao.limparErro('ciclo_entrada');
                    }}
                    opcoes={ciclosOrdenados.map(({ c }) => ({
                      valor: c.id,
                      rotulo: rotuloCiclo(c.id),
                    }))}
                    erro={edicao.erros.ciclo_entrada}
                  />
                </>
              )}
            </div>
          ) : (
            <ListaCamposLeitura colunas={2}>
              <CampoLeitura
                rotulo="Abertura"
                valor={textoPrazo(cfg.abrirDias, 'antes do início')}
              />
              <CampoLeitura
                rotulo="Fechamento"
                valor={textoPrazo(cfg.fecharDias, 'depois do início')}
              />
            </ListaCamposLeitura>
          )}

          {edicao.erros.ciclos && (
            <p role="alert" className="text-sm text-perigo">
              {edicao.erros.ciclos}
            </p>
          )}

          {ciclosOrdenados.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum ciclo</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-borda">
              <table className="w-full border-collapse text-sm [&>tbody+tbody]:border-t [&>tbody+tbody]:border-borda">
                <thead>
                  <tr className="border-b border-borda bg-superficie-elevada/60 text-left text-xs font-medium text-texto-suave">
                    <th className="px-4 py-2.5">Ciclo</th>
                    <th className="px-4 py-2.5">Janela</th>
                    <th className="px-4 py-2.5">Situação</th>
                    <th className="px-4 py-2.5">Metade</th>
                    <th className="px-4 py-2.5">Aditivo/Manutenção</th>
                    {edicao.editando && <th className="w-12" />}
                  </tr>
                </thead>
                {ciclosOrdenados.map(({ c, i }) => {
                  const valorMetade = c.honorarios.metade.trim()
                    ? parsearMoedaBrl(c.honorarios.metade)
                    : 0;
                  const parcelasMetade = c.honorarios.metadeParcelas.map((v) => (v.trim() ? parsearMoedaBrl(v) : null));
                  const valorManutencao = c.honorarios.manutencao.trim()
                    ? parsearMoedaBrl(c.honorarios.manutencao)
                    : 0;
                  const previa = portariasComParcelas
                    .map(({ titulo, n }) => ({
                      titulo,
                      n,
                      metade: c.honorarios.metadeCobranca === 'dividir'
                        ? parcelasMetade.some((v) => v !== null) ? Array.from({ length: n }, (_, k) => parcelasMetade[k] ?? null) : []
                        : calcularParcelasHonorario('metade', valorMetade, 'primeira', n),
                      aditivo: calcularParcelasHonorario('manutencao', valorManutencao, c.honorarios.manutencaoCobranca, n),
                    }))
                    .filter((x) => x.metade.length > 0 || x.aditivo.length > 0);
                  const situacao = situacaoDoCiclo(c);
                  const colunas = edicao.editando ? 6 : 5;
                  return (
                    <tbody key={`${c.id}-${i}`}>
                      <tr className="align-top">
                        <td className="px-4 py-3">
                          <span className="text-base font-semibold tabular-nums text-texto">
                            {rotuloCiclo(c.id)}
                          </span>
                          {edicao.erros[`ciclos.${i}.id`] && (
                            <p className="mt-1 text-xs text-perigo">
                              {edicao.erros[`ciclos.${i}.id`]}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-texto">
                          {automatico && c.janelasPortarias && c.janelasPortarias.length > 0 ? (
                            <dl className="space-y-1">
                              {c.janelasPortarias.map((j) => {
                                const portaria = cfg.portarias.find((p) => p.id === j.portaria);
                                return (
                                  <div key={j.portaria} className="flex items-baseline gap-2">
                                    <dt className="w-9 text-xs font-medium text-texto-suave">
                                      {portaria?.numero ?? j.portaria}
                                    </dt>
                                    <dd>
                                      {formatarDataBr(j.abertura)} – {formatarDataBr(j.fechamento)}
                                    </dd>
                                  </div>
                                );
                              })}
                            </dl>
                          ) : automatico && c.abertura && c.fechamento ? (
                            `${formatarDataBr(c.abertura)} – ${formatarDataBr(c.fechamento)}`
                          ) : (
                            <span className="text-texto-suave">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Selo tom={situacao.tom} semIcone>
                            {situacao.texto}
                          </Selo>
                        </td>
                        <td className="px-4 py-3">
                          {edicao.editando ? (
                            <div className="flex w-52 flex-col gap-2">
                              <Selecao
                                aria-label={`Cobrança Metade ciclo ${c.id}`}
                                disabled={edicao.salvando}
                                valor={c.honorarios.metadeCobranca}
                                aoMudar={(v) =>
                                  mudarHonorarios(i, {
                                    metadeCobranca: v === 'primeira' ? 'primeira' : 'dividir',
                                    metadeParcelas: c.honorarios.metadeParcelas.length ? c.honorarios.metadeParcelas : [''],
                                  })
                                }
                                opcoes={OPCOES_COBRANCA_METADE}
                              />
                              {c.honorarios.metadeCobranca === 'dividir' ? (
                                <>
                                  {c.honorarios.metadeParcelas.map((v, k) => (
                                    <div key={k} className="flex items-center gap-2">
                                      <span className="w-6 text-xs tabular-nums text-texto-suave">{k + 1}ª</span>
                                      <Campo
                                        aria-label={`Metade ${k + 1}ª parcela ciclo ${c.id}`}
                                        tipo="moeda"
                                        className="w-32"
                                        disabled={edicao.salvando}
                                        valor={v}
                                        aoMudar={(x) => mudarParcelaMetade(i, k, x)}
                                        erro={edicao.erros[`ciclos.${i}.honorarios.metade_parcelas.${k}`]}
                                      />
                                      {k > 0 && (
                                        <Botao
                                          variante="fantasma"
                                          tamanho="sm"
                                          icone="x"
                                          apenasIcone
                                          aria-label={`Remover ${k + 1}ª parcela ciclo ${c.id}`}
                                          disabled={edicao.salvando}
                                          onClick={() => mudarParcelaMetade(i, k, null)}
                                        />
                                      )}
                                    </div>
                                  ))}
                                  {edicao.erros[`ciclos.${i}.honorarios.metade_parcelas`] && (
                                    <p className="text-xs text-perigo">{edicao.erros[`ciclos.${i}.honorarios.metade_parcelas`]}</p>
                                  )}
                                  {c.honorarios.metadeParcelas.length < maxParcelas && (
                                    <Botao
                                      variante="secundaria"
                                      tamanho="sm"
                                      icone="plus"
                                      apenasIcone
                                      aria-label={`Adicionar parcela ciclo ${c.id}`}
                                      disabled={edicao.salvando}
                                      onClick={() => mudarParcelaMetade(i, c.honorarios.metadeParcelas.length, '')}
                                      className="self-start"
                                    />
                                  )}
                                </>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <Campo
                                    aria-label={`Valor Metade ciclo ${c.id}`}
                                    tipo="moeda"
                                    className="w-32"
                                    disabled={edicao.salvando}
                                    valor={c.honorarios.metade}
                                    aoMudar={(v) => mudarHonorarios(i, { metade: v })}
                                    erro={edicao.erros[`ciclos.${i}.honorarios.metade`]}
                                  />
                                  <span className="whitespace-nowrap text-xs text-texto-suave">por parcela</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            c.honorarios.metadeCobranca === 'dividir' ? (
                              <ValoresPorParcela valores={parcelasMetade} cobranca={ROTULO_COBRANCA_METADE.dividir} />
                            ) : (
                              <ValorHonorario
                                valor={valorMetade}
                                sufixo="por parcela"
                                cobranca={ROTULO_COBRANCA_METADE.primeira}
                              />
                            )
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {edicao.editando ? (
                            <div className="flex w-52 flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <Campo
                                  aria-label={`Valor Aditivo/Manutenção ciclo ${c.id}`}
                                  tipo="moeda"
                                  className="w-32"
                                  disabled={edicao.salvando}
                                  valor={c.honorarios.manutencao}
                                  aoMudar={(v) => mudarHonorarios(i, { manutencao: v })}
                                  erro={edicao.erros[`ciclos.${i}.honorarios.manutencao`]}
                                />
                                <span className="whitespace-nowrap text-xs text-texto-suave">no ciclo</span>
                              </div>
                              <Selecao
                                aria-label={`Cobrança Aditivo/Manutenção ciclo ${c.id}`}
                                disabled={edicao.salvando}
                                valor={c.honorarios.manutencaoCobranca}
                                aoMudar={(v) =>
                                  mudarHonorarios(i, { manutencaoCobranca: v === 'dividir' ? 'dividir' : 'primeira' })
                                }
                                opcoes={OPCOES_COBRANCA_MANUTENCAO}
                              />
                            </div>
                          ) : (
                            <ValorHonorario
                              valor={valorManutencao}
                              sufixo="no ciclo"
                              cobranca={ROTULO_COBRANCA_MANUTENCAO[c.honorarios.manutencaoCobranca]}
                            />
                          )}
                        </td>
                        {edicao.editando && (
                          <td className="px-2 py-3 text-right">
                            {!c.emUso && (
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
                                    ciclos: atual.ciclos.filter((_, k) => k !== i),
                                    cicloEntrada: atual.cicloEntrada === c.id ? '' : atual.cicloEntrada,
                                    cicloAtual: atual.cicloAtual === c.id ? '' : atual.cicloAtual,
                                  }))
                                }
                              />
                            )}
                          </td>
                        )}
                      </tr>
                      {(edicao.editando || c.honorarios.taxas.length > 0) && (
                        <tr>
                          <td colSpan={colunas} className="px-4 pb-3">
                            <TaxasDoCiclo
                              taxas={c.honorarios.taxas}
                              ciclo={c.id}
                              maxParcelas={Math.max(1, maxParcelas)}
                              editando={edicao.editando}
                              salvando={edicao.salvando}
                              erro={(k, campo) => edicao.erros[`ciclos.${i}.honorarios.taxas.${k}.${campo}`]}
                              aoMudar={(k, m) => mudarTaxa(i, k, m)}
                            />
                          </td>
                        </tr>
                      )}
                      {previa.length > 0 && (
                        <tr>
                          <td colSpan={colunas} className="px-4 pb-4">
                            <PreviaParcelas grupos={previa} />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  );
                })}
              </table>
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      {/* Portarias: uma por linha */}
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
                      { numero: '', agua: 'doce', inicio: '', fim: '', ativa: true, periodos: [], parcelas: '', emUso: false },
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
          {cfg.portarias.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma portaria</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-borda">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borda bg-superficie-elevada/60 text-left text-xs font-medium text-texto-suave">
                    <th className="px-4 py-2.5">Portaria</th>
                    <th className="px-4 py-2.5">Água</th>
                    <th className="px-4 py-2.5">Período</th>
                    <th className="px-4 py-2.5">Parcelas</th>
                    <th className="px-4 py-2.5">1º recebimento</th>
                    <th className="px-4 py-2.5">Ativa</th>
                    {edicao.editando && <th className="w-12" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {cfg.portarias.map((p, i) => {
                    const completa = Boolean(normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim));
                    const bienio = portariaBienio({ inicio: normalizarDiaMes(p.inicio), fim: normalizarDiaMes(p.fim) });
                    const tipo = completa ? (
                      <Selo tom="info" semIcone>{bienio ? 'Biênio' : 'Ano único'}</Selo>
                    ) : (
                      <Selo tom="alerta" semIcone>Falta início e fim</Selo>
                    );
                    return edicao.editando ? (
                      <tr key={p.id ?? `nova-${i}`} className={`align-top ${p.ativa ? '' : 'opacity-60'}`}>
                        <td className="px-4 py-3">
                          <Campo
                            aria-label="Número da portaria"
                            caixa="livre"
                            inputMode="numeric"
                            maxCaracteres={4}
                            className="w-20"
                            disabled={edicao.salvando}
                            valor={p.numero}
                            aoMudar={(v) => mudarPortaria(i, { numero: v.replace(/\D/g, '') })}
                            erro={edicao.erros[`portarias.${i}.numero`]}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Selecao
                            aria-label="Água"
                            className="w-40"
                            disabled={edicao.salvando}
                            valor={p.agua}
                            aoMudar={(v) => mudarPortaria(i, { agua: v as PortariaEditavel['agua'] })}
                            opcoes={[
                              { valor: 'doce', rotulo: ROTULO_AGUA.doce },
                              { valor: 'salgada', rotulo: ROTULO_AGUA.salgada },
                            ]}
                            erro={edicao.erros[`portarias.${i}.agua`]}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-1.5">
                            <CampoDiaMes
                              rotulo="Início"
                              valor={p.inicio}
                              desabilitado={edicao.salvando}
                              aoMudar={(v) => mudarPortaria(i, { inicio: v })}
                              erro={edicao.erros[`portarias.${i}.inicio`]}
                            />
                            <span className="pt-2.5 text-texto-suave">–</span>
                            <CampoDiaMes
                              rotulo="Fim"
                              valor={p.fim}
                              desabilitado={edicao.salvando}
                              aoMudar={(v) => mudarPortaria(i, { fim: v })}
                              erro={edicao.erros[`portarias.${i}.fim`]}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Campo
                            aria-label="Parcelas"
                            caixa="livre"
                            inputMode="numeric"
                            maxCaracteres={2}
                            className="w-16"
                            disabled={edicao.salvando}
                            valor={p.parcelas}
                            aoMudar={(v) => mudarPortaria(i, { parcelas: v.replace(/\D/g, '') })}
                            erro={edicao.erros[`portarias.${i}.parcelas`]}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Periodos
                            portaria={p}
                            completa={completa}
                            tipo={tipo}
                            desabilitado={edicao.salvando}
                            erro={edicao.erros[`portarias.${i}.periodos`]}
                            aoMudar={(periodos) => mudarPortaria(i, { periodos })}
                          />
                        </td>
                        <td className="px-4 py-3 pt-5">
                          <Alternador
                            ariaLabel={`Portaria ${p.numero} ativa`}
                            ligado={p.ativa}
                            desabilitado={edicao.salvando}
                            aoMudar={(ativa) => mudarPortaria(i, { ativa })}
                          />
                        </td>
                        <td className="px-2 py-3 pt-4 text-right">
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
                                  portarias: atual.portarias.filter((_, k) => k !== i),
                                }))
                              }
                            />
                          )}
                        </td>
                      </tr>
                    ) : (
                      <tr key={p.id ?? `leitura-${i}`} className={`align-top ${p.ativa ? '' : 'opacity-60'}`}>
                        <td className="px-4 py-3 font-semibold tabular-nums text-texto">{p.numero || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-texto">{ROTULO_AGUA[p.agua]}</td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums text-texto">
                          {completa ? `${p.inicio} – ${p.fim}` : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-texto">{p.parcelas || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {tipo}
                            {[...p.periodos].sort().map((x) => (
                              <Selo key={x} tom="neutro" semIcone>{x}</Selo>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Selo tom={p.ativa ? 'sucesso' : 'neutro'} semIcone>{p.ativa ? 'Ativa' : 'Inativa'}</Selo>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {edicao.editando && edicao.erros.portarias && (
            <p className="text-sm text-perigo">{edicao.erros.portarias}</p>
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
      aria-label={rotulo}
      caixa="livre"
      inputMode="numeric"
      placeholder="DD/MM"
      className="w-20"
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
  tipo,
  desabilitado,
  erro,
  aoMudar,
}: {
  portaria: PortariaEditavel;
  completa: boolean;
  tipo: ReactNode;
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
    <div className="min-w-64 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {tipo}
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

/** prazo em dias: "30 dias antes do início" */
function textoPrazo(dias: string, sufixo: string) {
  if (dias.trim() === '') return null;
  return `${dias} ${dias === '1' ? 'dia' : 'dias'} ${sufixo}`;
}

/** campo de dias com o sentido ao lado: [30] dias antes do início */
function CampoPrazo({
  rotulo,
  sufixo,
  valor,
  aoMudar,
  erro,
  desabilitado,
}: {
  rotulo: string;
  sufixo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  desabilitado?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium text-texto">{rotulo}</span>
      <div className="flex items-start gap-2">
        <Campo
          aria-label={`${rotulo} · dias ${sufixo}`}
          tipo="numero"
          className="w-20"
          disabled={desabilitado}
          valor={valor}
          aoMudar={(v) => aoMudar(v.replace(/\D/g, '').slice(0, 3))}
          erro={erro}
        />
        <span className="whitespace-nowrap pt-2.5 text-sm text-texto-suave">
          {valor === '1' ? 'dia' : 'dias'} {sufixo}
        </span>
      </div>
    </div>
  );
}

/** valor do honorário e, embaixo, como é cobrado */
function ValorHonorario({
  valor,
  sufixo,
  cobranca,
}: {
  valor: number;
  sufixo: string;
  cobranca: string;
}) {
  if (valor <= 0) return <span className="text-texto-suave">—</span>;
  return (
    <div className="space-y-0.5">
      <p className="whitespace-nowrap tabular-nums text-texto">
        {formatarMoedaBrl(valor)}{' '}
        <span className="text-texto-suave">{sufixo}</span>
      </p>
      <p className="text-xs text-texto-suave">{cobranca}</p>
    </div>
  );
}

/** Metade em cada parcela: o valor de cada parcela, na ordem */
function ValoresPorParcela({ valores, cobranca }: { valores: (number | null)[]; cobranca: string }) {
  const preenchidos = valores.filter((v): v is number => v !== null && v > 0);
  if (preenchidos.length === 0) return <span className="text-texto-suave">—</span>;
  return (
    <div className="space-y-0.5">
      <p className="tabular-nums text-texto">
        {valores.map((v) => (v === null ? '—' : formatarMoedaBrl(v))).join(' · ')}
      </p>
      <p className="text-xs text-texto-suave">{cobranca}</p>
    </div>
  );
}

const formatoValor = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** quanto se cobra em cada parcela do benefício, um bloco por portaria: o cliente é Metade ou Aditivo, nunca os dois */
function PreviaParcelas({
  grupos,
}: {
  grupos: Array<{ titulo: string; n: number; metade: (number | null)[]; aditivo: number[] }>;
}) {
  const soma = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);
  const celula = 'min-w-16 px-3 py-1.5 text-right tabular-nums';
  return (
    <div className="flex flex-wrap items-start gap-3">
      {grupos.map((g, i) => {
        const linhas = [
          { rotulo: 'Metade', valores: g.metade },
          { rotulo: 'Aditivo', valores: g.aditivo },
        ].filter((l) => l.valores.length > 0);
        return (
          <div key={i} className="overflow-x-auto rounded-md border border-borda bg-superficie-elevada/50">
            <p className="border-b border-borda px-3 py-2 text-xs">
              <span className="font-semibold text-texto">{g.titulo}</span>
              <span className="text-texto-suave"> · {g.n} {g.n === 1 ? 'parcela' : 'parcelas'}</span>
            </p>
            <table className="border-collapse text-xs">
              <thead>
                <tr className="border-b border-borda text-texto-suave">
                  <th className="px-3 py-2" />
                  {Array.from({ length: g.n }, (_, k) => (
                    <th key={k} className="px-3 py-2 text-right font-medium">{k + 1}ª</th>
                  ))}
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.rotulo}>
                    <td className="px-3 py-1.5 text-texto-suave">{l.rotulo}</td>
                    {Array.from({ length: g.n }, (_, c) => (
                      <td key={c} className={`${celula} text-texto`}>
                        {l.valores[c] === null || l.valores[c] === undefined ? '—' : formatoValor.format(l.valores[c] ?? 0)}
                      </td>
                    ))}
                    <td className={`${celula} font-semibold text-texto`}>{formatoValor.format(soma(l.valores))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

/** as taxas do ciclo: o escritório adianta e cobra na parcela escolhida, por fora dos honorários */
function TaxasDoCiclo({
  taxas,
  ciclo,
  maxParcelas,
  editando,
  salvando,
  erro,
  aoMudar,
}: {
  taxas: TaxaCicloEditavel[];
  ciclo: string;
  maxParcelas: number;
  editando: boolean;
  salvando: boolean;
  erro: (k: number, campo: string) => string | undefined;
  aoMudar: (k: number, m: Partial<TaxaCicloEditavel> | null) => void;
}) {
  const opcoesParcela = Array.from({ length: maxParcelas }, (_, k) => ({ valor: String(k + 1), rotulo: `${k + 1}ª parcela` }));
  const opcoesClassificacao = Object.entries(ROTULO_CLASSIFICACAO_TAXA).map(([valor, rotulo]) => ({ valor, rotulo }));
  if (!editando)
    return (
      <div className="rounded-lg border border-borda px-3 py-2 text-sm">
        <p className="mb-1 text-xs font-medium text-texto-suave">Taxas</p>
        <ul className="space-y-0.5">
          {taxas.map((t, k) => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-texto">{t.descricao}</span>
              <span className="tabular-nums text-texto-suave">
                {ROTULO_CLASSIFICACAO_TAXA[t.classificacao]} · {t.parcela}ª parcela ·{' '}
                <span className="font-medium text-texto">{formatarMoedaBrl(parsearMoedaBrl(t.valor) ?? 0)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="space-y-2 rounded-lg border border-borda p-3">
      <p className="text-xs font-medium text-texto-suave">Taxas</p>
      {taxas.map((t, k) => (
        <div key={k} className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[1fr_9rem_11rem_9rem_2rem]">
          <Campo
            aria-label={`Descrição da taxa ${k + 1} ciclo ${ciclo}`}
            placeholder="Descrição"
            disabled={salvando}
            valor={t.descricao}
            aoMudar={(v) => aoMudar(k, { descricao: v })}
            erro={erro(k, 'descricao')}
          />
          <Campo
            aria-label={`Valor da taxa ${k + 1} ciclo ${ciclo}`}
            tipo="moeda"
            disabled={salvando}
            valor={t.valor}
            aoMudar={(v) => aoMudar(k, { valor: v })}
            erro={erro(k, 'valor')}
          />
          <Selecao
            aria-label={`Classificação da taxa ${k + 1} ciclo ${ciclo}`}
            disabled={salvando}
            valor={t.classificacao}
            aoMudar={(v) => aoMudar(k, { classificacao: v as ClassificacaoTaxa })}
            opcoes={opcoesClassificacao}
          />
          <Selecao
            aria-label={`Parcela da taxa ${k + 1} ciclo ${ciclo}`}
            disabled={salvando}
            valor={t.parcela}
            aoMudar={(v) => aoMudar(k, { parcela: v })}
            opcoes={opcoesParcela}
            erro={erro(k, 'parcela')}
          />
          <Botao
            variante="fantasma"
            tamanho="sm"
            icone="x"
            apenasIcone
            aria-label={`Remover taxa ${k + 1} ciclo ${ciclo}`}
            disabled={salvando}
            onClick={() => aoMudar(k, null)}
          />
        </div>
      ))}
      <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={salvando || taxas.length >= 10} onClick={() => aoMudar(taxas.length, {})}>
        Taxa
      </Botao>
    </div>
  );
}
