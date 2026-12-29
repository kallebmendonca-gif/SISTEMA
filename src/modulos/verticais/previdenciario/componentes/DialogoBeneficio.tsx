import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AreaTexto,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  EstadoVazio,
  LinhaDoTempo,
  ListaCamposLeitura,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { emitirMudancaServico } from '../../../../nucleo/servico/mudanca';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
} from '../../../gerais/clientes/servicos/codigosClientes';
import { ModalServico, ServicoNaFicha } from '../../../gerais/clientes/componentes/ModalServico';
import { SeletorProvas } from '../../../gerais/clientes/componentes/SeletorProvas';
import { BotaoRecursoServico } from '../../../gerais/recursos/componentes/BotaoRecursoServico';
import { BotaoJudicial } from './BotaoJudicial';
import { somarDias } from '../servicos/vezPrevidenciario';
import { descreverEventoPrev } from '../servicos/historicoPrevidenciario';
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
  exigenciaEm: '',
  exigenciaPrazo: '',
  concedidoEm: '',
  motivo: '',
  categoria: '',
  provas: [],
};

const hojeIso = () => new Date().toISOString().slice(0, 10);
const horaDigitada = (t: string) => {
  const n = t.replace(/\D/g, '').slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
};

/** O benefício de um cliente no INSS, com o andamento. */
export default function DialogoBeneficio({ servicoId, aoFechar }: { servicoId: string; aoFechar: () => void }) {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const naFicha = useContext(ServicoNaFicha);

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
      const r = await servicoPrevidenciarioApi.obter(servicoId);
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

  const moldura = (conteudo: ReactNode) => (
    <ModalServico servico={ben} erro={erroCarga} aoTentarNovamente={() => void carregar()} aoFechar={aoFechar}>
      {conteudo}
    </ModalServico>
  );
  if (erroCarga || !ben) return moldura(null);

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

  /** a data da exigência traz o prazo da Configuração, enquanto ninguém escreveu outro */
  const diasExigencia = config.previdenciario.prazoExigenciaDias ?? 0;
  const prazoPelaData = (data: string): Partial<EtapaPrev> => {
    if (etapa.situacao !== 'exigencia' || !diasExigencia) return {};
    const automatico = etapa.exigenciaEm ? somarDias(etapa.exigenciaEm, diasExigencia) : '';
    if (etapa.exigenciaPrazo && etapa.exigenciaPrazo !== automatico) return {};
    return { exigenciaPrazo: data ? somarDias(data, diasExigencia) : '' };
  };

  async function salvar() {
    if (!ben) return;
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      await servicoPrevidenciarioApi.salvarEtapa(ben.id, etapa, valorSalvo);
      edicao.concluir(etapa);
      notificar({ tom: 'sucesso', titulo: 'Benefício salvo' });
      emitirMudancaServico();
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

  // antes do requerimento a categoria e as provas ainda se completam
  const completaEntrada = edicao.editando && ben.situacao === 'em_preparacao';
  const dadosFixos = (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <CampoLeitura rotulo="Benefício" valor={beneficio?.rotulo ?? ben.titulo} />
      {!completaEntrada && <CampoLeitura
        rotulo="Categoria"
        valor={categoria?.rotulo ?? ben.categoria}
      />}
      <div>
        <dt className="text-xs font-medium text-texto-suave">
          Prazo do requerimento
        </dt>
        <dd
          className={`mt-1 tabular-nums ${
            ben.vencido && ben.situacao === 'em_preparacao' ? 'font-medium text-perigo' : 'text-texto'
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
      {!completaEntrada && <div className="col-span-2 sm:col-span-3">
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
      </div>}
    </dl>
  );

  const etapaSalva = etapaDe(ben);

  const cartaoBeneficio = (
    <CartaoEditavel
      titulo="Benefício no INSS"
      acoesCabecalho={
        <>
        <BotaoJudicial beneficio={ben} podeEditar={ben.podeEditar} tamanho="sm" />
        <BotaoRecursoServico
          modulo="previdenciario"
          servicoId={ben.id}
          situacao={ben.situacao}
          situacaoElegivel="exigencia"
          recursoId={ben.recursoId}
          podeEditarServico={ben.podeEditar}
          tamanho="sm"
        />
        </>
      }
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
              {pedeLeitura.includes('exigencia') && (
                <>
                  <CampoLeitura
                    rotulo={ben.situacao === 'pendente_cliente' ? 'Pendente desde' : 'Data da exigência'}
                    valor={etapaSalva.exigenciaEm ? formatarDataIsoBr(etapaSalva.exigenciaEm) : null}
                    tabular
                  />
                  <CampoLeitura
                    rotulo="Cumprir até"
                    valor={
                      etapaSalva.exigenciaPrazo ? (
                        <span className={ben.vencido ? 'font-medium text-perigo' : undefined}>{formatarDataIsoBr(etapaSalva.exigenciaPrazo)}</span>
                      ) : null
                    }
                    tabular
                  />
                </>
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
                mudar(
                  {
                    situacao: v as SituacaoPrev,
                    // a espera do cliente começa hoje, salvo se já vinha de uma exigência
                    ...(v === 'pendente_cliente' && !etapa.exigenciaEm ? { exigenciaEm: hojeIso() } : {}),
                  },
                  ['situacao'],
                )
              }
              opcoes={ORDEM_SITUACOES_PREV.map((s) => ({
                valor: s,
                rotulo: SITUACOES_PREV[s].rotulo,
              }))}
              erro={edicao.erros.situacao}
            />
            {completaEntrada ? (
              <Selecao
                rotulo="Categoria"
                obrigatorio
                placeholder="Escolha"
                disabled={edicao.salvando}
                valor={etapa.categoria}
                aoMudar={(v) => mudar({ categoria: v }, ['categoria'])}
                opcoes={config.previdenciario.categorias.filter((c) => c.ativo !== false || c.id === ben.categoria).map((c) => ({ valor: c.id, rotulo: c.rotulo }))}
                erro={edicao.erros.categoria}
              />
            ) : (
              <div className="hidden sm:block" />
            )}
            {completaEntrada && (
              <div className="sm:col-span-2">
                <SeletorProvas
                  obrigatorio
                  desabilitado={edicao.salvando}
                  opcoes={config.previdenciario.provas.filter((p) => p.ativo !== false).map((p) => p.rotulo)}
                  valor={etapa.provas}
                  aoMudar={(provas) => mudar({ provas }, ['provas'])}
                  erro={edicao.erros.provas}
                />
              </div>
            )}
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
            {pedeEdicao.includes('exigencia') && (
              <>
                <Campo
                  rotulo={etapa.situacao === 'pendente_cliente' ? 'Pendente desde' : 'Data da exigência'}
                  obrigatorio
                  tipo="data"
                  max={hojeIso()}
                  disabled={edicao.salvando}
                  valor={etapa.exigenciaEm}
                  aoMudar={(v) => mudar({ exigenciaEm: v, ...prazoPelaData(v) }, ['exigencia_em', 'exigencia_prazo'])}
                  erro={edicao.erros.exigencia_em}
                />
                <Campo
                  rotulo="Cumprir até"
                  obrigatorio={etapa.situacao === 'exigencia'}
                  tipo="data"
                  min={etapa.exigenciaEm || undefined}
                  disabled={edicao.salvando}
                  valor={etapa.exigenciaPrazo}
                  aoMudar={(v) => mudar({ exigenciaPrazo: v }, ['exigencia_prazo'])}
                  erro={edicao.erros.exigencia_prazo}
                />
              </>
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
  );

  const cartaoAndamento = (
    <Cartao>
      <CabecalhoCartao titulo="Andamento" />
      <CorpoCartao>
        {historico.length === 0 ? (
          <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
        ) : (
          <LinhaDoTempo
            eventos={historico.map((ev) => ({
              id: ev.id,
              ...descreverEventoPrev(ev),
              autor: ev.autor ?? undefined,
              data: formatarDataHoraBr(ev.em),
            }))}
          />
        )}
      </CorpoCartao>
    </Cartao>
  );

  return moldura(
    <>
      {cartaoBeneficio}
      {/* na ficha, o andamento está na aba História */}
      {!naFicha && cartaoAndamento}
    </>,
  );
}
