import { useMemo, useState } from 'react';
import {
  Alternador,
  AreaTexto,
  Botao,
  BotaoLink,
  Caixa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  Icone,
  ListaCamposLeitura,
  Modal,
  Selecao,
  Selo,
  juntarClasses,
  useAviso,
  useModoEdicao,
  Bloco,
} from '../../../../design-system';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  hojeIsoLocal,
  previaNotificacao,
  SITUACOES_NOTIFICACAO,
  TIPOS_NOTIFICACAO,
  TIPOS_PRAZO,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  NotificacaoJudicial,
  ProcessoJudicialDetalhe,
  TipoNotificacaoJudicial,
  TipoPrazoJudicial,
} from '../tipos';

export interface PropriedadesCartaoNotificacoesJudicial {
  processoId: string;
  monitorarSync: boolean;
  syncId: string;
  podeConsultarDataJud: boolean;
  notificacoes: NotificacaoJudicial[];
  podeEditar: boolean;
  aoAtualizar: (processo: ProcessoJudicialDetalhe) => void;
}

interface RascunhoMonitoramento {
  monitorarSync: boolean;
  syncId: string;
}

export function CartaoNotificacoesJudicial({
  processoId,
  monitorarSync,
  syncId,
  podeConsultarDataJud,
  notificacoes,
  podeEditar,
  aoAtualizar,
}: PropriedadesCartaoNotificacoesJudicial) {
  const { notificar } = useAviso();

  const valorSalvo = useMemo<RascunhoMonitoramento>(
    () => ({ monitorarSync, syncId }),
    [monitorarSync, syncId],
  );
  const edicao = useModoEdicao(valorSalvo);

  // Modal Nova Notificação
  const [modalNovaAberto, definirModalNovaAberto] = useState(false);
  const [novoTipo, definirNovoTipo] =
    useState<TipoNotificacaoJudicial>('publicacao');
  const [novaData, definirNovaData] = useState(hojeIsoLocal());
  const [novoTitulo, definirNovoTitulo] = useState('');
  const [novoTexto, definirNovoTexto] = useState('');
  const [novoLink, definirNovoLink] = useState('');
  const [errosNova, definirErrosNova] = useState<Record<string, string>>({});
  const [salvandoNova, definirSalvandoNova] = useState(false);

  // Modal Tratar Notificação
  const [alvoTratar, definirAlvoTratar] = useState<NotificacaoJudicial | null>(
    null,
  );
  const [resumoTratar, definirResumoTratar] = useState('');
  const [registrarAndamento, definirRegistrarAndamento] = useState(true);
  const [criarPrazo, definirCriarPrazo] = useState(false);
  const [prazoTipo, definirPrazoTipo] = useState<TipoPrazoJudicial>('prazo');
  const [prazoData, definirPrazoData] = useState(hojeIsoLocal());
  const [prazoHora, definirPrazoHora] = useState('');
  const [prazoDescricao, definirPrazoDescricao] = useState('');
  const [errosTratar, definirErrosTratar] = useState<Record<string, string>>(
    {},
  );
  const [salvandoTratar, definirSalvandoTratar] = useState(false);
  const [ocupadoId, definirOcupadoId] = useState<string | null>(null);
  const [consultando, definirConsultando] = useState(false);

  async function consultarDataJud() {
    definirConsultando(true);
    try {
      aoAtualizar(await servicoJudicialApi.consultarDataJud(processoId));
      notificar({ tom: 'sucesso', titulo: 'DataJud consultado' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao consultar' });
    } finally {
      definirConsultando(false);
    }
  }

  async function salvarMonitoramento() {
    await edicao.executarSalvamento(async (r) => {
      const atualizado = await servicoJudicialApi.atualizarProcesso(
        processoId,
        {
          monitorarSync: r.monitorarSync,
          syncId: r.syncId.trim(),
        },
      );
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Monitoramento salvo' });
      return {
        monitorarSync: atualizado.monitorarSync,
        syncId: atualizado.syncId,
      };
    });
  }

  function abrirModalNova() {
    definirNovoTipo('publicacao');
    definirNovaData(hojeIsoLocal());
    definirNovoTitulo('');
    definirNovoTexto('');
    definirNovoLink('');
    definirErrosNova({});
    definirModalNovaAberto(true);
  }

  async function salvarNova() {
    const e: Record<string, string> = {};
    if (!novaData) e.data = 'Informe a data.';
    if (!novoTitulo.trim()) e.titulo = 'Informe o título.';
    if (!novoTexto.trim()) e.texto = 'Informe o texto.';
    if (Object.keys(e).length > 0) {
      definirErrosNova(e);
      return;
    }
    definirSalvandoNova(true);
    try {
      const atualizado = await servicoJudicialApi.adicionarNotificacao(
        processoId,
        {
          tipo: novoTipo,
          data: novaData,
          titulo: novoTitulo.trim(),
          texto: novoTexto.trim(),
          link: novoLink.trim() || null,
        },
      );
      aoAtualizar(atualizado);
      definirModalNovaAberto(false);
      notificar({ tom: 'sucesso', titulo: 'Notificação registrada' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo:
          err instanceof Error ? err.message : 'Erro ao registrar notificação',
      });
    } finally {
      definirSalvandoNova(false);
    }
  }

  async function marcarLida(n: NotificacaoJudicial) {
    definirOcupadoId(n.id);
    try {
      const atualizado = await servicoJudicialApi.marcarNotificacaoLida(
        processoId,
        n.id,
      );
      aoAtualizar(atualizado);
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao marcar como lida',
      });
    } finally {
      definirOcupadoId(null);
    }
  }

  function abrirTratar(n: NotificacaoJudicial) {
    definirAlvoTratar(n);
    definirResumoTratar('');
    definirRegistrarAndamento(true);
    definirCriarPrazo(false);
    definirPrazoTipo('prazo');
    definirPrazoData(hojeIsoLocal());
    definirPrazoHora('');
    definirPrazoDescricao('');
    definirErrosTratar({});
  }

  async function confirmarTratar() {
    if (!alvoTratar) return;
    const e: Record<string, string> = {};
    if (!resumoTratar.trim()) e.resumo = 'Informe o que foi feito.';
    if (criarPrazo) {
      if (!prazoData) e.prazoData = 'Informe a data.';
      if (!prazoDescricao.trim()) e.prazoDescricao = 'Informe a descrição.';
    }
    if (Object.keys(e).length > 0) {
      definirErrosTratar(e);
      return;
    }

    definirSalvandoTratar(true);
    try {
      const atualizado = await servicoJudicialApi.tratarNotificacao(
        processoId,
        alvoTratar.id,
        {
          resumo: resumoTratar.trim(),
          registrarAndamento,
          criarPrazo: criarPrazo
            ? {
                tipo: prazoTipo,
                data: prazoData,
                hora: prazoHora.trim() || null,
                descricao: prazoDescricao.trim(),
              }
            : null,
        },
      );
      aoAtualizar(atualizado);
      definirAlvoTratar(null);
      notificar({ tom: 'sucesso', titulo: 'Notificação tratada' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo:
          err instanceof Error ? err.message : 'Erro ao tratar notificação',
      });
    } finally {
      definirSalvandoTratar(false);
    }
  }

  return (
    <>
      <CartaoEditavel
        titulo="Notificações"
        acoesCabecalho={
          podeEditar ? (
            <>
              {podeConsultarDataJud && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="refresh"
                  carregando={consultando}
                  onClick={() => void consultarDataJud()}
                >
                  Consultar
                </Botao>
              )}
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                onClick={abrirModalNova}
              >
                Notificação
              </Botao>
            </>
          ) : undefined
        }
        podeEditar={podeEditar}
        editando={edicao.editando}
        outroEmEdicao={edicao.outroEmEdicao}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvarMonitoramento}
        leitura={
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura
              rotulo="Monitorar no DataJud"
              valor={
                <Selo tom={monitorarSync ? 'sucesso' : 'neutro'}>
                  {monitorarSync ? 'Ativo' : 'Desativado'}
                </Selo>
              }
            />
            <CampoLeitura rotulo="Identificador no Sync" valor={syncId} tabular />
          </ListaCamposLeitura>
        }
        edicao={
          <div className="flex flex-wrap items-end gap-4">
            <Alternador
              rotulo="Monitorar no DataJud"
              ligado={edicao.rascunho.monitorarSync}
              desabilitado={edicao.salvando}
              aoMudar={(v) => edicao.atualizarCampo('monitorarSync', v)}
            />
            <Campo
              rotulo="Identificador no Sync"
              caixa="livre"
              className="min-w-40 flex-1"
              disabled={edicao.salvando}
              valor={edicao.rascunho.syncId}
              aoMudar={(v) => edicao.atualizarCampo('syncId', v)}
              erro={edicao.erros.sync_id || edicao.erros.syncId}
            />
          </div>
        }
        rodapeExtra={
          <div className="border-t border-borda pt-4">
            {notificacoes.length === 0 ? (
              <p className="text-sm text-texto-suave">Nenhuma notificação</p>
            ) : (
              <ListaNotificacoes
                notificacoes={notificacoes}
                podeEditar={podeEditar}
                ocupadoId={ocupadoId}
                aoMarcarLida={(n) => void marcarLida(n)}
                aoTratar={abrirTratar}
              />
            )}
          </div>
        }
      />

      <Modal
        aberto={modalNovaAberto}
        aoFechar={() => definirModalNovaAberto(false)}
        titulo="Nova notificação"
        tamanho="md"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirModalNovaAberto(false)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvandoNova}
              onClick={() => void salvarNova()}
            >
              Salvar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Selecao
              rotulo="Tipo"
              obrigatorio
              valor={novoTipo}
              aoMudar={(v) => definirNovoTipo(v as TipoNotificacaoJudicial)}
              opcoes={Object.entries(TIPOS_NOTIFICACAO).map(
                ([valor, rotulo]) => ({ valor, rotulo }),
              )}
            />
            <Campo
              rotulo="Data"
              tipo="data"
              obrigatorio
              valor={novaData}
              aoMudar={(v) => {
                definirNovaData(v);
                definirErrosNova((e) => ({ ...e, data: '' }));
              }}
              erro={errosNova.data || undefined}
            />
          </div>
          <Campo
            rotulo="Título"
            obrigatorio
            caixa="livre"
            maxCaracteres={160}
            placeholder="Título da notificação"
            valor={novoTitulo}
            aoMudar={(v) => {
              definirNovoTitulo(v);
              definirErrosNova((e) => ({ ...e, titulo: '' }));
            }}
            erro={errosNova.titulo || undefined}
          />
          <AreaTexto
            rotulo="Texto"
            obrigatorio
            caixa="livre"
            linhas={3}
            maxCaracteres={1500}
            placeholder="Conteúdo da publicação ou intimação"
            valor={novoTexto}
            aoMudar={(v) => {
              definirNovoTexto(v);
              definirErrosNova((e) => ({ ...e, texto: '' }));
            }}
            erro={errosNova.texto || undefined}
          />
          <Campo
            rotulo="Link"
            caixa="livre"
            placeholder="https://..."
            valor={novoLink}
            aoMudar={definirNovoLink}
          />
        </div>
      </Modal>

      <Modal
        aberto={Boolean(alvoTratar)}
        aoFechar={() => definirAlvoTratar(null)}
        titulo="Tratar notificação"
        tamanho="md"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirAlvoTratar(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvandoTratar}
              onClick={() => void confirmarTratar()}
            >
              Confirmar
            </Botao>
          </>
        }
      >
        <div className="space-y-4">
          {alvoTratar && (
            <Bloco disposicao="pilha" suave>
              <p className="text-sm font-medium text-texto">
                {alvoTratar.titulo}
              </p>
              <p className="text-xs text-texto-suave">{previaNotificacao(alvoTratar)}</p>
            </Bloco>
          )}

          <AreaTexto
            rotulo="O que foi feito"
            obrigatorio
            caixa="livre"
            linhas={3}
            maxCaracteres={1000}
            placeholder="Descreva a providência adotada"
            valor={resumoTratar}
            aoMudar={(v) => {
              definirResumoTratar(v);
              definirErrosTratar((e) => ({ ...e, resumo: '' }));
            }}
            erro={errosTratar.resumo || undefined}
          />

          <div className="flex flex-col gap-2.5">
            <Caixa
              rotulo="Registrar como andamento"
              marcado={registrarAndamento}
              aoMudar={definirRegistrarAndamento}
            />
            <Caixa
              rotulo="Criar prazo ou audiência"
              marcado={criarPrazo}
              aoMudar={definirCriarPrazo}
            />
          </div>

          {criarPrazo && (
            <Bloco disposicao="pilha">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Selecao
                  rotulo="Tipo"
                  valor={prazoTipo}
                  aoMudar={(v) => definirPrazoTipo(v as TipoPrazoJudicial)}
                  opcoes={Object.entries(TIPOS_PRAZO).map(
                    ([valor, rotulo]) => ({
                      valor,
                      rotulo,
                    }),
                  )}
                />
                <Campo
                  rotulo="Data"
                  tipo="data"
                  obrigatorio
                  valor={prazoData}
                  aoMudar={(v) => {
                    definirPrazoData(v);
                    definirErrosTratar((e) => ({ ...e, prazoData: '' }));
                  }}
                  erro={errosTratar.prazoData || undefined}
                />
                <Campo
                  rotulo="Hora"
                  caixa="livre"
                  placeholder="HH:MM"
                  maxCaracteres={5}
                  valor={prazoHora}
                  aoMudar={(v) => {
                    const d = v.replace(/\D/g, '').slice(0, 4);
                    definirPrazoHora(
                      d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d,
                    );
                  }}
                />
              </div>
              <Campo
                rotulo="Descrição"
                obrigatorio
                caixa="livre"
                placeholder="Descrição do prazo"
                valor={prazoDescricao}
                aoMudar={(v) => {
                  definirPrazoDescricao(v);
                  definirErrosTratar((e) => ({ ...e, prazoDescricao: '' }));
                }}
                erro={errosTratar.prazoDescricao || undefined}
              />
            </Bloco>
          )}
        </div>
      </Modal>
    </>
  );
}

/** quantas aparecem antes de "Ver todas" */
const LIMITE_NOTIFICACOES = 6;

/** uma linha por notificação; aberta, o texto e o que fazer com ela. As novas aparecem sempre */
function ListaNotificacoes({
  notificacoes,
  podeEditar,
  ocupadoId,
  aoMarcarLida,
  aoTratar,
}: {
  notificacoes: NotificacaoJudicial[];
  podeEditar: boolean;
  ocupadoId: string | null;
  aoMarcarLida: (n: NotificacaoJudicial) => void;
  aoTratar: (n: NotificacaoJudicial) => void;
}) {
  const [abertaId, definirAbertaId] = useState<string | null>(null);
  const [todas, definirTodas] = useState(false);
  const visiveis = todas ? notificacoes : notificacoes.filter((n, i) => i < LIMITE_NOTIFICACOES || n.situacao === 'nova');

  // lista comprida rola dentro do cartão, para não esvaziar a coluna ao lado
  const rola = visiveis.length > LIMITE_NOTIFICACOES;

  return (
    <div className="space-y-2">
      <ul className={juntarClasses('-mx-3 space-y-0.5', rola && 'max-h-[32rem] overflow-y-auto')}>
        {visiveis.map((n) => {
          const aberta = abertaId === n.id;
          const ocupada = ocupadoId === n.id;
          const texto = previaNotificacao(n);
          const tipo = TIPOS_NOTIFICACAO[n.tipo];
          return (
            <li
              key={n.id}
              className={juntarClasses('rounded-padrao transition-colors', aberta ? 'bg-superficie-elevada' : 'hover:bg-superficie-elevada/60')}
            >
              <button
                type="button"
                aria-expanded={aberta}
                onClick={() => definirAbertaId(aberta ? null : n.id)}
                className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className={juntarClasses('block text-sm font-medium text-texto', !aberta && 'truncate')}>{n.titulo}</span>
                  <span className="block text-xs tabular-nums text-texto-suave">
                    {n.titulo.startsWith(tipo) ? '' : `${tipo} · `}
                    {formatarDataIsoBr(n.data)}
                  </span>
                </span>
                {n.situacao !== 'lida' && <Selo tom={SITUACOES_NOTIFICACAO[n.situacao].tom}>{SITUACOES_NOTIFICACAO[n.situacao].rotulo}</Selo>}
                <Icone nome="chevron-down" tamanho={16} className={juntarClasses('shrink-0 text-texto-suave transition-transform', aberta && 'rotate-180')} />
              </button>
              {aberta && (
                <div className="space-y-3 px-3 pb-3">
                  {texto && <p className={juntarClasses('text-sm whitespace-pre-line text-texto-suave', !rola && 'max-h-80 overflow-y-auto')}>{texto}</p>}
                  {n.tratamentoResumo && (
                    <ListaCamposLeitura colunas={1}>
                      <CampoLeitura rotulo="O que foi feito" valor={n.tratamentoResumo} preLinha />
                    </ListaCamposLeitura>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2 empty:hidden">
                    {n.link && (
                      <BotaoLink href={n.link} variante="secundaria" tamanho="sm" externo icone="external-link">Abrir</BotaoLink>
                    )}
                    {podeEditar && n.situacao === 'nova' && (
                      <Botao variante="secundaria" tamanho="sm" disabled={ocupada} onClick={() => aoMarcarLida(n)}>Marcar como lida</Botao>
                    )}
                    {podeEditar && n.situacao !== 'tratada' && (
                      <Botao variante="secundaria" tamanho="sm" disabled={ocupada} onClick={() => aoTratar(n)}>Tratar</Botao>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {(todas || visiveis.length < notificacoes.length) && notificacoes.length > LIMITE_NOTIFICACOES && (
        <Botao variante="secundaria" tamanho="sm" className="w-full" onClick={() => definirTodas((t) => !t)}>
          {todas ? 'Ver menos' : `Ver todas (${notificacoes.length})`}
        </Botao>
      )}
    </div>
  );
}
