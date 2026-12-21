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
  centroDoLancamento,
  formatarNumeroProcesso,
  limitesDoMes,
  opcoesMeses,
  SEDE,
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
  /** receita: a receber; despesa: a pagar */
  tipo: TipoLancamento;
  configuracao: ConfiguracaoFinanceiro;
  podeEditar: boolean;
}

/** contas a receber ou a pagar: o que está em aberto, atrasado e o que já foi pago */
export function AbaLancamentos({ tipo, configuracao: cfg, podeEditar }: PropriedadesAbaLancamentos) {
  const [busca, definirBusca] = useState('');
  const [situacao, definirSituacao] = useState('em_aberto');
  const [conta, definirConta] = useState('');
  const [categoria, definirCategoria] = useState('');
  const [regiao, definirRegiao] = useState('');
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
          { busca, tipo, situacao, conta, categoria, regiao, ...(mes ? limitesDoMes(mes) : {}), pagina },
          POR_PAGINA,
        ),
      );
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    } finally {
      definirCarregando(false);
    }
  }, [busca, tipo, situacao, conta, categoria, regiao, mes, pagina]);

  useEffect(() => {
    const t = setTimeout(() => void carregar(), busca ? 300 : 0);
    return () => clearTimeout(t);
  }, [carregar, busca]);

  useEffect(() => definirPagina(1), [busca, tipo, situacao, conta, categoria, regiao, mes]);
  const categorias = cfg.categorias.filter((c) => c.tipo === tipo);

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
            {(l.beneficiario || l.processoNumero) && (
              <p className="truncate text-xs text-texto-suave">
                {[l.beneficiario, l.processoNumero && formatarNumeroProcesso(l.processoNumero)].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'categoria',
        cabecalho: 'Categoria',
        renderizar: (l) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-sm text-texto">{l.categoriaRotulo ?? '—'}</p>
            <p className="truncate text-xs text-texto-suave">{centroDoLancamento(l)}</p>
          </div>
        ),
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
        renderizar: (l) => <span className="tabular-nums font-medium text-texto">{formatarMoedaBrl(l.valor)}</span>,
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tipo === 'receita' ? (
          <>
            <Kpi rotulo="A receber" valor={formatarMoedaBrl(resumo?.aReceber ?? 0)} lingueta="sucesso" />
            <Kpi rotulo="Atrasado" valor={formatarMoedaBrl(resumo?.receberAtrasado ?? 0)} lingueta="perigo" />
            <Kpi rotulo="Recebido" valor={formatarMoedaBrl(resumo?.recebido ?? 0)} lingueta="sucesso" />
          </>
        ) : (
          <>
            <Kpi rotulo="A pagar" valor={formatarMoedaBrl(resumo?.aPagar ?? 0)} />
            <Kpi rotulo="Atrasado" valor={formatarMoedaBrl(resumo?.pagarAtrasado ?? 0)} lingueta="perigo" />
            <Kpi rotulo="Pago" valor={formatarMoedaBrl(resumo?.pago ?? 0)} lingueta="primaria" />
          </>
        )}
      </div>

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca={tipo === 'receita' ? 'Descrição, pagador ou processo' : 'Descrição, beneficiário ou processo'}
        temFiltroAtivo={Boolean(busca || situacao !== 'em_aberto' || conta || categoria || regiao || mes)}
        aoLimpar={() => {
          definirBusca('');
          definirSituacao('em_aberto');
          definirConta('');
          definirCategoria('');
          definirRegiao('');
          definirMes('');
        }}
        selecoes={[
          {
            id: 'situacao',
            rotulo: 'Em aberto',
            padrao: 'em_aberto',
            valor: situacao,
            aoMudar: (v) => definirSituacao(v),
            opcoes: [
              { valor: 'em_aberto', rotulo: 'Em aberto' },
              { valor: 'atrasado', rotulo: 'Atrasados' },
              { valor: 'pago', rotulo: tipo === 'receita' ? 'Recebidos' : 'Pagos' },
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
            opcoes: opcoesLista(categorias, 'Todas as categorias'),
          },
          {
            id: 'regiao',
            rotulo: 'Todos os centros de custo',
            padrao: '',
            valor: regiao,
            aoMudar: definirRegiao,
            opcoes: [
              { valor: '', rotulo: 'Todos os centros de custo' },
              { valor: 'sede', rotulo: SEDE },
              ...cfg.regioes.map((x) => ({ valor: x.id, rotulo: x.nome })),
            ],
          },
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
              <Botao icone="plus" onClick={() => definirNovo(tipo)}>
                {tipo === 'receita' ? 'Receita' : 'Despesa'}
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
        tipoNovo={novo ?? tipo}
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
