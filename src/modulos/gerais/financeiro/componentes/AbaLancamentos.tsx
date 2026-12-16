import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  formatarDataBr,
  formatarMoedaBrl,
  Kpi,
  Selecao,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import {
  limitesDoMes,
  opcoesMeses,
  SITUACOES_LANCAMENTO,
} from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type {
  ConfiguracaoFinanceiro,
  Lancamento,
  RespostaLancamentos,
  TipoLancamento,
} from '../tipos';
import { ModalLancamento } from './ModalLancamento';

const POR_PAGINA = 50;

export interface PropriedadesAbaLancamentos {
  configuracao: ConfiguracaoFinanceiro;
  podeEditar: boolean;
}

/** contas a pagar e a receber: o que está em aberto, atrasado e o que já foi pago */
export function AbaLancamentos({ configuracao: cfg, podeEditar }: PropriedadesAbaLancamentos) {
  const [busca, definirBusca] = useState('');
  const [tipo, definirTipo] = useState('');
  const [situacao, definirSituacao] = useState('em_aberto');
  const [conta, definirConta] = useState('');
  const [categoria, definirCategoria] = useState('');
  const [centro, definirCentro] = useState('');
  const [mes, definirMes] = useState('');
  const [pagina, definirPagina] = useState(1);
  const [dados, definirDados] = useState<RespostaLancamentos | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [aberto, definirAberto] = useState<Lancamento | null>(null);
  const [novo, definirNovo] = useState<TipoLancamento | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      definirDados(
        await servicoFinanceiroApi.listarLancamentos(
          { busca, tipo, situacao, conta, categoria, centro, ...(mes ? limitesDoMes(mes) : {}), pagina },
          POR_PAGINA,
        ),
      );
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [busca, tipo, situacao, conta, categoria, centro, mes, pagina]);

  useEffect(() => {
    const t = setTimeout(() => void carregar(), busca ? 300 : 0);
    return () => clearTimeout(t);
  }, [carregar, busca]);

  useEffect(() => definirPagina(1), [busca, tipo, situacao, conta, categoria, centro, mes]);

  const opcoesLista = (lista: Array<{ id?: string; rotulo: string }>, todos: string) => [
    { valor: '', rotulo: todos },
    ...lista.filter((x) => x.id).map((x) => ({ valor: x.id!, rotulo: x.rotulo })),
    { valor: 'sem', rotulo: 'Sem' },
  ];

  const colunas = useMemo<ColunaTabela<Lancamento>[]>(
    () => [
      {
        id: 'data',
        cabecalho: 'Data',
        renderizar: (l) => (
          <span className="tabular-nums text-texto">{formatarDataBr(l.pagoEm ?? l.vencimento)}</span>
        ),
      },
      {
        id: 'descricao',
        cabecalho: 'Descrição',
        renderizar: (l) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{l.descricao}</p>
            {l.favorecido && <p className="truncate text-xs text-texto-suave">{l.favorecido}</p>}
          </div>
        ),
      },
      {
        id: 'categoria',
        cabecalho: 'Categoria',
        renderizar: (l) => <span className="text-sm text-texto-suave">{l.categoriaRotulo ?? '—'}</span>,
      },
      {
        id: 'conta',
        cabecalho: 'Conta',
        renderizar: (l) => <span className="text-sm text-texto-suave">{l.contaRotulo ?? '—'}</span>,
      },
      {
        id: 'valor',
        cabecalho: 'Valor',
        alinhamento: 'direita',
        renderizar: (l) => (
          <span className={`tabular-nums font-medium ${l.tipo === 'receita' ? 'text-sucesso' : 'text-perigo'}`}>
            {l.tipo === 'receita' ? '+' : '−'} {formatarMoedaBrl(l.valor)}
          </span>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        alinhamento: 'direita',
        renderizar: (l) => (
          <Selo tom={SITUACOES_LANCAMENTO[l.situacao].tom} semIcone>
            {SITUACOES_LANCAMENTO[l.situacao].rotulo}
          </Selo>
        ),
      },
    ],
    [],
  );

  const resumo = dados?.resumo;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo="A receber"
          valor={formatarMoedaBrl(resumo?.aReceber ?? 0)}
          descricao={resumo?.receberAtrasado ? `${formatarMoedaBrl(resumo.receberAtrasado)} atrasado` : undefined}
          lingueta="sucesso"
        />
        <Kpi
          rotulo="A pagar"
          valor={formatarMoedaBrl(resumo?.aPagar ?? 0)}
          descricao={resumo?.pagarAtrasado ? `${formatarMoedaBrl(resumo.pagarAtrasado)} atrasado` : undefined}
          lingueta="perigo"
        />
        <Kpi rotulo="Recebido" valor={formatarMoedaBrl(resumo?.recebido ?? 0)} lingueta="sucesso" />
        <Kpi rotulo="Pago" valor={formatarMoedaBrl(resumo?.pago ?? 0)} lingueta="perigo" />
      </div>

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Descrição ou favorecido"
        temFiltroAtivo={Boolean(busca || tipo || situacao !== 'em_aberto' || conta || categoria || centro || mes)}
        aoLimpar={() => {
          definirBusca('');
          definirTipo('');
          definirSituacao('em_aberto');
          definirConta('');
          definirCategoria('');
          definirCentro('');
          definirMes('');
        }}
        selecoes={[
          {
            id: 'tipo',
            rotulo: 'Receitas e despesas',
            padrao: '',
            valor: tipo,
            aoMudar: definirTipo,
            opcoes: [
              { valor: '', rotulo: 'Receitas e despesas' },
              { valor: 'receita', rotulo: 'Receitas' },
              { valor: 'despesa', rotulo: 'Despesas' },
            ],
          },
          {
            id: 'situacao',
            rotulo: 'Em aberto',
            padrao: 'em_aberto',
            valor: situacao,
            aoMudar: (v) => definirSituacao(v),
            opcoes: [
              { valor: 'em_aberto', rotulo: 'Em aberto' },
              { valor: 'atrasado', rotulo: 'Atrasados' },
              { valor: 'pago', rotulo: 'Pagos' },
              { valor: '', rotulo: 'Todas as situações' },
            ],
          },
          { id: 'conta', rotulo: 'Todas as contas', padrao: '', valor: conta, aoMudar: definirConta, opcoes: opcoesLista(cfg.contas, 'Todas as contas') },
          {
            id: 'categoria',
            rotulo: 'Todas as categorias',
            padrao: '',
            valor: categoria,
            aoMudar: definirCategoria,
            opcoes: opcoesLista(cfg.categorias, 'Todas as categorias'),
          },
          ...(cfg.centros.length
            ? [{ id: 'centro', rotulo: 'Todos os centros', padrao: '', valor: centro, aoMudar: definirCentro, opcoes: opcoesLista(cfg.centros, 'Todos os centros') }]
            : []),
        ]}
        acoes={
          <>
            <Selecao
              aria-label="Mês"
              className="w-44"
              valor={mes}
              aoMudar={definirMes}
              opcoes={[{ valor: '', rotulo: 'Todos os meses' }, ...opcoesMeses()]}
            />
            {podeEditar && (
              <Botao icone="plus" onClick={() => definirNovo('despesa')}>
                Lançamento
              </Botao>
            )}
          </>
        }
      />

      <Tabela
        compacta
        dados={dados?.itens ?? []}
        colunas={colunas}
        obterChave={(l) => l.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={definirAberto}
        paginacaoExterna={{ pagina, porPagina: POR_PAGINA, total: dados?.total ?? 0, aoMudarPagina: definirPagina }}
        vazioTitulo="Nenhum lançamento"
      />

      <ModalLancamento
        aberto={Boolean(aberto || novo)}
        lancamento={aberto}
        tipoNovo={novo ?? 'despesa'}
        configuracao={cfg}
        podeEditar={podeEditar}
        aoFechar={() => {
          definirAberto(null);
          definirNovo(null);
        }}
        aoMudar={() => void carregar()}
      />
    </div>
  );
}
