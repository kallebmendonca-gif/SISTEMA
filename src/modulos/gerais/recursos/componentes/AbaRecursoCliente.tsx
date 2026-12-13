import { useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Caixa,
  Cartao,
  CorpoCartao,
  EstadoVazio,
  LinhaDoTempo,
  Modal,
  RodapeCartao,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import {
  GRUPO_MOTIVO_META,
  LIMITE_OBSERVACAO_RECURSO,
  ORDEM_DESTINOS_ENCAMINHAMENTO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  SITUACAO_RECURSO_META,
  descreverEventoRecurso,
  filtrarMotivosExibicao,
  validarEncaminhamentoRecurso,
  validarPendenciasRecurso,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  RecursoDetalhe,
} from '../tipos';
import { ModalQuebraContrato } from './ModalQuebraContrato';

export interface PropriedadesAbaRecursoCliente {
  recurso: RecursoDetalhe;
  config: ConfiguracaoRecursoModulo;
  historico: EventoRecurso[];
  podeEditar: boolean;
  aoAtualizar: () => Promise<void>;
}

type ConfirmacaoAtiva = 'reabrir' | 'desfazer_quebra' | 'cancelar_encaminhamento' | null;

export function AbaRecursoCliente({
  recurso,
  config,
  historico,
  podeEditar,
  aoAtualizar,
}: PropriedadesAbaRecursoCliente) {
  const { notificar } = useAviso();

  const [motivos, definirMotivos] = useState<string[]>(recurso.motivos);
  const [observacao, definirObservacao] = useState(recurso.observacao);
  const [destino, definirDestino] = useState<DestinoEncaminhamentoRecurso | ''>('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [ocupado, definirOcupado] = useState<string | null>(null);
  const [modalQuebraAberto, definirModalQuebraAberto] = useState(false);
  const [confirmacao, definirConfirmacao] = useState<ConfirmacaoAtiva>(null);

  useEffect(() => {
    definirMotivos(recurso.motivos);
    definirObservacao(recurso.observacao);
    definirDestino('');
    definirErros({});
  }, [recurso]);

  const motivosPorGrupo = useMemo(
    () => filtrarMotivosExibicao(config.motivos, motivos),
    [config.motivos, motivos],
  );

  const mapaCriterios = useMemo(
    () => new Map(config.criterios.map((c) => [c.id, c.rotulo])),
    [config.criterios],
  );

  const situacaoMeta = SITUACAO_RECURSO_META[recurso.situacao];
  const desabilitarCampos = !podeEditar || ocupado !== null;

  function alternarMotivo(id: string, marcado: boolean) {
    definirMotivos((atual) =>
      marcado ? [...atual, id] : atual.filter((item) => item !== id),
    );
    definirErros((a) => {
      const { motivos: _m, ...resto } = a;
      return resto;
    });
  }

  async function salvarPendencias() {
    const errosLocais = validarPendenciasRecurso({ observacao });
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      return;
    }
    definirOcupado('salvar');
    definirErros({});
    try {
      await servicoRecursosApi.salvarPendencias(recurso.id, { motivos, observacao });
      notificar({ tom: 'sucesso', titulo: 'Pendências salvas' });
      await aoAtualizar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirOcupado(null);
    }
  }

  async function finalizar() {
    definirOcupado('finalizar');
    try {
      await servicoRecursosApi.finalizar(recurso.id);
      notificar({ tom: 'sucesso', titulo: 'Recurso finalizado' });
      await aoAtualizar();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao finalizar' });
    } finally {
      definirOcupado(null);
    }
  }

  async function encaminhar() {
    const errosLocais = validarEncaminhamentoRecurso(destino);
    if (Object.keys(errosLocais).length > 0) {
      definirErros((a) => ({ ...a, ...errosLocais }));
      return;
    }
    definirOcupado('encaminhar');
    try {
      await servicoRecursosApi.encaminhar(recurso.id, destino as DestinoEncaminhamentoRecurso);
      notificar({ tom: 'sucesso', titulo: 'Recurso encaminhado' });
      await aoAtualizar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros((a) => ({ ...a, ...e.campos }));
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao encaminhar' });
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
        notificar({ tom: 'sucesso', titulo: 'Recurso reaberto' });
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
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro na operação' });
    } finally {
      definirOcupado(null);
    }
  }

  const tituloConfirmacao =
    confirmacao === 'reabrir'
      ? 'Reabrir recurso'
      : confirmacao === 'desfazer_quebra'
        ? 'Desfazer quebra de contrato'
        : 'Cancelar encaminhamento';

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      {/* Coluna principal: 3 cartões empilhados em coluna */}
      <div className="space-y-4">
        {/* 1. Pendências */}
        <Cartao>
          <CabecalhoCartao
            titulo="Pendências"
            acoes={
              <div className="flex flex-wrap items-center gap-2">
                {recurso.origem.titulo && (
                  <Selo tom="neutro" semIcone>
                    {recurso.origem.titulo}
                  </Selo>
                )}
                <Selo tom={situacaoMeta.tom}>{situacaoMeta.rotulo}</Selo>
              </div>
            }
          />
          <CorpoCartao className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {(['cliente', 'sistema'] as const).map((grupo) => (
                <div key={grupo} className="space-y-2.5">
                  <p className="text-sm font-medium text-texto">
                    {GRUPO_MOTIVO_META[grupo].rotulo}
                  </p>
                  <div className="flex flex-col gap-2.5">
                    {motivosPorGrupo[grupo].map((m) => (
                      <Caixa
                        key={m.id}
                        rotulo={m.rotulo}
                        marcado={motivos.includes(m.id)}
                        desabilitado={desabilitarCampos}
                        aoMudar={(marcado) => alternarMotivo(m.id, marcado)}
                      />
                    ))}
                    {motivosPorGrupo[grupo].length === 0 && (
                      <p className="text-sm text-texto-suave">—</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {erros.motivos && (
              <p className="text-xs font-medium text-perigo">{erros.motivos}</p>
            )}

            <AreaTexto
              rotulo="Observação"
              caixa="livre"
              linhas={4}
              maxCaracteres={LIMITE_OBSERVACAO_RECURSO}
              disabled={desabilitarCampos}
              valor={observacao}
              aoMudar={(v) => {
                definirObservacao(v);
                definirErros((a) => {
                  const { observacao: _o, ...resto } = a;
                  return resto;
                });
              }}
              erro={erros.observacao}
            />
          </CorpoCartao>
          {podeEditar && (
            <RodapeCartao className="flex-wrap justify-between">
              <div>
                {recurso.situacao === 'andamento' && (
                  <Botao
                    variante="secundaria"
                    icone="check-circle-2"
                    carregando={ocupado === 'finalizar'}
                    disabled={ocupado !== null}
                    onClick={() => void finalizar()}
                  >
                    Finalizar recurso
                  </Botao>
                )}
                {recurso.situacao === 'finalizado' && (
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
              <Botao
                variante="primaria"
                icone="save"
                carregando={ocupado === 'salvar'}
                disabled={ocupado !== null}
                onClick={() => void salvarPendencias()}
              >
                Salvar
              </Botao>
            </RodapeCartao>
          )}
        </Cartao>

        {/* 2. Quebra de contrato (aparece enquanto não está finalizado) */}
        {recurso.situacao !== 'finalizado' && (
          <Cartao>
            <CabecalhoCartao
              titulo="Quebra de contrato"
              acoes={
                recurso.quebra && (
                  <span className="text-xs text-texto-suave tabular-nums">
                    {formatarDataHoraBr(recurso.quebra.em)}
                  </span>
                )
              }
            />
            <CorpoCartao className="space-y-4">
              {recurso.quebra ? (
                <>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-texto-suave">Critérios</p>
                    <div className="flex flex-wrap gap-1.5">
                      {recurso.quebra.criterios.map((id) => (
                        <Selo key={id} tom="perigo" semIcone>
                          {mapaCriterios.get(id) ?? id}
                        </Selo>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-texto-suave">Observação</p>
                    <p className="whitespace-pre-line text-sm text-texto">
                      {recurso.quebra.observacao}
                    </p>
                  </div>
                </>
              ) : podeEditar ? (
                <div>
                  <Botao
                    variante="secundaria"
                    icone="alert-triangle"
                    disabled={ocupado !== null}
                    onClick={() => definirModalQuebraAberto(true)}
                  >
                    Registrar quebra de contrato
                  </Botao>
                </div>
              ) : (
                <p className="text-sm text-texto-suave">—</p>
              )}
            </CorpoCartao>
            {recurso.quebra && podeEditar && (
              <RodapeCartao className="flex-wrap justify-end">
                {recurso.encaminhamento === null && (
                  <Botao
                    variante="secundaria"
                    icone="undo-2"
                    disabled={ocupado !== null}
                    onClick={() => definirConfirmacao('desfazer_quebra')}
                  >
                    Desfazer quebra
                  </Botao>
                )}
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

        {/* 3. Encaminhamento (aparece depois da quebra) */}
        {recurso.quebra && (
          <Cartao>
            <CabecalhoCartao
              titulo="Encaminhamento"
              acoes={
                recurso.encaminhamento && (
                  <Selo
                    tom={recurso.encaminhamento.recebidoEm ? 'sucesso' : 'alerta'}
                    semIcone
                  >
                    {recurso.encaminhamento.recebidoEm ? 'Recebido' : 'Aguardando'}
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
                      {ROTULO_DESTINO_ENCAMINHAMENTO[recurso.encaminhamento.destino]}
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
                        definirDestino(v as DestinoEncaminhamentoRecurso | '');
                        definirErros((a) => {
                          const { destino: _d, ...resto } = a;
                          return resto;
                        });
                      }}
                      opcoes={ORDEM_DESTINOS_ENCAMINHAMENTO.map((d) => ({
                        valor: d,
                        rotulo: ROTULO_DESTINO_ENCAMINHAMENTO[d],
                      }))}
                      erro={erros.destino}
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
                    onClick={() => definirConfirmacao('cancelar_encaminhamento')}
                  >
                    Cancelar encaminhamento
                  </Botao>
                </RodapeCartao>
              )}
          </Cartao>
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
        <p className="text-sm text-texto">{recurso.origem.titulo || recurso.id}</p>
      </Modal>
    </div>
  );
}
