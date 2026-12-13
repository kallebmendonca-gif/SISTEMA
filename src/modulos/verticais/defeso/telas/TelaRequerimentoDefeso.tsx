import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempo,
  Selecao,
  Selo,
  useAviso,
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
  rotuloPortaria,
  type TipoRgp,
} from '../servicos/codigosDefeso';
import { BotaoRecursoServico } from '../../../gerais/recursos/componentes/BotaoRecursoServico';
import { CartaoParcelas } from '../componentes/CartaoParcelas';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { CobrancaServico, EtapaRequerimento, EventoRequerimento, RequerimentoDefeso, SituacaoDefeso } from '../tipos';

const etapaDe = (r: RequerimentoDefeso): EtapaRequerimento => ({
  situacao: r.situacao,
  reap: r.reap,
  gps: r.gps,
  requerimentoEm: r.requerimentoEm ?? '',
  protocolo: r.protocolo ?? '',
  notificadoEm: r.notificadoEm ?? '',
  exigencia: r.exigencia ?? '',
  deferidoEm: r.deferidoEm ?? '',
  motivo: r.motivo ?? '',
});

const ROTULO_CAMPO: Record<string, string> = {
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
  if (campo === 'situacao') return SITUACOES_DEFESO[v as SituacaoDefeso]?.rotulo ?? String(v);
  if (campo.endsWith('_em')) return formatarDataIsoBr(String(v));
  return String(v);
}

function descreverEvento(ev: EventoRequerimento): { titulo: string; descricao?: string } {
  const titulo = ev.acao === 'editar_requerimento' ? 'Requerimento alterado' : ev.acao === 'abrir' ? 'Entrou no ciclo' : ev.acao;
  const descricao = ev.dados
    ? Object.entries(ev.dados)
        .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
        .map(([k, d]) => `${ROTULO_CAMPO[k] ?? k}: ${valorLegivel(k, d.de)} → ${valorLegivel(k, d.para)}`)
        .join('\n')
    : undefined;
  return { titulo, descricao: descricao || undefined };
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** O requerimento de um cliente no ciclo: etapa, parcelas, pagamento e histórico. */
export default function TelaRequerimentoDefeso() {
  const { servicoId } = useParametrosRota<{ ciclo: string; servicoId: string }>();
  const { irPara, voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const veDinheiro = usePermissao('defeso:pagamento:ver');

  const [req, definirReq] = useState<RequerimentoDefeso | null>(null);
  const [historico, definirHistorico] = useState<EventoRequerimento[]>([]);
  const [cobranca, definirCobranca] = useState<CobrancaServico | null>(null);
  const [etapa, definirEtapa] = useState<EtapaRequerimento | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoDefesoApi.obterRequerimento(servicoId ?? '');
      definirReq(r.requerimento);
      definirHistorico(r.historico);
      definirCobranca(r.cobranca);
      definirEtapa(etapaDe(r.requerimento));
      definirErros({});
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [servicoId]);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!req || !etapa) return <EstadoCarregando variante="ficha" />;

  const mudou = JSON.stringify(etapa) !== JSON.stringify(etapaDe(req));
  const pede = ETAPA_PEDE[etapa.situacao];
  const editar = req.podeEditar && !salvando;
  const mudar = (m: Partial<EtapaRequerimento>, chaves: string[]) => {
    definirEtapa({ ...etapa, ...m });
    definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))));
  };
  const portaria = config.defeso.portarias.find((p) => p.id === req.portaria);
  const vencida = req.situacao === 'notificado' && notificacaoVencida(req.prazoNotificacao);

  async function salvar() {
    if (!etapa || !req) return;
    definirSalvando(true);
    try {
      await servicoDefesoApi.salvarEtapa(req.id, etapa);
      notificar({ tom: 'sucesso', titulo: 'Requerimento salvo' });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={req.nome}
        trilha={['Início', config.escritorio.rotulos.defeso ?? 'Defeso', req.ciclo, req.nome]}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${req.clienteId}`)}>
              Ficha
            </Botao>
            <BotaoRecursoServico
              modulo="defeso"
              servicoId={req.id}
              situacao={req.situacao}
              situacaoElegivel="notificado"
              recursoId={req.recursoId}
              podeEditarServico={req.podeEditar}
              contexto={{
                clienteId: req.clienteId,
                nome: req.nome,
                cpf: req.cpf,
                regiao: req.regiaoNome ? { id: String(req.regiaoCodigo ?? req.regiaoNome), nome: req.regiaoNome } : null,
                localidade: req.localidadeNome,
                tituloOrigem: `Defeso ${req.ciclo}`,
              }}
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
        <Selo tom={SITUACOES_DEFESO[req.situacao].tom}>{SITUACOES_DEFESO[req.situacao].rotulo}</Selo>
        {req.tipoCliente && <Selo tom="neutro">{ROTULO_TIPO_CLIENTE[req.tipoCliente]}</Selo>}
        {vencida && <Selo tom="perigo">Prazo vencido</Selo>}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Cartao>
            <CabecalhoCartao
              titulo="Requerimento e benefício"
              acoes={
                req.podeEditar &&
                mudou && (
                  <div className="flex items-center gap-2">
                    <Botao variante="secundaria" tamanho="sm" disabled={salvando} onClick={() => definirEtapa(etapaDe(req))}>
                      Descartar
                    </Botao>
                    <Botao tamanho="sm" carregando={salvando} disabled={salvando} onClick={() => void salvar()}>
                      Salvar
                    </Botao>
                  </div>
                )
              }
            />
            <CorpoCartao className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <ItemDado rotulo="Portaria" valor={portaria ? rotuloPortaria(portaria) : req.portaria} />
                <ItemDado rotulo="1º recebimento" valor={req.primeiroRecebimento} />
                <div>
                  <dt className="text-xs text-texto-suave">RGP</dt>
                  <dd className="mt-0.5 space-y-0.5">
                    {req.rgpSituacao ? (
                      <Selo tom={TOM_SITUACAO_RGP[req.rgpSituacao]}>{ROTULO_SITUACAO_RGP[req.rgpSituacao]}</Selo>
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

              <div className="grid grid-cols-1 gap-4 border-t border-borda pt-4 sm:grid-cols-2">
                <Selecao
                  rotulo="Situação"
                  disabled={!editar || req.etapaTravada}
                  valor={etapa.situacao}
                  aoMudar={(v) => mudar({ situacao: v as SituacaoDefeso }, ['situacao'])}
                  opcoes={ORDEM_SITUACOES.map((s) => ({ valor: s, rotulo: SITUACOES_DEFESO[s].rotulo }))}
                  erro={erros.situacao}
                />
                <div className="flex flex-col justify-end gap-2 pb-1">
                  <Caixa rotulo="REAP enviado" marcado={etapa.reap} desabilitado={!editar} aoMudar={(reap) => mudar({ reap }, ['reap'])} />
                  {erros.reap && <p className="text-xs text-perigo">{erros.reap}</p>}
                  <Caixa rotulo="GPS pagas" marcado={etapa.gps} desabilitado={!editar} aoMudar={(gps) => mudar({ gps }, ['gps'])} />
                  {erros.gps && <p className="text-xs text-perigo">{erros.gps}</p>}
                </div>

                {pede.includes('requerimento') && (
                  <>
                    <Campo
                      rotulo="Data do requerimento"
                      obrigatorio
                      tipo="data"
                      max={hojeIso()}
                      disabled={!editar}
                      valor={etapa.requerimentoEm}
                      aoMudar={(v) => mudar({ requerimentoEm: v }, ['requerimento_em'])}
                      erro={erros.requerimento_em}
                    />
                    <Campo
                      rotulo="Protocolo"
                      obrigatorio
                      caixa="livre"
                      maxCaracteres={60}
                      disabled={!editar}
                      valor={etapa.protocolo}
                      aoMudar={(v) => mudar({ protocolo: v }, ['protocolo'])}
                      erro={erros.protocolo}
                    />
                  </>
                )}

                {pede.includes('notificacao') && (
                  <>
                    <Campo
                      rotulo="Data da notificação"
                      obrigatorio
                      tipo="data"
                      max={hojeIso()}
                      disabled={!editar}
                      valor={etapa.notificadoEm}
                      aoMudar={(v) => mudar({ notificadoEm: v }, ['notificado_em'])}
                      erro={erros.notificado_em}
                    />
                    <div className="flex flex-col gap-1.5">
                      <p className="text-sm font-medium text-texto">Prazo</p>
                      <p className={`flex h-campo items-center text-sm tabular-nums ${vencida ? 'font-semibold text-perigo' : 'text-texto'}`}>
                        {req.prazoNotificacao && etapa.notificadoEm === req.notificadoEm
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
                      disabled={!editar}
                      valor={etapa.exigencia}
                      aoMudar={(v) => mudar({ exigencia: v }, ['exigencia'])}
                      erro={erros.exigencia}
                      className="sm:col-span-2"
                    />
                  </>
                )}

                {pede.includes('deferimento') && (
                  <Campo
                    rotulo="Data do deferimento"
                    obrigatorio
                    tipo="data"
                    max={hojeIso()}
                    disabled={!editar}
                    valor={etapa.deferidoEm}
                    aoMudar={(v) => mudar({ deferidoEm: v }, ['deferido_em'])}
                    erro={erros.deferido_em}
                  />
                )}

                {pede.includes('motivo') && (
                  <AreaTexto
                    rotulo="Motivo"
                    obrigatorio
                    caixa="livre"
                    linhas={3}
                    maxCaracteres={500}
                    disabled={!editar}
                    valor={etapa.motivo}
                    aoMudar={(v) => mudar({ motivo: v }, ['motivo'])}
                    erro={erros.motivo}
                    className="sm:col-span-2"
                  />
                )}
              </div>
            </CorpoCartao>
          </Cartao>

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
                    <LinhaValor rotulo="Saldo de ciclos anteriores" valor={formatarMoedaSimples(req.saldo ?? 0)} tom="perigo" />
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

function ItemDado({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-texto-suave">{rotulo}</dt>
      <dd className="mt-0.5 text-texto">{valor || '—'}</dd>
    </div>
  );
}

function LinhaValor({ rotulo, detalhe, valor, tom }: { rotulo: string; detalhe?: string; valor: string; tom?: 'perigo' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-3 py-2.5">
      <dt>
        {rotulo}
        {detalhe && <span className="block text-xs text-texto-suave">{detalhe}</span>}
      </dt>
      <dd className={`whitespace-nowrap font-semibold tabular-nums ${tom === 'perigo' ? 'text-perigo' : 'text-texto'}`}>{valor}</dd>
    </div>
  );
}
