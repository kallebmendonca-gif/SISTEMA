import type { ReactNode } from 'react';
import {
  AvisoDestaque,
  BarraDecisao,
  Botao,
  CabecalhoDestaque,
  CartaoDestaque,
  DadoRotulado,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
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
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
  reservaPrestesAVencer,
  situacaoNaFilaExpress,
} from '../servicos/codigosClientes';
import { useDetalheExpressResposta } from '../servicos/useClientes';
import type { RespostaExpress } from '../tipos';


interface PropriedadesPainelDetalheExpress {
  respostaId: string | null;
  aoFechar: () => void;
  /** a fila está filtrada por uma situação só: o selo não diz nada */
  ocultarSituacao?: boolean;
}

export interface PropriedadesVisaoDetalheExpress {
  resposta: RespostaExpress | null;
  carregando: boolean;
  erro: string | null;
  rotuloRegiao: string;
  unidades: Array<{ id: string; nome: string }>;
  podeEditarRegiao: boolean;
  ocultarSituacao?: boolean;
  aoFechar: () => void;
  aoRecarregar: () => void;
  aoAtualizarRegiao: (regiaoId: string) => Promise<unknown>;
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
  ocultarSituacao,
  aoFechar,
  aoRecarregar,
  aoAtualizarRegiao,
  aoConcluirCadastro,
  aoAbrirFicha,
  aoAbrirCadastro,
}: PropriedadesVisaoDetalheExpress) {
  const { notificar } = useAviso();
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const edicaoRegiao = useModoEdicao(resposta?.regiaoId ?? '');




  async function lidarSalvarRegiao() {
    if (!resposta || !edicaoRegiao.rascunho) return;
    await edicaoRegiao.executarSalvamento(async (regiaoId) => {
      await aoAtualizarRegiao(regiaoId);
      notificar({ tom: 'sucesso', titulo: 'Região atualizada' });
      return regiaoId;
    });
  }

  const cadastro = resposta?.cadastro ?? null;
  const situacaoInfo = resposta ? situacaoNaFilaExpress(resposta) : null;
  const reservado = resposta?.situacao === 'reservado';
  const prestesAVencer =
    reservado && reservaPrestesAVencer(resposta?.reservaAte);


  const nomeRegiaoAtual =
    unidades.find((u) => u.id === resposta?.regiaoId)?.nome ??
    resposta?.regiaoNome ??
    null;

  // a base só tem a ação que vale
  const podeConcluir = Boolean(resposta && reservado && !cadastro && !resposta.emCadastroNoApp);
  const podeAbrirFicha = Boolean(resposta?.situacao === 'concluido' && resposta.clienteId);
  // o cadastro do APP é validado no Formulário; enquanto está em edição no APP, fica travado até o reenvio
  const emEdicao = Boolean(resposta?.emCadastroNoApp);
  const podeValidar = Boolean(cadastro && !emEdicao);
  const sair = (depois: () => void) => confirmarSaidaSeAlterado(() => depois());


  if (carregando || erro || !resposta) {
    return (
      <CartaoDestaque>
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


  return (
    <CartaoDestaque>
      <CabecalhoDestaque
        titulo={resposta.nome}
        pilulas={
          <>
            {situacaoInfo && !ocultarSituacao && (
              <Pilula suave tom={situacaoInfo.tom}>
                {situacaoInfo.rotulo}
              </Pilula>
            )}
          </>
        }
        apoio={[resposta.cpf, resposta.telefone].filter(Boolean).join(' · ')}
        dados={
          <DadoRotulado
            rotulo="Indicado por"
            valor={resposta.indicadoPorNome}
            avatar={resposta.indicadoPorNome}
          />
        }
      />

      {resposta.situacao === 'sem_reserva' && resposta.semReserva?.mensagem && (
        <AvisoDestaque>{resposta.semReserva.mensagem}</AvisoDestaque>
      )}
      {cadastro?.devolutiva && <AvisoDestaque>{cadastro.devolutiva}</AvisoDestaque>}
      {resposta.obs && <AvisoDestaque tom="neutro">{resposta.obs}</AvisoDestaque>}

      <div>
        {/* a reserva (ou, com cadastro, a análise) e onde o cliente fica */}
        <section className="rounded-2xl border border-borda">
          <TituloBloco titulo={cadastro ? 'Análise' : 'Reserva'} />
          <dl className="divide-y divide-borda">
            {/* o caminho todo, na ordem: resposta, edição no APP, envio, análise; e a reserva enquanto vale */}
            <Linha rotulo="Respondido" valor={tempoDesde(resposta.respondidoEm)} detalhe={formatarDataHoraBr(resposta.respondidoEm)} />
            {resposta.usadoEm && (
              <Linha
                rotulo={resposta.emCadastroNoApp ? 'Em edição no APP' : 'Aberto no APP'}
                valor={resposta.emCadastroNoApp ? tempoDesde(resposta.usadoEm) : formatarDataHoraBr(resposta.usadoEm)}
                detalhe={resposta.emCadastroNoApp ? formatarDataHoraBr(resposta.usadoEm) : undefined}
              />
            )}
            {!resposta.usadoEm && resposta.emCadastroNoApp && <Linha rotulo="Em edição no APP" valor="Sim" />}
            {cadastro && (
              <Linha
                rotulo="Enviado"
                valor={formatarDataHoraBr(cadastro.recebidoEm)}
                detalhe={cadastro.versao > 1 ? `v${cadastro.versao}` : undefined}
              />
            )}
            {cadastro?.analisadoPor && (
              <Linha
                rotulo="Analisado"
                valor={cadastro.analisadoPor}
                detalhe={cadastro.analisadoEm ? formatarDataHoraBr(cadastro.analisadoEm) : undefined}
              />
            )}
            {reservado && resposta.reservaAte && (
              <Linha
                rotulo="Reservado até"
                valor={<span className={prestesAVencer ? 'text-alerta' : undefined}>{formatarDataIsoBr(resposta.reservaAte)}</span>}
              />
            )}
            <Linha
              rotulo={rotuloRegiao}
              valor={nomeRegiaoAtual || '—'}
              acao={
                podeEditarRegiao && !edicaoRegiao.editando ? (
                  <Botao variante="fantasma" tamanho="sm" icone="pencil" onClick={edicaoRegiao.editar} disabled={edicaoRegiao.outroEmEdicao}>
                    Editar
                  </Botao>
                ) : undefined
              }
            >
              {edicaoRegiao.editando && (
                <div className="mt-2 space-y-2">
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
            </Linha>
          </dl>
        </section>
      </div>

      {(podeConcluir || podeAbrirFicha || podeValidar || emEdicao) && (
        <BarraDecisao placar={[]}>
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
          {!podeAbrirFicha && (podeValidar || emEdicao) && (
            <>
              {emEdicao && (
                <p className="max-w-md text-right text-sm text-texto-suave">
                  Não é possível validar enquanto o cadastro estiver em edição no APP. Aguarde o reenvio completo.
                </p>
              )}
              <Botao
                variante="primaria"
                tamanho="lg"
                className="px-7 shadow-md"
                disabled={emEdicao}
                onClick={() => cadastro && sair(() => aoAbrirCadastro(cadastro.id))}
              >
                Validar
              </Botao>
            </>
          )}
        </BarraDecisao>
      )}
    </CartaoDestaque>
  );
}

/** título do bloco: mesma altura com ou sem ação, para os blocos lado a lado ficarem alinhados */
function TituloBloco({ titulo, acao }: { titulo: string; acao?: ReactNode }) {
  return (
    <header className="flex h-12 items-center justify-between gap-3 border-b border-borda px-4">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {acao}
    </header>
  );
}

/** linha rótulo · valor, com a ação na ponta */
function Linha({ rotulo, valor, detalhe, acao, children }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; acao?: ReactNode; children?: ReactNode }) {
  return (
    <div className="px-4 py-2.5">
      <div className="grid min-h-8 grid-cols-[7.5rem_minmax(0,1fr)_auto] items-center gap-3">
        <dt className="text-xs text-texto-suave">{rotulo}</dt>
        <dd className="min-w-0 text-sm font-medium">
          {valor}
          {detalhe && <span className="ml-2 text-xs font-normal tabular-nums text-texto-suave">{detalhe}</span>}
        </dd>
        {acao ?? <span />}
      </div>
      {children}
    </div>
  );
}

export function PainelDetalheExpress({
  respostaId,
  aoFechar,
  ocultarSituacao,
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
  } = useDetalheExpressResposta(respostaId);

  return (
    <VisaoDetalheExpress
      resposta={resposta}
      carregando={carregando}
      erro={erro}
      rotuloRegiao={config.escritorio.rotulos.unidade ?? 'Região'}
      unidades={config.unidades}
      podeEditarRegiao={podeEditarRegiao}
      ocultarSituacao={ocultarSituacao}
      aoFechar={aoFechar}
      aoRecarregar={recarregar}
      aoAtualizarRegiao={atualizarRegiao}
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
