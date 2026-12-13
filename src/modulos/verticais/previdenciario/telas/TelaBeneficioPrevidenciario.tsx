import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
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
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr, formatarDataIsoBr } from '../../../gerais/clientes/servicos/codigosClientes';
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
  if (campo === 'situacao') return SITUACOES_PREV[v as SituacaoPrev]?.rotulo ?? String(v);
  if (campo === 'requerimento_em') return `${formatarDataIsoBr(String(v).slice(0, 10))} ${String(v).slice(11, 16)}`;
  if (campo === 'concedido_em') return formatarDataIsoBr(String(v));
  return String(v);
}

function descreverEvento(ev: EventoBeneficio): { titulo: string; descricao?: string } {
  const titulo = ev.acao === 'editar_beneficio' ? 'Benefício alterado' : ev.acao === 'abrir' ? 'Serviço aberto' : ev.acao;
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
  const [etapa, definirEtapa] = useState<EtapaPrev | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoPrevidenciarioApi.obter(servicoId ?? '');
      definirBen(r.beneficio);
      definirHistorico(r.historico);
      definirEtapa(etapaDe(r.beneficio));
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
  if (!ben || !etapa) return <EstadoCarregando variante="ficha" />;

  const mudou = JSON.stringify(etapa) !== JSON.stringify(etapaDe(ben));
  const pede = PEDE_PREV[etapa.situacao];
  const editar = ben.podeEditar && !salvando;
  const mudar = (m: Partial<EtapaPrev>, chaves: string[]) => {
    definirEtapa({ ...etapa, ...m });
    definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))));
  };
  const beneficio = config.previdenciario.beneficios.find((b) => b.id === ben.beneficio);
  const categoria = config.previdenciario.categorias.find((c) => c.id === ben.categoria);
  const rotuloModulo = config.escritorio.rotulos.previdenciario ?? 'Previdenciário';

  async function salvar() {
    if (!etapa || !ben) return;
    definirSalvando(true);
    try {
      await servicoPrevidenciarioApi.salvarEtapa(ben.id, etapa);
      notificar({ tom: 'sucesso', titulo: 'Benefício salvo' });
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
        titulo={ben.nome}
        trilha={['Início', rotuloModulo, ben.nome]}
        acoes={
          <div className="flex flex-wrap items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={voltar}>
              Voltar
            </Botao>
            <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${ben.clienteId}`)}>
              Ficha
            </Botao>
            <BotaoRecursoServico
              modulo="previdenciario"
              servicoId={ben.id}
              situacao={ben.situacao}
              situacaoElegivel="exigencia"
              recursoId={ben.recursoId}
              podeEditarServico={ben.podeEditar}
              contexto={{
                clienteId: ben.clienteId,
                nome: ben.nome,
                cpf: ben.cpf,
                regiao: ben.regiaoNome ? { id: ben.regiaoId || ben.regiaoNome, nome: ben.regiaoNome } : null,
                localidade: ben.localidadeNome,
                tituloOrigem: beneficio?.rotulo ?? ben.titulo,
              }}
            />
          </div>
        }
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
        <Selo tom={SITUACOES_PREV[ben.situacao].tom}>{SITUACOES_PREV[ben.situacao].rotulo}</Selo>
        {ben.vencido && <Selo tom="perigo">Prazo vencido</Selo>}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao>
          <CabecalhoCartao
            titulo="Benefício no INSS"
            acoes={
              ben.podeEditar &&
              mudou && (
                <div className="flex items-center gap-2">
                  <Botao variante="secundaria" tamanho="sm" disabled={salvando} onClick={() => definirEtapa(etapaDe(ben))}>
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
              <ItemDado rotulo="Benefício" valor={beneficio?.rotulo ?? ben.titulo} />
              <ItemDado rotulo="Categoria" valor={categoria?.rotulo ?? ben.categoria} />
              <div>
                <dt className="text-xs text-texto-suave">Prazo do requerimento</dt>
                <dd className={`mt-0.5 tabular-nums ${ben.vencido ? 'font-medium text-perigo' : 'text-texto'}`}>
                  {formatarDataHoraBr(ben.prazoRequerimento)}
                  {ben.situacao === 'em_preparacao' && (
                    <span className="block text-xs">{tempoPrazo(ben.prazoRequerimento)}</span>
                  )}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-xs text-texto-suave">Provas</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5 text-texto">
                  {ben.provas.length ? ben.provas.map((p) => <Selo key={p} tom="neutro">{p}</Selo>) : '—'}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-1 gap-4 border-t border-borda pt-4 sm:grid-cols-2">
              <Selecao
                rotulo="Situação"
                disabled={!editar || ben.etapaTravada}
                valor={etapa.situacao}
                aoMudar={(v) => mudar({ situacao: v as SituacaoPrev }, ['situacao'])}
                opcoes={ORDEM_SITUACOES_PREV.map((s) => ({ valor: s, rotulo: SITUACOES_PREV[s].rotulo }))}
                erro={erros.situacao}
              />
              <div className="hidden sm:block" />

              {pede.includes('requerimento') && (
                <>
                  <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                    <Campo
                      rotulo="Requerimento"
                      obrigatorio
                      tipo="data"
                      max={hojeIso()}
                      disabled={!editar}
                      valor={etapa.requerimentoData}
                      aoMudar={(v) => mudar({ requerimentoData: v }, ['requerimento_em'])}
                      erro={erros.requerimento_em}
                    />
                    <Campo
                      rotulo="Hora"
                      obrigatorio
                      caixa="livre"
                      inputMode="numeric"
                      placeholder="00:00"
                      maxCaracteres={5}
                      disabled={!editar}
                      valor={etapa.requerimentoHora}
                      aoMudar={(v) => mudar({ requerimentoHora: horaDigitada(v) }, ['requerimento_em'])}
                    />
                  </div>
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

              {pede.includes('exigencia') && (
                <AreaTexto
                  rotulo={etapa.situacao === 'pendente_cliente' ? 'O que falta do cliente' : 'Exigência'}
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
              )}

              {pede.includes('concessao') && (
                <Campo
                  rotulo="Data da concessão"
                  obrigatorio
                  tipo="data"
                  max={hojeIso()}
                  disabled={!editar}
                  valor={etapa.concedidoEm}
                  aoMudar={(v) => mudar({ concedidoEm: v }, ['concedido_em'])}
                  erro={erros.concedido_em}
                />
              )}

              {pede.includes('motivo') && (
                <AreaTexto
                  rotulo="Motivo do indeferimento"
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
