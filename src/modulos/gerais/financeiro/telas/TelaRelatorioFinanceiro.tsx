import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cartao,
  EstadoCarregando,
  EstadoErro,
  Filtros,
  Icone,
  Selecao,
  useAviso,
} from '../../../../design-system';
import type { OpcaoTransferencia } from '../../../../design-system';
import {
  baixarArquivoTexto,
  imprimirTabelaHtml,
  mesAtualIso,
} from '../../judicial/servicos/codigosJudicial';
import { NavegacaoFinanceiro } from '../componentes/NavegacaoFinanceiro';
import {
  formatarReais,
  gerarCsvRelatorioAnual,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { RespostaRelatorioAnual } from '../tipos';

export default function TelaRelatorioFinanceiro() {
  const { notificar } = useAviso();
  const anoPadrao = useMemo(() => mesAtualIso().slice(0, 4), []);

  const [ano, definirAno] = useState(anoPadrao);
  const [dados, definirDados] = useState<RespostaRelatorioAnual | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [abertos, definirAbertos] = useState<Record<string, boolean>>({
    consolidado: true,
  });

  const opcoesAno = useMemo(() => {
    const atual = Number(anoPadrao);
    return [atual, atual - 1, atual - 2].map((a) => ({
      valor: String(a),
      rotulo: String(a),
    }));
  }, [anoPadrao]);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicoFinanceiroApi.obterRelatorioAnual(ano);
      definirDados(res);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar relatório anual',
      );
    } finally {
      definirCarregando(false);
    }
  }, [ano]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const exportar = useMemo<OpcaoTransferencia[]>(() => {
    if (!dados) return [];
    return [
      {
        id: 'rel-excel',
        rotulo: 'Excel (CSV)',
        icone: 'file-spreadsheet',
        aoEscolher: () => {
          baixarArquivoTexto(
            gerarCsvRelatorioAnual(ano, dados.blocos),
            `entradas-saidas-${ano}.csv`,
          );
          notificar({ tom: 'sucesso', titulo: 'Relatório exportado' });
        },
      },
      {
        id: 'rel-pdf',
        rotulo: 'PDF (Impressão)',
        icone: 'printer',
        aoEscolher: () => {
          const consolidado = dados.blocos[0];
          if (!consolidado) return;
          imprimirTabelaHtml(
            `Entradas e saídas · ${ano}`,
            ['Mês', 'Entradas', 'Saídas', 'Resultado'],
            [...consolidado.linhas, consolidado.totalAnual].map((l) => [
              l.rotuloMes,
              formatarReais(l.entradasTotal),
              formatarReais(l.saidasTotal),
              formatarReais(l.resultado),
            ]),
          );
        },
      },
    ];
  }, [dados, ano, notificar]);

  return (
    <div className="space-y-4">
      <NavegacaoFinanceiro ativa="relatorio" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Selecao
          aria-label="Ano"
          className="w-32"
          valor={ano}
          aoMudar={definirAno}
          opcoes={opcoesAno}
        />
        <Filtros exportar={exportar} />
      </div>

      {carregando ? (
        <EstadoCarregando />
      ) : erro || !dados ? (
        <EstadoErro
          mensagem={erro ?? 'Erro ao carregar'}
          aoTentarNovamente={() => void carregar()}
        />
      ) : (
        <div className="space-y-3">
          {dados.blocos.map((bloco) => {
            const aberto = Boolean(abertos[bloco.id]);
            return (
              <Cartao key={bloco.id}>
                <button
                  type="button"
                  aria-expanded={aberto}
                  onClick={() =>
                    definirAbertos((a) => ({ ...a, [bloco.id]: !a[bloco.id] }))
                  }
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-superficie-elevada/40 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Icone
                      nome={aberto ? 'chevron-up' : 'chevron-down'}
                      tamanho={16}
                      className="text-texto-suave"
                    />
                    <span className="text-base font-semibold text-texto">
                      {bloco.nome}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
                    <span className="text-texto-suave">
                      Entradas: {formatarReais(bloco.totalAnual.entradasTotal)}
                    </span>
                    <span className="text-texto-suave">
                      Saídas: {formatarReais(bloco.totalAnual.saidasTotal)}
                    </span>
                    <span
                      className={`font-semibold ${
                        bloco.totalAnual.resultado >= 0
                          ? 'text-sucesso'
                          : 'text-perigo'
                      }`}
                    >
                      {formatarReais(bloco.totalAnual.resultado)}
                    </span>
                  </div>
                </button>

                {aberto && (
                  <div className="overflow-x-auto border-t border-borda">
                    <table className="w-full min-w-[1040px] border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-borda bg-superficie-elevada/70 text-texto-suave">
                          <th className="sticky left-0 z-10 bg-superficie-elevada px-3 py-2.5 text-left font-medium">
                            Mês
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            Defeso
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            Closer
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            Êxito
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-semibold text-texto">
                            Entradas
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            C. fixo
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            C. var.
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            D. fixa
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            D. var.
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            Folha
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-medium">
                            Comiss.
                          </th>
                          <th className="px-2.5 py-2.5 text-right font-semibold text-texto">
                            Saídas
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-texto">
                            Resultado
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-borda tabular-nums">
                        {bloco.linhas.map((l) => (
                          <tr
                            key={l.mes}
                            className="hover:bg-superficie-elevada/40"
                          >
                            <td className="sticky left-0 z-10 bg-superficie px-3 py-2 font-medium text-texto">
                              {l.rotuloMes}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.entradasDefeso)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.entradasCloser)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.entradasExito)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-medium text-texto">
                              {formatarReais(l.entradasTotal)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasCustosFixos)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasCustosVariaveis)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasDespesasFixas)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasDespesasVariaveis)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasFolha)}
                            </td>
                            <td className="px-2.5 py-2 text-right text-texto-suave">
                              {formatarReais(l.saidasComissoes)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-medium text-texto">
                              {formatarReais(l.saidasTotal)}
                            </td>
                            <td
                              className={`px-3 py-2 text-right font-semibold ${
                                l.resultado >= 0 ? 'text-sucesso' : 'text-perigo'
                              }`}
                            >
                              {formatarReais(l.resultado)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-borda bg-superficie-elevada/70 font-semibold tabular-nums">
                          <td className="sticky left-0 z-10 bg-superficie-elevada px-3 py-2.5 text-left text-texto">
                            {bloco.totalAnual.rotuloMes}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.entradasDefeso)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.entradasCloser)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.entradasExito)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.entradasTotal)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.saidasCustosFixos)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(
                              bloco.totalAnual.saidasCustosVariaveis,
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(
                              bloco.totalAnual.saidasDespesasFixas,
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(
                              bloco.totalAnual.saidasDespesasVariaveis,
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.saidasFolha)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.saidasComissoes)}
                          </td>
                          <td className="px-2.5 py-2.5 text-right text-texto">
                            {formatarReais(bloco.totalAnual.saidasTotal)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right ${
                              bloco.totalAnual.resultado >= 0
                                ? 'text-sucesso'
                                : 'text-perigo'
                            }`}
                          >
                            {formatarReais(bloco.totalAnual.resultado)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </Cartao>
            );
          })}
        </div>
      )}
    </div>
  );
}
