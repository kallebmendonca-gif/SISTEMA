import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Abas,
  AreaTexto,
  Botao,
  CabecalhoPagina,
  Dica,
  Filtros,
  Modal,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type {
  ColunaTabela,
  FiltroSelecao,
  ItemAba,
  OpcaoTransferencia,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { baixarArquivoTexto, imprimirTabelaHtml } from '../../../../nucleo/servicos/exportarTabela';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  calcularSituacaoPrazo,
  diasDesde,
  formatarCpfBr,
  formatarHaDias,
  formatarMoedaBr,
  gerarCsvJudicial,
  hojeIsoLocal,
  ORIGENS_JUDICIAL,
  SITUACOES_EXITO,
  TIPOS_PRAZO,
} from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type {
  AbaJudicial,
  ConfiguracaoJudicial,
  ContagemAbasJudicial,
  FiltroPrazoJudicial,
  ItemListaJudicial,
  OpcaoAdvogado,
} from '../tipos';

const REGIOES_FILTRO = [
  { valor: 'reg-1', rotulo: 'Região 1 · Baixo Amazonas' },
  { valor: 'reg-2', rotulo: 'Região 2 · Tocantins' },
  { valor: 'reg-3', rotulo: 'Região 3 · Marajó' },
];

export default function TelaListaJudicial() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const podeCriar = usePermissao('judicial:processo:criar');
  const podeGerenciar = usePermissao('judicial:prazo:gerenciar');
  const podeConfigurar = usePermissao('judicial:config:editar');

  const [aba, definirAba] = useState<AbaJudicial>('andamento');
  const [busca, definirBusca] = useState('');
  const [fase, definirFase] = useState('');
  const [origem, definirOrigem] = useState('');
  const [regiao, definirRegiao] = useState('');
  const [advogado, definirAdvogado] = useState('');
  const [prazo, definirPrazo] = useState<FiltroPrazoJudicial>('');
  const [pagina, definirPagina] = useState(1);

  const [itens, definirItens] = useState<ItemListaJudicial[]>([]);
  const [total, definirTotal] = useState(0);
  const [contagem, definirContagem] = useState<ContagemAbasJudicial>({
    a_receber: 0,
    andamento: 0,
    exito: 0,
    encerrado: 0,
  });
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recebendoId, definirRecebendoId] = useState<string | null>(null);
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

  useEffect(() => {
    definirPagina(1);
  }, [aba, busca, fase, origem, regiao, advogado, prazo]);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicoJudicialApi.listarProcessos({
        aba,
        busca,
        fase,
        origem,
        regiao,
        advogado,
        prazo,
        pagina,
      });
      definirItens(res.itens);
      definirTotal(res.total);
      definirContagem(res.contagem);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar processos');
    } finally {
      definirCarregando(false);
    }
  }, [aba, busca, fase, origem, regiao, advogado, prazo, pagina]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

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

  async function devolver() {
    if (!devolvendo?.encaminhamentoId) return;
    if (motivoDevolucao.trim().length < 3) {
      definirErroDevolucao('Informe o motivo.');
      return;
    }
    definirEnviandoDevolucao(true);
    try {
      await servicoJudicialApi.devolverEncaminhamento(devolvendo.encaminhamentoId, motivoDevolucao.trim());
      notificar({ tom: 'sucesso', titulo: 'Devolvida à Controladoria' });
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

  const abas = useMemo<ItemAba[]>(
    () => [
      { id: 'a_receber', rotulo: 'A receber', contador: contagem.a_receber },
      { id: 'andamento', rotulo: 'Em andamento', contador: contagem.andamento },
      { id: 'exito', rotulo: 'Êxito', contador: contagem.exito },
      { id: 'encerrado', rotulo: 'Encerrados', contador: contagem.encerrado },
    ],
    [contagem],
  );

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
        opcoes: REGIOES_FILTRO,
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
    [config, advogados, fase, origem, regiao, advogado, prazo],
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
                <Selo tom={meta.tom} semIcone>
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
          cabecalho: 'Encaminhado há',
          renderizar: (item) => (
            <span className="text-sm tabular-nums text-texto-suave">
              {item.encaminhadoEm
                ? formatarHaDias(diasDesde(item.encaminhadoEm, hoje))
                : '—'}
            </span>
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
              <Selo tom="neutro" semIcone>
                A ajuizar
              </Selo>
            ),
        },
        {
          id: 'fase',
          cabecalho: 'Fase',
          renderizar: (item) => (
            <Selo tom="sucesso" semIcone>
              {item.faseRotulo}
            </Selo>
          ),
        },
        {
          id: 'situacaoExito',
          cabecalho: 'Situação do êxito',
          renderizar: (item) =>
            item.situacaoExito ? (
              <Selo tom={SITUACOES_EXITO[item.situacaoExito].tom} semIcone>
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
            <Selo tom="neutro" semIcone>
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

    // Em andamento
    return [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <p
                className={`truncate font-medium ${
                  item.atrasados > 0 ? 'text-perigo' : 'text-texto'
                }`}
              >
                {item.clienteNome}
              </p>
              {item.notificacoesNovas > 0 && (
                <Selo tom="alerta" semIcone>
                  {item.notificacoesNovas === 1
                    ? '1 nova'
                    : `${item.notificacoesNovas} novas`}
                </Selo>
              )}
            </div>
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
            <Selo tom="neutro" semIcone>
              A ajuizar
            </Selo>
          ),
      },
      {
        id: 'tipoAcao',
        cabecalho: 'Tipo de ação',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell',
        renderizar: (item) => (
          <span className="text-sm text-texto">{item.tipoAcaoRotulo}</span>
        ),
      },
      {
        id: 'fase',
        cabecalho: 'Fase',
        renderizar: (item) => (
          <div className="space-y-0.5">
            <Selo tom="info" semIcone>
              {item.faseRotulo}
            </Selo>
            <p className="text-xs tabular-nums text-texto-suave">
              {formatarHaDias(diasDesde(item.faseDesde, hoje))}
            </p>
          </div>
        ),
      },
      {
        id: 'proximoPrazo',
        cabecalho: 'Próximo prazo / audiência',
        renderizar: (item) => {
          if (!item.proximoPrazo) {
            return <span className="text-texto-suave">—</span>;
          }
          const sit = calcularSituacaoPrazo(
            { data: item.proximoPrazo.data, cumprido: false },
            hoje,
          );
          const cor =
            item.atrasados > 0 || sit === 'atrasado'
              ? 'font-medium text-perigo'
              : sit === 'hoje' || sit === 'em_7_dias'
                ? 'font-medium text-alerta'
                : 'text-texto';
          return (
            <div className={`text-xs tabular-nums ${cor}`}>
              <p>
                {formatarDataIsoBr(item.proximoPrazo.data)} ·{' '}
                {TIPOS_PRAZO[item.proximoPrazo.tipo]}
              </p>
              <p className="line-clamp-1 font-normal text-texto-suave">
                {item.proximoPrazo.descricao}
              </p>
            </div>
          );
        },
      },
      {
        id: 'origem',
        cabecalho: 'Origem',
        classeCabecalho: 'hidden xl:table-cell',
        classeCelula: 'hidden xl:table-cell',
        renderizar: (item) => {
          const meta = ORIGENS_JUDICIAL[item.origem];
          return (
            <Selo tom={meta.tom} semIcone>
              {meta.rotulo}
            </Selo>
          );
        },
      },
    ];
  }, [aba, hoje, podeCriar, podeGerenciar, recebendoId]);

  const temFiltroAtivo = Boolean(
    busca || fase || origem || regiao || advogado || prazo,
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Judicial" />

      <Abas
        itens={abas}
        ativa={aba}
        aoSelecionar={(id) => definirAba(id as AbaJudicial)}
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou nº do processo"
        selecoes={selecoes}
        exportar={exportar}
        temFiltroAtivo={temFiltroAtivo}
        aoLimpar={() => {
          definirBusca('');
          definirFase('');
          definirOrigem('');
          definirRegiao('');
          definirAdvogado('');
          definirPrazo('');
        }}
        acoes={
          <>
            <Botao
              variante="secundaria"
              icone="alert-triangle"
              onClick={() => irPara('/judicial/urgencias')}
            >
              Urgências
            </Botao>
            <Botao
              variante="secundaria"
              icone="send"
              onClick={() => irPara('/judicial/posicao-mensal')}
            >
              Posição mensal
            </Botao>
            {podeCriar && (
              <Botao
                variante="primaria"
                icone="plus"
                onClick={() => irPara('/judicial/novo')}
              >
                Novo processo
              </Botao>
            )}
            {podeConfigurar && (
              <Botao
                variante="secundaria"
                icone="settings"
                apenasIcone
                aria-label="Configuração"
                title="Configuração"
                onClick={() => irPara('/judicial/configuracao')}
              />
            )}
          </>
        }
      />

      <Tabela
        contagem={false}
        compacta
        dados={itens}
        colunas={colunas}
        obterChave={(i) => i.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        paginacaoExterna={{
          pagina,
          porPagina: 15,
          total,
          aoMudarPagina: definirPagina,
        }}
        aoClicarLinha={
          aba === 'a_receber'
            ? undefined
            : (item) => irPara(`/judicial/${item.id}`)
        }
        vazioTitulo="Nenhum processo"
      />
      <Modal
        aberto={devolvendo !== null}
        aoFechar={() => !enviandoDevolucao && definirDevolvendo(null)}
        titulo="Devolver à Controladoria"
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
