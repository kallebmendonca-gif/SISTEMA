import { useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  CampoLeitura,
  Cartao,
  CartaoEditavel,
  CorpoCartao,
  LinhaDoTempo,
  ListaCamposLeitura,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  converterMoedaParaNumero,
  formatarMoedaBr,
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
import { CartaoHonorariosJudicial } from './CartaoHonorariosJudicial';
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

interface RascunhoDadosProcesso {
  numero: string;
  tipoAcaoId: string;
  novoTipoRotulo: string;
  polo: PoloJudicial;
  parteContraria: string;
  vara: string;
  comarca: string;
  tribunal: string;
  distribuidoEm: string;
  advogadoId: string;
  valorCausa: string;
  faseId: string;
  faseDesde: string;
  observacoes: string;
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

  const valorSalvo = useMemo<RascunhoDadosProcesso>(
    () => ({
      numero: processo.numero ?? '',
      tipoAcaoId: processo.tipoAcaoId,
      novoTipoRotulo: '',
      polo: processo.polo,
      parteContraria: processo.parteContraria,
      vara: processo.vara,
      comarca: processo.comarca,
      tribunal: processo.tribunal,
      distribuidoEm: processo.distribuidoEm ?? '',
      advogadoId: processo.advogadoId ?? '',
      valorCausa: numeroParaCampoMoeda(processo.valorCausa),
      faseId: processo.faseId,
      faseDesde: processo.faseDesde,
      observacoes: processo.observacoes,
    }),
    [processo],
  );

  const edicao = useModoEdicao(valorSalvo);
  const r = edicao.rascunho;

  const [andamentoData, definirAndamentoData] = useState(hojeIsoLocal());
  const [andamentoTexto, definirAndamentoTexto] = useState('');
  const [erroAndamento, definirErroAndamento] = useState('');
  const [salvandoAndamento, definirSalvandoAndamento] = useState(false);

  const faseAlterada = r.faseId !== processo.faseId;
  const origemMeta = ORIGENS_JUDICIAL[processo.origem];
  const advogadoNome =
    advogados.find((a) => a.id === processo.advogadoId)?.nome ??
    processo.advogadoNome ??
    null;

  async function salvarDados() {
    const e: Record<string, string> = {};
    const erroCnj = validarCnjOpcional(r.numero);
    if (erroCnj) e.numero = erroCnj;
    if (!r.tipoAcaoId) e.tipoAcaoId = 'Escolha o tipo de ação.';
    if (r.tipoAcaoId === VALOR_OUTRO_TIPO_ACAO && !r.novoTipoRotulo.trim()) {
      e.tipoAcaoId = 'Informe o novo tipo de ação.';
    }
    if (!r.parteContraria.trim()) {
      e.parteContraria = 'Informe a parte contrária.';
    }
    if (!r.faseId) e.faseId = 'Escolha a fase.';
    if (Object.keys(e).length > 0) {
      edicao.definirErros(e);
      return;
    }

    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      const atualizado = await servicoJudicialApi.atualizarProcesso(
        processo.id,
        {
          numero: r.numero.trim() || null,
          tipoAcaoId:
            r.tipoAcaoId === VALOR_OUTRO_TIPO_ACAO ? undefined : r.tipoAcaoId,
          tipoAcaoNovoRotulo:
            r.tipoAcaoId === VALOR_OUTRO_TIPO_ACAO
              ? r.novoTipoRotulo.trim()
              : undefined,
          polo: r.polo,
          parteContraria: r.parteContraria.trim(),
          vara: r.vara,
          comarca: r.comarca,
          tribunal: r.tribunal,
          distribuidoEm: r.distribuidoEm || null,
          advogadoId: r.advogadoId || null,
          valorCausa: converterMoedaParaNumero(r.valorCausa),
          faseId: r.faseId,
          faseDesde: r.faseDesde || hojeIsoLocal(),
          observacoes: r.observacoes,
        },
      );
      if (r.tipoAcaoId === VALOR_OUTRO_TIPO_ACAO) {
        await aoRecarregarConfig();
      }
      edicao.concluir({
        numero: atualizado.numero ?? '',
        tipoAcaoId: atualizado.tipoAcaoId,
        novoTipoRotulo: '',
        polo: atualizado.polo,
        parteContraria: atualizado.parteContraria,
        vara: atualizado.vara,
        comarca: atualizado.comarca,
        tribunal: atualizado.tribunal,
        distribuidoEm: atualizado.distribuidoEm ?? '',
        advogadoId: atualizado.advogadoId ?? '',
        valorCausa: numeroParaCampoMoeda(atualizado.valorCausa),
        faseId: atualizado.faseId,
        faseDesde: atualizado.faseDesde,
        observacoes: atualizado.observacoes,
      });
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Processo salvo' });
    } catch (err) {
      if (err instanceof ErroApi && err.campos) {
        edicao.definirErros(err.campos);
      }
      const msg =
        err instanceof Error ? err.message : 'Erro ao salvar processo';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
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
          <CartaoEditavel
            titulo="Dados do processo"
            podeEditar={podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            mudou={edicao.mudou}
            salvando={edicao.salvando}
            erroGeral={edicao.erroGeral}
            aoEditar={edicao.editar}
            aoCancelar={edicao.cancelar}
            aoSalvar={salvarDados}
            leitura={
              <ListaCamposLeitura colunas={2}>
                <CampoLeitura
                  rotulo="Número CNJ"
                  valor={
                    processo.numero ? (
                      processo.numero
                    ) : (
                      <Selo tom="neutro" semIcone>
                        A ajuizar
                      </Selo>
                    )
                  }
                  tabular
                />
                <CampoLeitura
                  rotulo="Tipo de ação"
                  valor={processo.tipoAcaoRotulo}
                />
                <CampoLeitura
                  rotulo="Polo"
                  valor={POLOS_JUDICIAL[processo.polo]}
                />
                <CampoLeitura
                  rotulo="Parte contrária"
                  valor={processo.parteContraria}
                />
                <CampoLeitura rotulo="Vara" valor={processo.vara} />
                <CampoLeitura
                  rotulo="Comarca / Subseção"
                  valor={processo.comarca}
                />
                <CampoLeitura rotulo="Tribunal" valor={processo.tribunal} />
                <CampoLeitura
                  rotulo="Distribuído em"
                  valor={
                    processo.distribuidoEm
                      ? formatarDataIsoBr(processo.distribuidoEm)
                      : null
                  }
                  tabular
                />
                <CampoLeitura
                  rotulo="Advogado responsável"
                  valor={advogadoNome}
                />
                <CampoLeitura
                  rotulo="Valor da causa"
                  valor={
                    processo.valorCausa !== null
                      ? formatarMoedaBr(processo.valorCausa)
                      : null
                  }
                  tabular
                />
                <CampoLeitura
                  rotulo="Fase"
                  valor={
                    <Selo tom="info" semIcone>
                      {processo.faseRotulo}
                    </Selo>
                  }
                />
                <CampoLeitura
                  rotulo="Na fase desde"
                  valor={
                    processo.faseDesde
                      ? formatarDataIsoBr(processo.faseDesde)
                      : null
                  }
                  tabular
                />
                <CampoLeitura
                  rotulo="Observações"
                  valor={processo.observacoes}
                  preLinha
                  className="sm:col-span-2"
                />
              </ListaCamposLeitura>
            }
            edicao={
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Campo
                    rotulo="Número CNJ"
                    caixa="livre"
                    placeholder="0000000-00.0000.0.00.0000"
                    disabled={edicao.salvando}
                    valor={r.numero}
                    aoMudar={(v) => edicao.atualizarCampo('numero', mascararCnj(v))}
                    erro={edicao.erros.numero || undefined}
                  />

                  <SeletorTipoAcao
                    tipos={configuracao.tiposAcao}
                    tipoAcaoId={r.tipoAcaoId}
                    novoRotulo={r.novoTipoRotulo}
                    desabilitado={edicao.salvando}
                    aoMudarTipo={(v) => edicao.atualizarCampo('tipoAcaoId', v)}
                    aoMudarNovoRotulo={(v) => {
                      edicao.atualizarCampo('novoTipoRotulo', v);
                      edicao.limparErro('tipoAcaoId');
                    }}
                    erro={edicao.erros.tipoAcaoId || undefined}
                  />

                  <Selecao
                    rotulo="Polo"
                    obrigatorio
                    disabled={edicao.salvando}
                    valor={r.polo}
                    aoMudar={(v) =>
                      edicao.atualizarCampo('polo', v as PoloJudicial)
                    }
                    opcoes={Object.entries(POLOS_JUDICIAL).map(
                      ([valor, rotulo]) => ({ valor, rotulo }),
                    )}
                  />

                  <Campo
                    rotulo="Parte contrária"
                    obrigatorio
                    placeholder="INSS"
                    disabled={edicao.salvando}
                    valor={r.parteContraria}
                    aoMudar={(v) => edicao.atualizarCampo('parteContraria', v)}
                    erro={edicao.erros.parteContraria || undefined}
                  />

                  <Campo
                    rotulo="Vara"
                    placeholder="Ex.: 2ª Vara Federal"
                    disabled={edicao.salvando}
                    valor={r.vara}
                    aoMudar={(v) => edicao.atualizarCampo('vara', v)}
                  />

                  <Campo
                    rotulo="Comarca / Subseção"
                    placeholder="Comarca ou Subseção Judiciária"
                    disabled={edicao.salvando}
                    valor={r.comarca}
                    aoMudar={(v) => edicao.atualizarCampo('comarca', v)}
                  />

                  <Campo
                    rotulo="Tribunal"
                    placeholder="Ex.: TRF1"
                    disabled={edicao.salvando}
                    valor={r.tribunal}
                    aoMudar={(v) => edicao.atualizarCampo('tribunal', v)}
                  />

                  <Campo
                    rotulo="Distribuído em"
                    tipo="data"
                    disabled={edicao.salvando}
                    valor={r.distribuidoEm}
                    aoMudar={(v) => edicao.atualizarCampo('distribuidoEm', v)}
                  />

                  <Selecao
                    rotulo="Advogado responsável"
                    placeholder="Selecione"
                    disabled={edicao.salvando}
                    valor={r.advogadoId}
                    aoMudar={(v) => edicao.atualizarCampo('advogadoId', v)}
                    opcoes={advogados.map((a) => ({
                      valor: a.id,
                      rotulo: a.nome,
                    }))}
                  />

                  <Campo
                    rotulo="Valor da causa"
                    tipo="moeda"
                    disabled={edicao.salvando}
                    valor={r.valorCausa}
                    aoMudar={(v) => edicao.atualizarCampo('valorCausa', v)}
                  />

                  <Selecao
                    rotulo="Fase"
                    obrigatorio
                    disabled={edicao.salvando}
                    valor={r.faseId}
                    aoMudar={(v) => {
                      edicao.atualizar((atual) => ({
                        ...atual,
                        faseId: v,
                        faseDesde:
                          v !== processo.faseId
                            ? hojeIsoLocal()
                            : processo.faseDesde,
                      }));
                      edicao.limparErro('faseId');
                    }}
                    opcoes={configuracao.fases
                      .filter((f) => (f.ativo || f.id === r.faseId) && f.id)
                      .map((f) => ({ valor: f.id!, rotulo: f.rotulo }))}
                    erro={edicao.erros.faseId || undefined}
                  />

                  <Campo
                    rotulo={
                      faseAlterada ? 'Data de entrada na fase' : 'Na fase desde'
                    }
                    tipo="data"
                    disabled={edicao.salvando}
                    valor={r.faseDesde}
                    aoMudar={(v) => edicao.atualizarCampo('faseDesde', v)}
                  />
                </div>

                <AreaTexto
                  rotulo="Observações"
                  caixa="livre"
                  linhas={3}
                  maxCaracteres={3000}
                  placeholder="Anotações do processo"
                  disabled={edicao.salvando}
                  valor={r.observacoes}
                  aoMudar={(v) => edicao.atualizarCampo('observacoes', v)}
                />
              </div>
            }
          />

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
            prazoDias={configuracao.prazoDias}
            podeEditar={podeEditar}
            aoAtualizar={aoAtualizar}
          />

          <CartaoNotificacoesJudicial
            processoId={processo.id}
            monitorarSync={processo.monitorarSync}
            syncId={processo.syncId}
            podeConsultarDataJud={processo.podeConsultarDataJud}
            notificacoes={processo.notificacoes}
            podeEditar={podeEditar}
            aoAtualizar={aoAtualizar}
          />

          {(processo.honorarios.contrato || processo.podeEditarHonorarios) && (
            <CartaoHonorariosJudicial
              processoId={processo.id}
              honorarios={processo.honorarios}
              podeEditar={processo.podeEditarHonorarios}
              aoAtualizar={aoAtualizar}
            />
          )}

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
