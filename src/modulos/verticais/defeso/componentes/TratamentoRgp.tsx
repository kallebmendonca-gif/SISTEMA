import { useEffect, useMemo, useState } from 'react';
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
  Selo,
  useAviso,
  useModoEdicao,
  Coluna,
  Colunas,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
} from '../../../gerais/clientes/servicos/codigosClientes';
import {
  DIAS_ALERTA_TRATAMENTO,
  LIMITE_OBSERVACAO_RGP,
  ROTULO_SITUACAO_RGP,
  ROTULO_TIPO_RGP,
  TOM_SITUACAO_RGP,
  calcularDiasDesde,
  filtrarHistoricoTratamento,
  formatarDiasTratamento,
  normalizarErrosSalvarRgp,
  rotuloSetorTratamento,
  tomSetorTratamento,
  validarFormularioRgpTratamento,
  type DadosRgp,
  type SetorTratamentoDefeso,
  type TipoRgp,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { EventoRequerimento, RequerimentoDefeso } from '../tipos';
import { descreverEventoDefeso } from '../servicos/historicoDefeso';
import { CamposRgp } from './CamposRgp';
import { CartaoEntrada } from './CartaoEntrada';

export interface PropriedadesTratamentoRgp {
  requerimento: RequerimentoDefeso;
  historico: EventoRequerimento[];
  rotuloCiclo: string;
  podeEditar: boolean;
  aoVoltarCiclo: () => void;
  aoRecarregar: () => Promise<void>;
}

interface RascunhoRgp {
  rgp: DadosRgp;
  numero: string;
  observacao: string;
}

function rgpInicial(req: RequerimentoDefeso): DadosRgp {
  const tipo =
    req.rgpTipo && req.rgpTipo in ROTULO_TIPO_RGP
      ? (req.rgpTipo as TipoRgp)
      : '';
  return {
    situacao: req.rgpSituacao ?? '',
    tipo,
    data: req.rgpData ?? '',
  };
}

/** RGP a tratar: o que falta antes de o cliente seguir para o ciclo */
export function TratamentoRgp({
  requerimento,
  historico,
  rotuloCiclo,
  podeEditar,
  aoVoltarCiclo,
  aoRecarregar,
}: PropriedadesTratamentoRgp) {
  const { notificar } = useAviso();

  const valorSalvo = useMemo<RascunhoRgp>(
    () => ({
      rgp: rgpInicial(requerimento),
      numero: requerimento.rgpNumero ?? '',
      observacao: requerimento.tratamento?.observacao ?? '',
    }),
    [requerimento],
  );

  const edicao = useModoEdicao(valorSalvo);

  const [setorAtual, definirSetorAtual] = useState<
    SetorTratamentoDefeso | string | null
  >(requerimento.tratamento?.setor ?? requerimento.setor ?? null);

  useEffect(() => {
    definirSetorAtual(
      requerimento.tratamento?.setor ?? requerimento.setor ?? null,
    );
  }, [requerimento]);

  const historicoFiltrado = useMemo(
    // o do RGP e as correções da entrada no ciclo
    () => historico.filter((ev) => ev.acao === 'editar_requerimento' || filtrarHistoricoTratamento([ev]).length > 0),
    [historico],
  );

  const desde = requerimento.tratamento?.desde ?? null;
  const dias = calcularDiasDesde(desde);

  async function salvar() {
    const validacao = validarFormularioRgpTratamento({
      rgp: edicao.rascunho.rgp,
      numero: edicao.rascunho.numero,
      observacao: edicao.rascunho.observacao,
    });
    if (Object.keys(validacao).length > 0) {
      edicao.definirErros(validacao);
      return;
    }

    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      const resposta = await servicoDefesoApi.salvarRgp(requerimento.id, {
        rgp: edicao.rascunho.rgp,
        numero: edicao.rascunho.numero,
        observacao: edicao.rascunho.observacao,
      });

      if (resposta.setor === null) {
        edicao.concluir(edicao.rascunho);
        notificar({
          tom: 'sucesso',
          titulo: `Cliente de volta ao ciclo ${rotuloCiclo}`,
        });
        aoVoltarCiclo();
        return;
      }

      definirSetorAtual(resposta.setor);
      edicao.concluir(edicao.rascunho);
      notificar({ tom: 'sucesso', titulo: 'RGP salvo' });
      await aoRecarregar();
    } catch (e) {
      if (e instanceof ErroApi) {
        edicao.definirErros(normalizarErrosSalvarRgp(e.campos));
        edicao.definirErroGeral(e.message || 'Erro ao salvar RGP');
      } else {
        edicao.definirErroGeral(
          e instanceof Error ? e.message : 'Erro ao salvar RGP',
        );
      }
    } finally {
      edicao.definirSalvando(false);
    }
  }

  const rotuloSetor = rotuloSetorTratamento(setorAtual);
  const tipoRotulo =
    requerimento.rgpTipo && requerimento.rgpTipo in ROTULO_TIPO_RGP
      ? ROTULO_TIPO_RGP[requerimento.rgpTipo as TipoRgp]
      : null;

  return (
    <Colunas aPartirDe="xl">
      <Coluna>
        <CartaoEditavel
          titulo="RGP"
          podeEditar={podeEditar}
          editando={edicao.editando}
          outroEmEdicao={edicao.outroEmEdicao}
          mudou={edicao.mudou}
          salvando={edicao.salvando}
          erroGeral={edicao.erroGeral}
          aoEditar={edicao.editar}
          aoCancelar={edicao.cancelar}
          aoSalvar={salvar}
          leitura={
            <ListaCamposLeitura colunas={2}>
              <CampoLeitura
                rotulo="Situação"
                valor={
                  requerimento.rgpSituacao ? (
                    <Selo tom={TOM_SITUACAO_RGP[requerimento.rgpSituacao]}>
                      {ROTULO_SITUACAO_RGP[requerimento.rgpSituacao]}
                    </Selo>
                  ) : null
                }
              />
              <CampoLeitura rotulo="Tipo" valor={tipoRotulo} />
              <CampoLeitura
                rotulo="Data"
                valor={
                  requerimento.rgpData
                    ? formatarDataIsoBr(requerimento.rgpData)
                    : null
                }
                tabular
              />
              <CampoLeitura
                rotulo="Número do RGP"
                valor={requerimento.rgpNumero}
                tabular
              />
              <CampoLeitura
                rotulo="Observação"
                valor={requerimento.tratamento?.observacao}
                preLinha
                className="sm:col-span-2"
              />
            </ListaCamposLeitura>
          }
          edicao={
            <div className="space-y-4">
              <CamposRgp
                valor={edicao.rascunho.rgp}
                aoMudar={(prox) => edicao.atualizarCampo('rgp', prox)}
                erros={edicao.erros}
                aoLimparErro={(chave) => edicao.limparErro(chave)}
                desabilitado={edicao.salvando}
              />
              <Campo
                rotulo="Número do RGP"
                tipo="texto"
                disabled={edicao.salvando}
                valor={edicao.rascunho.numero}
                aoMudar={(v) => edicao.atualizarCampo('numero', v)}
                erro={edicao.erros.numero}
              />
              <AreaTexto
                rotulo="Observação"
                linhas={4}
                maxCaracteres={LIMITE_OBSERVACAO_RGP}
                maxLength={LIMITE_OBSERVACAO_RGP}
                disabled={edicao.salvando}
                valor={edicao.rascunho.observacao}
                aoMudar={(v) => edicao.atualizarCampo('observacao', v)}
                erro={edicao.erros.observacao}
              />
            </div>
          }
        />
        <CartaoEntrada requerimento={requerimento} podeEditar={podeEditar} aoSalvar={aoRecarregar} />
      </Coluna>
      <Coluna>
        <Cartao>
          <CabecalhoCartao titulo="Tratamento" />
          <CorpoCartao className="space-y-4">
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-texto-suave">Setor</dt>
                <dd className="mt-1">
                  {rotuloSetor ? (
                    <Selo tom={tomSetorTratamento(setorAtual)}>
                      {rotuloSetor}
                    </Selo>
                  ) : (
                    <span className="text-texto-suave">—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-texto-suave">Desde</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                  <span className="text-texto">
                    {desde ? formatarDataIsoBr(desde) : '—'}
                  </span>
                  {dias !== null &&
                    (dias >= DIAS_ALERTA_TRATAMENTO ? (
                      <Selo tom="alerta">
                        {formatarDiasTratamento(dias)}
                      </Selo>
                    ) : (
                      <span className="text-xs text-texto-suave">
                        {formatarDiasTratamento(dias)}
                      </span>
                    ))}
                </dd>
              </div>
            </dl>
            <div className="border-t border-borda pt-4 space-y-3">
              <h3 className="text-sm font-medium text-texto">Histórico</h3>
              {historicoFiltrado.length === 0 ? (
                <EstadoVazio icone="clock" titulo="Sem eventos registrados" />
              ) : (
                <LinhaDoTempo
                  eventos={historicoFiltrado.map((ev) => ({
                    id: ev.id,
                    ...descreverEventoDefeso(ev),
                    autor: ev.autor ?? undefined,
                    data: formatarDataHoraBr(ev.em),
                  }))}
                />
              )}
            </div>
          </CorpoCartao>
        </Cartao>
      </Coluna>
    </Colunas>
  );
}
