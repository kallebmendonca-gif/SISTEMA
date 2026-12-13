import { useEffect, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  LinhaDoTempo,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  converterMoedaParaNumero,
  hojeIsoLocal,
  mascararCnj,
  numeroParaCampoMoeda,
  ORIGENS_JUDICIAL,
  POLOS_JUDICIAL,
  validarCnjOpcional,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  ConfiguracaoJudicial,
  OpcaoAdvogado,
  PoloJudicial,
  ProcessoJudicialDetalhe,
} from '../tipos';
import { CartaoExitoJudicial } from './CartaoExitoJudicial';
import { CartaoNotificacoesJudicial } from './CartaoNotificacoesJudicial';
import { CartaoPrazosJudicial } from './CartaoPrazosJudicial';
import {
  SeletorTipoAcao,
  VALOR_OUTRO_TIPO_ACAO,
} from './SeletorTipoAcao';

export interface PropriedadesAbaProcessoJudicial {
  processo: ProcessoJudicialDetalhe;
  configuracao: ConfiguracaoJudicial;
  advogados: OpcaoAdvogado[];
  podeEditar: boolean;
  aoAtualizar: (processo: ProcessoJudicialDetalhe) => void;
  aoRecarregarConfig: () => Promise<void>;
}

export function AbaProcessoJudicial({
  processo,
  configuracao,
  advogados,
  podeEditar,
  aoAtualizar,
  aoRecarregarConfig,
}: PropriedadesAbaProcessoJudicial) {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [numero, definirNumero] = useState(processo.numero ?? '');
  const [tipoAcaoId, definirTipoAcaoId] = useState(processo.tipoAcaoId);
  const [novoTipoRotulo, definirNovoTipoRotulo] = useState('');
  const [polo, definirPolo] = useState<PoloJudicial>(processo.polo);
  const [parteContraria, definirParteContraria] = useState(
    processo.parteContraria,
  );
  const [vara, definirVara] = useState(processo.vara);
  const [comarca, definirComarca] = useState(processo.comarca);
  const [tribunal, definirTribunal] = useState(processo.tribunal);
  const [distribuidoEm, definirDistribuidoEm] = useState(
    processo.distribuidoEm ?? '',
  );
  const [advogadoId, definirAdvogadoId] = useState(processo.advogadoId ?? '');
  const [valorCausa, definirValorCausa] = useState(
    numeroParaCampoMoeda(processo.valorCausa),
  );
  const [faseId, definirFaseId] = useState(processo.faseId);
  const [faseDesde, definirFaseDesde] = useState(processo.faseDesde);
  const [observacoes, definirObservacoes] = useState(processo.observacoes);
  const [errosDados, definirErrosDados] = useState<Record<string, string>>({});
  const [salvandoDados, definirSalvandoDados] = useState(false);

  const [andamentoData, definirAndamentoData] = useState(hojeIsoLocal());
  const [andamentoTexto, definirAndamentoTexto] = useState('');
  const [erroAndamento, definirErroAndamento] = useState('');
  const [salvandoAndamento, definirSalvandoAndamento] = useState(false);

  useEffect(() => {
    definirNumero(processo.numero ?? '');
    definirTipoAcaoId(processo.tipoAcaoId);
    definirNovoTipoRotulo('');
    definirPolo(processo.polo);
    definirParteContraria(processo.parteContraria);
    definirVara(processo.vara);
    definirComarca(processo.comarca);
    definirTribunal(processo.tribunal);
    definirDistribuidoEm(processo.distribuidoEm ?? '');
    definirAdvogadoId(processo.advogadoId ?? '');
    definirValorCausa(numeroParaCampoMoeda(processo.valorCausa));
    definirFaseId(processo.faseId);
    definirFaseDesde(processo.faseDesde);
    definirObservacoes(processo.observacoes);
    definirErrosDados({});
  }, [processo]);

  const faseAlterada = faseId !== processo.faseId;
  const origemMeta = ORIGENS_JUDICIAL[processo.origem];

  async function salvarDados() {
    const e: Record<string, string> = {};
    const erroCnj = validarCnjOpcional(numero);
    if (erroCnj) e.numero = erroCnj;
    if (!tipoAcaoId) e.tipoAcaoId = 'Escolha o tipo de ação.';
    if (tipoAcaoId === VALOR_OUTRO_TIPO_ACAO && !novoTipoRotulo.trim()) {
      e.tipoAcaoId = 'Informe o novo tipo de ação.';
    }
    if (!parteContraria.trim()) e.parteContraria = 'Informe a parte contrária.';
    if (!faseId) e.faseId = 'Escolha a fase.';
    if (Object.keys(e).length > 0) {
      definirErrosDados(e);
      return;
    }

    definirSalvandoDados(true);
    try {
      const atualizado = await servicoJudicialApi.atualizarProcesso(
        processo.id,
        {
          numero: numero.trim() || null,
          tipoAcaoId:
            tipoAcaoId === VALOR_OUTRO_TIPO_ACAO ? undefined : tipoAcaoId,
          tipoAcaoNovoRotulo:
            tipoAcaoId === VALOR_OUTRO_TIPO_ACAO
              ? novoTipoRotulo.trim()
              : undefined,
          polo,
          parteContraria: parteContraria.trim(),
          vara,
          comarca,
          tribunal,
          distribuidoEm: distribuidoEm || null,
          advogadoId: advogadoId || null,
          valorCausa: converterMoedaParaNumero(valorCausa),
          faseId,
          faseDesde: faseDesde || hojeIsoLocal(),
          observacoes,
        },
      );
      if (tipoAcaoId === VALOR_OUTRO_TIPO_ACAO) {
        await aoRecarregarConfig();
      }
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Processo salvo' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo: err instanceof Error ? err.message : 'Erro ao salvar processo',
      });
    } finally {
      definirSalvandoDados(false);
    }
  }

  async function registrarAndamento() {
    if (!andamentoTexto.trim()) {
      definirErroAndamento('Informe o andamento.');
      return;
    }
    definirSalvandoAndamento(true);
    try {
      const atualizado = await servicoJudicialApi.adicionarAndamento(
        processo.id,
        {
          data: andamentoData || hojeIsoLocal(),
          texto: andamentoTexto.trim(),
        },
      );
      aoAtualizar(atualizado);
      definirAndamentoTexto('');
      definirAndamentoData(hojeIsoLocal());
      definirErroAndamento('');
      notificar({ tom: 'sucesso', titulo: 'Andamento registrado' });
    } catch (err) {
      notificar({
        tom: 'perigo',
        titulo:
          err instanceof Error ? err.message : 'Erro ao registrar andamento',
      });
    } finally {
      definirSalvandoAndamento(false);
    }
  }

  return (
    <div className="space-y-4">
      {processo.outrosProcessosCliente.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-borda bg-superficie px-4 py-3">
          <Selecao
            rotulo="Processo"
            className="w-full sm:max-w-2xl"
            valor={processo.id}
            aoMudar={(id) => irPara(`/judicial/${id}`)}
            opcoes={processo.outrosProcessosCliente.map((p) => ({
              valor: p.id,
              rotulo: `${p.numero ?? 'A ajuizar'} · ${p.tipoAcaoRotulo} (${p.faseRotulo})`,
            }))}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda bg-superficie px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {processo.numero ? (
            <span className="text-base font-semibold tabular-nums text-texto">
              {processo.numero}
            </span>
          ) : (
            <Selo tom="neutro" semIcone>
              A ajuizar
            </Selo>
          )}
          <Selo tom="info" semIcone>
            {processo.faseRotulo}
          </Selo>
          <span className="text-xs tabular-nums text-texto-suave">
            desde {formatarDataIsoBr(processo.faseDesde)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Selo tom={origemMeta.tom} semIcone>
            {origemMeta.rotulo}
          </Selo>
          {processo.origemCaminho && (
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="external-link"
              onClick={() => irPara(processo.origemCaminho!)}
            >
              Origem
            </Botao>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <Cartao>
            <CabecalhoCartao titulo="Dados do processo" />
            <CorpoCartao className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Campo
                  rotulo="Número CNJ"
                  caixa="livre"
                  placeholder="0000000-00.0000.0.00.0000"
                  disabled={!podeEditar || salvandoDados}
                  valor={numero}
                  aoMudar={(v) => {
                    definirNumero(mascararCnj(v));
                    definirErrosDados((e) => ({ ...e, numero: '' }));
                  }}
                  erro={errosDados.numero || undefined}
                />

                <SeletorTipoAcao
                  tipos={configuracao.tiposAcao}
                  tipoAcaoId={tipoAcaoId}
                  novoRotulo={novoTipoRotulo}
                  desabilitado={!podeEditar || salvandoDados}
                  aoMudarTipo={(v) => {
                    definirTipoAcaoId(v);
                    definirErrosDados((e) => ({ ...e, tipoAcaoId: '' }));
                  }}
                  aoMudarNovoRotulo={(v) => {
                    definirNovoTipoRotulo(v);
                    definirErrosDados((e) => ({ ...e, tipoAcaoId: '' }));
                  }}
                  erro={errosDados.tipoAcaoId || undefined}
                />

                <Selecao
                  rotulo="Polo"
                  obrigatorio
                  disabled={!podeEditar || salvandoDados}
                  valor={polo}
                  aoMudar={(v) => definirPolo(v as PoloJudicial)}
                  opcoes={Object.entries(POLOS_JUDICIAL).map(
                    ([valor, rotulo]) => ({ valor, rotulo }),
                  )}
                />

                <Campo
                  rotulo="Parte contrária"
                  obrigatorio
                  caixa="livre"
                  placeholder="INSS"
                  disabled={!podeEditar || salvandoDados}
                  valor={parteContraria}
                  aoMudar={(v) => {
                    definirParteContraria(v);
                    definirErrosDados((e) => ({ ...e, parteContraria: '' }));
                  }}
                  erro={errosDados.parteContraria || undefined}
                />

                <Campo
                  rotulo="Vara"
                  caixa="livre"
                  placeholder="Ex.: 2ª Vara Federal"
                  disabled={!podeEditar || salvandoDados}
                  valor={vara}
                  aoMudar={definirVara}
                />

                <Campo
                  rotulo="Comarca / Subseção"
                  caixa="livre"
                  placeholder="Comarca ou Subseção Judiciária"
                  disabled={!podeEditar || salvandoDados}
                  valor={comarca}
                  aoMudar={definirComarca}
                />

                <Campo
                  rotulo="Tribunal"
                  caixa="livre"
                  placeholder="Ex.: TRF1"
                  disabled={!podeEditar || salvandoDados}
                  valor={tribunal}
                  aoMudar={definirTribunal}
                />

                <Campo
                  rotulo="Distribuído em"
                  tipo="data"
                  disabled={!podeEditar || salvandoDados}
                  valor={distribuidoEm}
                  aoMudar={definirDistribuidoEm}
                />

                <Selecao
                  rotulo="Advogado responsável"
                  placeholder="Selecione"
                  disabled={!podeEditar || salvandoDados}
                  valor={advogadoId}
                  aoMudar={definirAdvogadoId}
                  opcoes={advogados.map((a) => ({ valor: a.id, rotulo: a.nome }))}
                />

                <Campo
                  rotulo="Valor da causa"
                  tipo="moeda"
                  disabled={!podeEditar || salvandoDados}
                  valor={valorCausa}
                  aoMudar={definirValorCausa}
                />

                <Selecao
                  rotulo="Fase"
                  obrigatorio
                  disabled={!podeEditar || salvandoDados}
                  valor={faseId}
                  aoMudar={(v) => {
                    definirFaseId(v);
                    if (v !== processo.faseId) {
                      definirFaseDesde(hojeIsoLocal());
                    } else {
                      definirFaseDesde(processo.faseDesde);
                    }
                    definirErrosDados((e) => ({ ...e, faseId: '' }));
                  }}
                  opcoes={configuracao.fases
                    .filter((f) => (f.ativo || f.id === faseId) && f.id)
                    .map((f) => ({ valor: f.id!, rotulo: f.rotulo }))}
                  erro={errosDados.faseId || undefined}
                />

                <Campo
                  rotulo={
                    faseAlterada ? 'Data de entrada na fase' : 'Na fase desde'
                  }
                  tipo="data"
                  disabled={!podeEditar || salvandoDados}
                  valor={faseDesde}
                  aoMudar={definirFaseDesde}
                />
              </div>

              <AreaTexto
                rotulo="Observações"
                caixa="livre"
                linhas={3}
                maxCaracteres={3000}
                placeholder="Anotações do processo"
                disabled={!podeEditar || salvandoDados}
                valor={observacoes}
                aoMudar={definirObservacoes}
              />

              {podeEditar && (
                <div className="flex justify-end">
                  <Botao
                    variante="primaria"
                    icone="save"
                    carregando={salvandoDados}
                    onClick={() => void salvarDados()}
                  >
                    Salvar
                  </Botao>
                </div>
              )}
            </CorpoCartao>
          </Cartao>

          <Cartao>
            <CabecalhoCartao titulo="Andamentos" />
            <CorpoCartao className="space-y-4">
              {podeEditar && (
                <div className="space-y-3 rounded-lg border border-borda bg-superficie-elevada/40 p-3">
                  <AreaTexto
                    rotulo="Novo andamento"
                    caixa="livre"
                    linhas={2}
                    maxCaracteres={1500}
                    placeholder="Descreva o andamento processual"
                    disabled={salvandoAndamento}
                    valor={andamentoTexto}
                    aoMudar={(v) => {
                      definirAndamentoTexto(v);
                      definirErroAndamento('');
                    }}
                    erro={erroAndamento || undefined}
                  />
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <Campo
                      rotulo="Data"
                      tipo="data"
                      className="w-44"
                      disabled={salvandoAndamento}
                      valor={andamentoData}
                      aoMudar={definirAndamentoData}
                    />
                    <Botao
                      variante="primaria"
                      tamanho="sm"
                      icone="plus"
                      carregando={salvandoAndamento}
                      onClick={() => void registrarAndamento()}
                    >
                      Registrar
                    </Botao>
                  </div>
                </div>
              )}

              {processo.andamentos.length === 0 ? (
                <p className="text-sm text-texto-suave">
                  Nenhum andamento registrado
                </p>
              ) : (
                <LinhaDoTempo
                  eventos={processo.andamentos.map((a) => ({
                    id: a.id,
                    titulo: a.texto,
                    data: formatarDataIsoBr(a.data),
                    autor: a.por,
                    icone: 'gavel',
                    tom: 'info',
                  }))}
                />
              )}
            </CorpoCartao>
          </Cartao>
        </div>

        <div className="space-y-4">
          <CartaoPrazosJudicial
            processoId={processo.id}
            prazos={processo.prazos}
            podeEditar={podeEditar}
            aoAtualizar={aoAtualizar}
          />

          <CartaoNotificacoesJudicial
            processoId={processo.id}
            monitorarSync={processo.monitorarSync}
            syncId={processo.syncId}
            notificacoes={processo.notificacoes}
            podeEditar={podeEditar}
            aoAtualizar={aoAtualizar}
          />

          {processo.exito && (
            <CartaoExitoJudicial
              processoId={processo.id}
              exito={processo.exito}
              podeEditar={podeEditar}
              aoAtualizar={aoAtualizar}
            />
          )}
        </div>
      </div>
    </div>
  );
}
