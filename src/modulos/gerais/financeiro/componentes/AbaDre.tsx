import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  Cartao,
  EstadoCarregando,
  EstadoErro,
  Filtros,
  formatarMoedaBrl,
  Kpi,
  Selecao,
} from '../../../../design-system';
import { GRUPOS_DRE, nomeConta, NOMES_MESES, REGIMES_DRE } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, CortesDre, RegimeDre, RespostaDre, ValoresDre } from '../tipos';

const valorCelula = (v: number) => (v ? formatarMoedaBrl(v) : '—');

/** o DRE do ano, mês a mês, por competência ou pelo caixa: a receita pelo grupo do plano, o gasto pela classificação contábil */
export function AbaDre({ configuracao: cfg }: { configuracao: ConfiguracaoFinanceiro }) {
  const anoAtual = new Date().getFullYear();
  const [ano, definirAno] = useState(anoAtual);
  const [regime, definirRegime] = useState<RegimeDre>('competencia');
  const [cortes, definirCortes] = useState<CortesDre>({});
  const [dados, definirDados] = useState<RespostaDre | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirDados(await servicoFinanceiroApi.obterDre(ano, regime, cortes));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [ano, regime, cortes]);

  useEffect(() => {
    definirDados(null);
    void carregar();
  }, [carregar]);

  const corte = (chave: keyof CortesDre, todos: string, opcoes: Array<{ valor: string; rotulo: string }>) => ({
    id: chave,
    rotulo: todos,
    valor: cortes[chave] ?? '',
    aoMudar: (v: string) => definirCortes((c) => ({ ...c, [chave]: v || undefined })),
    opcoes: [{ valor: '', rotulo: todos }, ...opcoes],
  });
  const lista = (itens: Array<{ id: string; nome: string }>) => itens.map((x) => ({ valor: x.id, rotulo: x.nome }));

  const linha = (rotulo: string, v: ValoresDre, classe: string, recuo = '') => (
    <tr className={`border-t border-borda ${classe}`}>
      <td className={`sticky left-0 bg-superficie px-3 py-2 ${recuo}`}>{rotulo}</td>
      {v.valores.map((x, i) => (
        <td key={i} className="px-3 py-2 text-right tabular-nums">
          {valorCelula(x)}
        </td>
      ))}
      <td className="px-3 py-2 text-right tabular-nums">{formatarMoedaBrl(v.total)}</td>
    </tr>
  );

  // só o gasto tem centro de custo: com esse corte não há receita nem lucro
  const soGastos = Boolean(cortes.centro);
  const gastos: ValoresDre | null = dados && {
    valores: dados.resultado.custos.valores.map((v, i) => v + dados.resultado.despesas.valores[i]),
    total: dados.resultado.custos.total + dados.resultado.despesas.total,
  };

  return (
    <div className="space-y-4">
      <Filtros
        className="justify-end"
        temFiltroAtivo={Object.values(cortes).some(Boolean)}
        aoLimpar={() => definirCortes({})}
        selecoes={[
          corte('centro', 'Todos os centros de custo', [
            { valor: 'sem', rotulo: 'Sem centro de custo' },
            ...cfg.centros.map((c) => ({ valor: c.id ?? c.chave, rotulo: c.rotulo })),
          ]),
          corte('regiao', 'Todas as regiões', [{ valor: 'sem', rotulo: 'Sem região' }, ...lista(cfg.regioes)]),
          corte('modulo', 'Todos os módulos', lista(cfg.modulos)),
          corte('produto', 'Todos os produtos', lista(cfg.produtos)),
          corte('ciclo', 'Todos os ciclos', lista(cfg.ciclos)),
        ]}
        acoes={
          <>
            <Selecao
              aria-label="Regime"
              className="w-40"
              valor={regime}
              aoMudar={(v) => definirRegime(v as RegimeDre)}
              opcoes={Object.entries(REGIMES_DRE).map(([valor, rotulo]) => ({ valor, rotulo }))}
            />
            <Selecao
              aria-label="Ano"
              className="w-28"
              valor={String(ano)}
              aoMudar={(v) => definirAno(Number(v))}
              opcoes={[anoAtual + 1, anoAtual, anoAtual - 1, anoAtual - 2].map((a) => ({ valor: String(a), rotulo: String(a) }))}
            />
          </>
        }
      />

      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {soGastos ? (
              <>
                <Kpi rotulo="Custos" valor={formatarMoedaBrl(dados.resultado.custos.total)} />
                <Kpi rotulo="Despesas" valor={formatarMoedaBrl(dados.resultado.despesas.total)} />
                <Kpi rotulo="Total" valor={formatarMoedaBrl(gastos!.total)} lingueta="primaria" />
              </>
            ) : (
              <>
                <Kpi rotulo="Receitas" valor={formatarMoedaBrl(dados.resultado.receitas.total)} lingueta="sucesso" />
                <Kpi rotulo="Lucro bruto" valor={formatarMoedaBrl(dados.resultado.lucroBruto.total)} lingueta="primaria" />
                <Kpi
                  rotulo="Resultado"
                  valor={formatarMoedaBrl(dados.resultado.resultado.total)}
                  tom={dados.resultado.resultado.total < 0 ? 'perigo' : 'sucesso'}
                  lingueta={dados.resultado.resultado.total < 0 ? 'perigo' : 'sucesso'}
                />
              </>
            )}
          </div>

          <Cartao className="overflow-x-auto p-0">
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-texto-suave">
                  <th className="sticky left-0 bg-superficie px-3 py-2 text-left font-semibold">Conta</th>
                  {NOMES_MESES.map((m) => (
                    <th key={m} className="px-3 py-2 text-right font-semibold">
                      {m}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {dados.grupos.filter((g) => !soGastos || g.grupo !== 'receita').map((g) => (
                  <Fragment key={g.grupo}>
                    {linha(GRUPOS_DRE[g.grupo], g, 'font-semibold text-texto')}
                    {g.classes.map((k) => (
                      <Fragment key={k.id ?? 'sem'}>
                        {linha(k.rotulo, k, 'font-medium text-texto', 'pl-6')}
                        {k.categorias.map((c) => (
                          <Fragment key={c.id}>{linha(nomeConta(c), c, 'text-texto-suave', 'pl-10')}</Fragment>
                        ))}
                      </Fragment>
                    ))}
                    {g.grupo === 'custo' && !soGastos && linha('Lucro bruto', dados.resultado.lucroBruto, 'bg-superficie-elevada/60 font-semibold text-texto')}
                  </Fragment>
                ))}
                {soGastos
                  ? linha('Total', gastos!, 'bg-superficie-elevada/60 font-semibold text-texto')
                  : linha(
                      'Resultado',
                      dados.resultado.resultado,
                      `bg-superficie-elevada/60 font-semibold ${dados.resultado.resultado.total < 0 ? 'text-perigo' : 'text-sucesso'}`,
                    )}
                {dados.foraDoResultado.valores.some(Boolean) && linha('Fora do resultado', dados.foraDoResultado, 'text-texto-suave')}
              </tbody>
            </table>
          </Cartao>
        </>
      )}
    </div>
  );
}
