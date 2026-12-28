import { useEffect, useMemo } from 'react';
import {
  Abas,
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  CabecalhoPagina,
  ClienteFila,
  Filtros,
  Mensagem,
  PrazoFila,
  Selo,
  Tabela,
  diaLocal,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useServicoAberto } from '../../../../nucleo/servico';
import {
  ORDEM_SITUACOES_PREV,
  SITUACOES_PREV,
  useListaPrev,
  type BeneficioPrev,
  type SituacaoPrev,
} from '../servicos/servicoPrevidenciarioApi';

const POR_PAGINA = 50;

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

export default function TelaPrevidenciario() {
  const { config } = useConfiguracao();
  const { abrirNaFicha } = useServicoAberto();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('previdenciario:beneficio:ver');

  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoPrev | ''>('previdenciario.situacao', '');
  const [beneficio, definirBeneficio] = useEstadoGuardado('previdenciario.beneficio', '');
  const [categoria, definirCategoria] = useEstadoGuardado('previdenciario.categoria', '');
  const [regiaoId, definirRegiaoId] = useEstadoGuardado('previdenciario.regiaoId', '');
  const [vencidos, definirVencidos] = useEstadoGuardado('previdenciario.vencidos', false);
  const [busca, definirBusca] = useEstadoGuardado('previdenciario.busca', '');
  const [pagina, definirPagina] = useEstadoGuardado('previdenciario.pagina', 1);

  const limparFiltros = () => {
    definirBeneficio('');
    definirCategoria('');
    definirRegiaoId('');
    definirVencidos(false);
    definirBusca('');
  };
  useEtapaPedida((pedida) => {
    limparFiltros();
    definirSituacao(pedida as SituacaoPrev | '');
  });

  // trocar etapa ou filtro volta para a primeira página
  const recorte = [situacao, beneficio, categoria, regiaoId, vencidos, busca].join('|');
  const [recorteDaPagina, definirRecorteDaPagina] = useEstadoGuardado('previdenciario.recorte', recorte);
  useEffect(() => {
    if (recorte === recorteDaPagina) return;
    definirRecorteDaPagina(recorte);
    definirPagina(1);
  }, [recorte, recorteDaPagina, definirRecorteDaPagina, definirPagina]);

  const lista = useListaPrev({ situacao, beneficio, categoria, regiaoId, vencidos, busca });
  const guardarRolagem = useRolagemGuardada('previdenciario', !lista.carregando);

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );
  const rotuloBeneficio = useMemo(
    () => Object.fromEntries(config.previdenciario.beneficios.map((b) => [b.id, b.rotulo])),
    [config.previdenciario.beneficios],
  );
  const rotuloCategoria = useMemo(
    () => Object.fromEntries(config.previdenciario.categorias.map((c) => [c.id, c.rotulo])),
    [config.previdenciario.categorias],
  );

  const total = ORDEM_SITUACOES_PREV.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0);
  // na primeira carga ainda não há número: nada de zero falso
  const semNumero = lista.carregando && total === 0;
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todos', contador: semNumero ? undefined : total },
    ...ORDEM_SITUACOES_PREV.map((s) => ({
      id: s,
      rotulo: SITUACOES_PREV[s].rotulo,
      contador: semNumero ? undefined : (lista.contagem[s] ?? 0),
      alerta: s === 'em_preparacao' && lista.avisos.vencidos > 0,
    })),
  ];

  const colunas = useMemo<ColunaTabela<BeneficioPrev>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        classeCelula: COLUNA_CLIENTE_FILA,
        renderizar: (b) => (
          <ClienteFila
            nome={b.nome}
            apoio={`${formatarCpf(b.cpf)} · ${b.localidadeNome}`}
            noCelular={
              <>
                {!situacao && <Selo tom={SITUACOES_PREV[b.situacao].tom}>{SITUACOES_PREV[b.situacao].rotulo}</Selo>}
                <Prazo b={b} curto />
              </>
            }
          />
        ),
      },
      {
        id: 'beneficio',
        cabecalho: 'Benefício',
        classeCabecalho: COLUNA_FILA,
        classeCelula: COLUNA_FILA,
        renderizar: (b) => (
          <div className="space-y-0.5 text-sm">
            <p className="text-texto">{rotuloBeneficio[b.beneficio] ?? b.titulo}</p>
            <p className="text-xs text-texto-suave">{rotuloCategoria[b.categoria] ?? b.categoria}</p>
          </div>
        ),
      },
      // com uma etapa escolhida, todas as linhas diriam o mesmo
      ...(situacao
        ? []
        : [
            {
              id: 'etapa',
              cabecalho: 'Etapa',
              classeCabecalho: COLUNA_FILA,
              classeCelula: COLUNA_FILA,
              renderizar: (b: BeneficioPrev) => <Selo tom={SITUACOES_PREV[b.situacao].tom}>{SITUACOES_PREV[b.situacao].rotulo}</Selo>,
            },
          ]),
      { id: 'prazo', cabecalho: 'Prazo', classeCabecalho: COLUNA_FILA, classeCelula: COLUNA_FILA, renderizar: (b) => <Prazo b={b} /> },
      {
        id: 'falta',
        cabecalho: 'O que falta',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell w-1/4',
        renderizar: (b) => <OQueFalta b={b} />,
      },
    ],
    [rotuloBeneficio, rotuloCategoria, situacao],
  );

  const temFiltro = Boolean(beneficio || categoria || regiaoId || vencidos || busca);
  const { avisos } = lista;

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo={config.escritorio.rotulos.previdenciario ?? 'Previdenciário'} />

      {avisos.vencidos > 0 && (
        <Aviso tom="perigo" ativo={vencidos} aoAlternar={() => definirVencidos(!vencidos)}>
          {avisos.vencidos} {avisos.vencidos === 1 ? 'requerimento fora do prazo' : 'requerimentos fora do prazo'}
        </Aviso>
      )}

      <Abas variante="etapas" itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoPrev | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou protocolo"
        temFiltroAtivo={temFiltro}
        aoLimpar={limparFiltros}
        selecoes={[
          {
            id: 'beneficio',
            rotulo: 'Todos os benefícios',
            valor: beneficio,
            aoMudar: definirBeneficio,
            opcoes: config.previdenciario.beneficios.map((b) => ({ valor: b.id, rotulo: b.rotulo })),
          },
          {
            id: 'categoria',
            rotulo: 'Todas as categorias',
            valor: categoria,
            aoMudar: definirCategoria,
            opcoes: config.previdenciario.categorias.map((c) => ({ valor: c.id, rotulo: c.rotulo })),
          },
          ...(regioes.length > 1
            ? [
                {
                  id: 'regiao',
                  rotulo: `Todas as ${(config.escritorio.rotulos.unidades ?? 'regiões').toLowerCase()}`,
                  valor: regiaoId,
                  aoMudar: definirRegiaoId,
                  opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []),
        ]}
      />

      <Tabela
        contagem={false}
        dados={lista.servicos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
        colunas={colunas}
        obterChave={(b) => b.id}
        carregando={lista.carregando}
        erro={lista.erro}
        aoTentarNovamente={lista.recarregar}
        paginacaoExterna={{ pagina, porPagina: POR_PAGINA, total: lista.servicos.length, aoMudarPagina: definirPagina }}
        aoClicarLinha={(b) => {
          guardarRolagem();
          abrirNaFicha('previdenciario', b.id, b.clienteId, config.escritorio.rotulos.previdenciario ?? 'Previdenciário');
        }}
        vazioTitulo={total === 0 && !temFiltro ? 'Nenhum benefício em andamento' : 'Nenhum benefício encontrado'}
      />
    </div>
  );
}

function Prazo({ b, curto }: { b: BeneficioPrev; curto?: boolean }) {
  if (b.situacao === 'em_preparacao') return <PrazoFila data={diaLocal(b.prazoRequerimento)} proximo={7} curto={curto} />;
  if (b.situacao === 'concedido') return <PrazoFila data={b.concedidoEm} tipo="feito" curto={curto} />;
  if (b.situacao === 'indeferido') return <PrazoFila data={b.requerimentoEm} tipo="feito" curto={curto} />;
  return <PrazoFila data={b.requerimentoEm} tipo="espera" curto={curto} />;
}

function OQueFalta({ b }: { b: BeneficioPrev }) {
  const texto =
    b.situacao === 'exigencia' || b.situacao === 'pendente_cliente' ? b.exigencia : b.situacao === 'indeferido' ? b.motivo : b.situacao === 'em_preparacao' ? 'Requerer' : null;
  return texto ? <p className="line-clamp-2 text-texto">{texto}</p> : <span className="text-texto-suave">—</span>;
}

function Aviso({
  tom,
  ativo,
  aoAlternar,
  children,
}: {
  tom: 'alerta' | 'perigo';
  ativo: boolean;
  aoAlternar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Mensagem
      tom={tom}
      role="status"
      acao={
        <Botao variante="secundaria" tamanho="sm" onClick={aoAlternar}>
          {ativo ? 'Mostrar todos' : 'Ver'}
        </Botao>
      }
    >
      {children}
    </Mensagem>
  );
}
