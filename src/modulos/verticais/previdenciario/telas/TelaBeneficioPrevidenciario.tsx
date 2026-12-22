import { useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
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
  Coluna,
  Colunas,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
  tituloAcaoHistorico,
} from '../../../gerais/clientes/servicos/codigosClientes';
import { BotaoRecursoServico } from '../../../gerais/recursos/componentes/BotaoRecursoServico';
import {
  etapaDe,
  ORDEM_SITUACOES_PREV,
  PEDE_PREV,
  servicoPrevidenciarioApi,
  SITUACOES_PREV,
  tempoPrazo,
  type BeneficioPrev,
  type EtapaPrev,
  type EventoBeneficio,
  type SituacaoPrev,
} from '../servicos/servicoPrevidenciarioApi';

const ETAPA_VAZIA: EtapaPrev = {
  situacao: 'em_preparacao',
  requerimentoData: '',
  requerimentoHora: '',
  protocolo: '',
  exigencia: '',
  concedidoEm: '',
  motivo: '',
};

const ROTULO_CAMPO: Record<string, string> = {
  situacao: 'Situação',
  requerimento_em: 'Requerimento',
  protocolo: 'Protocolo',
  exigencia: 'Exigência',
  concedido_em: 'Concessão',
  motivo: 'Motivo',
};

function valorLegivel(campo: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (campo === 'situacao')
    return SITUACOES_PREV[v as SituacaoPrev]?.rotulo ?? String(v);
  if (campo === 'requerimento_em')
    return `${formatarDataIsoBr(String(v).slice(0, 10))} ${String(v).slice(11, 16)}`;
  if (campo === 'concedido_em') return formatarDataIsoBr(String(v));
  return String(v);
}

function descreverEvento(ev: EventoBeneficio): {
  titulo: string;
  descricao?: string;
} {
  const titulo =
    ev.acao === 'editar_beneficio'
      ? 'Benefício alterado'
      : ev.acao === 'abrir'
        ? 'Serviço aberto'
        : tituloAcaoHistorico(ev.acao);
  const descricao = ev.dados
    ? Object.entries(ev.dados)
        .filter(([, d]) => d && typeof d === 'object' && 'para' in d)
        .map(([k, d]) => {
          const x = d as { de?: unknown; para?: unknown };
          return `${ROTULO_CAMPO[k] ?? k}: ${valorLegivel(k, x.de)} → ${valorLegivel(k, x.para)}`;
        })
        .join('\n')
    : undefined;
  return { titulo, descricao: descricao || undefined };
}

const hojeIso = () => new Date().toISOString().slice(0, 10);
const horaDigitada = (t: string) => {
  const n = t.replace(/\D/g, '').slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
};

/** O benefício de um cliente no INSS: requerimento, exigências, decisão e histórico. */
export default function TelaBeneficioPrevidenciario() {
  const { servicoId } = useParametrosRota<{ servicoId: string }>();
  const { irPara, voltar } = useNavegacao();
  const { config } = useConfiguracao();
  const { notificar } = useAviso();

  const [ben, definirBen] = useState<BeneficioPrev | null>(null);
  const [historico, definirHistorico] = useState<EventoBeneficio[]>([]);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  const valorSalvo = useMemo(
    () => (ben ? etapaDe(ben) : ETAPA_VAZIA),
    [ben],
  );
  const edicao = useModoEdicao(valorSalvo);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoPrevidenciarioApi.obter(servicoId ?? '');
      definirBen(r.beneficio);
      definirHistorico(r.historico);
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
  if (!ben) return <EstadoCarregando variante="ficha" />;

  const etapa = edicao.rascunho;
  const pedeEdicao = PEDE_PREV[etapa.situacao];
  const pedeLeitura = PEDE_PREV[ben.situacao];
  const mudar = (m: Partial<EtapaPrev>, chaves: string[]) => {
    edicao.atualizar((atual) => ({ ...atual, ...m }));
    edicao.limparErro(...chaves);
  };
  const beneficio = config.previdenciario.beneficios.find(
    (b) => b.id === ben.beneficio,
  );
  const categoria = config.previdenciario.categorias.find(
    (c) => c.id === ben.categoria,
  );
  const rotuloModulo =
    config.escritorio.rotulos.previdenciario ?? 'Previdenciário';

  async function salvar() {
    if (!ben) return;
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoPrevidenciarioApi.salvarEtapa(ben.id, etapa);
      edicao.concluir(etapa);
      notificar({ tom: 'sucesso', titulo: 'Benefício salvo' });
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
      <CampoLeitura rotulo="Benefício" valor={beneficio?.rotulo ?? ben.titulo} />
      <CampoLeitura
        rotulo="Categoria"
        valor={categoria?.rotulo ?? ben.categoria}
      />
      <div>
        <dt className="text-xs font-medium text-texto-suave">
          Prazo do requerimento
        </dt>
        <dd
          className={`mt-1 tabular-nums ${
            ben.vencido ? 'font-medium text-perigo' : 'text-texto'
          }`}
        >
          {formatarDataHoraBr(ben.prazoRequerimento)}
          {ben.situacao === 'em_preparacao' && (
            <span className="block text-xs">
              {tempoPrazo(ben.prazoRequerimento)}
            </span>
          )}
        </dd>
      </div>
      <div className="col-span-2 sm:col-span-3">
        <dt className="text-xs font-medium text-texto-suave">Provas</dt>
        <dd className="mt-1 flex flex-wrap gap-1.5 text-texto">
          {ben.provas.length
            ? ben.provas.map((p) => (
                <Selo key={p} tom="neutro">
                  {p}
                </Selo>
              ))
            : '—'}
        </dd>
      </div>
    </dl>
  );

  const etapaSalva = etapaDe(ben);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={ben.nome}
        trilha={['Início', rotuloModulo, ben.nome]}
        aoVoltar={voltar}
      />
      <div className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
        <span className="tabular-nums">{ben.cpf}</span>
        <span>·</span>
        <span>{ben.localidadeNome}</span>
        <span>·</span>
        <span>
          {ben.regiaoCodigo ? `${ben.regiaoCodigo} - ` : ''}
          {ben.regiaoNome}
        </span>
        <Selo tom={SITUACOES_PREV[ben.situacao].tom}>
          {SITUACOES_PREV[ben.situacao].rotulo}
        </Selo>
        {ben.vencido && <Selo tom="perigo">Prazo vencido</Selo>}
        <div className="ml-auto flex flex-wrap items-center gap-2 empty:hidden">
          <Botao
            variante="secundaria"
            icone="user"
            onClick={() => irPara(`/clientes/${ben.clienteId}`)}
          >
            Ficha
          </Botao>
          <BotaoRecursoServico
            modulo="previdenciario"
            servicoId={ben.id}
            situacao={ben.situacao}
            situacaoElegivel="exigencia"
            recursoId={ben.recursoId}
            podeEditarServico={ben.podeEditar}
          />
        </div>
      </div>

      <Colunas aPartirDe="xl">
        <Coluna>
          <CartaoEditavel
            titulo="Benefício no INSS"
            podeEditar={ben.podeEditar}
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
                        <Selo tom={SITUACOES_PREV[ben.situacao].tom}>
                          {SITUACOES_PREV[ben.situacao].rotulo}
                        </Selo>
                      }
                      className="sm:col-span-2"
                    />
                    {pedeLeitura.includes('requerimento') && (
                      <>
                        <CampoLeitura
                          rotulo="Requerimento"
                          valor={
                            etapaSalva.requerimentoData
                              ? `${formatarDataIsoBr(etapaSalva.requerimentoData)}${
                                  etapaSalva.requerimentoHora
                                    ? ` ${etapaSalva.requerimentoHora}`
                                    : ''
                                }`
                              : null
                          }
                          tabular
                        />
                        <CampoLeitura
                          rotulo="Protocolo"
                          valor={etapaSalva.protocolo}
                          tabular
                        />
                      </>
                    )}
                    {pedeLeitura.includes('exigencia') && (
                      <CampoLeitura
                        rotulo={
                          ben.situacao === 'pendente_cliente'
                            ? 'O que falta do cliente'
                            : 'Exigência'
                        }
                        valor={etapaSalva.exigencia}
                        preLinha
                        className="sm:col-span-2"
                      />
                    )}
                    {pedeLeitura.includes('concessao') && (
                      <CampoLeitura
                        rotulo="Data da concessão"
                        valor={
                          etapaSalva.concedidoEm
                            ? formatarDataIsoBr(etapaSalva.concedidoEm)
                            : null
                        }
                        tabular
                      />
                    )}
                    {pedeLeitura.includes('motivo') && (
                      <CampoLeitura
                        rotulo="Motivo do indeferimento"
                        valor={etapaSalva.motivo}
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
                {dadosFixos}
                <div className="grid grid-cols-1 gap-4 border-t border-borda pt-4 sm:grid-cols-2">
                  <Selecao
                    rotulo="Situação"
                    disabled={edicao.salvando || ben.etapaTravada}
                    valor={etapa.situacao}
                    aoMudar={(v) =>
                      mudar({ situacao: v as SituacaoPrev }, ['situacao'])
                    }
                    opcoes={ORDEM_SITUACOES_PREV.map((s) => ({
                      valor: s,
                      rotulo: SITUACOES_PREV[s].rotulo,
                    }))}
                    erro={edicao.erros.situacao}
                  />
                  <div className="hidden sm:block" />
                  {pedeEdicao.includes('requerimento') && (
                    <>
                      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                        <Campo
                          rotulo="Requerimento"
                          obrigatorio
                          tipo="data"
                          max={hojeIso()}
                          disabled={edicao.salvando}
                          valor={etapa.requerimentoData}
                          aoMudar={(v) =>
                            mudar({ requerimentoData: v }, ['requerimento_em'])
                          }
                          erro={edicao.erros.requerimento_em}
                        />
                        <Campo
                          rotulo="Hora"
                          obrigatorio
                          caixa="livre"
                          inputMode="numeric"
                          placeholder="00:00"
                          maxCaracteres={5}
                          disabled={edicao.salvando}
                          valor={etapa.requerimentoHora}
                          aoMudar={(v) =>
                            mudar({ requerimentoHora: horaDigitada(v) }, [
                              'requerimento_em',
                            ])
                          }
                        />
                      </div>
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
                  {pedeEdicao.includes('exigencia') && (
                    <AreaTexto
                      rotulo={
                        etapa.situacao === 'pendente_cliente'
                          ? 'O que falta do cliente'
                          : 'Exigência'
                      }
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
                  )}
                  {pedeEdicao.includes('concessao') && (
                    <Campo
                      rotulo="Data da concessão"
                      obrigatorio
                      tipo="data"
                      max={hojeIso()}
                      disabled={edicao.salvando}
                      valor={etapa.concedidoEm}
                      aoMudar={(v) =>
                        mudar({ concedidoEm: v }, ['concedido_em'])
                      }
                      erro={edicao.erros.concedido_em}
                    />
                  )}
                  {pedeEdicao.includes('motivo') && (
                    <AreaTexto
                      rotulo="Motivo do indeferimento"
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
        </Coluna>
        <Coluna>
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
        </Coluna>
      </Colunas>
    </div>
  );
}
