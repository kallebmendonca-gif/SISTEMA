import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CabecalhoCartao,
  Caixa,
  Cartao,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  GraficoRitmo,
  Kpi,
  NoTopo,
  Painel,
  Selecao,
  Tabela,
  GradeKpis,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { limitesDoMes, mesAtual, opcoesMeses } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { DiaFluxo, RespostaFluxo } from '../tipos';

const moedaOuTraco = (v: number) => (v ? formatarMoedaBrl(v) : '—');

/** fluxo de caixa do mês: o saldo das contas, o realizado dia a dia e o previsto do que está em aberto */
export function AbaFluxoCaixa() {
  const [mes, definirMes] = useState(mesAtual());
  const [soMovimento, definirSoMovimento] = useState(true);
  const [dados, definirDados] = useState<RespostaFluxo | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      const { de, ate } = limitesDoMes(mes);
      definirDados(await servicoFinanceiroApi.obterFluxo(de, ate));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [mes]);

  useEffect(() => {
    definirDados(null);
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<DiaFluxo>[]>(
    () => [
      { id: 'data', cabecalho: 'Dia', renderizar: (d) => <span className="tabular-nums">{formatarDataBr(d.data)}</span> },
      {
        id: 'entradas',
        cabecalho: 'Entradas',
        alinhamento: 'direita',
        renderizar: (d) => <span className={`tabular-nums ${d.entradas ? 'text-sucesso' : 'text-texto-suave'}`}>{moedaOuTraco(d.entradas)}</span>,
      },
      {
        id: 'saidas',
        cabecalho: 'Saídas',
        alinhamento: 'direita',
        renderizar: (d) => <span className={`tabular-nums ${d.saidas ? 'text-perigo' : 'text-texto-suave'}`}>{moedaOuTraco(d.saidas)}</span>,
      },
      {
        id: 'saldo',
        cabecalho: 'Saldo',
        alinhamento: 'direita',
        renderizar: (d) => <span className="tabular-nums font-medium">{formatarMoedaBrl(d.saldo)}</span>,
      },
      {
        id: 'aReceber',
        cabecalho: 'A receber',
        alinhamento: 'direita',
        renderizar: (d) => <span className="tabular-nums text-texto-suave">{moedaOuTraco(d.aReceber)}</span>,
      },
      {
        id: 'aPagar',
        cabecalho: 'A pagar',
        alinhamento: 'direita',
        renderizar: (d) => <span className="tabular-nums text-texto-suave">{moedaOuTraco(d.aPagar)}</span>,
      },
      {
        id: 'previsto',
        cabecalho: 'Saldo previsto',
        alinhamento: 'direita',
        renderizar: (d) => <span className="tabular-nums text-texto-suave">{formatarMoedaBrl(d.saldoPrevisto)}</span>,
      },
    ],
    [],
  );

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;

  const ultimo = dados?.dias.at(-1);
  const dias = (dados?.dias ?? []).filter((d) => !soMovimento || d.entradas || d.saidas || d.aReceber || d.aPagar);

  return (
    <div className="space-y-4">
      <NoTopo lugar="seletores">
        <Selecao aria-label="Mês" className="w-44" valor={mes} aoMudar={definirMes} opcoes={opcoesMeses()} />
      </NoTopo>

      {!dados ? (
        <EstadoCarregando />
      ) : (
        <>
          {/* o saldo de cada conta fica na Tesouraria */}
          <GradeKpis>
            <Kpi rotulo="Saldo no início" valor={formatarMoedaBrl(dados.saldoInicial)} />
            <Kpi rotulo="Saldo no fim" valor={formatarMoedaBrl(ultimo?.saldo ?? dados.saldoInicial)} />
            <Kpi rotulo="Saldo previsto" valor={formatarMoedaBrl(ultimo?.saldoPrevisto ?? dados.saldoInicial)} />
          </GradeKpis>

          <Painel titulo="Saldo no mês">
            <GraficoRitmo
              className="mt-4 h-64"
              rotulos={{ feito: 'Saldo', previsto: 'Previsto' }}
              dados={dados.dias.map((d) => ({ rotulo: formatarDataBr(d.data).slice(0, 5), feito: d.saldo, previsto: d.saldoPrevisto }))}
            />
          </Painel>

          <Cartao>
            <CabecalhoCartao
              titulo="Dia a dia"
              acoes={<Caixa rotulo="Só dias com movimento" marcado={soMovimento} aoMudar={definirSoMovimento} />}
            />
            <Tabela
              contagem={false}
              compacta
              itensPorPagina={31}
              dados={dias}
              colunas={colunas}
              obterChave={(d) => d.data}
              vazioTitulo="Sem movimento"
            />
          </Cartao>
        </>
      )}
    </div>
  );
}
