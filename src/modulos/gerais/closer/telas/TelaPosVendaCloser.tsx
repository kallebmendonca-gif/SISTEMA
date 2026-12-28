import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Abas,
  CabecalhoPagina,
  ClienteFila,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  Filtros,
  mascararCpf,
  ordenarFila,
  PrazoFila,
  Tabela,
  type ColunaTabela,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { prazoPosVenda, proximoPosVenda } from '../servicos/codigosCloser';
import { servicoVendasApi, type QuadroPosVenda, type SituacaoVenda, type Venda } from '../servicos/servicoVendasApi';

const ETAPAS = { pasta: 'Pasta aberta', controladoria: 'Na Controladoria', setor: 'No setor no mês' } as const;
type EtapaPosVenda = keyof typeof ETAPAS;
const ehEtapa = (s: string): s is EtapaPosVenda & SituacaoVenda => s in ETAPAS;

const POR_PAGINA = 50;
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const oQueFalta = (v: Venda) => (v.devolucao ? `${v.devolucao.setor}: ${v.devolucao.motivo}` : v.pendencia);

/** O pós-venda do Canal Closer: a pasta com o Fechador, a validação da Controladoria e o que já está no setor. */
export default function TelaPosVendaCloser() {
  const { irPara } = useNavegacao();
  const [quadro, definirQuadro] = useState<QuadroPosVenda | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [etapa, definirEtapa] = useEstadoGuardado<EtapaPosVenda>('closer.posVenda.etapa', 'pasta');
  const [busca, definirBusca] = useEstadoGuardado('closer.posVenda.busca', '');
  const [closerId, definirCloserId] = useEstadoGuardado('closer.posVenda.closer', '');
  const [pagina, definirPagina] = useEstadoGuardado('closer.posVenda.pagina', 1);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirQuadro(await servicoVendasApi.quadro());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const limpar = () => {
    definirBusca('');
    definirCloserId('');
    definirPagina(1);
  };
  useEtapaPedida((pedida) => {
    if (!ehEtapa(pedida)) return;
    limpar();
    definirEtapa(pedida);
  });
  const guardarRolagem = useRolagemGuardada('closer.posVenda', quadro !== null);

  const vendas = useMemo(() => quadro?.vendas ?? [], [quadro]);
  const prazoDias = quadro?.prazoDias ?? 30;
  const andando = etapa !== 'setor';

  const closers = useMemo(() => {
    const nomes = new Map(vendas.filter((v) => v.closerId).map((v) => [v.closerId!, v.closerNome ?? '—']));
    return [...nomes].map(([valor, rotulo]) => ({ valor, rotulo })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  }, [vendas]);

  const linhas = useMemo(() => {
    const termo = semAcento(busca.trim());
    const digitos = busca.replace(/\D/g, '');
    const daEtapa = vendas.filter(
      (v) =>
        v.situacao === etapa &&
        (!closerId || v.closerId === closerId) &&
        (!termo || semAcento(v.clienteNome).includes(termo) || (digitos.length >= 3 && v.clienteCpf.includes(digitos))),
    );
    return ordenarFila(daEtapa, (v) => ({ nome: v.clienteNome, prazo: v.assinadoEm }));
  }, [vendas, etapa, closerId, busca]);

  const tempo = (v: Venda, curto?: boolean) =>
    andando ? (
      <PrazoFila data={prazoPosVenda(v.assinadoEm, prazoDias)} proximo={proximoPosVenda(prazoDias)} curto={curto} />
    ) : (
      <PrazoFila data={v.assinadoEm.slice(0, 10)} tipo="feito" curto={curto} />
    );
  const comFalta = andando && linhas.some(oQueFalta);

  const colunas: ColunaTabela<Venda>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (v) => (
        <ClienteFila
          nome={v.clienteNome}
          apoio={mascararCpf(v.clienteCpf)}
          noCelular={
            <>
              {tempo(v, true)}
              <span className="text-texto-suave">{v.produtos.map((p) => p.produtoNome).join(' · ')}</span>
              {andando && oQueFalta(v) && <span className="line-clamp-2 basis-full">{oQueFalta(v)}</span>}
            </>
          }
        />
      ),
    },
    {
      id: 'produto',
      cabecalho: 'Produto',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) => v.produtos.map((p) => <p key={p.produto}>{p.produtoNome}</p>),
    },
    {
      id: 'prazo',
      cabecalho: andando ? 'Prazo' : 'Assinatura',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) => tempo(v),
    },
    ...(comFalta
      ? [
          {
            id: 'falta',
            cabecalho: 'O que falta',
            classeCabecalho: COLUNA_FILA,
            classeCelula: COLUNA_FILA,
            renderizar: (v: Venda) =>
              oQueFalta(v) ? <p className="line-clamp-2 max-w-xs">{oQueFalta(v)}</p> : <span className="text-texto-suave">—</span>,
          },
        ]
      : []),
    ...(closers.length > 1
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
    ...(!andando && linhas.some((v) => v.valor !== null)
      ? [
          {
            id: 'valor',
            cabecalho: 'Valor',
            alinhamento: 'direita' as const,
            classeCabecalho: COLUNA_FILA,
            classeCelula: `${COLUNA_FILA} whitespace-nowrap tabular-nums font-medium`,
            renderizar: (v: Venda) => (v.valor === null ? '—' : formatarMoedaSimples(v.valor)),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Pós-venda" trilha={['Início', 'Canal Closer', 'Pós-venda']} />
      <Abas
        variante="etapas"
        itens={(Object.keys(ETAPAS) as EtapaPosVenda[]).map((id) => ({
          id,
          rotulo: ETAPAS[id],
          contador: quadro ? vendas.filter((v) => v.situacao === id).length : undefined,
        }))}
        ativa={etapa}
        aoSelecionar={(id) => {
          definirEtapa(id as EtapaPosVenda);
          definirPagina(1);
        }}
      />
      <Filtros
        busca={busca}
        aoMudarBusca={(v) => {
          definirBusca(v);
          definirPagina(1);
        }}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(busca || closerId)}
        aoLimpar={limpar}
        selecoes={
          closers.length > 1
            ? [
                {
                  id: 'closer',
                  rotulo: 'Todos os closers',
                  valor: closerId,
                  aoMudar: (v) => {
                    definirCloserId(v);
                    definirPagina(1);
                  },
                  opcoes: closers,
                },
              ]
            : []
        }
      />
      <Tabela
        contagem={false}
        dados={linhas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
        colunas={colunas}
        obterChave={(v) => v.id}
        carregando={!quadro && !erro}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        paginacaoExterna={{ pagina, porPagina: POR_PAGINA, total: linhas.length, aoMudarPagina: definirPagina }}
        aoClicarLinha={(v) => {
          guardarRolagem();
          irPara(`/closer/vendas/${v.id}`);
        }}
        vazioTitulo="Nenhuma venda"
      />
    </div>
  );
}
