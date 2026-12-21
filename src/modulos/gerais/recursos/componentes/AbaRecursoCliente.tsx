import { useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoVazio,
  Icone,
  LinhaDoTempo,
  Modal,
  RodapeCartao,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import type { OpcaoSelecao } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import {
  DIAS_ALERTA_RECURSO,
  GRUPO_NOTIFICACAO_META,
  LIMITE_OBSERVACAO_RECURSO,
  ORDEM_DESTINOS_ENCAMINHAMENTO,
  ORDEM_FORMAS_TRATAMENTO,
  ORDEM_SITUACOES_NOTIFICACAO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  ROTULO_FORMA_TRATAMENTO,
  SITUACAO_NOTIFICACAO_META,
  SITUACAO_RECURSO_META,
  caminhoOrigemRecurso,
  descreverEventoRecurso,
  filtrarNotificacoesExibicao,
  metaSituacaoOrigemRecurso,
  rotuloDiasAberto,
  validarEncaminhamentoRecurso,
  validarNotificacoesCaso,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  FormaTratamento,
  NotificacaoCasoEntrada,
  RecursoDetalhe,
  SituacaoNotificacao,
} from '../tipos';
import { ModalDeferirRecurso } from './ModalDeferirRecurso';
import { ModalEncerrarRecurso } from './ModalEncerrarRecurso';
import { ModalQuebraContrato } from './ModalQuebraContrato';

export interface PropriedadesAbaRecursoCliente {
  recurso: RecursoDetalhe;
  config: ConfiguracaoRecursoModulo;
  historico: EventoRecurso[];
  podeEditar: boolean;
  aoAtualizar: () => Promise<void>;
}

type ConfirmacaoAtiva =
  | 'reabrir'
  | 'desfazer_quebra'
  | 'cancelar_encaminhamento'
  | null;

interface LinhaNotificacaoRascunho extends NotificacaoCasoEntrada {
  chaveLocal: string;
}

const OPCOES_FORMA: OpcaoSelecao[] = ORDEM_FORMAS_TRATAMENTO.map((f) => ({
  valor: f,
  rotulo: ROTULO_FORMA_TRATAMENTO[f],
}));

const OPCOES_SITUACAO_NOTIFICACAO: OpcaoSelecao[] = ORDEM_SITUACOES_NOTIFICACAO.map(
  (s) => ({
    valor: s,
    rotulo: SITUACAO_NOTIFICACAO_META[s].rotulo,
  }),
);

export function AbaRecursoCliente({
  recurso,
  config,
  historico,
  podeEditar,
  aoAtualizar,
}: PropriedadesAbaRecursoCliente) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const valorSalvo = useMemo<LinhaNotificacaoRascunho[]>(
    () =>
      recurso.notificacoes.map((n) => ({
        chaveLocal: n.id,
        notificacao: n.notificacao,
        forma: n.forma,
        situacao: n.situacao,
        observacao: n.observacao ?? '',
      })),
    [recurso.notificacoes],
  );
  const edicao = useModoEdicao(valorSalvo);

  const [destino, definirDestino] = useState<DestinoEncaminhamentoRecurso | ''>(
    '',
  );
  const [errosAcao, definirErrosAcao] = useState<Record<string, string>>({});
  const [ocupado, definirOcupado] = useState<string | null>(null);
  const [modalDeferirAberto, definirModalDeferirAberto] = useState(false);
  const [modalEncerrarAberto, definirModalEncerrarAberto] = useState(false);
  const [modalQuebraAberto, definirModalQuebraAberto] = useState(false);
  const [confirmacao, definirConfirmacao] = useState<ConfirmacaoAtiva>(null);

  useEffect(() => {
    definirDestino('');
    definirErrosAcao({});
  }, [recurso]);

  const idsNoCaso = useMemo(
    () =>
      Array.from(
        new Set([
          ...recurso.notificacoes.map((n) => n.notificacao),
          ...edicao.rascunho.map((n) => n.notificacao).filter(Boolean),
        ]),
      ),
    [recurso.notificacoes, edicao.rascunho],
  );

  const opcoesNotificacoes = useMemo<OpcaoSelecao[]>(() => {
    const visiveis = filtrarNotificacoesExibicao(config.notificacoes, idsNoCaso);
    return visiveis.map((n) => ({
      valor: n.id,
      rotulo: n.rotulo,
      grupo: GRUPO_NOTIFICACAO_META[n.grupo].rotulo,
    }));
  }, [config.notificacoes, idsNoCaso]);

  const mapaCriterios = useMemo(
    () => new Map(config.criterios.map((c) => [c.id, c.rotulo])),
    [config.criterios],
  );

  const situacaoMeta = SITUACAO_RECURSO_META[recurso.situacao];
  const situacaoOrigemMeta = metaSituacaoOrigemRecurso(
    recurso.modulo,
    recurso.origem.situacao,
  );
  const linkOrigem = caminhoOrigemRecurso(recurso.modulo, recurso.origem);
  const podeEditarNotificacoes =
    podeEditar && recurso.situacao === 'andamento';

  function adicionarNotificacao() {
    edicao.atualizar((atual) => [
      ...atual,
      {
        chaveLocal: `nova_${Date.now()}_${atual.length}`,
        notificacao: '',
        forma: 'acerto',
        situacao: 'pendente',
        observacao: '',
      },
    ]);
    edicao.limparErro('notificacoes');
  }

  function atualizarLinha(
    indice: number,
    parcial: Partial<NotificacaoCasoEntrada>,
    campoLimpar: keyof NotificacaoCasoEntrada,
  ) {
    edicao.atualizar((atual) => {
      const proximas = [...atual];
      proximas[indice] = { ...proximas[indice], ...parcial };
      return proximas;
    });
    edicao.limparErro('notificacoes', `notificacoes.${indice}.${campoLimpar}`);
  }

  function removerLinha(indice: number) {
    edicao.atualizar((atual) => atual.filter((_, i) => i !== indice));
    edicao.definirErros({});
  }

  async function salvarNotificacoes() {
    const entrada: NotificacaoCasoEntrada[] = edicao.rascunho.map(
      ({ notificacao, forma, situacao, observacao }) => ({
        notificacao,
        forma,
        situacao,
        observacao,
      }),
    );
    const errosLocais = validarNotificacoesCaso(entrada);
    if (Object.keys(errosLocais).length > 0) {
      edicao.definirErros(errosLocais);
      return;
    }

    await edicao.executarSalvamento(async (rascunho) => {
      await servicoRecursosApi.salvarNotificacoes(
        recurso.id,
        rascunho.map(({ notificacao, forma, situacao, observacao }) => ({
          notificacao,
          forma,
          situacao,
          observacao,
        })),
      );
      notificar({ tom: 'sucesso', titulo: 'Notificações salvas' });
      await aoAtualizar();
      return rascunho;
    });
  }

  async function encaminhar() {
    const errosLocais = validarEncaminhamentoRecurso(destino);
    if (Object.keys(errosLocais).length > 0) {
      definirErrosAcao((a) => ({ ...a, ...errosLocais }));
      return;
    }
    definirOcupado('encaminhar');
    try {
      await servicoRecursosApi.encaminhar(
        recurso.id,
        destino as DestinoEncaminhamentoRecurso,
      );
      notificar({ tom: 'sucesso', titulo: 'Caso encaminhado' });
      await aoAtualizar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) {
        definirErrosAcao((a) => ({ ...a, ...e.campos }));
      }
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao encaminhar',
      });
    } finally {
      definirOcupado(null);
    }
  }

  async function executarConfirmacao() {
    if (!confirmacao) return;
    definirOcupado(confirmacao);
    try {
      if (confirmacao === 'reabrir') {
        await servicoRecursosApi.reabrir(recurso.id);
        notificar({ tom: 'sucesso', titulo: 'Caso reaberto' });
      } else if (confirmacao === 'desfazer_quebra') {
        await servicoRecursosApi.desfazerQuebra(recurso.id);
        notificar({ tom: 'sucesso', titulo: 'Quebra desfeita' });
      } else if (confirmacao === 'cancelar_encaminhamento') {
        await servicoRecursosApi.cancelarEncaminhamento(recurso.id);
        notificar({ tom: 'sucesso', titulo: 'Encaminhamento cancelado' });
      }
      definirConfirmacao(null);
      await aoAtualizar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro na operação',
      });
    } finally {
      definirOcupado(null);
    }
  }

  const tituloConfirmacao =
    confirmacao === 'reabrir'
      ? 'Reabrir caso'
      : confirmacao === 'desfazer_quebra'
        ? 'Desfazer quebra de contrato'
        : 'Cancelar encaminhamento';

  const mostrarEncaminhamento =
    recurso.situacao === 'quebra' || recurso.situacao === 'encerrado';

  const mostrarRodapeAcoes =
    podeEditar &&
    !edicao.editando &&
    (recurso.situacao === 'andamento' ||
      recurso.situacao === 'deferido' ||
      recurso.situacao === 'encerrado');

  return (
    <div className="space-y-4">
      {/* Cabeçalho da aba: situação, origem com link e tempo aberto */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-padrao border border-borda bg-superficie px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Selo tom={situacaoMeta.tom}>{situacaoMeta.rotulo}</Selo>
          {recurso.origem.titulo && (
            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              {linkOrigem ? (
                <button
                  type="button"
                  onClick={() => irPara(linkOrigem)}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-primaria hover:underline"
                >
                  <span>{recurso.origem.titulo}</span>
                  <Icone nome="external-link" tamanho={13} />
                </button>
              ) : (
                <span className="font-medium text-texto">
                  {recurso.origem.titulo}
                </span>
              )}
              {situacaoOrigemMeta && (
                <Selo tom={situacaoOrigemMeta.tom} semIcone>
                  {situacaoOrigemMeta.rotulo}
                </Selo>
              )}
            </div>
          )}
        </div>

        <div className="text-xs">
          {recurso.dias >= DIAS_ALERTA_RECURSO ? (
            <Selo tom="alerta" semIcone>
              Aberto há {rotuloDiasAberto(recurso.dias)}
            </Selo>
          ) : (
            <span className="text-texto-suave tabular-nums">
              Aberto há {rotuloDiasAberto(recurso.dias)}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Coluna principal */}
        <div className="space-y-4">
          {/* 1. Notificações */}
          <CartaoEditavel
            titulo="Notificações"
            podeEditar={podeEditarNotificacoes}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            mudou={edicao.mudou}
            salvando={edicao.salvando}
            erroGeral={edicao.erroGeral}
            aoEditar={edicao.editar}
            aoCancelar={edicao.cancelar}
            aoSalvar={salvarNotificacoes}
            acoesRodapeEdicao={
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicao.salvando}
                onClick={adicionarNotificacao}
              >
                Notificação
              </Botao>
            }
            leitura={
              recurso.notificacoes.length === 0 ? (
                <p className="text-sm text-texto-suave">Nenhuma notificação</p>
              ) : (
                <div className="overflow-x-auto rounded-padrao border border-borda">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-borda bg-superficie-elevada/60 text-xs font-medium text-texto-suave">
                        <th className="px-3 py-2.5">Notificação</th>
                        <th className="px-3 py-2.5">Forma</th>
                        <th className="px-3 py-2.5">Situação</th>
                        <th className="px-3 py-2.5">Observação</th>
                        <th className="px-3 py-2.5 text-right">Atualizada em</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borda">
                      {recurso.notificacoes.map((n) => (
                        <tr key={n.id} className="align-top">
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-texto">{n.rotulo}</p>
                            <p className="text-xs text-texto-suave">
                              {GRUPO_NOTIFICACAO_META[n.grupo].rotulo}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-texto">
                            {ROTULO_FORMA_TRATAMENTO[n.forma]}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5">
                            <Selo
                              tom={SITUACAO_NOTIFICACAO_META[n.situacao].tom}
                              semIcone
                            >
                              {SITUACAO_NOTIFICACAO_META[n.situacao].rotulo}
                            </Selo>
                          </td>
                          <td className="max-w-xs whitespace-pre-line px-3 py-2.5 text-texto">
                            {n.observacao?.trim() || '—'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs text-texto-suave tabular-nums">
                            {n.atualizadoEm
                              ? formatarDataHoraBr(n.atualizadoEm)
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            }
            edicao={
              <div className="space-y-3">
                {edicao.rascunho.length === 0 ? (
                  <p className="text-sm text-texto-suave">Nenhuma notificação</p>
                ) : (
                  edicao.rascunho.map((linha, indice) => (
                    <div
                      key={linha.chaveLocal}
                      className="space-y-3 rounded-padrao border border-borda p-3"
                    >
                      <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_auto]">
                        <Selecao
                          rotulo="Notificação"
                          obrigatorio
                          placeholder="Selecione"
                          disabled={edicao.salvando}
                          valor={linha.notificacao}
                          aoMudar={(v) =>
                            atualizarLinha(
                              indice,
                              { notificacao: v },
                              'notificacao',
                            )
                          }
                          opcoes={opcoesNotificacoes}
                          erro={edicao.erros[`notificacoes.${indice}.notificacao`]}
                        />
                        <Selecao
                          rotulo="Forma"
                          obrigatorio
                          disabled={edicao.salvando}
                          valor={linha.forma}
                          aoMudar={(v) =>
                            atualizarLinha(
                              indice,
                              { forma: v as FormaTratamento },
                              'forma',
                            )
                          }
                          opcoes={OPCOES_FORMA}
                          erro={edicao.erros[`notificacoes.${indice}.forma`]}
                        />
                        <Selecao
                          rotulo="Situação"
                          obrigatorio
                          disabled={edicao.salvando}
                          valor={linha.situacao}
                          aoMudar={(v) =>
                            atualizarLinha(
                              indice,
                              { situacao: v as SituacaoNotificacao },
                              'situacao',
                            )
                          }
                          opcoes={OPCOES_SITUACAO_NOTIFICACAO}
                          erro={edicao.erros[`notificacoes.${indice}.situacao`]}
                        />
                        <div className="flex items-end justify-end md:pt-6">
                          <Botao
                            variante="fantasma"
                            tamanho="sm"
                            icone="trash-2"
                            apenasIcone
                            disabled={edicao.salvando}
                            aria-label={`Remover notificação ${indice + 1}`}
                            onClick={() => removerLinha(indice)}
                          />
                        </div>
                      </div>

                      <AreaTexto
                        rotulo="Observação"
                        caixa="livre"
                        linhas={2}
                        maxCaracteres={LIMITE_OBSERVACAO_RECURSO}
                        disabled={edicao.salvando}
                        valor={linha.observacao}
                        aoMudar={(v) =>
                          atualizarLinha(
                            indice,
                            { observacao: v },
                            'observacao',
                          )
                        }
                        erro={edicao.erros[`notificacoes.${indice}.observacao`]}
                      />
                    </div>
                  ))
                )}

                {edicao.erros.notificacoes && (
                  <p className="text-xs font-medium text-perigo">
                    {edicao.erros.notificacoes}
                  </p>
                )}
              </div>
            }
          />

          {/* 2. Quebra de contrato (aparece apenas quando quebra existe) */}
          {recurso.quebra && (
            <Cartao>
              <CabecalhoCartao
                titulo="Quebra de contrato"
                acoes={
                  <span className="text-xs text-texto-suave tabular-nums">
                    {formatarDataHoraBr(recurso.quebra.em)}
                  </span>
                }
              />
              <CorpoCartao className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-texto-suave">
                    Critérios
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recurso.quebra.criterios.map((id) => (
                      <Selo key={id} tom="perigo" semIcone>
                        {mapaCriterios.get(id) ?? id}
                      </Selo>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-texto-suave">
                    Observação
                  </p>
                  <p className="whitespace-pre-line text-sm text-texto">
                    {recurso.quebra.observacao}
                  </p>
                </div>
                {recurso.quebra.valor !== null && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-texto-suave">Valor</p>
                    <p className="text-sm font-semibold tabular-nums text-texto">{formatarMoedaBrl(recurso.quebra.valor)}</p>
                  </div>
                )}
              </CorpoCartao>
              {podeEditar && recurso.encaminhamento === null && (
                <RodapeCartao className="flex-wrap justify-end">
                  <Botao
                    variante="secundaria"
                    icone="undo-2"
                    disabled={ocupado !== null}
                    onClick={() => definirConfirmacao('desfazer_quebra')}
                  >
                    Desfazer quebra
                  </Botao>
                  <Botao
                    variante="secundaria"
                    icone="pencil"
                    disabled={ocupado !== null}
                    onClick={() => definirModalQuebraAberto(true)}
                  >
                    Editar
                  </Botao>
                </RodapeCartao>
              )}
            </Cartao>
          )}

          {/* 3. Encerramento (aparece apenas quando encerramento existe) */}
          {recurso.encerramento && (
            <Cartao>
              <CabecalhoCartao
                titulo="Encerramento"
                acoes={
                  <span className="text-xs text-texto-suave tabular-nums">
                    {formatarDataHoraBr(recurso.encerramento.em)}
                  </span>
                }
              />
              <CorpoCartao>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-texto-suave">
                    Observação
                  </p>
                  <p className="whitespace-pre-line text-sm text-texto">
                    {recurso.encerramento.observacao}
                  </p>
                </div>
              </CorpoCartao>
            </Cartao>
          )}

          {/* 4. Encaminhamento (aparece quando situação é quebra ou encerrado) */}
          {mostrarEncaminhamento && (
            <Cartao>
              <CabecalhoCartao
                titulo="Encaminhamento"
                acoes={
                  recurso.encaminhamento && (
                    <Selo
                      tom={
                        recurso.encaminhamento.recebidoEm ? 'sucesso' : 'alerta'
                      }
                      semIcone
                    >
                      {recurso.encaminhamento.recebidoEm
                        ? 'Recebido'
                        : 'Aguardando'}
                    </Selo>
                  )
                }
              />
              <CorpoCartao>
                {recurso.encaminhamento ? (
                  <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-texto-suave">Destino</dt>
                      <dd className="mt-0.5 font-medium text-texto">
                        {
                          ROTULO_DESTINO_ENCAMINHAMENTO[
                            recurso.encaminhamento.destino
                          ]
                        }
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-texto-suave">Data</dt>
                      <dd className="mt-0.5 text-texto tabular-nums">
                        {formatarDataHoraBr(recurso.encaminhamento.em)}
                      </dd>
                    </div>
                  </dl>
                ) : podeEditar ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <Selecao
                        rotulo="Destino"
                        placeholder="Selecione"
                        disabled={ocupado !== null}
                        valor={destino}
                        aoMudar={(v) => {
                          definirDestino(
                            v as DestinoEncaminhamentoRecurso | '',
                          );
                          definirErrosAcao((a) => {
                            const { destino: _d, ...resto } = a;
                            return resto;
                          });
                        }}
                        opcoes={ORDEM_DESTINOS_ENCAMINHAMENTO.map((d) => ({
                          valor: d,
                          rotulo: ROTULO_DESTINO_ENCAMINHAMENTO[d],
                        }))}
                        erro={errosAcao.destino}
                      />
                    </div>
                    <Botao
                      variante="primaria"
                      icone="send"
                      carregando={ocupado === 'encaminhar'}
                      disabled={ocupado !== null}
                      onClick={() => void encaminhar()}
                    >
                      Encaminhar
                    </Botao>
                  </div>
                ) : (
                  <p className="text-sm text-texto-suave">—</p>
                )}
              </CorpoCartao>
              {recurso.encaminhamento &&
                recurso.encaminhamento.recebidoEm === null &&
                podeEditar && (
                  <RodapeCartao className="justify-end">
                    <Botao
                      variante="secundaria"
                      icone="x-circle"
                      disabled={ocupado !== null}
                      onClick={() =>
                        definirConfirmacao('cancelar_encaminhamento')
                      }
                    >
                      Cancelar encaminhamento
                    </Botao>
                  </RodapeCartao>
                )}
            </Cartao>
          )}

          {/* Ações do caso (rodapé da aba, fora do modo de edição) */}
          {mostrarRodapeAcoes && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {recurso.situacao === 'andamento' &&
                (recurso.podeDeferir ? (
                  <Botao
                    variante="primaria"
                    icone="check-circle-2"
                    disabled={ocupado !== null}
                    onClick={() => definirModalDeferirAberto(true)}
                  >
                    Confirmar deferimento
                  </Botao>
                ) : (
                  <>
                    <Botao
                      variante="secundaria"
                      icone="archive"
                      disabled={ocupado !== null}
                      onClick={() => definirModalEncerrarAberto(true)}
                    >
                      Encerrar
                    </Botao>
                    <Botao
                      variante={recurso.sugerirQuebra ? 'perigo' : 'secundaria'}
                      icone="alert-triangle"
                      disabled={ocupado !== null}
                      onClick={() => definirModalQuebraAberto(true)}
                    >
                      Registrar quebra de contrato
                    </Botao>
                  </>
                ))}

              {(recurso.situacao === 'deferido' ||
                recurso.situacao === 'encerrado') && (
                <Botao
                  variante="secundaria"
                  icone="rotate-ccw"
                  disabled={ocupado !== null}
                  onClick={() => definirConfirmacao('reabrir')}
                >
                  Reabrir
                </Botao>
              )}
            </div>
          )}
        </div>

        {/* Histórico */}
        <div>
          <Cartao>
            <CabecalhoCartao titulo="Histórico" />
            <CorpoCartao>
              {historico.length === 0 ? (
                <EstadoVazio icone="clock" titulo="Sem eventos" />
              ) : (
                <LinhaDoTempo
                  eventos={historico.map((ev) => ({
                    id: ev.id,
                    ...descreverEventoRecurso(ev, config),
                    autor: ev.autor ?? undefined,
                    data: formatarDataHoraBr(ev.em),
                  }))}
                />
              )}
            </CorpoCartao>
          </Cartao>
        </div>
      </div>

      <ModalDeferirRecurso
        aberto={modalDeferirAberto}
        aoFechar={() => definirModalDeferirAberto(false)}
        aoConfirmar={async (deferidoEm) => {
          await servicoRecursosApi.deferir(recurso.id, deferidoEm);
          notificar({ tom: 'sucesso', titulo: 'Deferimento confirmado' });
          await aoAtualizar();
        }}
      />

      <ModalEncerrarRecurso
        aberto={modalEncerrarAberto}
        aoFechar={() => definirModalEncerrarAberto(false)}
        aoConfirmar={async (dados) => {
          await servicoRecursosApi.encerrar(recurso.id, dados);
          notificar({ tom: 'sucesso', titulo: 'Caso encerrado' });
          await aoAtualizar();
        }}
      />

      <ModalQuebraContrato
        aberto={modalQuebraAberto}
        aoFechar={() => definirModalQuebraAberto(false)}
        criteriosConfig={config.criterios}
        quebraAtual={recurso.quebra}
        aoSalvar={async (dados) => {
          await servicoRecursosApi.salvarQuebra(recurso.id, dados);
          notificar({ tom: 'sucesso', titulo: 'Quebra de contrato salva' });
          await aoAtualizar();
        }}
      />

      <Modal
        aberto={confirmacao !== null}
        aoFechar={ocupado !== null ? () => {} : () => definirConfirmacao(null)}
        titulo={tituloConfirmacao}
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              disabled={ocupado !== null}
              onClick={() => definirConfirmacao(null)}
            >
              Voltar
            </Botao>
            <Botao
              variante={confirmacao === 'reabrir' ? 'primaria' : 'perigo'}
              carregando={ocupado === confirmacao}
              disabled={ocupado !== null}
              onClick={() => void executarConfirmacao()}
            >
              Confirmar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto">
          {recurso.origem.titulo || recurso.id}
        </p>
      </Modal>
    </div>
  );
}
