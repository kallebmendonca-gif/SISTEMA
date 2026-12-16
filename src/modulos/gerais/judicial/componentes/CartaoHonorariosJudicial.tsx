import { useMemo } from 'react';
import {
  AreaTexto,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  converterMoedaParaNumero,
  formatarMoedaBr,
  numeroParaCampoMoeda,
  SITUACOES_TITULO,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { HonorariosProcesso, ProcessoJudicialDetalhe } from '../tipos';

export interface PropriedadesCartaoHonorariosJudicial {
  processoId: string;
  honorarios: HonorariosProcesso;
  podeEditar: boolean;
  aoAtualizar: (processo: ProcessoJudicialDetalhe) => void;
}

interface RascunhoHonorarios {
  valor: string;
  parcelas: string;
  primeiroVencimento: string;
  percentualExito: string;
  observacao: string;
}

const paraRascunho = (h: HonorariosProcesso): RascunhoHonorarios => ({
  valor: numeroParaCampoMoeda(h.contrato?.valor ?? null),
  parcelas: String(h.contrato?.parcelas ?? 1),
  primeiroVencimento: h.contrato?.primeiroVencimento ?? '',
  percentualExito:
    h.contrato?.percentualExito != null
      ? String(h.contrato.percentualExito).replace('.', ',')
      : '',
  observacao: h.contrato?.observacao ?? '',
});

const numeroOuNulo = (v: string) => {
  const t = v.trim().replace(',', '.');
  return t === '' ? null : Number(t);
};

/** o contrato de honorários do processo e os títulos a receber que ele gera */
export function CartaoHonorariosJudicial({
  processoId,
  honorarios,
  podeEditar,
  aoAtualizar,
}: PropriedadesCartaoHonorariosJudicial) {
  const { notificar } = useAviso();
  const salvo = useMemo(() => paraRascunho(honorarios), [honorarios]);
  const edicao = useModoEdicao(salvo);
  const r = edicao.rascunho;
  const c = honorarios.contrato;
  const algumPago = honorarios.titulos.some((t) => t.numero < 100 && t.pago > 0);

  async function salvar() {
    edicao.definirSalvando(true);
    edicao.definirErros({});
    edicao.definirErroGeral(null);
    try {
      const atualizado = await servicoJudicialApi.salvarHonorarios(processoId, {
        valor: converterMoedaParaNumero(r.valor),
        parcelas: Number(r.parcelas) || 1,
        primeiroVencimento: r.primeiroVencimento || null,
        percentualExito: numeroOuNulo(r.percentualExito),
        observacao: r.observacao.trim(),
      });
      edicao.concluir(paraRascunho(atualizado.honorarios));
      aoAtualizar(atualizado);
      notificar({ tom: 'sucesso', titulo: 'Honorários salvos' });
    } catch (err) {
      if (err instanceof ErroApi && err.campos) edicao.definirErros(err.campos);
      const msg = err instanceof Error ? err.message : 'Erro ao salvar honorários';
      edicao.definirErroGeral(msg);
      notificar({ tom: 'perigo', titulo: msg });
    } finally {
      edicao.definirSalvando(false);
    }
  }

  return (
    <CartaoEditavel
      titulo="Honorários"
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
            rotulo="Valor fixo"
            valor={
              c?.valor != null
                ? c.parcelas > 1
                  ? `${formatarMoedaBr(c.valor)} em ${c.parcelas}x`
                  : formatarMoedaBr(c.valor)
                : null
            }
            tabular
          />
          <CampoLeitura
            rotulo="Êxito"
            valor={
              c?.percentualExito != null
                ? `${String(c.percentualExito).replace('.', ',')}%`
                : null
            }
            tabular
          />
          {c?.observacao ? (
            <CampoLeitura
              rotulo="Observação"
              valor={c.observacao}
              preLinha
              className="sm:col-span-2"
            />
          ) : null}
        </ListaCamposLeitura>
      }
      edicao={
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Campo
              rotulo="Valor fixo"
              tipo="moeda"
              disabled={edicao.salvando || algumPago}
              valor={r.valor}
              aoMudar={(v) => edicao.atualizarCampo('valor', v)}
              erro={edicao.erros.valor}
            />
            <Campo
              rotulo="Parcelas"
              tipo="numero"
              disabled={edicao.salvando || algumPago || !r.valor}
              valor={r.parcelas}
              aoMudar={(v) => edicao.atualizarCampo('parcelas', v)}
              erro={edicao.erros.parcelas}
            />
            <Campo
              rotulo="1º vencimento"
              tipo="data"
              disabled={edicao.salvando || algumPago || !r.valor}
              valor={r.primeiroVencimento}
              aoMudar={(v) => edicao.atualizarCampo('primeiroVencimento', v)}
              erro={edicao.erros.primeiroVencimento}
            />
          </div>
          <Campo
            rotulo="Êxito (%)"
            tipo="numero"
            disabled={edicao.salvando}
            valor={r.percentualExito}
            aoMudar={(v) => edicao.atualizarCampo('percentualExito', v)}
            erro={edicao.erros.percentualExito}
          />
          <AreaTexto
            rotulo="Observação"
            caixa="livre"
            linhas={2}
            maxCaracteres={1000}
            disabled={edicao.salvando}
            valor={r.observacao}
            aoMudar={(v) => edicao.atualizarCampo('observacao', v)}
            erro={edicao.erros.observacao}
          />
        </div>
      }
      rodapeExtra={
        honorarios.titulos.length > 0 ? (
          <div className="space-y-2 border-t border-borda pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-texto-suave">
              A receber
            </p>
            <ul className="space-y-2">
              {honorarios.titulos.map((t) => {
                const sit = SITUACOES_TITULO[t.situacao];
                return (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda p-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-texto">{t.descricao}</p>
                      <p className="text-xs tabular-nums text-texto-suave">
                        {t.vencimento ? formatarDataIsoBr(t.vencimento) : '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums">
                        {t.valor != null ? formatarMoedaBr(t.valor) : '—'}
                      </span>
                      <Selo tom={sit.tom} semIcone>
                        {sit.rotulo}
                      </Selo>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : undefined
      }
    />
  );
}
