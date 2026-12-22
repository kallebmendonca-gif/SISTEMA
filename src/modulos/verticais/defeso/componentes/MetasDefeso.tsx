import { useEffect, useState } from 'react';
import { EstadoCarregando, EstadoErro, EstadoVazio, GradeKpis, Grafico, Kpi, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela, PontoGrafico, SerieGrafico } from '../../../../design-system';
import { formatarDataBr } from '../../../../design-system/utilitarios/mascaras';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { CicloDefesoConfig } from '../../../../nucleo/tipos';
import { SITUACOES_META } from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { MetaRegiao, PainelMetasDefeso } from '../tipos';

const n = (v: number) => v.toLocaleString('pt-BR');
const pct = (v: number | null) => (v === null ? '—' : `${n(v)}%`);

const SERIES: SerieGrafico[] = [
  { chave: 'realizado', rotulo: 'Validados', indiceCor: 1 },
  { chave: 'necessario', rotulo: 'Necessário até o prazo', indiceCor: 'neutra', tracejada: true },
  { chave: 'ritmo', rotulo: 'No ritmo atual', indiceCor: 4, tracejada: true },
];

const direita = 'text-right tabular-nums';
const COLUNAS: ColunaTabela<MetaRegiao>[] = [
  { id: 'regiao', cabecalho: 'Região', renderizar: (r) => <span className="font-medium text-texto">{r.nome}</span> },
  { id: 'situacao', cabecalho: 'Situação', renderizar: (r) => <Selo tom={SITUACOES_META[r.situacao].tom}>{SITUACOES_META[r.situacao].rotulo}</Selo> },
  { id: 'percentual', cabecalho: 'Alcançado', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => <b>{pct(r.percentual)}</b> },
  { id: 'validados', cabecalho: 'Validados', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => n(r.validados) },
  { id: 'meta', cabecalho: 'Meta', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => (r.meta ? n(r.meta) : '—') },
  { id: 'falta', cabecalho: 'Falta', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => (r.meta ? n(r.falta) : '—') },
  { id: 'validacao', cabecalho: 'Em validação', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => n(r.emValidacao) },
  {
    id: 'necessario',
    cabecalho: 'Necessário/semana',
    classeCabecalho: 'text-right',
    classeCelula: direita,
    renderizar: (r) => (r.meta && r.necessario !== null ? n(r.necessario) : '—'),
  },
  { id: 'media', cabecalho: 'Média/semana', classeCabecalho: 'text-right', classeCelula: direita, renderizar: (r) => n(r.media) },
  {
    id: 'prazo',
    cabecalho: 'Prazo',
    classeCelula: 'whitespace-nowrap tabular-nums',
    renderizar: (r) => (r.prazo ? formatarDataBr(r.prazo) : '—'),
  },
];

/** Metas do ciclo: o total, o caminho até o prazo e uma linha por região (a base vê só as dela). */
export function MetasDefeso({ ciclo }: { ciclo: CicloDefesoConfig }) {
  const [painel, definirPainel] = useState<PainelMetasDefeso | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const recarregar = () => definirRecarga((x) => x + 1);
  const ligadas = Boolean(ciclo.metasAtivas);

  useEffect(() => definirPainel(null), [ciclo.id]);
  useEffect(() => {
    if (!ligadas) return;
    let cancelado = false;
    definirErro(null);
    servicoDefesoApi
      .obterMetas(ciclo.id)
      .then((r) => !cancelado && definirPainel(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'));
    return () => {
      cancelado = true;
    };
  }, [ciclo.id, ligadas, recarga]);
  useMudancaServico(recarregar);

  if (!ligadas) return <EstadoVazio icone="target" titulo="Metas desligadas neste ciclo" />;
  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  if (!painel) return <EstadoCarregando />;

  const { total, caminho } = painel;
  const regioes = painel.regioes.filter((r) => r.meta || r.validados || r.emValidacao);
  const dados: PontoGrafico[] = caminho.map(({ semana, ...v }) => ({ rotulo: formatarDataBr(semana).slice(0, 5), ...v }));

  return (
    <>
      <GradeKpis>
        <Kpi rotulo="Meta" valor={n(total.meta)} />
        <Kpi rotulo="Validados" valor={n(total.validados)} variacao={total.percentual === null ? undefined : pct(total.percentual)} />
        <Kpi rotulo="Em validação" valor={n(total.emValidacao)} />
        <Kpi rotulo="Falta" valor={n(total.falta)} />
      </GradeKpis>

      <Grafico
        tipo="linhas"
        titulo="Caminho até a meta"
        dados={dados}
        series={SERIES.filter((s) => dados.some((d) => s.chave in d))}
        alturaClasse="h-72"
      />

      <Tabela contagem={false} dados={regioes} colunas={COLUNAS} obterChave={(r) => r.id} vazioTitulo="Nenhuma região com meta" compacta />
    </>
  );
}
