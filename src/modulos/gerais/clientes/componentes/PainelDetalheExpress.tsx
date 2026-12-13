import { useEffect, useState } from 'react';
import {
  Botao,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Gaveta,
  Selecao,
  Selo,
  useAviso,
  useGuardaEdicao,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_EXPRESS,
  ESTILO_SITUACAO_GOV,
  OPCOES_NIVEL_GOV,
  OPCOES_SITUACAO_GOV,
  formatarDataHoraBr,
  formatarDataIsoBr,
  reservaPrestesAVencer,
} from '../servicos/codigosClientes';
import { useDetalheExpressResposta } from '../servicos/useClientes';
import type { NivelGov, SituacaoGov } from '../tipos';

const TEMPO_OCULTAR_SENHA_MS = 30_000;

interface PropriedadesPainelDetalheExpress {
  respostaId: string | null;
  aoFechar: () => void;
}

export function PainelDetalheExpress({
  respostaId,
  aoFechar,
}: PropriedadesPainelDetalheExpress) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const podeEditarCliente = usePermissao('clientes:cliente:editar');
  const podeCriarCliente = usePermissao('clientes:cliente:criar');
  const podeEditarRegiao = podeEditarCliente || podeCriarCliente;

  const {
    resposta,
    carregando,
    erro,
    recarregar,
    atualizarRegiao,
    revelarSenha,
    salvarConferenciaGov,
  } = useDetalheExpressResposta(respostaId);

  const edicaoRegiao = useModoEdicao(resposta?.regiaoId ?? '');

  const [senhaVisivel, definirSenhaVisivel] = useState<string | null>(null);
  const [revelandoSenha, definirRevelandoSenha] = useState(false);
  const [ocultarBotaoRevelar, definirOcultarBotaoRevelar] = useState(false);

  const [nivelGov, definirNivelGov] = useState<NivelGov>('nao_identificado');
  const [situacaoGov, definirSituacaoGov] =
    useState<SituacaoGov>('aguardando');
  const [salvandoGov, definirSalvandoGov] = useState(false);

  useEffect(() => {
    definirSenhaVisivel(null);
    definirOcultarBotaoRevelar(false);
  }, [respostaId]);

  useEffect(() => {
    if (!resposta) return;
    definirNivelGov(resposta.govNivel ?? 'nao_identificado');
    definirSituacaoGov(resposta.govSituacao ?? 'aguardando');
  }, [resposta]);

  useEffect(() => {
    if (!senhaVisivel) return;
    const temporizador = window.setTimeout(() => {
      definirSenhaVisivel(null);
    }, TEMPO_OCULTAR_SENHA_MS);
    return () => window.clearTimeout(temporizador);
  }, [senhaVisivel]);

  function fecharComGuarda() {
    confirmarSaidaSeAlterado(aoFechar);
  }

  async function copiarTexto(texto: string, titulo: string) {
    try {
      await navigator.clipboard.writeText(texto);
      notificar({ tom: 'sucesso', titulo });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  async function lidarSalvarRegiao() {
    if (!resposta || !edicaoRegiao.rascunho) return;
    await edicaoRegiao.executarSalvamento(async (regiaoId) => {
      await atualizarRegiao(regiaoId);
      notificar({ tom: 'sucesso', titulo: 'Região atualizada' });
      return regiaoId;
    });
  }

  async function lidarAlternarSenha() {
    if (senhaVisivel) {
      definirSenhaVisivel(null);
      return;
    }
    definirRevelandoSenha(true);
    try {
      const senha = await revelarSenha();
      definirSenhaVisivel(senha);
    } catch (e) {
      if (e instanceof ErroApi && e.status === 403) {
        definirOcultarBotaoRevelar(true);
        return;
      }
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao revelar senha',
      });
    } finally {
      definirRevelandoSenha(false);
    }
  }

  async function lidarSalvarConferenciaGov() {
    if (!resposta) return;
    definirSalvandoGov(true);
    try {
      await salvarConferenciaGov({ nivel: nivelGov, situacao: situacaoGov });
      notificar({ tom: 'sucesso', titulo: 'Conferência salva' });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao salvar conferência',
      });
    } finally {
      definirSalvandoGov(false);
    }
  }

  const situacaoInfo = resposta
    ? ESTILO_SITUACAO_EXPRESS[resposta.situacao]
    : null;
  const reservado = resposta?.situacao === 'reservado';
  const prestesAVencer =
    reservado && reservaPrestesAVencer(resposta?.reservaAte);

  const rotuloRegiao = config.escritorio.rotulos.unidade ?? 'Região';
  const nomeRegiaoAtual =
    config.unidades.find((u) => u.id === resposta?.regiaoId)?.nome ?? null;

  const rodape = resposta ? (
    <>
      <Botao variante="secundaria" onClick={fecharComGuarda}>
        Fechar
      </Botao>
      {reservado && (
        <Botao
          variante="primaria"
          icone="arrow-right"
          onClick={() => {
            confirmarSaidaSeAlterado(() => {
              aoFechar();
              irPara(
                `/clientes/novo?express=${encodeURIComponent(resposta.id)}`,
              );
            });
          }}
        >
          Concluir cadastro
        </Botao>
      )}
      {resposta.situacao === 'concluido' && resposta.clienteId && (
        <Botao
          variante="primaria"
          icone="arrow-right"
          onClick={() => {
            confirmarSaidaSeAlterado(() => {
              aoFechar();
              irPara(`/clientes/${resposta.clienteId}`);
            });
          }}
        >
          Abrir ficha
        </Botao>
      )}
    </>
  ) : undefined;

  return (
    <Gaveta
      aberto={respostaId !== null}
      aoFechar={fecharComGuarda}
      titulo={resposta?.nome ?? 'Resposta do Express'}
      descricao={resposta?.cpf}
      rodape={rodape}
    >
      {carregando ? (
        <EstadoCarregando variante="linhas" quantidade={6} />
      ) : erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />
      ) : !resposta ? (
        <EstadoVazio icone="inbox" titulo="Resposta não encontrada" />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {situacaoInfo && (
              <Selo tom={situacaoInfo.tom}>{situacaoInfo.rotulo}</Selo>
            )}
            {resposta.emCadastroNoApp && (
              <Selo tom="info">Em cadastro no APP</Selo>
            )}
          </div>

          {resposta.situacao === 'sem_reserva' &&
            resposta.semReserva?.mensagem && (
              <div
                role="status"
                className="rounded-padrao border border-alerta/40 bg-alerta-suave px-3.5 py-2.5 text-sm font-medium text-alerta"
              >
                {resposta.semReserva.mensagem}
              </div>
            )}

          <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <DadoDetalhe rotulo="CPF" valor={resposta.cpf} tabular />
            <DadoDetalhe
              rotulo="Telefone"
              valor={resposta.telefone || '—'}
              tabular
            />
            <DadoDetalhe
              rotulo="Indicado por"
              valor={resposta.indicadoPorNome}
            />
            <DadoDetalhe
              rotulo="Respondido em"
              valor={formatarDataHoraBr(resposta.respondidoEm)}
              tabular
            />
            <div>
              <dt className="text-xs text-texto-suave">Reservado até</dt>
              <dd
                className={`mt-0.5 text-sm tabular-nums ${
                  prestesAVencer ? 'font-medium text-alerta' : 'text-texto'
                }`}
              >
                {resposta.reservaAte
                  ? formatarDataIsoBr(resposta.reservaAte)
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-texto-suave">Gov.br</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-1.5">
                {resposta.govConferido ? (
                  <>
                    {resposta.govNivel && (
                      <Selo tom={ESTILO_NIVEL_GOV[resposta.govNivel].tom}>
                        {ESTILO_NIVEL_GOV[resposta.govNivel].rotulo}
                      </Selo>
                    )}
                    {resposta.govSituacao && (
                      <Selo tom={ESTILO_SITUACAO_GOV[resposta.govSituacao].tom}>
                        {ESTILO_SITUACAO_GOV[resposta.govSituacao].rotulo}
                      </Selo>
                    )}
                  </>
                ) : (
                  <Selo tom="neutro">A conferir</Selo>
                )}
              </dd>
            </div>
          </dl>

          {resposta.obs && (
            <div>
              <p className="text-xs text-texto-suave">Observações</p>
              <p className="mt-1 whitespace-pre-wrap rounded-padrao border border-borda bg-superficie-elevada/40 px-3 py-2 text-sm text-texto">
                {resposta.obs}
              </p>
            </div>
          )}

          <CartaoEditavel
            titulo={rotuloRegiao}
            podeEditar={podeEditarRegiao}
            editando={edicaoRegiao.editando}
            outroEmEdicao={edicaoRegiao.outroEmEdicao}
            mudou={edicaoRegiao.mudou && edicaoRegiao.rascunho.length > 0}
            salvando={edicaoRegiao.salvando}
            erroGeral={edicaoRegiao.erroGeral}
            aoEditar={edicaoRegiao.editar}
            aoCancelar={edicaoRegiao.cancelar}
            aoSalvar={lidarSalvarRegiao}
            leitura={
              <p className="text-sm text-texto">{nomeRegiaoAtual || '—'}</p>
            }
            edicao={
              <Selecao
                rotulo={rotuloRegiao}
                valor={edicaoRegiao.rascunho}
                aoMudar={edicaoRegiao.atualizar}
                placeholder="Selecionar"
                disabled={edicaoRegiao.salvando}
                opcoes={config.unidades.map((u) => ({
                  valor: u.id,
                  rotulo: u.nome,
                }))}
                erro={edicaoRegiao.erros.regiao_id || edicaoRegiao.erros.regiaoId}
              />
            }
          />

          {reservado && (
            <div className="border-t border-borda pt-4 space-y-4">
              <h3 className="text-sm font-semibold text-texto">
                Conferir gov.br
              </h3>

              {resposta.temSenha && (
                <div className="flex items-center justify-between gap-2 rounded-padrao border border-borda bg-superficie-elevada/50 px-3 py-2">
                  <span className="font-mono text-sm text-texto truncate">
                    {senhaVisivel ?? '••••••••••'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {senhaVisivel && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="copy"
                        onClick={() =>
                          void copiarTexto(senhaVisivel, 'Senha copiada')
                        }
                      >
                        Copiar
                      </Botao>
                    )}
                    {!ocultarBotaoRevelar && (
                      <Botao
                        variante="secundaria"
                        tamanho="sm"
                        icone={senhaVisivel ? 'eye-off' : 'eye'}
                        carregando={revelandoSenha}
                        onClick={() => void lidarAlternarSenha()}
                      >
                        {senhaVisivel ? 'Ocultar' : 'Revelar senha'}
                      </Botao>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Selecao
                  rotulo="Nível"
                  valor={nivelGov}
                  aoMudar={(v) => definirNivelGov(v as NivelGov)}
                  opcoes={OPCOES_NIVEL_GOV.map((o) => ({
                    valor: o.valor,
                    rotulo: o.rotulo,
                  }))}
                />

                <Selecao
                  rotulo="Situação"
                  valor={situacaoGov}
                  aoMudar={(v) => definirSituacaoGov(v as SituacaoGov)}
                  opcoes={OPCOES_SITUACAO_GOV.map((o) => ({
                    valor: o.valor,
                    rotulo: o.rotulo,
                  }))}
                />
              </div>

              <div className="flex justify-end">
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="check"
                  carregando={salvandoGov}
                  onClick={() => void lidarSalvarConferenciaGov()}
                >
                  Salvar conferência
                </Botao>
              </div>
            </div>
          )}
        </div>
      )}
    </Gaveta>
  );
}

function DadoDetalhe({
  rotulo,
  valor,
  tabular,
}: {
  rotulo: string;
  valor: string;
  tabular?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd
        className={`mt-0.5 text-sm text-texto ${tabular ? 'tabular-nums' : ''}`}
      >
        {valor}
      </dd>
    </div>
  );
}
