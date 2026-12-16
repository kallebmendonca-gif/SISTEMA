import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  Cartao,
  EstadoCarregando,
  EstadoErro,
  formatarMoedaBrl,
  Kpi,
  Selecao,
} from '../../../../design-system';
import { NOMES_MESES } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, RespostaResultado } from '../tipos';

const valorCelula = (v: number) => (v ? formatarMoedaBrl(v) : '—');

/** o resultado do ano pelo pagamento: receitas e despesas por categoria, mês a mês */
export function AbaResultado({ configuracao: cfg }: { configuracao: ConfiguracaoFinanceiro }) {
  const anoAtual = new Date().getFullYear();
  const [ano, definirAno] = useState(anoAtual);
  const [centro, definirCentro] = useState('');
  const [dados, definirDados] = useState<RespostaResultado | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirDados(await servicoFinanceiroApi.obterResultado(ano, centro || undefined));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [ano, centro]);

  useEffect(() => {
    definirDados(null);
    void carregar();
  }, [carregar]);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;

  const linhaTotal = (rotulo: string, valores: number[], total: number, classe: string) => (
    <tr className={`border-t border-borda font-semibold ${classe}`}>
      <td className="sticky left-0 bg-superficie px-3 py-2">{rotulo}</td>
      {valores.map((v, i) => (
        <td key={i} className="px-3 py-2 text-right tabular-nums">
          {valorCelula(v)}
        </td>
      ))}
      <td className="px-3 py-2 text-right tabular-nums">{formatarMoedaBrl(total)}</td>
    </tr>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {cfg.centros.length > 0 && (
          <Selecao
            aria-label="Centro de custo"
            className="w-48"
            valor={centro}
            aoMudar={definirCentro}
            opcoes={[
              { valor: '', rotulo: 'Todos os centros' },
              ...cfg.centros.filter((c) => c.id).map((c) => ({ valor: c.id!, rotulo: c.rotulo })),
              { valor: 'sem', rotulo: 'Sem centro' },
            ]}
          />
        )}
        <Selecao
          aria-label="Ano"
          className="w-28"
          valor={String(ano)}
          aoMudar={(v) => definirAno(Number(v))}
          opcoes={[anoAtual + 1, anoAtual, anoAtual - 1, anoAtual - 2].map((a) => ({ valor: String(a), rotulo: String(a) }))}
        />
      </div>

      {!dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kpi rotulo="Receitas" valor={formatarMoedaBrl(dados.totais.receitas)} lingueta="sucesso" />
            <Kpi rotulo="Despesas" valor={formatarMoedaBrl(dados.totais.despesas)} lingueta="perigo" />
            <Kpi
              rotulo="Resultado"
              valor={formatarMoedaBrl(dados.totais.resultado)}
              tom={dados.totais.resultado < 0 ? 'perigo' : 'sucesso'}
              lingueta="primaria"
            />
          </div>

          <Cartao className="overflow-x-auto p-0">
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-texto-suave">
                  <th className="sticky left-0 bg-superficie px-3 py-2 text-left font-semibold">Categoria</th>
                  {NOMES_MESES.map((m) => (
                    <th key={m} className="px-3 py-2 text-right font-semibold">
                      {m}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {(['receita', 'despesa'] as const).map((tipo) => (
                  <Fragment key={tipo}>
                    {dados.categorias
                      .filter((c) => c.tipo === tipo)
                      .map((c) => (
                        <tr key={`${tipo}-${c.categoria ?? ''}`} className="border-t border-borda">
                          <td className="sticky left-0 bg-superficie px-3 py-2 text-texto">{c.rotulo}</td>
                          {c.valores.map((v, i) => (
                            <td key={i} className="px-3 py-2 text-right tabular-nums text-texto-suave">
                              {valorCelula(v)}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right tabular-nums">{formatarMoedaBrl(c.total)}</td>
                        </tr>
                      ))}
                    {tipo === 'receita'
                      ? linhaTotal('Receitas', dados.receitas, dados.totais.receitas, 'text-sucesso')
                      : linhaTotal('Despesas', dados.despesas, dados.totais.despesas, 'text-perigo')}
                  </Fragment>
                ))}
                {linhaTotal('Resultado', dados.resultado, dados.totais.resultado, 'text-texto')}
              </tbody>
            </table>
          </Cartao>
        </>
      )}
    </div>
  );
}
