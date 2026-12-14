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
import { useAcessos, useEscopoPermissao, usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { rotuloOrigemLead, ultimosMeses } from '../servicos/codigosCloser';
import { servicoMetasApi, type PainelMetas } from '../servicos/servicoMetasApi';
import {
  SITUACOES_VENDA,
  servicoVendasApi,
  type ListaVendas,
  type SituacaoVenda,
  type Venda,
} from '../servicos/servicoVendasApi';

const ORDEM: SituacaoVenda[] = ['pendente', 'qualificada', 'desqualificada'];
const VAZIA: ListaVendas = {
  vendas: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  totais: { qualificadas: null, pendentes: null },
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
  const { usuarioAtual } = useAcessos();
  const [metas, definirMetas] = useState<PainelMetas | null>(null);

  useEffect(() => {
    let cancelado = false;
    definirMetas(null);
    servicoMetasApi
      .obter(mes, null)
      .then((r) => !cancelado && definirMetas(r))
      .catch(() => !cancelado && definirMetas(null));
    return () => {
      cancelado = true;
    };
  }, [mes, recarga]);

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
  // a meta de quem está na tela: o closer filtrado, o próprio closer ou a equipe
  const alvoMeta = closerId || (veTodas ? '' : usuarioAtual?.pessoaId ?? '');
  const daMeta = (metas?.closers ?? []).filter((c) => !alvoMeta || c.id === alvoMeta);
  const metaMes = daMeta.reduce((n, c) => n + c.meta, 0);
  const realizadoMes = daMeta.reduce((n, c) => n + c.realizado, 0);
  const percentualMeta = metaMes > 0 ? Math.round((realizadoMes / metaMes) * 100) : null;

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
    {
      id: 'produto',
      cabecalho: 'Produto',
      renderizar: (v) => (
        <div className="min-w-0 space-y-0.5">
          {v.produtos.map((p) => (
            <p key={p.produto} className="truncate">
              {p.produtoNome}
            </p>
          ))}
        </div>
      ),
    },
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
      renderizar: (v) => <Selo tom={SITUACOES_VENDA[v.situacao].tom}>{SITUACOES_VENDA[v.situacao].rotulo}</Selo>,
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
              <Botao variante="secundaria" icone="settings" onClick={() => irPara('/closer/configuracao')}>
                Configuração
              </Botao>
            )}
          </div>
        }
      />

      {/* as quantidades ficam nas abas; aqui só os valores */}
      {(veValores || percentualMeta !== null) && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {veValores && (
            <>
              <Indicador rotulo="Valor qualificado" valor={formatarMoedaSimples(lista.totais.qualificadas ?? 0)} />
              <Indicador rotulo="Valor pendente" valor={formatarMoedaSimples(lista.totais.pendentes ?? 0)} />
            </>
          )}
          {percentualMeta !== null && (
            <button
              type="button"
              onClick={() => irPara('/closer/metas')}
              className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaria"
            >
              <Indicador
                rotulo="Meta do mês"
                valor={`${percentualMeta}%`}
                detalhe={`${realizadoMes.toLocaleString('pt-BR')}/${metaMes.toLocaleString('pt-BR')}`}
                clicavel
              />
            </button>
          )}
        </div>
      )}

      <Abas itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoVenda | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        acoes={
          podeVender && (
            <Botao variante="primaria" icone="plus" onClick={() => irPara('/clientes/novo')}>
              Nova venda
            </Botao>
          )
        }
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
        contagem={false}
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

function Indicador({
  rotulo,
  valor,
  detalhe,
  clicavel,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  clicavel?: boolean;
}) {
  return (
    <div
      className={`h-full rounded-lg border border-borda bg-superficie px-4 py-3 ${clicavel ? 'transition-colors hover:border-primaria/60' : ''}`}
    >
      <p className="text-xs text-texto-suave">{rotulo}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-texto">{valor}</p>
      {detalhe && <p className="text-xs tabular-nums text-texto-suave">{detalhe}</p>}
    </div>
  );
}
