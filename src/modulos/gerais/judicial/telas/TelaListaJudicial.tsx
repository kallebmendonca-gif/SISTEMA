import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaTexto,
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  CabecalhoPagina,
  ClienteFila,
  Dica,
  EstadoCarregando,
  EstadoErro,
  Filtros,
  Modal,
  NumerosRecorte,
  PrazoFila,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type {
  ColunaTabela,
  FiltroSelecao,
  OpcaoTransferencia,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { baixarArquivoTexto, imprimirTabelaHtml } from '../../../../nucleo/servicos/exportarTabela';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  formatarCpfBr,
  formatarMoedaBr,
  gerarCsvJudicial,
  hojeIsoLocal,
  ORIGENS_JUDICIAL,
  SITUACOES_EXITO,
  TIPOS_NOTIFICACAO,
  TIPOS_PRAZO,
} from '../servicos/codigosJudicial';
import { DialogoEncaminhar } from '../../closer/componentes/DialogoEncaminhar';
import { servicoVendasApi, type ItemDoServico } from '../../closer/servicos/servicoVendasApi';
import { MudancasJudicial } from '../componentes/MudancasJudicial';
import { tituloSemTipo } from '../servicos/mudancasJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  AbaJudicial,
  ConfiguracaoJudicial,
  ContagemAbasJudicial,
  FiltroPrazoJudicial,
  ItemListaJudicial,
  NotificacaoUrgente,
  OpcaoAdvogado,
} from '../tipos';

/** as abas da API e, à parte, os processos com movimentação por ler */
type EtapaJudicial = AbaJudicial | 'nao_lidas';
const POR_PAGINA = 50;

export default function TelaListaJudicial() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const { config: escritorio } = useConfiguracao();

  const podeCriar = usePermissao('judicial:processo:criar');
  const podeGerenciar = usePermissao('judicial:prazo:gerenciar');

  const [etapa, definirEtapa] = useEstadoGuardado<EtapaJudicial>('judicial.etapa', 'nao_lidas');
  const naoLidas = etapa === 'nao_lidas';
  const aba: AbaJudicial = naoLidas ? 'andamento' : etapa;
  const [busca, definirBusca] = useEstadoGuardado('judicial.busca', '');
  const [fase, definirFase] = useEstadoGuardado('judicial.fase', '');
  const [origem, definirOrigem] = useEstadoGuardado('judicial.origem', '');
  const [regiao, definirRegiao] = useEstadoGuardado('judicial.regiao', '');
  const [advogado, definirAdvogado] = useEstadoGuardado('judicial.advogado', '');
  const [prazo, definirPrazo] = useEstadoGuardado<FiltroPrazoJudicial>('judicial.prazo', '');
  const [pagina, definirPagina] = useEstadoGuardado('judicial.pagina', 1);

  const [itens, definirItens] = useState<ItemListaJudicial[]>([]);
  /** de que recorte são os itens na tela */
  const [etapaDosItens, definirEtapaDosItens] = useState<EtapaJudicial | null>(null);
  const [contagem, definirContagem] = useState<ContagemAbasJudicial | null>(null);
  const [novas, definirNovas] = useState<NotificacaoUrgente[] | null>(null);
  const [falhouNovas, definirFalhouNovas] = useState(false);
  const [tentativa, definirTentativa] = useState(0);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recebendoId, definirRecebendoId] = useState<string | null>(null);
  const [encaminhando, definirEncaminhando] = useState<ItemDoServico | null>(null);
  const [devolvendo, definirDevolvendo] = useState<ItemListaJudicial | null>(null);
  const [motivoDevolucao, definirMotivoDevolucao] = useState('');
  const [erroDevolucao, definirErroDevolucao] = useState('');
  const [enviandoDevolucao, definirEnviandoDevolucao] = useState(false);

  const [config, definirConfig] = useState<ConfiguracaoJudicial | null>(null);
  const [advogados, definirAdvogados] = useState<OpcaoAdvogado[]>([]);

  useEffect(() => {
    void Promise.all([
      servicoJudicialApi.obterConfiguracao(),
      servicoJudicialApi.listarAdvogados(),
    ]).then(([c, a]) => {
      definirConfig(c);
      definirAdvogados(a);
    });
  }, []);

  const limparFiltros = () => {
    definirBusca('');
    definirFase('');
    definirOrigem('');
    definirRegiao('');
    definirAdvogado('');
    definirPrazo('');
  };
  useEtapaPedida((pedida) => {
    limparFiltros();
    definirEtapa(pedida as EtapaJudicial);
  });

  // trocar etapa ou filtro volta para a primeira página
  const recorte = [etapa, busca, fase, origem, regiao, advogado, prazo].join('|');
  const [recorteDaPagina, definirRecorteDaPagina] = useEstadoGuardado('judicial.recorte', recorte);
  useEffect(() => {
    if (recorte === recorteDaPagina) return;
    definirRecorteDaPagina(recorte);
    definirPagina(1);
  }, [recorte, recorteDaPagina, definirRecorteDaPagina, definirPagina]);

  // a última movimentação por ler de cada processo
  useEffect(() => {
    servicoJudicialApi
      .listarUrgencias(1)
      .then((r) => definirNovas(r.notificacoes))
      .catch(() => definirFalhouNovas(true));
  }, [tentativa]);
  const novaDoProcesso = useMemo(() => new Map((novas ?? []).map((n) => [n.processoId, n])), [novas]);

  // a busca espera a pessoa parar de digitar; só a resposta mais nova vale
  const pedido = useRef(0);
  const carregar = useCallback(async () => {
    const este = ++pedido.current;
    definirCarregando(true);
    definirErro(null);
    try {
      const filtros = { busca, fase, origem, regiao, advogado, prazo };
      const [res, exito] = await Promise.all([
        servicoJudicialApi.listarFila({ ...filtros, aba }),
        naoLidas ? servicoJudicialApi.listarFila({ ...filtros, aba: 'exito' }) : null,
      ]);
      if (este !== pedido.current) return;
      definirItens(naoLidas ? [...res.itens, ...(exito?.itens ?? [])].filter((i) => i.notificacoesNovas > 0) : res.itens);
      definirEtapaDosItens(naoLidas ? 'nao_lidas' : aba);
      definirContagem(res.contagem);
    } catch (e) {
      if (este === pedido.current) definirErro(e instanceof Error ? e.message : 'Erro ao carregar processos');
    } finally {
      if (este === pedido.current) definirCarregando(false);
    }
  }, [aba, naoLidas, busca, fase, origem, regiao, advogado, prazo]);

  useEffect(() => {
    const t = window.setTimeout(() => void carregar(), 250);
    return () => window.clearTimeout(t);
  }, [carregar]);
  const guardarRolagem = useRolagemGuardada('judicial', !carregando);

  async function receberEncaminhamento(item: ItemListaJudicial) {
    if (!item.encaminhamentoId) return;
    definirRecebendoId(item.encaminhamentoId);
    try {
      const { processoId } = await servicoJudicialApi.receberEncaminhamento(
        item.encaminhamentoId,
      );
      notificar({ tom: 'sucesso', titulo: 'Encaminhamento recebido' });
      irPara(`/judicial/${processoId}`);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao receber encaminhamento',
      });
    } finally {
      definirRecebendoId(null);
    }
  }

  async function encaminhar(item: ItemListaJudicial) {
    if (!item.encaminhamentoId) return;
    try {
      const [produto] = await servicoVendasApi.itensDoServico(item.encaminhamentoId);
      if (produto) definirEncaminhando(produto);
      else notificar({ tom: 'perigo', titulo: 'Você não encaminha este produto.' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível encaminhar' });
    }
  }

  async function devolver() {
    if (!devolvendo?.encaminhamentoId) return;
    if (motivoDevolucao.trim().length < 3) {
      definirErroDevolucao('Informe o motivo.');
      return;
    }
    definirEnviandoDevolucao(true);
    try {
      await servicoJudicialApi.devolverEncaminhamento(devolvendo.encaminhamentoId, motivoDevolucao.trim());
      notificar({ tom: 'sucesso', titulo: 'Venda devolvida' });
      definirDevolvendo(null);
      definirMotivoDevolucao('');
      await carregar();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível devolver' });
    } finally {
      definirEnviandoDevolucao(false);
    }
  }

  const hoje = hojeIsoLocal();

  const recortes = [
    { id: 'nao_lidas', rotulo: 'Movimentação não lida', valor: novas ? novaDoProcesso.size : null },
    { id: 'a_receber', rotulo: 'A receber', valor: contagem?.a_receber ?? null },
    { id: 'andamento', rotulo: 'Em andamento', valor: contagem?.andamento ?? null },
    { id: 'exito', rotulo: 'Êxito', valor: contagem?.exito ?? null },
    { id: 'encerrado', rotulo: 'Encerrados', valor: contagem?.encerrado ?? null },
  ];

  const selecoes = useMemo<FiltroSelecao[]>(
    () => [
      {
        id: 'fase',
        rotulo: 'Todas as fases',
        valor: fase,
        aoMudar: definirFase,
        opcoes: (config?.fases ?? [])
          .filter((f) => f.id)
          .map((f) => ({ valor: f.id!, rotulo: f.rotulo })),
      },
      {
        id: 'origem',
        rotulo: 'Todas as origens',
        valor: origem,
        aoMudar: definirOrigem,
        opcoes: Object.entries(ORIGENS_JUDICIAL).map(([valor, meta]) => ({
          valor,
          rotulo: meta.rotulo,
        })),
      },
      {
        id: 'regiao',
        rotulo: 'Todas as regiões',
        valor: regiao,
        aoMudar: definirRegiao,
        opcoes: escritorio.unidades.map((u) => ({ valor: u.id, rotulo: u.nome })),
      },
      {
        id: 'advogado',
        rotulo: 'Todos os advogados',
        valor: advogado,
        aoMudar: definirAdvogado,
        opcoes: advogados.map((a) => ({ valor: a.id, rotulo: a.nome })),
      },
      {
        id: 'prazo',
        rotulo: 'Todos os prazos',
        valor: prazo,
        aoMudar: (v) => definirPrazo(v as FiltroPrazoJudicial),
        opcoes: [
          { valor: 'atrasado', rotulo: 'Atrasado' },
          { valor: 'proximos_7', rotulo: 'Nos próximos 7 dias' },
          { valor: 'sem_prazo', rotulo: 'Sem prazo' },
        ],
      },
    ],
    [config, escritorio, advogados, fase, origem, regiao, advogado, prazo],
  );

  const exportar = useMemo<OpcaoTransferencia[]>(
    () => [
      {
        id: 'excel',
        rotulo: 'Excel (CSV)',
        icone: 'file-spreadsheet',
        desabilitada: itens.length === 0,
        aoEscolher: () => {
          const csv = gerarCsvJudicial(aba, itens, hoje);
          baixarArquivoTexto(csv, `judicial-${aba}-${hoje}.csv`);
          notificar({ tom: 'sucesso', titulo: 'Planilha exportada' });
        },
      },
      {
        id: 'pdf',
        rotulo: 'PDF (Impressão)',
        icone: 'printer',
        desabilitada: itens.length === 0,
        aoEscolher: () => {
          const cabecalho = ['Cliente', 'CPF', 'Número', 'Fase', 'Origem'];
          const linhas = itens.map((i) => [
            i.clienteNome,
            formatarCpfBr(i.clienteCpf),
            i.numero ?? 'A ajuizar',
            i.faseRotulo,
            ORIGENS_JUDICIAL[i.origem].rotulo,
          ]);
          imprimirTabelaHtml(`Judicial · ${aba}`, cabecalho, linhas);
        },
      },
    ],
    [aba, itens, hoje, notificar],
  );

  const colunas = useMemo<ColunaTabela<ItemListaJudicial>[]>(() => {
    if (aba === 'a_receber') {
      return [
        {
          id: 'cliente',
          cabecalho: 'Cliente',
          renderizar: (item) => (
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-medium text-texto">
                {item.clienteNome}
              </p>
              <p className="truncate text-xs tabular-nums text-texto-suave">
                {formatarCpfBr(item.clienteCpf)}
              </p>
            </div>
          ),
        },
        {
          id: 'regiao',
          cabecalho: 'Região / Localidade',
          renderizar: (item) => (
            <div className="space-y-0.5 text-sm">
              <p className="text-texto">{item.regiaoNome}</p>
              {item.localidadeNome && (
                <p className="text-xs text-texto-suave">
                  {item.localidadeNome}
                </p>
              )}
            </div>
          ),
        },
        {
          id: 'origem',
          cabecalho: 'Origem',
          renderizar: (item) => {
            const meta = ORIGENS_JUDICIAL[item.origem];
            return (
              <div className="inline-flex items-center gap-1.5">
                <Selo tom={meta.tom}>
                  {meta.rotulo}
                </Selo>
                {item.observacaoOrigem && (
                  <Dica rotulo="Observação do encaminhamento">
                    {item.observacaoOrigem}
                  </Dica>
                )}
              </div>
            );
          },
        },
        {
          id: 'encaminhado',
          cabecalho: 'Espera',
          renderizar: (item) => (
            <PrazoFila data={item.encaminhadoEm} tipo="espera" />
          ),
        },
        {
          id: 'acao',
          cabecalho: '',
          alinhamento: 'direita',
          renderizar: (item) =>
            podeCriar || podeGerenciar ? (
              <div className="flex justify-end gap-2">
              {podeCriar && item.origem === 'closer' && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    definirErroDevolucao('');
                    definirDevolvendo(item);
                  }}
                >
                  Devolver
                </Botao>
              )}
              {podeCriar && item.origem === 'closer' && (
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    void encaminhar(item);
                  }}
                >
                  Encaminhar
                </Botao>
              )}
              <Botao
                variante="primaria"
                tamanho="sm"
                carregando={recebendoId === item.encaminhamentoId}
                onClick={(e) => {
                  e.stopPropagation();
                  void receberEncaminhamento(item);
                }}
              >
                Receber
              </Botao>
              </div>
            ) : null,
        },
      ];
    }

    if (aba === 'exito') {
      return [
        {
          id: 'cliente',
          cabecalho: 'Cliente',
          renderizar: (item) => (
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-medium text-texto">
                {item.clienteNome}
              </p>
              <p className="truncate text-xs tabular-nums text-texto-suave">
                {formatarCpfBr(item.clienteCpf)}
              </p>
            </div>
          ),
        },
        {
          id: 'numero',
          cabecalho: 'Nº do processo',
          renderizar: (item) =>
            item.numero ? (
              <span className="whitespace-nowrap text-sm tabular-nums text-texto">
                {item.numero}
              </span>
            ) : (
              <Selo tom="neutro">
                A ajuizar
              </Selo>
            ),
        },
        {
          id: 'fase',
          cabecalho: 'Fase',
          renderizar: (item) => (
            <Selo tom="sucesso">
              {item.faseRotulo}
            </Selo>
          ),
        },
        {
          id: 'situacaoExito',
          cabecalho: 'Situação do êxito',
          renderizar: (item) =>
            item.situacaoExito ? (
              <Selo tom={SITUACOES_EXITO[item.situacaoExito].tom}>
                {SITUACOES_EXITO[item.situacaoExito].rotulo}
              </Selo>
            ) : (
              <span className="text-texto-suave">—</span>
            ),
        },
        {
          id: 'previsto',
          cabecalho: 'Previsto',
          alinhamento: 'direita',
          renderizar: (item) => (
            <span className="tabular-nums text-texto">
              {formatarMoedaBr(item.valorPrevisto)}
            </span>
          ),
        },
        {
          id: 'recebido',
          cabecalho: 'Recebido',
          alinhamento: 'direita',
          renderizar: (item) => (
            <span className="tabular-nums font-medium text-sucesso">
              {formatarMoedaBr(item.valorRecebido)}
            </span>
          ),
        },
      ];
    }

    if (aba === 'encerrado') {
      return [
        {
          id: 'cliente',
          cabecalho: 'Cliente',
          renderizar: (item) => (
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-medium text-texto">
                {item.clienteNome}
              </p>
              <p className="truncate text-xs tabular-nums text-texto-suave">
                {formatarCpfBr(item.clienteCpf)}
              </p>
            </div>
          ),
        },
        {
          id: 'numero',
          cabecalho: 'Nº do processo',
          renderizar: (item) => (
            <span className="whitespace-nowrap text-sm tabular-nums text-texto">
              {item.numero ?? '—'}
            </span>
          ),
        },
        {
          id: 'fase',
          cabecalho: 'Fase final',
          renderizar: (item) => (
            <Selo tom="neutro">
              {item.faseRotulo}
            </Selo>
          ),
        },
        {
          id: 'encerradoEm',
          cabecalho: 'Encerrado em',
          alinhamento: 'direita',
          renderizar: (item) => (
            <span className="text-sm tabular-nums text-texto-suave">
              {item.encerradoEm ? formatarDataIsoBr(item.encerradoEm) : '—'}
            </span>
          ),
        },
      ];
    }

    return [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        classeCelula: COLUNA_CLIENTE_FILA,
        renderizar: (item) => (
          <ClienteFila
            nome={item.clienteNome}
            apoio={item.numero ?? 'A ajuizar'}
            noCelular={
              <>
                <Selo tom="info">{item.faseRotulo}</Selo>
                <PrazoProcesso item={item} curto />
              </>
            }
          />
        ),
      },
      {
        id: 'fase',
        cabecalho: 'Etapa',
        classeCabecalho: COLUNA_FILA,
        classeCelula: `${COLUNA_FILA} min-w-44`,
        renderizar: (item) => (
          <div className="space-y-1">
            <Selo tom="info">{item.faseRotulo}</Selo>
            <p className="text-xs text-texto-suave">
              {/* o cadastro direto é o comum: só a origem diferente aparece */}
              {[item.tipoAcaoRotulo, item.origem !== 'manual' && ORIGENS_JUDICIAL[item.origem].rotulo].filter(Boolean).join(' · ')}
            </p>
          </div>
        ),
      },
      {
        id: 'prazo',
        cabecalho: 'Prazo',
        classeCabecalho: COLUNA_FILA,
        classeCelula: COLUNA_FILA,
        renderizar: (item) => <PrazoProcesso item={item} />,
      },
      {
        id: 'falta',
        cabecalho: 'O que falta',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell w-1/4',
        renderizar: (item) => {
          const nova = novaDoProcesso.get(item.id);
          const prazoTexto = item.proximoPrazo
            ? [TIPOS_PRAZO[item.proximoPrazo.tipo], item.proximoPrazo.descricao].filter(Boolean).join(' · ')
            : null;
          const tipoNova = nova && (TIPOS_NOTIFICACAO[nova.tipo] ?? 'Movimentação');
          const novaTexto = nova ? `${tipoNova} não lida · ${tituloSemTipo(nova)}` : null;
          if (!prazoTexto && !novaTexto) return <span className="text-texto-suave">—</span>;
          return (
            <div className="space-y-0.5">
              <p className="line-clamp-2 text-texto">{prazoTexto ?? novaTexto}</p>
              {prazoTexto && novaTexto && <p className="line-clamp-1 text-xs text-texto-suave">{novaTexto}</p>}
            </div>
          );
        },
      },
      ...(itens.some((i) => i.advogadoNome)
        ? [
            {
              id: 'responsavel',
              cabecalho: 'Responsável',
              classeCabecalho: 'hidden xl:table-cell',
              classeCelula: 'hidden xl:table-cell whitespace-nowrap',
              renderizar: (item: ItemListaJudicial) => <span className="text-texto-suave">{item.advogadoNome ?? '—'}</span>,
            },
          ]
        : []),
    ];
  }, [aba, itens, novaDoProcesso, podeCriar, podeGerenciar, recebendoId]);

  const temFiltroAtivo = Boolean(
    busca || fase || origem || regiao || advogado || prazo,
  );

  const visiveis = useMemo(() => new Set(itens.map((i) => i.id)), [itens]);
  const filtros = (
    <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou nº do processo"
        selecoes={selecoes}
        exportar={exportar}
        temFiltroAtivo={temFiltroAtivo}
        aoLimpar={limparFiltros}
        acoes={
          <>
            {podeCriar && (
              <Botao
                variante="primaria"
                icone="plus"
                onClick={() => irPara('/judicial/novo')}
              >
                Novo processo
              </Botao>
            )}
          </>
        }
      />
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Processos" />

      <NumerosRecorte rotulo="Processos" itens={recortes} ativo={etapa} aoEscolher={(id) => definirEtapa(id as EtapaJudicial)} />

      {naoLidas ? (
        erro || falhouNovas ? (
          <>
            {filtros}
            <EstadoErro
              mensagem={erro ?? 'As movimentações não carregaram.'}
              aoTentarNovamente={() => {
                definirFalhouNovas(false);
                definirTentativa((t) => t + 1);
                void carregar();
              }}
            />
          </>
        ) : !novas || etapaDosItens !== 'nao_lidas' ? (
          <EstadoCarregando variante="cartoes" quantidade={2} />
        ) : (
          <MudancasJudicial
            novas={novas.filter((n) => visiveis.has(n.processoId))}
            filtros={filtros}
            podeMarcar={podeCriar || podeGerenciar}
            aoLer={(ids) => definirNovas((atuais) => atuais && atuais.filter((n) => !ids.includes(n.id)))}
            aoAbrir={(id) => {
              guardarRolagem();
              irPara(`/judicial/${id}`);
            }}
          />
        )
      ) : (
        filtros
      )}

      {!naoLidas && (
      <Tabela
        contagem={false}
        dados={itens.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
        colunas={colunas}
        obterChave={(i) => i.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        paginacaoExterna={{
          pagina,
          porPagina: POR_PAGINA,
          total: itens.length,
          aoMudarPagina: definirPagina,
        }}
        aoClicarLinha={
          aba === 'a_receber'
            ? undefined
            : (item) => {
                guardarRolagem();
                irPara(`/judicial/${item.id}`);
              }
        }
        vazioTitulo="Nenhum processo"
      />
      )}
      {encaminhando && (
        <DialogoEncaminhar
          itemId={encaminhando.id}
          alternativa={encaminhando.alternativa}
          aoFechar={() => definirEncaminhando(null)}
          aoEncaminhar={() => {
            definirEncaminhando(null);
            void carregar();
          }}
        />
      )}
      <Modal
        aberto={devolvendo !== null}
        aoFechar={() => !enviandoDevolucao && definirDevolvendo(null)}
        titulo="Devolver"
        tamanho="sm"
        rodape={
          <Botao variante="perigo" carregando={enviandoDevolucao} onClick={() => void devolver()}>
            Devolver
          </Botao>
        }
      >
        <AreaTexto
          rotulo="Motivo"
          obrigatorio
          caixa="livre"
          maxCaracteres={500}
          valor={motivoDevolucao}
          aoMudar={(v) => {
            definirMotivoDevolucao(v);
            definirErroDevolucao('');
          }}
          erro={erroDevolucao || undefined}
        />
      </Modal>
    </div>
  );
}

/** o prazo do processo; sem prazo, há quanto tempo está na fase */
function PrazoProcesso({ item, curto }: { item: ItemListaJudicial; curto?: boolean }) {
  if (item.proximoPrazo) return <PrazoFila data={item.proximoPrazo.data} hora={item.proximoPrazo.hora} proximo={7} curto={curto} />;
  return <PrazoFila data={item.faseDesde} tipo="espera" curto={curto} />;
}
