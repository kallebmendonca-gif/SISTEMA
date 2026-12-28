import { useCallback, useEffect, useState } from 'react';
import { COLUNA_CLIENTE_FILA, COLUNA_FILA, Filtros, formatarDataBr, formatarMoedaBrl, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro, Lancamento, RespostaLancamentos } from '../tipos';
import { ModalLancamento } from './ModalLancamento';

const POR_PAGINA = 50;
const COLUNAS: ColunaTabela<Lancamento>[] = [
  { id: 'data', cabecalho: 'Data', classeCabecalho: COLUNA_FILA, classeCelula: COLUNA_FILA, renderizar: (l) => <span className="tabular-nums">{formatarDataBr(l.pagoEm ?? l.vencimento)}</span> },
  {
    id: 'descricao',
    cabecalho: 'Descrição',
    classeCelula: COLUNA_CLIENTE_FILA,
    renderizar: (l) => (
      <div className="min-w-0 space-y-0.5">
        <p className="truncate font-medium text-texto">{l.descricao}</p>
        {l.beneficiario && <p className="truncate text-xs text-texto-suave">{l.beneficiario}</p>}
        <p className="text-xs tabular-nums text-texto-suave md:hidden">{formatarDataBr(l.pagoEm ?? l.vencimento)}</p>
      </div>
    ),
  },
  { id: 'categoria', cabecalho: 'Tipo', classeCabecalho: COLUNA_FILA, classeCelula: COLUNA_FILA, renderizar: (l) => <span className="text-texto-suave">{l.categoriaRotulo ?? '—'}</span> },
  {
    id: 'valor',
    cabecalho: 'Valor',
    alinhamento: 'direita',
    // a saída com o sinal: aqui entradas e saídas estão juntas
    renderizar: (l) => <span className="tabular-nums font-medium text-texto">{formatarMoedaBrl(l.tipo === 'despesa' ? -l.valor : l.valor)}</span>,
  },
];

/** o que foi pago ou recebido sem dizer em que conta: abrir e escolher a conta resolve */
export function SemConta({ configuracao, podeEditar, aoMudar }: { configuracao: ConfiguracaoFinanceiro; podeEditar: boolean; aoMudar: () => void }) {
  const [busca, definirBusca] = useState('');
  const [pagina, definirPagina] = useState(1);
  const [dados, definirDados] = useState<RespostaLancamentos | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [aberto, definirAberto] = useState<Lancamento | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirDados(await servicoFinanceiroApi.listarLancamentos({ conta: 'sem', situacao: 'pago', busca, pagina }, POR_PAGINA));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [busca, pagina]);
  useEffect(() => {
    const t = setTimeout(() => void carregar(), busca ? 300 : 0);
    return () => clearTimeout(t);
  }, [carregar, busca]);

  return (
    <div className="space-y-4">
      <Filtros
        busca={busca}
        aoMudarBusca={(v) => {
          definirBusca(v);
          definirPagina(1);
        }}
        placeholderBusca="Descrição, pagador ou beneficiário"
      />
      <Tabela
        contagem={false}
        compacta
        dados={dados?.itens ?? []}
        colunas={COLUNAS}
        obterChave={(l) => l.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={definirAberto}
        paginacaoExterna={{ pagina, porPagina: POR_PAGINA, total: dados?.total ?? 0, aoMudarPagina: definirPagina }}
        vazioTitulo="Tudo com conta"
      />
      <ModalLancamento
        aberto={Boolean(aberto)}
        lancamento={aberto}
        tipoNovo={aberto?.tipo ?? 'receita'}
        configuracao={configuracao}
        podeEditar={podeEditar}
        aoFechar={() => definirAberto(null)}
        aoMudar={() => {
          void carregar();
          aoMudar();
        }}
      />
    </div>
  );
}
