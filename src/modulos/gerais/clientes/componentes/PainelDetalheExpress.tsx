import { useEffect, useState } from 'react';
import {
  AvisoDestaque,
  BarraDecisao,
  Botao,
  CabecalhoDestaque,
  CaixaItem,
  CartaoDestaque,
  DadoRotulado,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  GradeCaixas,
  Pilula,
  Selecao,
  tempoDesde,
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
  ESTILO_SITUACAO_CADASTRO_APP,
  ESTILO_SITUACAO_EXPRESS,
  ESTILO_SITUACAO_GOV,
  OPCOES_NIVEL_GOV,
  OPCOES_SITUACAO_GOV,
  formatarDataHoraBr,
  formatarDataIsoBr,
  reservaPrestesAVencer,
} from '../servicos/codigosClientes';
import { useDetalheExpressResposta } from '../servicos/useClientes';
import type { NivelGov, RespostaExpress, SituacaoGov } from '../tipos';

const TEMPO_OCULTAR_SENHA_MS = 30_000;

interface PropriedadesPainelDetalheExpress {
  respostaId: string | null;
  aoFechar: () => void;
}

export interface PropriedadesVisaoDetalheExpress {
  resposta: RespostaExpress | null;
  carregando: boolean;
  erro: string | null;
  rotuloRegiao: string;
  unidades: Array<{ id: string; nome: string }>;
  podeEditarRegiao: boolean;
  aoFechar: () => void;
  aoRecarregar: () => void;
  aoAtualizarRegiao: (regiaoId: string) => Promise<unknown>;
  aoRevelarSenha: () => Promise<string>;
  aoSalvarConferenciaGov: (payload: {
    nivel: NivelGov;
    situacao: SituacaoGov;
  }) => Promise<unknown>;
  aoConcluirCadastro: (expressId: string) => void;
  aoAbrirFicha: (clienteId: string) => void;
  aoAbrirCadastro: (cadastroId: string) => void;
}

export function VisaoDetalheExpress({
  resposta,
  carregando,
  erro,
  rotuloRegiao,
  unidades,
  podeEditarRegiao,
  aoFechar,
  aoRecarregar,
  aoAtualizarRegiao,
  aoRevelarSenha,
  aoSalvarConferenciaGov,
  aoConcluirCadastro,
  aoAbrirFicha,
  aoAbrirCadastro,
}: PropriedadesVisaoDetalheExpress) {
  const { notificar } = useAviso();
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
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
  }, [resposta?.id]);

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
      await aoAtualizarRegiao(regiaoId);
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
      const senha = await aoRevelarSenha();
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
      await aoSalvarConferenciaGov({ nivel: nivelGov, situacao: situacaoGov });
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

  const cadastro = resposta?.cadastro ?? null;
  const situacaoCadastroInfo = cadastro
    ? (ESTILO_SITUACAO_CADASTRO_APP[cadastro.situacao] ??
      ESTILO_SITUACAO_CADASTRO_APP.em_analise)
    : null;
  const situacaoInfo = resposta
    ? (situacaoCadastroInfo ?? ESTILO_SITUACAO_EXPRESS[resposta.situacao])
    : null;
  const reservado = resposta?.situacao === 'reservado';
  const prestesAVencer =
    reservado && reservaPrestesAVencer(resposta?.reservaAte);

  const govNivelExibicao = resposta?.govNivel ?? cadastro?.govNivel ?? null;
  const govSituacaoExibicao =
    resposta?.govSituacao ?? cadastro?.govSituacao ?? null;
  const govConferidoExibicao = Boolean(
    resposta?.govConferido || govNivelExibicao || govSituacaoExibicao,
  );

  const nomeRegiaoAtual =
    unidades.find((u) => u.id === resposta?.regiaoId)?.nome ??
    resposta?.regiaoNome ??
    null;

  // a base só tem a ação que vale
  const podeConcluir = Boolean(resposta && reservado && !cadastro);
  const podeAbrirFicha = Boolean(resposta?.situacao === 'concluido' && resposta.clienteId);
  const sair = (depois: () => void) => confirmarSaidaSeAlterado(() => depois());

  const voltar = (
    <Botao variante="secundaria" tamanho="sm" icone="arrow-left" onClick={fecharComGuarda} className="self-start lg:hidden">
      Voltar à fila
    </Botao>
  );

  if (carregando || erro || !resposta) {
    return (
      <CartaoDestaque>
        {voltar}
        {carregando ? (
          <EstadoCarregando variante="linhas" quantidade={6} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={aoRecarregar} />
        ) : (
          <EstadoVazio icone="inbox" titulo="Resposta não encontrada" />
        )}
      </CartaoDestaque>
    );
  }

  const govValor = govConferidoExibicao
    ? [govNivelExibicao && ESTILO_NIVEL_GOV[govNivelExibicao].rotulo, govSituacaoExibicao && ESTILO_SITUACAO_GOV[govSituacaoExibicao].rotulo]
        .filter(Boolean)
        .join(' · ')
    : 'A conferir';

  return (
    <CartaoDestaque>
      {voltar}

      <CabecalhoDestaque
        rotulo="Express"
        titulo={resposta.nome}
        apoio={[resposta.cpf, resposta.telefone].filter(Boolean).join(' · ')}
        dados={
          <>
            <DadoRotulado
              rotulo="Indicado por"
              valor={resposta.indicadoPorNome}
              detalhe={formatarDataHoraBr(resposta.respondidoEm)}
              avatar={resposta.indicadoPorNome}
            />
            <DadoRotulado
              rotulo="Gov.br"
              valor={govValor}
              detalhe={resposta.temSenha ? 'Senha informada' : undefined}
            />
          </>
        }
      />

      {resposta.situacao === 'sem_reserva' && resposta.semReserva?.mensagem && (
        <AvisoDestaque>{resposta.semReserva.mensagem}</AvisoDestaque>
      )}
      {cadastro?.devolutiva && <AvisoDestaque>{cadastro.devolutiva}</AvisoDestaque>}
      {resposta.obs && <AvisoDestaque tom="neutro">{resposta.obs}</AvisoDestaque>}

      <GradeCaixas>
        {/* a situação fica junto do que ela qualifica: a análise do cadastro ou, sem cadastro, a reserva */}
        <CaixaItem
          titulo={cadastro ? 'Análise' : 'Reserva'}
          situacao={
            <span className="flex flex-wrap items-center gap-1.5">
              {situacaoInfo && (
                <Pilula suave tom={situacaoInfo.tom}>
                  {situacaoInfo.rotulo}
                </Pilula>
              )}
              {cadastro && cadastro.versao > 1 && <Pilula suave>v{cadastro.versao}</Pilula>}
              {resposta.emCadastroNoApp && <Pilula suave>Em cadastro no APP</Pilula>}
            </span>
          }
        >
          {cadastro && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs tabular-nums">
              <dt className="text-texto-suave">Enviado</dt>
              <dd>{formatarDataHoraBr(cadastro.recebidoEm)}</dd>
              {cadastro.analisadoPor && (
                <>
                  <dt className="text-texto-suave">Analisado</dt>
                  <dd>
                    {cadastro.analisadoPor}
                    {cadastro.analisadoEm ? ` · ${formatarDataHoraBr(cadastro.analisadoEm)}` : ''}
                  </dd>
                </>
              )}
            </dl>
          )}
        </CaixaItem>

        <CaixaItem
          titulo={rotuloRegiao}
          situacao={<span className="text-sm">{nomeRegiaoAtual || '—'}</span>}
          acoes={
            podeEditarRegiao && !edicaoRegiao.editando ? (
              <Botao variante="fantasma" tamanho="sm" icone="pencil" onClick={edicaoRegiao.editar} disabled={edicaoRegiao.outroEmEdicao}>
                Editar
              </Botao>
            ) : undefined
          }
        >
          {edicaoRegiao.editando && (
            <div className="space-y-2">
              <Selecao
                rotulo={rotuloRegiao}
                valor={edicaoRegiao.rascunho}
                aoMudar={edicaoRegiao.atualizar}
                placeholder="Selecionar"
                disabled={edicaoRegiao.salvando}
                opcoes={unidades.map((u) => ({ valor: u.id, rotulo: u.nome }))}
                erro={edicaoRegiao.erros.regiao_id || edicaoRegiao.erros.regiaoId || edicaoRegiao.erroGeral || undefined}
              />
              <div className="flex justify-end gap-2">
                <Botao variante="fantasma" tamanho="sm" onClick={edicaoRegiao.cancelar} disabled={edicaoRegiao.salvando}>
                  Cancelar
                </Botao>
                <Botao
                  variante="primaria"
                  tamanho="sm"
                  carregando={edicaoRegiao.salvando}
                  disabled={!edicaoRegiao.mudou || !edicaoRegiao.rascunho}
                  onClick={() => void lidarSalvarRegiao()}
                >
                  Salvar
                </Botao>
              </div>
            </div>
          )}
        </CaixaItem>

        {reservado && !cadastro && (
          <CaixaItem titulo="Conferir gov.br" destacada={false}>
            {resposta.temSenha && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-superficie-elevada px-3 py-2">
                <span className="truncate font-mono text-sm">{senhaVisivel ?? '••••••••••'}</span>
                <div className="flex shrink-0 items-center gap-1">
                  {senhaVisivel && (
                    <Botao variante="fantasma" tamanho="sm" icone="copy" onClick={() => void copiarTexto(senhaVisivel, 'Senha copiada')}>
                      Copiar
                    </Botao>
                  )}
                  {!ocultarBotaoRevelar && (
                    <Botao
                      variante="fantasma"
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
            <div className="grid grid-cols-1 gap-2 @lg:grid-cols-2">
              <Selecao
                rotulo="Nível"
                valor={nivelGov}
                aoMudar={(v) => definirNivelGov(v as NivelGov)}
                opcoes={OPCOES_NIVEL_GOV.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
              />
              <Selecao
                rotulo="Situação"
                valor={situacaoGov}
                aoMudar={(v) => definirSituacaoGov(v as SituacaoGov)}
                opcoes={OPCOES_SITUACAO_GOV.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))}
              />
            </div>
            <div className="flex justify-end">
              <Botao variante="secundaria" tamanho="sm" icone="check" carregando={salvandoGov} onClick={() => void lidarSalvarConferenciaGov()}>
                Salvar conferência
              </Botao>
            </div>
          </CaixaItem>
        )}
      </GradeCaixas>

      <BarraDecisao
        placar={[
          { rotulo: 'Respondido', valor: tempoDesde(resposta.respondidoEm), detalhe: formatarDataHoraBr(resposta.respondidoEm) },
          ...(resposta.reservaAte
            ? [
                {
                  rotulo: 'Reservado até',
                  valor: <span className={prestesAVencer ? 'text-alerta' : undefined}>{formatarDataIsoBr(resposta.reservaAte)}</span>,
                },
              ]
            : []),
        ]}
      >
        {podeConcluir && (
          <Botao variante="primaria" tamanho="lg" className="px-7 shadow-md" icone="arrow-right" onClick={() => sair(() => aoConcluirCadastro(resposta.id))}>
            Concluir cadastro
          </Botao>
        )}
        {podeAbrirFicha && (
          <Botao variante="primaria" tamanho="lg" className="px-7 shadow-md" icone="arrow-right" onClick={() => sair(() => aoAbrirFicha(resposta.clienteId!))}>
            Abrir ficha
          </Botao>
        )}
        {cadastro && !podeAbrirFicha && (
          <Botao variante="primaria" tamanho="lg" className="px-7 shadow-md" icone="arrow-right" onClick={() => sair(() => aoAbrirCadastro(cadastro.id))}>
            Abrir cadastro
          </Botao>
        )}
      </BarraDecisao>
    </CartaoDestaque>
  );
}


export function PainelDetalheExpress({
  respostaId,
  aoFechar,
}: PropriedadesPainelDetalheExpress) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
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

  return (
    <VisaoDetalheExpress
      resposta={resposta}
      carregando={carregando}
      erro={erro}
      rotuloRegiao={config.escritorio.rotulos.unidade ?? 'Região'}
      unidades={config.unidades}
      podeEditarRegiao={podeEditarRegiao}
      aoFechar={aoFechar}
      aoRecarregar={recarregar}
      aoAtualizarRegiao={atualizarRegiao}
      aoRevelarSenha={revelarSenha}
      aoSalvarConferenciaGov={salvarConferenciaGov}
      aoConcluirCadastro={(expressId) =>
        irPara(`/clientes/novo?express=${encodeURIComponent(expressId)}`)
      }
      aoAbrirFicha={(clienteId) => irPara(`/clientes/${clienteId}`)}
      aoAbrirCadastro={(cadastroId) =>
        irPara(
          `/clientes?aba=validacao&cadastro=${encodeURIComponent(cadastroId)}`,
        )
      }
    />
  );
}
