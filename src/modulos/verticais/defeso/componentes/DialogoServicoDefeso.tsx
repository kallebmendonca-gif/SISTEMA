import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AreaTexto,
  CabecalhoCartao,
  Caixa,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoVazio,
  Etapas,
  LinhaDoTempo,
  ListaCamposLeitura,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
  Coluna,
  Colunas,
  Bloco,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { emitirMudancaServico } from '../../../../nucleo/servico/mudanca';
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
  diasAtePrazo,
  rotuloCiclo,
  rotuloPortaria,
  type TipoRgp,
} from '../servicos/codigosDefeso';
import { ModalServico } from '../../../gerais/clientes/componentes/ModalServico';
import { BotaoRecursoServico } from '../../../gerais/recursos/componentes/BotaoRecursoServico';
import { CartaoExigencia } from './CartaoExigencia';
import { CartaoParcelas } from './CartaoParcelas';
import { TratamentoRgp } from './TratamentoRgp';
import { descreverEventoDefeso } from '../servicos/historicoDefeso';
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

/** prazo da notificação: a partir daqui ele fica vermelho */
const DIAS_PRAZO_PROXIMO = 30;

function textoPrazo(dias: number): string {
  const n = Math.abs(dias);
  const txt = `${n} ${n === 1 ? 'dia' : 'dias'}`;
  if (dias === 0) return 'Vence hoje';
  return dias < 0 ? `Vencido há ${txt}` : `${n === 1 ? 'Falta' : 'Faltam'} ${txt}`;
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** O Defeso de um cliente: o RGP a tratar ou o requerimento do ciclo, com parcelas e andamento. */
export default function DialogoServicoDefeso({ servicoId, aoFechar }: { servicoId: string; aoFechar: () => void }) {
  const { irPara } = useNavegacao();
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const veDinheiro = usePermissao('defeso:pagamento:ver');
  const permissaoEditar = usePermissao('defeso:requerimento:editar');

  const [req, definirReq] = useState<RequerimentoDefeso | null>(null);
  const [historico, definirHistorico] = useState<EventoRequerimento[]>([]);
  const [cobranca, definirCobranca] = useState<CobrancaServico | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const valorSalvo = useMemo(() => etapaDe(req), [req]);
  const edicao = useModoEdicao(valorSalvo);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoDefesoApi.obterRequerimento(servicoId);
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

  /** depois de salvar: o diálogo e a tela de baixo mostram o novo */
  async function recarregar() {
    emitirMudancaServico();
    await carregar();
  }

  const moldura = (conteudo: ReactNode) => (
    <ModalServico servico={req} erro={erroCarga} aoTentarNovamente={() => void carregar()} aoFechar={aoFechar}>
      {conteudo}
    </ModalServico>
  );

  if (erroCarga || !req) return moldura(null);
  // com o RGP num setor, o serviço ainda não entrou no ciclo
  if (req.setor)
    return moldura(
      <TratamentoRgp
        requerimento={req}
        historico={historico}
        rotuloCiclo={rotuloCiclo(req.ciclo)}
        podeEditar={permissaoEditar && (req.podeEditarServidor ?? true)}
        aoVoltarCiclo={() => {
          emitirMudancaServico();
          aoFechar();
        }}
        aoRecarregar={recarregar}
      />,
    );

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
  const diasPrazo =
    req.situacao === 'notificado' && req.prazoNotificacao ? diasAtePrazo(req.prazoNotificacao) : null;
  const vencida = diasPrazo !== null && diasPrazo < 0;

  async function salvar() {
    if (!req) return;
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoDefesoApi.salvarEtapa(req.id, etapa);
      edicao.concluir(etapa);
      notificar({ tom: 'sucesso', titulo: 'Requerimento salvo' });
      await recarregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) edicao.definirErros(e.campos);
      const msg = e instanceof Error ? e.message : 'Erro ao salvar';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
    }
  }

  // o que está certo é texto; selo só para o que pede atenção
  const emDia = (certo: boolean, texto: string) => (certo ? <span>{texto}</span> : <Selo tom="alerta">{texto}</Selo>);
  const valorRgp = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {req.rgpSituacao && emDia(TOM_SITUACAO_RGP[req.rgpSituacao] === 'sucesso', ROTULO_SITUACAO_RGP[req.rgpSituacao])}
      {req.rgpTipo && (
        <span className="text-xs text-texto-suave">
          {ROTULO_TIPO_RGP[req.rgpTipo as TipoRgp] ?? req.rgpTipo}
          {req.rgpData ? ` · ${formatarDataIsoBr(req.rgpData)}` : ''}
        </span>
      )}
      {req.setor && <span className="text-xs text-texto-suave">{req.setor}</span>}
      {!req.rgpSituacao && !req.rgpTipo && !req.setor && '—'}
    </span>
  );
  const data = (v: string | null) => (v ? formatarDataIsoBr(v) : '—');
  const entrada: [string, ReactNode][] = [
    ['Portaria', (portaria ? rotuloPortaria(portaria) : req.portaria) || '—'],
    ['RGP', valorRgp],
  ];
  // é o período em que o cliente começou a receber: sem ele, o campo não aparece
  if (req.primeiroRecebimento) entrada.push(['1º recebimento', req.primeiroRecebimento]);
  // a situação e as datas dela estão nas etapas do topo; exigência e motivo têm cartão próprio
  const dados: [string, ReactNode][] = [];
  if (pedeLeitura.includes('requerimento'))
    dados.push(['Requerimento', data(req.requerimentoEm)], ['Protocolo', req.protocolo || '—']);
  if (req.tipoCliente) dados.push(['Classificação', ROTULO_TIPO_CLIENTE[req.tipoCliente]]);
  dados.push(
    ...entrada,
    [
      'Documentação',
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {emDia(req.reap, req.reap ? 'REAP enviado' : 'REAP pendente')}
        {emDia(req.gps, req.gps ? 'GPS pagas' : 'GPS pendentes')}
      </span>,
    ],
  );

  // a notificação só entra no caminho de quem está nela
  const etapas: { id: SituacaoDefeso | 'resultado'; rotulo: string; detalhe?: string }[] = [
    { id: 'em_preparacao', rotulo: SITUACOES_DEFESO.em_preparacao.rotulo },
    { id: 'preparado', rotulo: SITUACOES_DEFESO.preparado.rotulo },
    { id: 'em_analise', rotulo: SITUACOES_DEFESO.em_analise.rotulo },
  ];
  if (req.situacao === 'notificado')
    etapas.push({ id: 'notificado', rotulo: SITUACOES_DEFESO.notificado.rotulo });
  if (req.situacao === 'deferido')
    etapas.push({ id: 'deferido', rotulo: SITUACOES_DEFESO.deferido.rotulo, detalhe: data(req.deferidoEm) });
  else if (req.situacao === 'indeferido') etapas.push({ id: 'indeferido', rotulo: SITUACOES_DEFESO.indeferido.rotulo });
  else etapas.push({ id: 'resultado', rotulo: 'Resultado' });

  const temParcelas = Boolean(cobranca && cobranca.parcelas.length > 0);
  // exigência ou motivo: o que decide o próximo passo, ao lado dos dados
  const temDestaque = req.situacao === 'notificado' || req.situacao === 'indeferido';
  const cartaoDados = (
      <CartaoEditavel
        titulo="Dados do requerimento"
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
          temParcelas ? (
            <dl className="-my-2.5 divide-y divide-borda text-sm">
              {dados.map(([rotulo, valor]) => (
                <div key={rotulo} className="grid grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-3 py-2.5">
                  <dt className="text-texto-suave">{rotulo}</dt>
                  <dd className="whitespace-pre-line text-texto tabular-nums">{valor}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <dl className={`grid grid-cols-2 gap-4 ${temDestaque ? '' : 'sm:grid-cols-3'}`}>
              {dados.map(([rotulo, valor]) => (
                <CampoLeitura
                  key={rotulo}
                  rotulo={rotulo}
                  valor={valor}
                  tabular
                />
              ))}
            </dl>
          )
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
              <ListaCamposLeitura colunas={3} className="grid-cols-2">
                {entrada.map(([rotulo, valor]) => (
                  <CampoLeitura key={rotulo} rotulo={rotulo} valor={valor} tabular />
                ))}
              </ListaCamposLeitura>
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
  );
  const cartaoPagamento =
      cobranca && cobranca.parcelas.length > 0 ? (
        <CartaoParcelas
          servicoId={req.id}
          cobranca={cobranca}
          podeEditar={req.podeEditar}
          aoAbrirCobranca={req.podeCobranca ? () => irPara(`/cobranca/clientes/${req.clienteId}`) : undefined}
          aoMudar={recarregar}
        />
      ) : (
        veDinheiro &&
        Boolean(cobranca?.saldoAnterior) && (
          <Cartao>
            <CabecalhoCartao titulo="Pagamento" />
            <CorpoCartao>
              <Bloco como="dl" disposicao="lista">
                <LinhaValor
                  rotulo="Saldo de ciclos anteriores"
                  valor={formatarMoedaSimples(cobranca?.saldoAnterior ?? 0)}
                  tom="perigo"
                />
              </Bloco>
            </CorpoCartao>
          </Cartao>
        )
      );
  const corPrazo = diasPrazo !== null && diasPrazo <= DIAS_PRAZO_PROXIMO ? 'text-perigo' : 'text-alerta';
  const passados = diasPrazo !== null && req.notificadoEm ? -diasAtePrazo(req.notificadoEm) : 0;
  const cartaoDestaque =
    req.situacao === 'indeferido' ? (
      <Cartao>
        <CabecalhoCartao titulo="Motivo do indeferimento" />
        <CorpoCartao>
          <p className="text-base whitespace-pre-line text-texto">{req.motivo || 'Não informado'}</p>
        </CorpoCartao>
      </Cartao>
    ) : (
      <CartaoExigencia
        servicoId={req.id}
        etapa={valorSalvo}
        hoje={hojeIso()}
        podeEditar={req.podeEditar}
        aoSalvar={recarregar}
      >
          {diasPrazo !== null && req.prazoNotificacao && (
            <div>
              <p className={`font-titulo text-2xl font-semibold tabular-nums ${corPrazo}`}>{textoPrazo(diasPrazo)}</p>
              {/* quanto do prazo já correu */}
              <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-superficie-elevada">
                <div
                  className={`h-full rounded-full bg-current ${corPrazo}`}
                  style={{ width: `${Math.min(100, Math.max(2, (passados / Math.max(1, passados + diasPrazo)) * 100))}%` }}
                />
              </div>
              <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-texto-suave tabular-nums">
                <span>Notificado em {data(req.notificadoEm)}</span>
                <span>Prazo {formatarDataIsoBr(req.prazoNotificacao)}</span>
              </p>
            </div>
          )}
      </CartaoExigencia>
    );
  const cartaoHistorico = (
    <Cartao>
      <CabecalhoCartao titulo="Andamento" />
      <CorpoCartao>
        {historico.length === 0 ? (
          <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
        ) : (
          <LinhaDoTempo
            eventos={historico.map((ev) => {
              const d = descreverEventoDefeso(ev);
              return {
                id: ev.id,
                ...d,
                titulo: ev.autor ? d.titulo : `${d.titulo} · sem autor`,
                autor: ev.autor ?? undefined,
                data: formatarDataHoraBr(ev.em),
              };
            })}
          />
        )}
      </CorpoCartao>
    </Cartao>
  );

  return moldura(
    <>
      <Cartao>
        <CabecalhoCartao
          titulo={`Requerimento ${rotuloCiclo(req.ciclo)}`}
          acoes={
            <BotaoRecursoServico
              modulo="defeso"
              servicoId={req.id}
              situacao={req.situacao}
              situacaoElegivel="notificado"
              recursoId={req.recursoId}
              podeEditarServico={req.podeEditar}
              tamanho="sm"
            />
          }
        />
        <CorpoCartao>
          <Etapas
            itens={etapas}
            atual={etapas.findIndex((e) => e.id === req.situacao)}
            tom={SITUACOES_DEFESO[req.situacao].tom}
          />
        </CorpoCartao>
      </Cartao>
      {edicao.editando ? (
        // o formulário traz a exigência e o motivo, e pede a largura toda
        <>
          {cartaoDados}
          {cartaoPagamento}
        </>
      ) : temParcelas ? (
        <Colunas aPartirDe="xl">
          <Coluna peso={2}>
            {temDestaque && cartaoDestaque}
            {cartaoPagamento}
          </Coluna>
          <Coluna>{cartaoDados}</Coluna>
        </Colunas>
      ) : (
        <>
          <Colunas>
            {temDestaque && <Coluna>{cartaoDestaque}</Coluna>}
            <Coluna>{cartaoDados}</Coluna>
          </Colunas>
          {cartaoPagamento}
        </>
      )}
      {cartaoHistorico}
    </>,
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
