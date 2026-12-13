import { useEffect, useMemo, useState } from 'react';
import {
  AreaTexto,
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoVazio,
  LinhaDoTempo,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  formatarDataHoraBr,
  formatarDataIsoBr,
} from '../../../gerais/clientes/servicos/codigosClientes';
import {
  DIAS_ALERTA_TRATAMENTO,
  LIMITE_OBSERVACAO_RGP,
  ROTULO_TIPO_RGP,
  calcularDiasDesde,
  descreverEventoTratamento,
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
import { CamposRgp } from './CamposRgp';

export interface PropriedadesAbaPesqbrasil {
  requerimento: RequerimentoDefeso;
  historico: EventoRequerimento[];
  rotuloCiclo: string;
  podeEditar: boolean;
  aoVoltarCiclo: () => void;
  aoRecarregar: () => Promise<void>;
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

export function AbaPesqbrasil({
  requerimento,
  historico,
  rotuloCiclo,
  podeEditar,
  aoVoltarCiclo,
  aoRecarregar,
}: PropriedadesAbaPesqbrasil) {
  const { notificar } = useAviso();

  const [rgp, definirRgp] = useState<DadosRgp>(() => rgpInicial(requerimento));
  const [numero, definirNumero] = useState(requerimento.rgpNumero ?? '');
  const [observacao, definirObservacao] = useState(
    requerimento.tratamento?.observacao ?? '',
  );
  const [setorAtual, definirSetorAtual] = useState<SetorTratamentoDefeso | string | null>(
    requerimento.tratamento?.setor ?? requerimento.setor ?? null,
  );
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    definirRgp(rgpInicial(requerimento));
    definirNumero(requerimento.rgpNumero ?? '');
    definirObservacao(requerimento.tratamento?.observacao ?? '');
    definirSetorAtual(
      requerimento.tratamento?.setor ?? requerimento.setor ?? null,
    );
    definirErros({});
  }, [requerimento]);

  const historicoFiltrado = useMemo(
    () => filtrarHistoricoTratamento(historico),
    [historico],
  );

  const desde = requerimento.tratamento?.desde ?? null;
  const dias = calcularDiasDesde(desde);
  const desabilitado = !podeEditar || salvando;

  function limparErro(chave: string) {
    definirErros((atual) => {
      if (!(chave in atual)) return atual;
      const proximo = { ...atual };
      delete proximo[chave];
      return proximo;
    });
  }

  async function salvar() {
    const validacao = validarFormularioRgpTratamento({
      rgp,
      numero,
      observacao,
    });
    if (Object.keys(validacao).length > 0) {
      definirErros(validacao);
      return;
    }

    definirSalvando(true);
    definirErros({});
    try {
      const resposta = await servicoDefesoApi.salvarRgp(requerimento.id, {
        rgp,
        numero,
        observacao,
      });

      if (resposta.setor === null) {
        notificar({
          tom: 'sucesso',
          titulo: `Cliente de volta ao ciclo ${rotuloCiclo}`,
        });
        aoVoltarCiclo();
        return;
      }

      definirSetorAtual(resposta.setor);
      notificar({ tom: 'sucesso', titulo: 'RGP salvo' });
      await aoRecarregar();
    } catch (e) {
      if (e instanceof ErroApi) {
        definirErros(normalizarErrosSalvarRgp(e.campos));
        notificar({
          tom: 'perigo',
          titulo: e.message || 'Erro ao salvar RGP',
        });
      } else {
        notificar({
          tom: 'perigo',
          titulo: e instanceof Error ? e.message : 'Erro ao salvar RGP',
        });
      }
    } finally {
      definirSalvando(false);
    }
  }

  const rotuloSetor = rotuloSetorTratamento(setorAtual);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Cartao>
        <CabecalhoCartao titulo="RGP" />
        <CorpoCartao className="space-y-4">
          <CamposRgp
            valor={rgp}
            aoMudar={definirRgp}
            erros={erros}
            aoLimparErro={limparErro}
            desabilitado={desabilitado}
          />

          <Campo
            rotulo="Número do RGP"
            tipo="texto"
            disabled={desabilitado}
            valor={numero}
            aoMudar={(v) => {
              definirNumero(v);
              limparErro('numero');
            }}
            erro={erros.numero}
          />

          <AreaTexto
            rotulo="Observação"
            linhas={4}
            maxCaracteres={LIMITE_OBSERVACAO_RGP}
            maxLength={LIMITE_OBSERVACAO_RGP}
            disabled={desabilitado}
            valor={observacao}
            aoMudar={(v) => {
              definirObservacao(v);
              limparErro('observacao');
            }}
            erro={erros.observacao}
          />

          {podeEditar && (
            <div className="flex justify-end pt-2">
              <Botao
                variante="primaria"
                carregando={salvando}
                disabled={salvando}
                onClick={() => void salvar()}
              >
                Salvar
              </Botao>
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao titulo="Tratamento" />
        <CorpoCartao className="space-y-4">
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-texto-suave">Setor</dt>
              <dd className="mt-1">
                {rotuloSetor ? (
                  <Selo tom={tomSetorTratamento(setorAtual)} semIcone>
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
                    <Selo tom="alerta" semIcone>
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
                  ...descreverEventoTratamento(ev),
                  autor: ev.autor ?? undefined,
                  data: formatarDataHoraBr(ev.em),
                }))}
              />
            )}
          </div>
        </CorpoCartao>
      </Cartao>
    </div>
  );
}
