import { useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempo,
  ListaCamposLeitura,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
  formatarMoedaSimples,
} from '../../../gerais/clientes/servicos/codigosClientes';
import {
  ETAPA_PEDE,
  ORDEM_SITUACOES,
  ROTULO_SITUACAO_RGP,
  ROTULO_TIPO_CLIENTE,
  ROTULO_TIPO_RGP,
  SITUACOES_DEFESO,
  TOM_SITUACAO_RGP,
  notificacaoVencida,
  rotuloCiclo,
  rotuloPortaria,
  type TipoRgp,
} from '../servicos/codigosDefeso';
import { BotaoRecursoServico } from '../../../gerais/recursos/componentes/BotaoRecursoServico';
import { CartaoParcelas } from '../componentes/CartaoParcelas';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type {
  CobrancaServico,
  EtapaRequerimento,
  EventoRequerimento,
  RequerimentoDefeso,
  SituacaoDefeso,
} from '../tipos';

const ETAPA_VAZIA: EtapaRequerimento = {
  ciclo: '',
  tipoCliente: '',
  portaria: '',
  primeiroRecebimento: '',
  situacao: 'em_preparacao',
  reap: false,
  gps: false,
  requerimentoEm: '',
  protocolo: '',
  notificadoEm: '',
  exigencia: '',
  deferidoEm: '',
  motivo: '',
};

const etapaDe = (r: RequerimentoDefeso | null): EtapaRequerimento =>
  r
    ? {
        ciclo: r.ciclo,
        tipoCliente: r.tipoCliente ?? '',
        portaria: r.portaria ?? '',
        primeiroRecebimento: r.primeiroRecebimento ?? '',
        situacao: r.situacao,
        reap: r.reap,
        gps: r.gps,
        requerimentoEm: r.requerimentoEm ?? '',
        protocolo: r.protocolo ?? '',
        notificadoEm: r.notificadoEm ?? '',
        exigencia: r.exigencia ?? '',
        deferidoEm: r.deferidoEm ?? '',
        motivo: r.motivo ?? '',
      }
    : ETAPA_VAZIA;

const ROTULO_CAMPO: Record<string, string> = {
  ciclo: 'Ciclo',
  tipo_cliente: 'Classificação',
  portaria: 'Portaria',
  primeiro_recebimento: '1º recebimento',
  situacao: 'Situação',
  reap: 'REAP',
  gps: 'GPS',
  requerimento_em: 'Requerimento',
  protocolo: 'Protocolo',
  notificado_em: 'Notificação',
  exigencia: 'Exigência',
  deferido_em: 'Deferimento',
  motivo: 'Motivo',
};

function valorLegivel(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (campo === 'situacao')
    return SITUACOES_DEFESO[v as SituacaoDefeso]?.rotulo ?? String(v);
  if (campo === 'ciclo') return rotuloCiclo(String(v));
  if (campo === 'tipo_cliente')
    return ROTULO_TIPO_CLIENTE[v as keyof typeof ROTULO_TIPO_CLIENTE] ?? String(v);
  if (campo.endsWith('_em')) return formatarDataIsoBr(String(v));
  return String(v);
}

function descreverEvento(ev: EventoRequerimento): {
  titulo: string;
  descricao?: string;
} {
  const titulo =
    ev.acao === 'editar_requerimento'
      ? 'Requerimento alterado'
      : ev.acao === 'abrir'
        ? 'Entrou no ciclo'
        : ev.acao;
  const descricao = ev.dados
    ? Object.entries(ev.dados)
        .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
        .map(
          ([k, d]) =>
            `${ROTULO_CAMPO[k] ?? k}: ${valorLegivel(k, d.de)} → ${valorLegivel(k, d.para)}`,
        )
        .join('\n')
    : undefined;
  return { titulo, descricao: descricao || undefined };
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** O requerimento de um cliente no ciclo: etapa, parcelas, pagamento e histórico. */
export default function TelaRequerimentoDefeso() {
  const { servicoId } = useParametrosRota<{
    ciclo: string;
    servicoId: string;
  }>();
  const { irPara, voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const veDinheiro = usePermissao('defeso:pagamento:ver');

  const [req, definirReq] = useState<RequerimentoDefeso | null>(null);
  const [historico, definirHistorico] = useState<EventoRequerimento[]>([]);
  const [cobranca, definirCobranca] = useState<CobrancaServico | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const valorSalvo = useMemo(() => etapaDe(req), [req]);
  const edicao = useModoEdicao(valorSalvo);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoDefesoApi.obterRequerimento(servicoId ?? '');
      definirReq(r.requerimento);
      definirHistorico(r.historico);
      definirCobranca(r.cobranca);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicoId]);

  if (erroCarga)
    return (
      <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />
    );
  if (!req) return <EstadoCarregando variante="ficha" />;

  const etapa = edicao.rascunho;
  const pedeEdicao = ETAPA_PEDE[etapa.situacao];
  const pedeLeitura = ETAPA_PEDE[req.situacao];
  const mudar = (m: Partial<EtapaRequerimento>, chaves: string[]) => {
    edicao.atualizar((atual) => ({ ...atual, ...m }));
    edicao.limparErro(...chaves);
  };
  const portaria = config.defeso.portarias.find((p) => p.id === req.portaria);
  // a entrada no ciclo se corrige até o requerimento sair (o servidor confere o mesmo)
  const entradaEditavel = req.situacao === 'em_preparacao' || req.situacao === 'preparado';
  const portariasValidas = config.defeso.portarias.filter((p) => p.ativa && p.inicio && p.fim);
  const periodos = portariasValidas.find((p) => p.id === etapa.portaria)?.periodos ?? [];
  const vencida =
    req.situacao === 'notificado' && notificacaoVencida(req.prazoNotificacao);

  async function salvar() {
    if (!req) return;
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoDefesoApi.salvarEtapa(req.id, etapa);
      edicao.concluir(etapa);
      notificar({ tom: 'sucesso', titulo: 'Requerimento salvo' });
      // mudou de ciclo: o endereço acompanha
      if (etapa.ciclo !== req.ciclo) irPara(`/defeso/${etapa.ciclo}/${req.id}`, { substituir: true });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) edicao.definirErros(e.campos);
      const msg = e instanceof Error ? e.message : 'Erro ao salvar';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
    }
  }

  const dadosFixos = (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <CampoLeitura
        rotulo="Portaria"
        valor={portaria ? rotuloPortaria(portaria) : req.portaria}
      />
      <CampoLeitura
        rotulo="1º recebimento"
        valor={req.primeiroRecebimento}
        tabular
      />
      <div>
        <dt className="text-xs font-medium text-texto-suave">RGP</dt>
        <dd className="mt-1 space-y-0.5">
          {req.rgpSituacao ? (
            <Selo tom={TOM_SITUACAO_RGP[req.rgpSituacao]}>
              {ROTULO_SITUACAO_RGP[req.rgpSituacao]}
            </Selo>
          ) : (
            <span className="text-texto-suave">—</span>
          )}
          {req.rgpTipo && (
            <p className="text-xs text-texto-suave">
              {ROTULO_TIPO_RGP[req.rgpTipo as TipoRgp] ?? req.rgpTipo}
              {req.rgpData ? ` · ${formatarDataIsoBr(req.rgpData)}` : ''}
            </p>
          )}
          {req.setor && <p className="text-xs text-texto-suave">{req.setor}</p>}
        </dd>
      </div>
    </dl>
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={req.nome}
        trilha={[
          'Início',
          config.escritorio.rotulos.defeso ?? 'Defeso',
          rotuloCiclo(req.ciclo),
          req.nome,
        ]}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            <Botao
              variante="secundaria"
              icone="user"
              onClick={() => irPara(`/clientes/${req.clienteId}`)}
            >
              Ficha
            </Botao>
            <BotaoRecursoServico
              modulo="defeso"
              servicoId={req.id}
              situacao={req.situacao}
              situacaoElegivel="notificado"
              recursoId={req.recursoId}
              podeEditarServico={req.podeEditar}
            />
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
        <span className="tabular-nums">{req.cpf}</span>
        <span>·</span>
        <span>{req.localidadeNome}</span>
        <span>·</span>
        <span>
          {req.regiaoCodigo ? `${req.regiaoCodigo} - ` : ''}
          {req.regiaoNome}
        </span>
        <Selo tom={SITUACOES_DEFESO[req.situacao].tom}>
          {SITUACOES_DEFESO[req.situacao].rotulo}
        </Selo>
        {req.tipoCliente && (
          <Selo tom="neutro">{ROTULO_TIPO_CLIENTE[req.tipoCliente]}</Selo>
        )}
        {vencida && <Selo tom="perigo">Prazo vencido</Selo>}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <CartaoEditavel
            titulo="Requerimento e benefício"
            podeEditar={req.podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            mudou={edicao.mudou}
            salvando={edicao.salvando}
            erroGeral={edicao.erroGeral}
            aoEditar={edicao.editar}
            aoCancelar={edicao.cancelar}
            aoSalvar={salvar}
            leitura={
              <div className="space-y-4">
                {dadosFixos}
                <div className="border-t border-borda pt-4">
                  <ListaCamposLeitura colunas={2}>
                    <CampoLeitura
                      rotulo="Situação"
                      valor={
                        <Selo tom={SITUACOES_DEFESO[req.situacao].tom}>
                          {SITUACOES_DEFESO[req.situacao].rotulo}
                        </Selo>
                      }
                    />
                    <CampoLeitura
                      rotulo="REAP / GPS"
                      valor={`REAP: ${req.reap ? 'Sim' : 'Não'} · GPS: ${req.gps ? 'Sim' : 'Não'}`}
                    />
                    {pedeLeitura.includes('requerimento') && (
                      <>
                        <CampoLeitura
                          rotulo="Data do requerimento"
                          valor={
                            req.requerimentoEm
                              ? formatarDataIsoBr(req.requerimentoEm)
                              : null
                          }
                          tabular
                        />
                        <CampoLeitura
                          rotulo="Protocolo"
                          valor={req.protocolo}
                          tabular
                        />
                      </>
                    )}
                    {pedeLeitura.includes('notificacao') && (
                      <>
                        <CampoLeitura
                          rotulo="Data da notificação"
                          valor={
                            req.notificadoEm
                              ? formatarDataIsoBr(req.notificadoEm)
                              : null
                          }
                          tabular
                        />
                        <CampoLeitura
                          rotulo="Prazo"
                          valor={
                            req.prazoNotificacao ? (
                              <span
                                className={
                                  vencida ? 'font-semibold text-perigo' : undefined
                                }
                              >
                                {formatarDataIsoBr(req.prazoNotificacao)}
                              </span>
                            ) : null
                          }
                          tabular
                        />
                        <CampoLeitura
                          rotulo="Exigência"
                          valor={req.exigencia}
                          preLinha
                          className="sm:col-span-2"
                        />
                      </>
                    )}
                    {pedeLeitura.includes('deferimento') && (
                      <CampoLeitura
                        rotulo="Data do deferimento"
                        valor={
                          req.deferidoEm
                            ? formatarDataIsoBr(req.deferidoEm)
                            : null
                        }
                        tabular
                      />
                    )}
                    {pedeLeitura.includes('motivo') && (
                      <CampoLeitura
                        rotulo="Motivo"
                        valor={req.motivo}
                        preLinha
                        className="sm:col-span-2"
                      />
                    )}
                  </ListaCamposLeitura>
                </div>
              </div>
            }
            edicao={
              <div className="space-y-4">
                {entradaEditavel ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Selecao
                      rotulo="Ciclo"
                      disabled={edicao.salvando}
                      valor={etapa.ciclo}
                      aoMudar={(ciclo) => mudar({ ciclo }, ['ciclo'])}
                      opcoes={config.defeso.ciclos.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))}
                      erro={edicao.erros.ciclo}
                    />
                    <Selecao
                      rotulo="Classificação"
                      disabled={edicao.salvando}
                      valor={etapa.tipoCliente}
                      aoMudar={(tipoCliente) => mudar({ tipoCliente }, ['tipo_cliente'])}
                      opcoes={Object.entries(ROTULO_TIPO_CLIENTE).map(([valor, rotulo]) => ({ valor, rotulo }))}
                      erro={edicao.erros.tipo_cliente}
                    />
                    <Selecao
                      rotulo="Portaria"
                      disabled={edicao.salvando}
                      valor={etapa.portaria}
                      aoMudar={(p) => {
                        // o período escolhido só fica se a nova portaria também o tiver
                        const nova = portariasValidas.find((x) => x.id === p);
                        mudar(
                          { portaria: p, primeiroRecebimento: nova?.periodos.includes(etapa.primeiroRecebimento) ? etapa.primeiroRecebimento : '' },
                          ['portaria', 'primeiro_recebimento'],
                        );
                      }}
                      opcoes={portariasValidas.map((p) => ({ valor: p.id, rotulo: rotuloPortaria(p) }))}
                      erro={edicao.erros.portaria}
                    />
                    <Selecao
                      rotulo="1º recebimento"
                      disabled={edicao.salvando || periodos.length === 0}
                      valor={etapa.primeiroRecebimento}
                      aoMudar={(primeiroRecebimento) => mudar({ primeiroRecebimento }, ['primeiro_recebimento'])}
                      opcoes={periodos.map((p) => ({ valor: p, rotulo: p }))}
                      erro={edicao.erros.primeiro_recebimento}
                    />
                  </div>
                ) : (
                  dadosFixos
                )}
                <div className="grid grid-cols-1 gap-4 border-t border-borda pt-4 sm:grid-cols-2">
                  <Selecao
                    rotulo="Situação"
                    disabled={edicao.salvando || req.etapaTravada}
                    valor={etapa.situacao}
                    aoMudar={(v) =>
                      mudar({ situacao: v as SituacaoDefeso }, ['situacao'])
                    }
                    opcoes={ORDEM_SITUACOES.map((s) => ({
                      valor: s,
                      rotulo: SITUACOES_DEFESO[s].rotulo,
                    }))}
                    erro={edicao.erros.situacao}
                  />
                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <Caixa
                      rotulo="REAP enviado"
                      marcado={etapa.reap}
                      desabilitado={edicao.salvando}
                      aoMudar={(reap) => mudar({ reap }, ['reap'])}
                    />
                    {edicao.erros.reap && (
                      <p className="text-xs text-perigo">{edicao.erros.reap}</p>
                    )}
                    <Caixa
                      rotulo="GPS pagas"
                      marcado={etapa.gps}
                      desabilitado={edicao.salvando}
                      aoMudar={(gps) => mudar({ gps }, ['gps'])}
                    />
                    {edicao.erros.gps && (
                      <p className="text-xs text-perigo">{edicao.erros.gps}</p>
                    )}
                  </div>

                  {pedeEdicao.includes('requerimento') && (
                    <>
                      <Campo
                        rotulo="Data do requerimento"
                        obrigatorio
                        tipo="data"
                        max={hojeIso()}
                        disabled={edicao.salvando}
                        valor={etapa.requerimentoEm}
                        aoMudar={(v) =>
                          mudar({ requerimentoEm: v }, ['requerimento_em'])
                        }
                        erro={edicao.erros.requerimento_em}
                      />
                      <Campo
                        rotulo="Protocolo"
                        obrigatorio
                        caixa="livre"
                        maxCaracteres={60}
                        disabled={edicao.salvando}
                        valor={etapa.protocolo}
                        aoMudar={(v) => mudar({ protocolo: v }, ['protocolo'])}
                        erro={edicao.erros.protocolo}
                      />
                    </>
                  )}

                  {pedeEdicao.includes('notificacao') && (
                    <>
                      <Campo
                        rotulo="Data da notificação"
                        obrigatorio
                        tipo="data"
                        max={hojeIso()}
                        disabled={edicao.salvando}
                        valor={etapa.notificadoEm}
                        aoMudar={(v) =>
                          mudar({ notificadoEm: v }, ['notificado_em'])
                        }
                        erro={edicao.erros.notificado_em}
                      />
                      <div className="flex flex-col gap-1.5">
                        <p className="text-sm font-medium text-texto">Prazo</p>
                        <p
                          className={`flex h-campo items-center text-sm tabular-nums ${
                            vencida ? 'font-semibold text-perigo' : 'text-texto'
                          }`}
                        >
                          {req.prazoNotificacao &&
                          etapa.notificadoEm === req.notificadoEm
                            ? formatarDataIsoBr(req.prazoNotificacao)
                            : '—'}
                        </p>
                      </div>
                      <AreaTexto
                        rotulo="Exigência"
                        obrigatorio
                        caixa="livre"
                        linhas={3}
                        maxCaracteres={500}
                        disabled={edicao.salvando}
                        valor={etapa.exigencia}
                        aoMudar={(v) => mudar({ exigencia: v }, ['exigencia'])}
                        erro={edicao.erros.exigencia}
                        className="sm:col-span-2"
                      />
                    </>
                  )}

                  {pedeEdicao.includes('deferimento') && (
                    <Campo
                      rotulo="Data do deferimento"
                      obrigatorio
                      tipo="data"
                      max={hojeIso()}
                      disabled={edicao.salvando}
                      valor={etapa.deferidoEm}
                      aoMudar={(v) =>
                        mudar({ deferidoEm: v }, ['deferido_em'])
                      }
                      erro={edicao.erros.deferido_em}
                    />
                  )}

                  {pedeEdicao.includes('motivo') && (
                    <AreaTexto
                      rotulo="Motivo"
                      obrigatorio
                      caixa="livre"
                      linhas={3}
                      maxCaracteres={500}
                      disabled={edicao.salvando}
                      valor={etapa.motivo}
                      aoMudar={(v) => mudar({ motivo: v }, ['motivo'])}
                      erro={edicao.erros.motivo}
                      className="sm:col-span-2"
                    />
                  )}
                </div>
              </div>
            }
          />
        </div>

        <div className="space-y-4">
          {cobranca && cobranca.parcelas.length > 0 ? (
            <CartaoParcelas
              servicoId={req.id}
              cobranca={cobranca}
              podeReceber={req.podeReceber}
              podeBaixar={req.podeBaixar}
              aoMudar={carregar}
            />
          ) : (
            veDinheiro &&
            Boolean(req.saldo) && (
              <Cartao>
                <CabecalhoCartao titulo="Pagamento" />
                <CorpoCartao>
                  <dl className="divide-y divide-borda rounded-padrao border border-borda text-sm">
                    <LinhaValor
                      rotulo="Saldo de ciclos anteriores"
                      valor={formatarMoedaSimples(req.saldo ?? 0)}
                      tom="perigo"
                    />
                  </dl>
                </CorpoCartao>
              </Cartao>
            )
          )}

          <Cartao>
            <CabecalhoCartao titulo="Histórico" />
            <CorpoCartao>
              {historico.length === 0 ? (
                <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
              ) : (
                <LinhaDoTempo
                  eventos={historico.map((ev) => ({
                    id: ev.id,
                    ...descreverEvento(ev),
                    autor: ev.autor ?? undefined,
                    data: formatarDataHoraBr(ev.em),
                  }))}
                />
              )}
            </CorpoCartao>
          </Cartao>
        </div>
      </div>
    </div>
  );
}

function LinhaValor({
  rotulo,
  detalhe,
  valor,
  tom,
}: {
  rotulo: string;
  detalhe?: string;
  valor: string;
  tom?: 'perigo';
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-3 py-2.5">
      <dt>
        {rotulo}
        {detalhe && (
          <span className="block text-xs text-texto-suave">{detalhe}</span>
        )}
      </dt>
      <dd
        className={`whitespace-nowrap font-semibold tabular-nums ${
          tom === 'perigo' ? 'text-perigo' : 'text-texto'
        }`}
      >
        {valor}
      </dd>
    </div>
  );
}
