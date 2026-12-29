import { useCallback, useEffect, useState } from 'react';
import { BarrasFinas, Campo, Chaves, EstadoCarregando, EstadoErro, EstadoVazio, Filtros, formatarDataBr, Painel, Selecao, Tabela } from '../../../../design-system';
import { baixarArquivoTexto, imprimirTabelaHtml } from '../../../../nucleo/servicos/exportarTabela';
import { CabecalhoAtendimento } from '../componentes/CabecalhoAtendimento';
import { SeletorBase } from '../componentes/SeletorBase';
import {
  csvRelatorio,
  formatarMinutos,
  hojeIso,
  intervaloDoPeriodo,
  PERIODOS,
  type PeriodoRelatorio,
} from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { BaseAtendimento, GrupoRelatorio, RelatorioAtendimento } from '../tipos';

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

const NOMES_GRUPO = { base: 'Base', setor: 'Setor', atendente: 'Atendente' } as const;
type Agrupar = keyof typeof NOMES_GRUPO;

export default function TelaRelatorio() {
  const hoje = hojeIso();
  const [periodo, definirPeriodo] = useState<PeriodoRelatorio>('hoje');
  const [outro, definirOutro] = useState({ de: hoje, ate: hoje });
  const [base, definirBase] = useState('');
  const [bases, definirBases] = useState<BaseAtendimento[]>([]);
  const [escolha, definirAgrupar] = useState<Agrupar>('base');
  const [dados, definirDados] = useState<RelatorioAtendimento | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const { de, ate } = periodo === 'outro' ? outro : intervaloDoPeriodo(periodo, hoje);

  const carregar = useCallback(async () => {
    if (!de || !ate) return;
    definirErro(null);
    definirDados(null);
    try {
      const r = await servicoAtendimentoApi.obterRelatorio(de, ate, base);
      definirDados(r);
      definirBases(r.bases);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [de, ate, base]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  function imprimir(r: RelatorioAtendimento) {
    const linhas = (grupo: string, l: GrupoRelatorio[]) => l.map((g) => [grupo, g.rotulo, ...COLUNAS_GRUPO.map(([k]) => celula(g, k))]);
    imprimirTabelaHtml(
      `Atendimento · ${formatarDataBr(r.de)}${r.ate === r.de ? '' : ` a ${formatarDataBr(r.ate)}`} · ${r.total} senhas · espera média ${formatarMinutos(r.esperaMedia)}`,
      ['', 'Nome', ...COLUNAS_GRUPO.map(([, c]) => c)],
      [...((r.porBase?.length ?? 0) > 1 ? linhas('Base', r.porBase) : []), ...linhas('Setor', r.porSetor), ...linhas('Atendente', r.porPessoa)],
    );
  }

  const medidas = (r: RelatorioAtendimento): Array<[string, string | number, string?]> => [
    ['Senhas', r.total, r.abertos ? `${r.abertos} em aberto` : undefined],
    ['Atendidos', r.concluidos],
    ['Ausentes e cancelados', r.ausentes],
    ['Espera média', formatarMinutos(r.esperaMedia), r.esperaMaior === null ? undefined : `maior ${formatarMinutos(r.esperaMaior)}`],
    ['Atendimento médio', formatarMinutos(r.duracaoMedia)],
  ];
  const opcoes: Agrupar[] = (dados?.porBase?.length ?? 0) > 1 ? ['base', 'setor', 'atendente'] : ['setor', 'atendente'];
  const agrupar = opcoes.includes(escolha) ? escolha : opcoes[0];
  // o expediente inteiro aparece, mesmo com poucas senhas
  const comSenha = dados?.porHora.map((h) => h.hora) ?? [];
  const inicio = Math.min(7, ...comSenha);
  const horas = Array.from({ length: Math.max(18, ...comSenha) - inicio + 1 }, (_, i) => inicio + i);
  const pico = dados?.porHora.reduce<{ hora: number; total: number } | null>((m, h) => (!m || h.total > m.total ? h : m), null);
  return (
    <div className="space-y-5">
      <CabecalhoAtendimento titulo="Relatório" seletores={<SeletorBase bases={bases} valor={base} aoMudar={definirBase} comTodas />} />
      <Filtros
        recorte={
          <>
            <Selecao
              aria-label="Período"
              className="w-44"
              valor={periodo}
              aoMudar={(v) => definirPeriodo(v as PeriodoRelatorio)}
              opcoes={(['hoje', '7', '30', 'mes', 'outro'] as const).map((valor) => ({ valor, rotulo: PERIODOS[valor] }))}
            />
            {periodo === 'outro' && (
              <>
                <Campo aria-label="De" tipo="data" className="w-40" valor={outro.de} aoMudar={(v) => definirOutro((o) => ({ ...o, de: v }))} />
                <Campo aria-label="Até" tipo="data" className="w-40" valor={outro.ate} aoMudar={(v) => definirOutro((o) => ({ ...o, ate: v }))} />
              </>
            )}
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
          <dl className="nova-medidas">
            {medidas(dados).map(([rotulo, valor, apoio]) => (
              <div key={rotulo}>
                <dd>{valor}</dd>
                <dt>
                  {rotulo}
                  {apoio && <small> · {apoio}</small>}
                </dt>
              </div>
            ))}
          </dl>
          <div className="nova-relatorio">
            <Painel heroi titulo="Chegadas por hora">
              <BarrasFinas
                dados={horas.map((hora) => ({ rotulo: `${hora}h`, feito: dados.porHora.find((h) => h.hora === hora)?.total ?? 0 }))}
                nomes={{ feito: 'Senhas' }}
                marcada={pico ? horas.indexOf(pico.hora) : undefined}
                rotuloMarcada={pico ? `Pico às ${pico.hora}h` : undefined}
              />
            </Painel>
            <Painel
              titulo="Comparar por"
              acoes={<Chaves rotulo="Comparar por" valor={agrupar} aoMudar={definirAgrupar} opcoes={opcoes.map((id) => ({ id, rotulo: NOMES_GRUPO[id] }))} />}
            >
              <div className="nova-rola comparacao">
                <Tabela
                  dados={{ base: dados.porBase, setor: dados.porSetor, atendente: dados.porPessoa }[agrupar]}
                  obterChave={(g) => g.id}
                  itensPorPagina={50}
                  contagem={false}
                  vazioTitulo="Nenhum atendimento"
                  colunas={[
                    { id: 'rotulo', cabecalho: NOMES_GRUPO[agrupar], renderizar: (g) => <span className="font-medium">{g.rotulo}</span> },
                    ...COLUNAS_GRUPO.map(([k, cabecalho]) => ({
                      id: k,
                      cabecalho,
                      alinhamento: 'direita' as const,
                      ordenavel: true,
                      valorOrdenacao: (g: GrupoRelatorio) => Number(g[k] ?? -1),
                      renderizar: (g: GrupoRelatorio) => <span className="tabular-nums">{celula(g, k)}</span>,
                    })),
                  ]}
                />
              </div>
            </Painel>
          </div>
        </>
      )}
    </div>
  );
}
