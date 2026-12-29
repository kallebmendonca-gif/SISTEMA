import { useEffect, useRef, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  ClienteFila,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  Dinheiro,
  Filtros,
  Icone,
  mascararCpf,
  Selecao,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useAcessos, useEscopoPermissao, usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { TrilhaVenda } from '../componentes/TrilhaVenda';
import { rotuloOrigemLead, ultimosMeses } from '../servicos/codigosCloser';
import { servicoMetasApi, type PainelMetas } from '../servicos/servicoMetasApi';
import {
  SITUACOES_VENDA,
  servicoVendasApi,
  type ListaVendas,
  type SituacaoVenda,
  type Venda,
} from '../servicos/servicoVendasApi';

const ORDEM: SituacaoVenda[] = ['pasta', 'controladoria', 'setor', 'desqualificada'];
const VAZIA: ListaVendas = {
  vendas: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  totais: { setor: null, posVenda: null },
  closers: [],
};
const diaHora = (iso: string) => (iso.length >= 16 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : iso);

/** cada produto com o ponto do caminho em que está */
function ProdutosDaVenda({ venda }: { venda: Venda }) {
  return (
    <ul className="closer-produtos">
      {venda.produtos.map((p) => (
        <li key={p.id}>
          <TrilhaVenda produto={p} saiu={venda.situacao === 'desqualificada'} />
          <span>{p.nome}</span>
        </li>
      ))}
    </ul>
  );
}

/** Vendas do Canal Closer: o closer vê as dele; o gestor e o head veem todas. */
export default function TelaCloser() {
  const { irPara } = useNavegacao();
  const podeVender = usePermissao('closer:venda:registrar');
  const veTodas = useEscopoPermissao('closer:venda:ver') !== 'proprios';
  const meses = ultimosMeses();
  const periodos = [{ valor: '', rotulo: 'Todos' }, ...meses];

  const [mes, definirMes] = useEstadoGuardado('closer.vendas.mes', meses[0].valor);
  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoVenda | ''>('closer.vendas.situacao', '');
  const [closerId, definirCloserId] = useEstadoGuardado('closer.vendas.closer', '');
  const [busca, definirBusca] = useEstadoGuardado('closer.vendas.busca', '');
  const [buscaFeita, definirBuscaFeita] = useState(busca);
  const [pagina, definirPagina] = useEstadoGuardado('closer.vendas.pagina', 1);
  const [lista, definirLista] = useState<ListaVendas>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);
  const { usuarioAtual } = useAcessos();
  const [metas, definirMetas] = useState<PainelMetas | null>(null);

  useEffect(() => {
    let cancelado = false;
    definirMetas(null);
    // a meta é do mês: em "Todos" não há meta
    if (!mes) return;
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
  // trocar o recorte volta para a primeira página; voltar da venda, não
  const recorte = [mes, situacao, closerId, buscaFeita].join('|');
  const recorteAnterior = useRef(recorte);
  useEffect(() => {
    if (recorte === recorteAnterior.current) return;
    recorteAnterior.current = recorte;
    definirPagina(1);
  }, [recorte, definirPagina]);
  const guardarRolagem = useRolagemGuardada('closer.vendas', !carregando);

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
  const veValores = lista.totais.setor !== null;
  // a meta de quem está na tela: o closer filtrado, o próprio closer ou a equipe
  const alvoMeta = closerId || (veTodas ? '' : usuarioAtual?.pessoaId ?? '');
  const daMeta = (metas?.closers ?? []).filter((c) => !alvoMeta || c.id === alvoMeta);
  const metaMes = daMeta.reduce((n, c) => n + c.meta, 0);
  const realizadoMes = daMeta.reduce((n, c) => n + c.realizado, 0);
  const percentualMeta = metaMes > 0 ? Math.round((realizadoMes / metaMes) * 100) : null;

  const colunas: ColunaTabela<Venda>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (v) => <ClienteFila nome={v.clienteNome} apoio={mascararCpf(v.clienteCpf)} noCelular={<ProdutosDaVenda venda={v} />} />,
    },
    {
      id: 'produto',
      cabecalho: 'Produtos',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) => <ProdutosDaVenda venda={v} />,
    },
    {
      id: 'assinatura',
      cabecalho: 'Assinatura',
      classeCabecalho: COLUNA_FILA,
      classeCelula: `${COLUNA_FILA} whitespace-nowrap tabular-nums`,
      renderizar: (v) => diaHora(v.assinadoEm),
    },
    ...(veTodas
      ? [
          {
            id: 'closer',
            cabecalho: 'Closer',
            classeCabecalho: 'hidden lg:table-cell',
            classeCelula: 'hidden lg:table-cell',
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
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Canal Closer"
        seletores={<Selecao aria-label="Mês" opcoes={periodos} valor={mes} aoMudar={definirMes} />}
      />

      <section className="closer-topo" aria-label="Vendas por situação">
        {(veValores || percentualMeta !== null) && (
          <dl>
            {veValores && (
              <>
                <div>
                  <dt>No setor</dt>
                  <dd>
                    <Dinheiro valor={lista.totais.setor} tamanho="lg" />
                  </dd>
                </div>
                <div>
                  <dt>No pós-venda</dt>
                  <dd>
                    <Dinheiro valor={lista.totais.posVenda} tamanho="lg" />
                  </dd>
                </div>
              </>
            )}
            {percentualMeta !== null && (
              <div>
                <dt>Meta do mês</dt>
                <dd>
                  <button type="button" onClick={() => irPara('/closer/metas')}>
                    <span className="nova-dinheiro t-lg">{percentualMeta}%</span>
                    <small>
                      {realizadoMes.toLocaleString('pt-BR')} de {metaMes.toLocaleString('pt-BR')}
                    </small>
                  </button>
                </dd>
              </div>
            )}
          </dl>
        )}
        <div className="blocos" role="group" aria-label="Situação">
          {(['', ...ORDEM] as const).map((s) => (
            <button key={s} type="button" aria-pressed={s === situacao} onClick={() => definirSituacao(s)}>
              <b>{(s ? (lista.contagem[s] ?? 0) : total).toLocaleString('pt-BR')}</b>
              {s ? SITUACOES_VENDA[s].rotulo : 'Todas'}
            </button>
          ))}
        </div>
      </section>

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
        aoClicarLinha={(v) => {
          guardarRolagem();
          irPara(`/closer/vendas/${v.id}`);
        }}
        vazioTitulo={total === 0 && !closerId && !busca ? 'Nenhuma venda no mês' : 'Nenhuma venda encontrada'}
      />
    </div>
  );
}

