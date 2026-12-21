import { useCallback, useEffect, useState } from 'react';
import {
  CabecalhoCartao,
  Campo,
  Cartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Filtros,
  formatarDataBr,
  Grafico,
  Kpi,
  Selecao,
  Tabela,
  type ColunaTabela,
} from '../../../../design-system';
import { baixarArquivoTexto, imprimirTabelaHtml } from '../../../../nucleo/servicos/exportarTabela';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import {
  csvRelatorio,
  formatarMinutos,
  hojeIso,
  intervaloDoPeriodo,
  PERIODOS,
  type PeriodoRelatorio,
} from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { GrupoRelatorio, RelatorioAtendimento } from '../tipos';

const COLUNAS_GRUPO: Array<[keyof GrupoRelatorio, string]> = [
  ['passagens', 'Senhas'],
  ['atendidos', 'Atendidos'],
  ['encaminhados', 'Encaminhados'],
  ['ausentes', 'Ausentes'],
  ['esperaMedia', 'Espera média'],
  ['duracaoMedia', 'Atendimento médio'],
];
const celula = (g: GrupoRelatorio, k: keyof GrupoRelatorio) =>
  k === 'esperaMedia' || k === 'duracaoMedia' ? formatarMinutos(g[k]) : String(g[k]);

function TabelaGrupo({ titulo, coluna, grupos }: { titulo: string; coluna: string; grupos: GrupoRelatorio[] }) {
  const colunas: ColunaTabela<GrupoRelatorio>[] = [
    { id: 'rotulo', cabecalho: coluna, renderizar: (g) => <span className="font-medium">{g.rotulo}</span> },
    ...COLUNAS_GRUPO.map(([k, cabecalho]) => ({
      id: k,
      cabecalho,
      alinhamento: 'direita' as const,
      ordenavel: true,
      valorOrdenacao: (g: GrupoRelatorio) => Number(g[k] ?? -1),
      renderizar: (g: GrupoRelatorio) => <span className="tabular-nums">{celula(g, k)}</span>,
    })),
  ];
  return (
    <Cartao>
      <CabecalhoCartao titulo={titulo} />
      <Tabela dados={grupos} colunas={colunas} obterChave={(g) => g.id} itensPorPagina={20} contagem={false} vazioTitulo="Nenhum atendimento" />
    </Cartao>
  );
}

export default function TelaRelatorio() {
  const hoje = hojeIso();
  const [periodo, definirPeriodo] = useState<PeriodoRelatorio>('hoje');
  const [outro, definirOutro] = useState({ de: hoje, ate: hoje });
  const [dados, definirDados] = useState<RelatorioAtendimento | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const { de, ate } = periodo === 'outro' ? outro : intervaloDoPeriodo(periodo, hoje);

  const carregar = useCallback(async () => {
    if (!de || !ate) return;
    definirErro(null);
    definirDados(null);
    try {
      definirDados(await servicoAtendimentoApi.obterRelatorio(de, ate));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [de, ate]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  function imprimir(r: RelatorioAtendimento) {
    const linhas = (grupo: string, l: GrupoRelatorio[]) => l.map((g) => [grupo, g.rotulo, ...COLUNAS_GRUPO.map(([k]) => celula(g, k))]);
    imprimirTabelaHtml(
      `Atendimento · ${formatarDataBr(r.de)}${r.ate === r.de ? '' : ` a ${formatarDataBr(r.ate)}`} · ${r.total} senhas · espera média ${formatarMinutos(r.esperaMedia)}`,
      ['', 'Nome', ...COLUNAS_GRUPO.map(([, c]) => c)],
      [...linhas('Setor', r.porSetor), ...linhas('Atendente', r.porPessoa)],
    );
  }

  const pico = dados?.porHora.reduce<{ hora: number; total: number } | null>((m, h) => (!m || h.total > m.total ? h : m), null);
  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Relatório" />
      <Filtros
        className="justify-end"
        acoes={
          <>
            {periodo === 'outro' && (
              <>
                <Campo aria-label="De" tipo="data" className="w-40" valor={outro.de} aoMudar={(v) => definirOutro((o) => ({ ...o, de: v }))} />
                <Campo aria-label="Até" tipo="data" className="w-40" valor={outro.ate} aoMudar={(v) => definirOutro((o) => ({ ...o, ate: v }))} />
              </>
            )}
            <Selecao
              aria-label="Período"
              className="w-44"
              valor={periodo}
              aoMudar={(v) => definirPeriodo(v as PeriodoRelatorio)}
              opcoes={(['hoje', '7', '30', 'mes', 'outro'] as const).map((valor) => ({ valor, rotulo: PERIODOS[valor] }))}
            />
          </>
        }
        exportar={
          dados?.total
            ? [
                { id: 'excel', rotulo: 'Excel', icone: 'file-spreadsheet', aoEscolher: () => baixarArquivoTexto(csvRelatorio(dados.passagens), `atendimento-${dados.de}-a-${dados.ate}.csv`) },
                { id: 'imprimir', rotulo: 'Imprimir', icone: 'printer', aoEscolher: () => imprimir(dados) },
              ]
            : []
        }
      />

      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : !dados.total ? (
        <EstadoVazio icone="headset" titulo="Nenhum atendimento no período" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <Kpi rotulo="Senhas" valor={dados.total} descricao={dados.abertos ? `${dados.abertos} em aberto` : undefined} lingueta="primaria" />
            <Kpi rotulo="Atendidos" valor={dados.concluidos} lingueta="sucesso" />
            <Kpi rotulo="Ausentes e cancelados" valor={dados.ausentes} />
            <Kpi rotulo="Espera média" valor={formatarMinutos(dados.esperaMedia)} descricao={`Maior: ${formatarMinutos(dados.esperaMaior)}`} />
            <Kpi rotulo="Atendimento médio" valor={formatarMinutos(dados.duracaoMedia)} />
            <Kpi rotulo="Hora de pico" valor={pico ? `${pico.hora}h` : '—'} descricao={pico ? `${pico.total} senhas` : undefined} />
          </div>
          <Grafico
            tipo="barras"
            titulo="Chegadas por hora"
            dados={dados.porHora.map((h) => ({ rotulo: `${h.hora}h`, total: h.total }))}
            series={[{ chave: 'total', rotulo: 'Senhas', indiceCor: 1 }]}
          />
          <TabelaGrupo titulo="Por setor" coluna="Setor" grupos={dados.porSetor} />
          <TabelaGrupo titulo="Por atendente" coluna="Atendente" grupos={dados.porPessoa} />
        </>
      )}
    </div>
  );
}
