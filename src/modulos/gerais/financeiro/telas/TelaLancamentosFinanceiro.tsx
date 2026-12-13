import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  Filtros,
  Modal,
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
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  baixarArquivoTexto,
  imprimirTabelaHtml,
  mesAtualIso,
} from '../../judicial/servicos/codigosJudicial';
import { ModalLancamentoFinanceiro } from '../componentes/ModalLancamentoFinanceiro';
import { NavegacaoFinanceiro } from '../componentes/NavegacaoFinanceiro';
import {
  CATEGORIAS_LANCAMENTO,
  formatarCompetenciaCurta,
  formatarCompetenciaLonga,
  formatarReais,
  gerarCsvLancamentos,
  gerarModeloCsvLancamentos,
  ORDEM_CATEGORIAS,
  parsearCsvLancamentos,
  ultimos12Meses,
} from '../servicos/codigosFinanceiro';
import { UNIDADES_FINANCEIRO_SEED } from '../servicos/dadosExemploFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type {
  CategoriaLancamento,
  ConfiguracaoFinanceiro,
  LancamentoFinanceiro,
  ResumoCopiaFixos,
} from '../tipos';

function selecionarArquivoCsv(): Promise<string | null> {
  return new Promise((resolve) => {
    const seletor = document.createElement('input');
    seletor.type = 'file';
    seletor.accept = '.csv,text/csv';
    seletor.onchange = () => {
      const arquivo = seletor.files?.[0];
      if (!arquivo) {
        resolve(null);
        return;
      }
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result ?? ''));
      leitor.onerror = () => resolve(null);
      leitor.readAsText(arquivo, 'utf-8');
    };
    seletor.click();
  });
}

export default function TelaLancamentosFinanceiro() {
  const { buscaAtual } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditar = usePermissao('financeiro:custos:editar');

  const paramsIniciais = useMemo(
    () => new URLSearchParams(buscaAtual),
    [buscaAtual],
  );
  const mesAtual = useMemo(() => mesAtualIso(), []);

  const [busca, definirBusca] = useState('');
  const [mes, definirMes] = useState(
    () => paramsIniciais.get('mes') ?? mesAtual,
  );
  const [regiao, definirRegiao] = useState(
    () => paramsIniciais.get('regiao') ?? '',
  );
  const [categoria, definirCategoria] = useState(
    () => paramsIniciais.get('categoria') ?? '',
  );

  useEffect(() => {
    const p = new URLSearchParams(buscaAtual);
    if (p.has('mes')) definirMes(p.get('mes') ?? '');
    if (p.has('regiao')) definirRegiao(p.get('regiao') ?? '');
    if (p.has('categoria')) definirCategoria(p.get('categoria') ?? '');
  }, [buscaAtual]);

  const [itens, definirItens] = useState<LancamentoFinanceiro[]>([]);
  const [config, definirConfig] = useState<ConfiguracaoFinanceiro>({
    subcategorias: [],
  });
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const [modalAberto, definirModalAberto] = useState(false);
  const [editando, definirEditando] = useState<LancamentoFinanceiro | null>(
    null,
  );
  const [alvoRemover, definirAlvoRemover] =
    useState<LancamentoFinanceiro | null>(null);
  const [removendo, definirRemovendo] = useState(false);

  const [resumoCopia, definirResumoCopia] = useState<ResumoCopiaFixos | null>(
    null,
  );
  const [copiando, definirCopiando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const [lista, cfg] = await Promise.all([
        servicoFinanceiroApi.listarLancamentos({
          busca,
          mes,
          regiao,
          categoria,
        }),
        servicoFinanceiroApi.obterConfiguracao(),
      ]);
      definirItens(lista);
      definirConfig(cfg);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar lançamentos',
      );
    } finally {
      definirCarregando(false);
    }
  }, [busca, mes, regiao, categoria]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const opcoesMes = useMemo(
    () =>
      ultimos12Meses(mesAtual)
        .reverse()
        .map((m) => ({ valor: m, rotulo: formatarCompetenciaLonga(m) })),
    [mesAtual],
  );

  const selecoes = useMemo<FiltroSelecao[]>(
    () => [
      {
        id: 'mes',
        rotulo: 'Todos os meses',
        valor: mes,
        aoMudar: definirMes,
        opcoes: opcoesMes,
      },
      {
        id: 'regiao',
        rotulo: 'Todas as regiões',
        valor: regiao,
        aoMudar: definirRegiao,
        opcoes: UNIDADES_FINANCEIRO_SEED.map((u) => ({
          valor: u.id,
          rotulo: u.nome,
        })),
      },
      {
        id: 'categoria',
        rotulo: 'Todas as categorias',
        valor: categoria,
        aoMudar: definirCategoria,
        opcoes: ORDEM_CATEGORIAS.map((c) => ({
          valor: c,
          rotulo: CATEGORIAS_LANCAMENTO[c].rotulo,
        })),
      },
    ],
    [mes, regiao, categoria, opcoesMes],
  );

  const exportar = useMemo<OpcaoTransferencia[]>(
    () => [
      {
        id: 'excel',
        rotulo: 'Excel (CSV)',
        icone: 'file-spreadsheet',
        desabilitada: itens.length === 0,
        aoEscolher: () => {
          baixarArquivoTexto(
            gerarCsvLancamentos(itens),
            `lancamentos-${mes || 'todos'}.csv`,
          );
          notificar({ tom: 'sucesso', titulo: 'Planilha exportada' });
        },
      },
      {
        id: 'pdf',
        rotulo: 'PDF (Impressão)',
        icone: 'printer',
        desabilitada: itens.length === 0,
        aoEscolher: () => {
          imprimirTabelaHtml(
            `Lançamentos · ${mes ? formatarCompetenciaLonga(mes) : 'Todos'}`,
            ['Competência', 'Unidade', 'Categoria', 'Descrição', 'Valor'],
            itens.map((i) => [
              formatarCompetenciaCurta(i.competencia),
              i.unidadeNome,
              `${CATEGORIAS_LANCAMENTO[i.categoria].rotulo} · ${i.subcategoriaRotulo}`,
              i.descricao,
              formatarReais(i.valor),
            ]),
          );
        },
      },
    ],
    [itens, mes, notificar],
  );

  const importar = useMemo<OpcaoTransferencia[]>(() => {
    if (!podeEditar) return [];
    return [
      {
        id: 'importar-csv',
        rotulo: 'Importar planilha (CSV)',
        icone: 'upload',
        aoEscolher: async () => {
          const texto = await selecionarArquivoCsv();
          if (!texto) return;
          const padraoPorCat = {} as Record<CategoriaLancamento, string>;
          for (const cat of ORDEM_CATEGORIAS) {
            padraoPorCat[cat] =
              config.subcategorias.find((s) => s.categoria === cat && s.id)
                ?.id ?? '';
          }
          const { validos, erros } = parsearCsvLancamentos(texto, padraoPorCat);
          if (validos.length === 0) {
            notificar({
              tom: 'perigo',
              titulo: erros[0] ?? 'Nenhum lançamento válido encontrado',
            });
            return;
          }
          await servicoFinanceiroApi.importarLancamentos(validos);
          notificar({
            tom: 'sucesso',
            titulo: `${validos.length} lançamentos importados`,
          });
          await carregar();
        },
      },
      {
        id: 'modelo-csv',
        rotulo: 'Baixar modelo CSV',
        icone: 'download',
        aoEscolher: () => {
          baixarArquivoTexto(
            gerarModeloCsvLancamentos(),
            'modelo-lancamentos.csv',
          );
        },
      },
    ];
  }, [podeEditar, config.subcategorias, notificar, carregar]);

  async function abrirConfirmarCopia() {
    const mesDestino = mes || mesAtual;
    const resumo = await servicoFinanceiroApi.simularCopiaFixos(mesDestino);
    definirResumoCopia(resumo);
  }

  async function confirmarCopiaFixos() {
    if (!resumoCopia) return;
    definirCopiando(true);
    try {
      const res = await servicoFinanceiroApi.copiarFixosMesAnterior(
        resumoCopia.mesDestino,
      );
      notificar({
        tom: 'sucesso',
        titulo: `${res.quantidade} lançamentos copiados`,
      });
      definirResumoCopia(null);
      await carregar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao copiar lançamentos',
      });
    } finally {
      definirCopiando(false);
    }
  }

  async function confirmarRemover() {
    if (!alvoRemover) return;
    definirRemovendo(true);
    try {
      await servicoFinanceiroApi.removerLancamento(alvoRemover.id);
      definirAlvoRemover(null);
      notificar({ tom: 'sucesso', titulo: 'Lançamento removido' });
      await carregar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao remover lançamento',
      });
    } finally {
      definirRemovendo(false);
    }
  }

  const totalFiltrado = useMemo(
    () => itens.reduce((soma, item) => soma + item.valor, 0),
    [itens],
  );

  const colunas = useMemo<ColunaTabela<LancamentoFinanceiro>[]>(
    () => [
      {
        id: 'competencia',
        cabecalho: 'Competência',
        renderizar: (i) => (
          <span className="text-sm tabular-nums text-texto">
            {formatarCompetenciaCurta(i.competencia)}
          </span>
        ),
      },
      {
        id: 'unidade',
        cabecalho: 'Região',
        renderizar: (i) => (
          <span className="text-sm text-texto">{i.unidadeNome}</span>
        ),
      },
      {
        id: 'categoria',
        cabecalho: 'Categoria',
        renderizar: (i) => {
          const meta = CATEGORIAS_LANCAMENTO[i.categoria];
          return (
            <div className="space-y-0.5">
              <Selo tom={meta.tom} semIcone>
                {meta.rotulo}
              </Selo>
              <p className="text-xs text-texto-suave">{i.subcategoriaRotulo}</p>
            </div>
          );
        },
      },
      {
        id: 'descricao',
        cabecalho: 'Descrição',
        renderizar: (i) => (
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-medium text-texto">
                {i.descricao}
              </p>
              {i.recorrente && (
                <Selo tom="neutro" semIcone>
                  Fixo
                </Selo>
              )}
            </div>
            {i.observacao && (
              <p className="truncate text-xs text-texto-suave">
                {i.observacao}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'valor',
        cabecalho: 'Valor',
        alinhamento: 'direita',
        renderizar: (i) => (
          <span className="font-medium tabular-nums text-texto">
            {formatarReais(i.valor)}
          </span>
        ),
      },
      ...(podeEditar
        ? [
            {
              id: 'acoes',
              cabecalho: '',
              alinhamento: 'direita' as const,
              renderizar: (i: LancamentoFinanceiro) => (
                <div className="inline-flex items-center gap-1">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="edit"
                    apenasIcone
                    aria-label={`Editar ${i.descricao}`}
                    onClick={() => {
                      definirEditando(i);
                      definirModalAberto(true);
                    }}
                  />
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="trash"
                    apenasIcone
                    aria-label={`Remover ${i.descricao}`}
                    onClick={() => definirAlvoRemover(i)}
                  />
                </div>
              ),
            },
          ]
        : []),
    ],
    [podeEditar],
  );

  const temFiltroAtivo = Boolean(busca || mes || regiao || categoria);

  return (
    <div className="space-y-4">
      <NavegacaoFinanceiro ativa="lancamentos" />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Descrição ou subcategoria"
        selecoes={selecoes}
        exportar={exportar}
        importar={importar}
        temFiltroAtivo={temFiltroAtivo}
        aoLimpar={() => {
          definirBusca('');
          definirMes('');
          definirRegiao('');
          definirCategoria('');
        }}
        acoes={
          podeEditar ? (
            <>
              <Botao
                variante="secundaria"
                icone="copy"
                onClick={() => void abrirConfirmarCopia()}
              >
                Copiar fixos do mês anterior
              </Botao>
              <Botao
                variante="primaria"
                icone="plus"
                onClick={() => {
                  definirEditando(null);
                  definirModalAberto(true);
                }}
              >
                Lançamento
              </Botao>
            </>
          ) : undefined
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
        vazioTitulo="Nenhum lançamento"
      />

      {itens.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-borda bg-superficie px-4 py-3 text-sm">
          <span className="text-texto-suave">
            {itens.length}{' '}
            {itens.length === 1 ? 'lançamento' : 'lançamentos'}
          </span>
          <span className="font-semibold tabular-nums text-texto">
            Total: {formatarReais(totalFiltrado)}
          </span>
        </div>
      )}

      <ModalLancamentoFinanceiro
        aberto={modalAberto}
        lancamento={editando}
        mesPadrao={mes || mesAtual}
        config={config}
        aoFechar={() => definirModalAberto(false)}
        aoSalvar={() => {
          definirModalAberto(false);
          void carregar();
        }}
      />

      <Modal
        aberto={Boolean(resumoCopia)}
        aoFechar={() => definirResumoCopia(null)}
        titulo="Copiar fixos do mês anterior"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirResumoCopia(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              disabled={!resumoCopia || resumoCopia.quantidade === 0}
              carregando={copiando}
              onClick={() => void confirmarCopiaFixos()}
            >
              Copiar
            </Botao>
          </>
        }
      >
        {resumoCopia && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-texto-suave">Origem</span>
              <span className="font-medium text-texto">
                {formatarCompetenciaLonga(resumoCopia.mesOrigem)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-texto-suave">Destino</span>
              <span className="font-medium text-texto">
                {formatarCompetenciaLonga(resumoCopia.mesDestino)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-texto-suave">Lançamentos</span>
              <span className="font-medium tabular-nums text-texto">
                {resumoCopia.quantidade}
              </span>
            </div>
            <div className="flex justify-between border-t border-borda pt-2">
              <span className="text-texto-suave">Total</span>
              <span className="font-semibold tabular-nums text-texto">
                {formatarReais(resumoCopia.total)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        aberto={Boolean(alvoRemover)}
        aoFechar={() => definirAlvoRemover(null)}
        titulo="Remover lançamento"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirAlvoRemover(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              carregando={removendo}
              onClick={() => void confirmarRemover()}
            >
              Remover
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          {alvoRemover
            ? `${alvoRemover.descricao} (${formatarReais(alvoRemover.valor)})`
            : ''}
        </p>
      </Modal>
    </div>
  );
}
