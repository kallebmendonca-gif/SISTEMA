import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Filtros,
  Selecao,
  useAviso,
} from '../../../../design-system';
import type { OpcaoTransferencia } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  baixarArquivoTexto,
  imprimirTabelaHtml,
  mesAtualIso,
} from '../../judicial/servicos/codigosJudicial';
import { GraficosResultadoFinanceiro } from '../componentes/GraficosResultadoFinanceiro';
import { NavegacaoFinanceiro } from '../componentes/NavegacaoFinanceiro';
import {
  formatarCompetenciaLonga,
  formatarPercentual,
  formatarReais,
  gerarCsvDre,
  ultimos12Meses,
} from '../servicos/codigosFinanceiro';
import { UNIDADES_FINANCEIRO_SEED } from '../servicos/dadosExemploFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type {
  CategoriaLancamento,
  PeriodoResultado,
  RespostaResultadoFinanceiro,
} from '../tipos';

export default function TelaResultadoFinanceiro() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const mesPadrao = useMemo(() => mesAtualIso(), []);
  const anoPadrao = mesPadrao.slice(0, 4);

  const [periodo, definirPeriodo] = useState<PeriodoResultado>('mes');
  const [mesRef, definirMesRef] = useState(mesPadrao);
  const [anoRef, definirAnoRef] = useState(anoPadrao);
  const [visao, definirVisao] = useState('consolidado');

  const [dados, definirDados] = useState<RespostaResultadoFinanceiro | null>(
    null,
  );
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const opcoesMes = useMemo(
    () =>
      ultimos12Meses(mesPadrao)
        .reverse()
        .map((m) => ({ valor: m, rotulo: formatarCompetenciaLonga(m) })),
    [mesPadrao],
  );

  const opcoesAno = useMemo(() => {
    const atual = Number(anoPadrao);
    return [atual, atual - 1, atual - 2].map((a) => ({
      valor: String(a),
      rotulo: String(a),
    }));
  }, [anoPadrao]);

  const referencia = periodo === 'mes' ? mesRef : anoRef;

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicoFinanceiroApi.obterResultado({
        periodo,
        referencia,
        visao,
      });
      definirDados(res);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar resultado financeiro',
      );
    } finally {
      definirCarregando(false);
    }
  }, [periodo, referencia, visao]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const exportar = useMemo<OpcaoTransferencia[]>(() => {
    if (!dados) return [];
    return [
      {
        id: 'dre-excel',
        rotulo: 'DRE em Excel (CSV)',
        icone: 'file-spreadsheet',
        aoEscolher: () => {
          const csv = gerarCsvDre(dados.dre, dados.unidades);
          baixarArquivoTexto(csv, `dre-${referencia}.csv`);
          notificar({ tom: 'sucesso', titulo: 'DRE exportada' });
        },
      },
      {
        id: 'dre-pdf',
        rotulo: 'DRE em PDF (Impressão)',
        icone: 'printer',
        aoEscolher: () => {
          const cabecalho = [
            'Linha',
            ...dados.unidades.map((u) => u.nome),
            'Consolidado',
          ];
          const linhas = dados.dre.map((l) => [
            l.rotulo,
            ...dados.unidades.map((u) =>
              l.ehPercentual
                ? formatarPercentual(l.valoresPorUnidade[u.id] ?? 0)
                : formatarReais(l.valoresPorUnidade[u.id] ?? 0),
            ),
            l.ehPercentual
              ? formatarPercentual(l.consolidado)
              : formatarReais(l.consolidado),
          ]);
          imprimirTabelaHtml(`DRE · ${referencia}`, cabecalho, linhas);
        },
      },
    ];
  }, [dados, referencia, notificar]);

  function abrirLancamentos(
    categoria: CategoriaLancamento,
    unidadeId?: string,
  ) {
    const qs = new URLSearchParams();
    if (periodo === 'mes') qs.set('mes', mesRef);
    if (unidadeId && unidadeId !== 'consolidado') qs.set('regiao', unidadeId);
    qs.set('categoria', categoria);
    irPara(`/financeiro/lancamentos?${qs}`);
  }

  return (
    <div className="space-y-4">
      <NavegacaoFinanceiro ativa="resultado" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Selecao
            aria-label="Período"
            className="w-36"
            valor={periodo}
            aoMudar={(v) => definirPeriodo(v as PeriodoResultado)}
            opcoes={[
              { valor: 'mes', rotulo: 'Mês' },
              { valor: 'ano', rotulo: 'Ano' },
              { valor: 'acumulado', rotulo: 'Acumulado' },
            ]}
          />
          {periodo === 'mes' && (
            <Selecao
              aria-label="Mês"
              className="w-44"
              valor={mesRef}
              aoMudar={definirMesRef}
              opcoes={opcoesMes}
            />
          )}
          {periodo === 'ano' && (
            <Selecao
              aria-label="Ano"
              className="w-28"
              valor={anoRef}
              aoMudar={definirAnoRef}
              opcoes={opcoesAno}
            />
          )}
          <Selecao
            aria-label="Visão"
            className="w-56"
            valor={visao}
            aoMudar={definirVisao}
            opcoes={[
              { valor: 'consolidado', rotulo: 'Consolidado' },
              ...UNIDADES_FINANCEIRO_SEED.map((u) => ({
                valor: u.id,
                rotulo: u.nome,
              })),
            ]}
          />
        </div>

        <Filtros exportar={exportar} />
      </div>

      {carregando ? (
        <EstadoCarregando />
      ) : erro || !dados ? (
        <EstadoErro
          mensagem={erro ?? 'Erro ao carregar dados'}
          aoTentarNovamente={() => void carregar()}
        />
      ) : (
        <div className="space-y-4">
          {/* 4 números grandes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Cartao>
              <CorpoCartao className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                  Receita
                </p>
                <p className="text-2xl font-semibold tabular-nums text-texto">
                  {formatarReais(dados.indicadores.receita)}
                </p>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CorpoCartao className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                  Saídas
                </p>
                <p className="text-2xl font-semibold tabular-nums text-texto">
                  {formatarReais(dados.indicadores.saidas)}
                </p>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CorpoCartao className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                  Resultado
                </p>
                <p
                  className={`text-2xl font-semibold tabular-nums ${
                    dados.indicadores.resultado >= 0
                      ? 'text-sucesso'
                      : 'text-perigo'
                  }`}
                >
                  {formatarReais(dados.indicadores.resultado)}
                </p>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CorpoCartao className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-texto-suave">
                  Margem líquida
                </p>
                <p
                  className={`text-2xl font-semibold tabular-nums ${
                    dados.indicadores.margemLiquidaPct >= 0
                      ? 'text-texto'
                      : 'text-perigo'
                  }`}
                >
                  {formatarPercentual(dados.indicadores.margemLiquidaPct)}
                </p>
              </CorpoCartao>
            </Cartao>
          </div>

          {/* 3 números secundários */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Cartao>
              <CorpoCartao className="space-y-1 py-3.5">
                <p className="text-xs font-medium text-texto-suave">
                  Margem de contribuição
                </p>
                <p className="text-base font-semibold tabular-nums text-texto">
                  {formatarReais(dados.indicadores.margemContribuicao)} (
                  {formatarPercentual(dados.indicadores.margemContribuicaoPct)})
                </p>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CorpoCartao className="space-y-1 py-3.5">
                <p className="text-xs font-medium text-texto-suave">
                  Ponto de equilíbrio
                </p>
                <p className="text-base font-semibold tabular-nums text-texto">
                  {formatarReais(dados.indicadores.pontoEquilibrioReais)} ·{' '}
                  {dados.indicadores.pontoEquilibrioClientes} clientes
                </p>
              </CorpoCartao>
            </Cartao>

            <Cartao>
              <CorpoCartao className="space-y-1 py-3.5">
                <p className="text-xs font-medium text-texto-suave">
                  Margem de segurança
                </p>
                <p
                  className={`text-base font-semibold tabular-nums ${
                    dados.indicadores.margemSegurancaPct >= 0
                      ? 'text-sucesso'
                      : 'text-perigo'
                  }`}
                >
                  {formatarPercentual(dados.indicadores.margemSegurancaPct)}
                </p>
              </CorpoCartao>
            </Cartao>
          </div>

          <GraficosResultadoFinanceiro
            evolucao12Meses={dados.evolucao12Meses}
            comparativoRegioes={dados.comparativoRegioes}
            exibirComparativoRegional={visao === 'consolidado'}
          />

          <Cartao>
            <CabecalhoCartao titulo="DRE" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-borda bg-superficie-elevada/70 text-xs font-medium text-texto-suave">
                    <th className="sticky left-0 z-10 bg-superficie-elevada px-4 py-3 text-left">
                      Conta
                    </th>
                    {dados.unidades.map((u) => (
                      <th key={u.id} className="px-4 py-3 text-right">
                        {u.nome.replace(/^Região \d+ · /, '')}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right font-semibold text-texto">
                      Consolidado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {dados.dre.map((linha) => {
                    const pad =
                      linha.nivel === 0
                        ? 'pl-4'
                        : linha.nivel === 1
                          ? 'pl-8'
                          : 'pl-12';
                    const classeLinha = linha.destaque
                      ? 'bg-superficie-elevada/30 font-semibold'
                      : '';

                    const formatarCelula = (v: number) =>
                      linha.ehPercentual
                        ? formatarPercentual(v)
                        : formatarReais(v);

                    return (
                      <tr
                        key={linha.id}
                        className={`transition-colors hover:bg-superficie-elevada/50 ${classeLinha}`}
                      >
                        <td
                          className={`sticky left-0 z-10 py-2.5 pr-4 text-left text-texto ${pad} ${
                            linha.destaque
                              ? 'bg-superficie-elevada'
                              : 'bg-superficie'
                          }`}
                        >
                          {linha.rotulo}
                        </td>
                        {dados.unidades.map((u) => {
                          const v = linha.valoresPorUnidade[u.id] ?? 0;
                          const cor = v <= -0.005 ? 'text-perigo' : 'text-texto';
                          return (
                            <td
                              key={u.id}
                              className={`px-4 py-2.5 text-right tabular-nums ${cor}`}
                            >
                              {linha.categoriaDrilldown ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    abrirLancamentos(
                                      linha.categoriaDrilldown!,
                                      u.id,
                                    )
                                  }
                                  className="cursor-pointer underline-offset-2 hover:underline"
                                >
                                  {formatarCelula(v)}
                                </button>
                              ) : (
                                formatarCelula(v)
                              )}
                            </td>
                          );
                        })}
                        <td
                          className={`px-4 py-2.5 text-right tabular-nums font-semibold ${
                            linha.consolidado <= -0.005
                              ? 'text-perigo'
                              : 'text-texto'
                          }`}
                        >
                          {linha.categoriaDrilldown ? (
                            <button
                              type="button"
                              onClick={() =>
                                abrirLancamentos(linha.categoriaDrilldown!)
                              }
                              className="cursor-pointer underline-offset-2 hover:underline"
                            >
                              {formatarCelula(linha.consolidado)}
                            </button>
                          ) : (
                            formatarCelula(linha.consolidado)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Cartao>
        </div>
      )}
    </div>
  );
}
