import { useEffect, useState } from 'react';
import {
  Abas,
  Botao,
  CabecalhoPagina,
  Filtros,
  Icone,
  Selecao,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { rotuloOrigemLead, ultimosMeses } from '../servicos/codigosCloser';
import {
  SITUACOES_VENDA,
  servicoVendasApi,
  type ListaVendas,
  type SituacaoVenda,
  type Venda,
} from '../servicos/servicoVendasApi';

const ORDEM: SituacaoVenda[] = ['em_validacao', 'qualificada', 'desqualificada'];
const VAZIA: ListaVendas = {
  vendas: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  totais: { qualificadas: null, emValidacao: null },
  closers: [],
};
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;
const diaHora = (iso: string) => (iso.length >= 16 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : iso);

/** Vendas do Canal Closer: o closer vê as dele; o gestor e o head veem todas. */
export default function TelaCloser() {
  const { irPara } = useNavegacao();
  const podeProdutos = usePermissao('closer:produto:editar');
  const podeVender = usePermissao('closer:venda:registrar');
  const veTodas = useEscopoPermissao('closer:venda:ver') !== 'proprios';
  const meses = ultimosMeses();

  const [mes, definirMes] = useState(meses[0].valor);
  const [situacao, definirSituacao] = useState<SituacaoVenda | ''>('');
  const [closerId, definirCloserId] = useState('');
  const [busca, definirBusca] = useState('');
  const [buscaFeita, definirBuscaFeita] = useState('');
  const [pagina, definirPagina] = useState(1);
  const [lista, definirLista] = useState<ListaVendas>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaFeita(busca), 300);
    return () => window.clearTimeout(t);
  }, [busca]);
  useEffect(() => definirPagina(1), [mes, situacao, closerId, buscaFeita]);

  useEffect(() => {
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    servicoVendasApi
      .listar({ mes, situacao, closerId, busca: buscaFeita, pagina })
      .then((r) => !cancelado && definirLista(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [mes, situacao, closerId, buscaFeita, pagina, recarga]);

  const total = ORDEM.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0);
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todas', contador: total },
    ...ORDEM.map((s) => ({ id: s, rotulo: SITUACOES_VENDA[s].rotulo, contador: lista.contagem[s] ?? 0 })),
  ];
  const veValores = lista.totais.qualificadas !== null;

  const colunas: ColunaTabela<Venda>[] = [
    {
      id: 'assinatura',
      cabecalho: 'Assinatura',
      classeCelula: 'whitespace-nowrap tabular-nums',
      renderizar: (v) => diaHora(v.assinadoEm),
    },
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (v) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-texto">{v.clienteNome}</p>
          <p className="text-xs text-texto-suave">{formatarCpf(v.clienteCpf)}</p>
        </div>
      ),
    },
    { id: 'produto', cabecalho: 'Produto', renderizar: (v) => v.produtoNome },
    ...(veValores
      ? [
          {
            id: 'valor',
            cabecalho: 'Valor',
            alinhamento: 'direita' as const,
            classeCelula: 'whitespace-nowrap tabular-nums',
            renderizar: (v: Venda) => (v.valor === null ? '—' : formatarMoedaSimples(v.valor)),
          },
        ]
      : []),
    ...(veTodas
      ? [
          {
            id: 'closer',
            cabecalho: 'Closer',
            classeCabecalho: 'hidden md:table-cell',
            classeCelula: 'hidden md:table-cell',
            renderizar: (v: Venda) => v.closerNome ?? '—',
          },
        ]
      : []),
    {
      id: 'origem',
      cabecalho: 'Origem',
      classeCabecalho: 'hidden lg:table-cell',
      classeCelula: 'hidden lg:table-cell',
      renderizar: (v) => (
        <span className="inline-flex items-center gap-1">
          {rotuloOrigemLead(v.origemLead)}
          {v.viaIa && <Icone nome="sparkles" tamanho={14} className="text-primaria" aria-label="Via IA" />}
        </span>
      ),
    },
    {
      id: 'situacao',
      cabecalho: 'Situação',
      renderizar: (v) => (
        <div className="space-y-0.5">
          <Selo tom={SITUACOES_VENDA[v.situacao].tom}>{SITUACOES_VENDA[v.situacao].rotulo}</Selo>
          {v.situacao === 'qualificada' && v.servicoSetor && <p className="text-xs text-texto-suave">{v.servicoSetor}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Canal Closer"
        acoes={
          <div className="flex items-center gap-2">
            <Selecao aria-label="Mês" opcoes={meses} valor={mes} aoMudar={definirMes} />
            {podeProdutos && (
              <Botao variante="secundaria" icone="settings" onClick={() => irPara('/closer/produtos')}>
                Produtos
              </Botao>
            )}
            {podeVender && (
              <Botao icone="plus" onClick={() => irPara('/clientes/novo')}>
                Nova venda
              </Botao>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Vendas no mês" valor={String(total)} />
        <Indicador
          rotulo="Qualificadas"
          valor={String(lista.contagem.qualificada ?? 0)}
          detalhe={veValores ? formatarMoedaSimples(lista.totais.qualificadas ?? 0) : undefined}
        />
        <Indicador
          rotulo="Em validação"
          valor={String(lista.contagem.em_validacao ?? 0)}
          detalhe={veValores ? formatarMoedaSimples(lista.totais.emValidacao ?? 0) : undefined}
        />
        <Indicador rotulo="Desqualificadas" valor={String(lista.contagem.desqualificada ?? 0)} />
      </div>

      <Abas itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoVenda | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(closerId || busca)}
        aoLimpar={() => {
          definirCloserId('');
          definirBusca('');
        }}
        selecoes={
          veTodas && lista.closers.length > 0
            ? [
                {
                  id: 'closer',
                  rotulo: 'Todos os closers',
                  valor: closerId,
                  aoMudar: definirCloserId,
                  opcoes: lista.closers.map((c) => ({ valor: c.id, rotulo: c.nome })),
                },
              ]
            : []
        }
      />

      <Tabela
        dados={lista.vendas}
        colunas={colunas}
        obterChave={(v) => v.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => definirRecarga((n) => n + 1)}
        paginacaoExterna={{ pagina: lista.pagina, porPagina: lista.porPagina, total: lista.total, aoMudarPagina: definirPagina }}
        aoClicarLinha={(v) => irPara(`/closer/vendas/${v.id}`)}
        vazioTitulo={total === 0 && !closerId && !busca ? 'Nenhuma venda no mês' : 'Nenhuma venda encontrada'}
        compacta
      />
    </div>
  );
}

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="rounded-lg border border-borda bg-superficie px-4 py-3">
      <p className="text-xs text-texto-suave">{rotulo}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-texto">{valor}</p>
      {detalhe && <p className="text-xs tabular-nums text-texto-suave">{detalhe}</p>}
    </div>
  );
}
