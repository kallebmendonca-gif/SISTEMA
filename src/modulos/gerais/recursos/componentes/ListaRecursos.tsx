import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Abas,
  Botao,
  CabecalhoPagina,
  Dica,
  Filtros,
  Selecao,
  Selo,
  Tabela,
  mascararCpf,
  useAviso,
} from '../../../../design-system';
import type {
  ColunaTabela,
  FiltroSelecao,
  ItemAba,
  OpcaoSelecao,
} from '../../../../design-system';
import {
  useEscopoPermissao,
  usePermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  DIAS_ALERTA_RECURSO,
  GRUPO_NOTIFICACAO_META,
  ORDEM_FORMAS_TRATAMENTO,
  ORDEM_SITUACOES_RECURSO,
  ROTULO_ABA_SITUACAO_RECURSO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  ROTULO_FORMA_TRATAMENTO,
  ROTULO_VERTICAL_RECURSO,
  SITUACAO_NOTIFICACAO_META,
  particionarNotificacoesVisiveis,
  resolverVerticaisRecursosAtivos,
  rotuloDiasAberto,
} from '../servicos/codigosRecursos';
import {
  baixarExcelRecursos,
  imprimirPdfRecursos,
} from '../servicos/exportarRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  ContagemRecursos,
  FormaTratamento,
  GrupoNotificacaoRecurso,
  ItemListaRecurso,
  ModuloRecurso,
  PagamentoRecursoPendente,
  SituacaoRecurso,
} from '../tipos';
import { ModalPagamentosRecursos } from './ModalPagamentosRecursos';
import { rotuloCiclo } from '../../../verticais/defeso/servicos/codigosDefeso';

export interface PropriedadesListaRecursos {
  modulo: ModuloRecurso;
}

const CONTAGEM_INICIAL: ContagemRecursos = {
  andamento: 0,
  deferido: 0,
  encerrado: 0,
  quebra: 0,
};

/** Lista de Recursos e acertos parametrizada por vertical (Defeso ou Previdenciário). */
export function ListaRecursos({ modulo }: PropriedadesListaRecursos) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('recursos:processo:ver');
  const podeVer = usePermissao('recursos:processo:ver');
  const podeConfirmarPagamento = usePermissao('recursos:pagamento:confirmar');
  const podeConfigurar = usePermissao('recursos:config:editar');
  const podeVerPagamentos = podeConfirmarPagamento || podeVer;

  const verticaisAtivos = useMemo(
    () => resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos),
    [config.escritorio.modulosAtivos],
  );
  const rotuloVertical =
    config.escritorio.rotulos[modulo] ?? ROTULO_VERTICAL_RECURSO[modulo];

  const [situacao, definirSituacao] = useState<SituacaoRecurso>('andamento');
  const [busca, definirBusca] = useState('');
  const [buscaDebounced, definirBuscaDebounced] = useState('');
  const [grupo, definirGrupo] = useState<GrupoNotificacaoRecurso | ''>('');
  const [notificacao, definirNotificacao] = useState('');
  const [forma, definirForma] = useState<FormaTratamento | ''>('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [ciclo, definirCiclo] = useState('');
  const [pagina, definirPagina] = useState(1);

  const [itens, definirItens] = useState<ItemListaRecurso[]>([]);
  const [total, definirTotal] = useState(0);
  const [porPagina, definirPorPagina] = useState(50);
  const [contagem, definirContagem] = useState<ContagemRecursos>(CONTAGEM_INICIAL);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [configRecurso, definirConfigRecurso] = useState<ConfiguracaoRecursoModulo>({
    notificacoes: [],
    criterios: [],
  });

  const [pagamentos, definirPagamentos] = useState<PagamentoRecursoPendente[]>([]);
  const [podeConfirmarApi, definirPodeConfirmarApi] = useState(false);
  const [modalPagamentosAberto, definirModalPagamentosAberto] = useState(false);

  // Limpa filtros específicos ao trocar de vertical
  useEffect(() => {
    definirSituacao('andamento');
    definirBusca('');
    definirBuscaDebounced('');
    definirGrupo('');
    definirNotificacao('');
    definirForma('');
    definirRegiaoId('');
    definirCiclo('');
    definirPagina(1);
  }, [modulo]);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaDebounced(busca), 250);
    return () => window.clearTimeout(t);
  }, [busca]);

  useEffect(() => {
    definirPagina(1);
  }, [situacao, buscaDebounced, grupo, notificacao, forma, regiaoId, ciclo]);

  // Carrega notificações da configuração do vertical para popular o filtro de Notificação
  useEffect(() => {
    let cancelado = false;
    void servicoRecursosApi
      .obterConfiguracao(modulo)
      .then((c) => {
        if (!cancelado) definirConfigRecurso(c);
      })
      .catch(() => {
        if (!cancelado) definirConfigRecurso({ notificacoes: [], criterios: [] });
      });
    return () => {
      cancelado = true;
    };
  }, [modulo]);

  // Carrega vendas do produto Recurso aguardando pagamento
  useEffect(() => {
    if (!podeVerPagamentos) return;
    let cancelado = false;
    void servicoRecursosApi
      .listarPagamentos()
      .then((r) => {
        if (!cancelado) {
          definirPagamentos(r.itens);
          definirPodeConfirmarApi(r.podeConfirmar);
        }
      })
      .catch(() => {
        if (!cancelado) {
          definirPagamentos([]);
          definirPodeConfirmarApi(false);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [podeVerPagamentos, modulo]);

  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      definirCarregando(true);
      definirErro(null);
      try {
        const r = await servicoRecursosApi.listar({
          modulo,
          situacao,
          busca: buscaDebounced,
          grupo,
          notificacao,
          forma,
          regiaoId,
          ciclo: modulo === 'defeso' ? ciclo : '',
          pagina,
          porPagina: 50,
        });
        if (!sinal?.cancelado) {
          definirItens(r.itens);
          definirTotal(r.total);
          definirPorPagina(r.porPagina);
          definirContagem(r.contagem);
        }
      } catch (e) {
        if (!sinal?.cancelado) {
          definirErro(e instanceof Error ? e.message : 'Erro ao carregar casos');
        }
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [modulo, situacao, buscaDebounced, grupo, notificacao, forma, regiaoId, ciclo, pagina],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  const regioes = useMemo(() => {
    const base =
      escopo === 'todas'
        ? config.unidades
        : config.unidades.filter((u) => usuario?.unidades.includes(u.id));
    if (base.length > 0) return base;
    const mapa = new Map<string, string>();
    itens.forEach((item) => {
      if (item.regiao) mapa.set(item.regiao.id, item.regiao.nome);
    });
    return Array.from(mapa.entries()).map(([id, nome]) => ({ id, nome }));
  }, [config.unidades, escopo, usuario, itens]);

  const ciclosDefeso = useMemo(
    () => [...config.defeso.ciclos].sort((a, b) => b.id.localeCompare(a.id)),
    [config.defeso.ciclos],
  );

  const opcoesNotificacoes = useMemo<OpcaoSelecao[]>(() => {
    const lista = configRecurso.notificacoes.filter(
      (n) => (!grupo || n.grupo === grupo) && n.ativo,
    );
    return lista.map((n) => ({
      valor: n.id,
      rotulo: n.rotulo,
      grupo: GRUPO_NOTIFICACAO_META[n.grupo].rotulo,
    }));
  }, [configRecurso.notificacoes, grupo]);

  const selecoesFiltros = useMemo<FiltroSelecao[]>(() => {
    const lista: FiltroSelecao[] = [
      {
        id: 'grupo',
        rotulo: 'Grupo',
        valor: grupo,
        aoMudar: (v) => {
          definirGrupo(v as GrupoNotificacaoRecurso | '');
          definirNotificacao('');
        },
        opcoes: [
          { valor: 'cliente', rotulo: GRUPO_NOTIFICACAO_META.cliente.rotulo },
          { valor: 'sistema', rotulo: GRUPO_NOTIFICACAO_META.sistema.rotulo },
        ],
      },
      {
        id: 'notificacao',
        rotulo: 'Notificação',
        valor: notificacao,
        aoMudar: definirNotificacao,
        opcoes: opcoesNotificacoes,
      },
      {
        id: 'forma',
        rotulo: 'Forma',
        valor: forma,
        aoMudar: (v) => definirForma(v as FormaTratamento | ''),
        opcoes: ORDEM_FORMAS_TRATAMENTO.map((f) => ({
          valor: f,
          rotulo: ROTULO_FORMA_TRATAMENTO[f],
        })),
      },
    ];

    if (regioes.length > 1) {
      lista.push({
        id: 'regiao',
        rotulo: 'Região',
        valor: regiaoId,
        aoMudar: definirRegiaoId,
        opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
      });
    }

    if (modulo === 'defeso' && ciclosDefeso.length > 0) {
      lista.push({
        id: 'ciclo',
        rotulo: 'Ciclo',
        valor: ciclo,
        aoMudar: definirCiclo,
        opcoes: ciclosDefeso.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) })),
      });
    }

    return lista;
  }, [
    grupo,
    notificacao,
    opcoesNotificacoes,
    forma,
    regioes,
    regiaoId,
    modulo,
    ciclosDefeso,
    ciclo,
  ]);

  const temFiltro = Boolean(
    busca || grupo || notificacao || forma || regiaoId || (modulo === 'defeso' && ciclo),
  );

  const abas: ItemAba[] = ORDEM_SITUACOES_RECURSO.map((s) => ({
    id: s,
    rotulo: ROTULO_ABA_SITUACAO_RECURSO[s],
    contador: contagem[s],
  }));

  const mostrarEncaminhado = situacao === 'encerrado' || situacao === 'quebra';

  const colunas = useMemo<ColunaTabela<ItemListaRecurso>[]>(() => {
    const base: ColunaTabela<ItemListaRecurso>[] = [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{item.nome}</p>
            <p className="truncate text-xs text-texto-suave tabular-nums">
              {mascararCpf(item.cpf)}
            </p>
          </div>
        ),
      },
      {
        id: 'regiao',
        cabecalho: 'Região / Localidade',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-texto">{item.regiao?.nome || '—'}</p>
            {item.localidade && (
              <p className="truncate text-xs text-texto-suave">{item.localidade}</p>
            )}
          </div>
        ),
      },
      {
        id: 'origem',
        cabecalho: 'Origem',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell',
        renderizar: (item) => (
          <span className="text-texto">{item.origem.titulo || '—'}</span>
        ),
      },
      {
        id: 'notificacoes',
        cabecalho: 'Notificações',
        classeCabecalho: 'hidden sm:table-cell',
        classeCelula: 'hidden sm:table-cell',
        renderizar: (item) => {
          if (item.notificacoes.length === 0) {
            return <span className="text-texto-suave">—</span>;
          }
          const { visiveis, restantes } = particionarNotificacoesVisiveis(
            item.notificacoes,
            2,
          );
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {visiveis.map((n) => (
                <Selo
                  key={n.id}
                  tom={SITUACAO_NOTIFICACAO_META[n.situacao].tom}
                  semIcone
                >
                  {n.rotulo}
                </Selo>
              ))}
              {restantes.length > 0 && (
                <Dica
                  rotulo={`Mais ${restantes.length} notificações`}
                  gatilho={
                    <Selo tom="neutro" semIcone>
                      +{restantes.length}
                    </Selo>
                  }
                >
                  {restantes.map((n) => n.rotulo).join(' · ')}
                </Dica>
              )}
            </div>
          );
        },
      },
      {
        id: 'dias',
        cabecalho: 'Aberto há',
        alinhamento: 'direita',
        renderizar: (item) => {
          const rotulo = rotuloDiasAberto(item.dias);
          if (item.dias >= DIAS_ALERTA_RECURSO) {
            return (
              <Selo tom="alerta" semIcone>
                {rotulo}
              </Selo>
            );
          }
          return <span className="text-texto-suave tabular-nums">{rotulo}</span>;
        },
      },
    ];

    if (mostrarEncaminhado) {
      base.push({
        id: 'encaminhamento',
        cabecalho: 'Encaminhado',
        renderizar: (item) => {
          if (!item.encaminhamento) {
            return <span className="text-texto-suave">—</span>;
          }
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-texto">
                {ROTULO_DESTINO_ENCAMINHAMENTO[item.encaminhamento.destino]}
              </span>
              <Selo
                tom={item.encaminhamento.recebido ? 'sucesso' : 'alerta'}
                semIcone
              >
                {item.encaminhamento.recebido ? 'Recebido' : 'Aguardando'}
              </Selo>
            </div>
          );
        },
      });
    }

    return base;
  }, [mostrarEncaminhado]);

  const temAcoesBarra =
    (podeVerPagamentos && pagamentos.length > 0) || podeConfigurar;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Recursos e acertos"
        trilha={['Início', 'Recursos e acertos', rotuloVertical]}
        seletores={
          verticaisAtivos.length > 1 ? (
            <div className="w-44">
              <Selecao
                aria-label="Vertical"
                valor={modulo}
                aoMudar={(v) => irPara(`/recursos/${v}`)}
                opcoes={verticaisAtivos.map((v) => ({
                  valor: v,
                  rotulo:
                    config.escritorio.rotulos[v] ?? ROTULO_VERTICAL_RECURSO[v],
                }))}
              />
            </div>
          ) : undefined
        }
      />

      <Abas
        itens={abas}
        ativa={situacao}
        aoSelecionar={(id) => definirSituacao(id as SituacaoRecurso)}
      />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirBusca('');
          definirGrupo('');
          definirNotificacao('');
          definirForma('');
          definirRegiaoId('');
          definirCiclo('');
        }}
        selecoes={selecoesFiltros}
        exportar={[
          {
            id: 'excel',
            rotulo: 'Excel',
            icone: 'file-spreadsheet',
            desabilitada: itens.length === 0,
            aoEscolher: () => {
              baixarExcelRecursos(itens, modulo, situacao);
              notificar({ tom: 'sucesso', titulo: 'Planilha exportada' });
            },
          },
          {
            id: 'pdf',
            rotulo: 'PDF',
            icone: 'file-text',
            desabilitada: itens.length === 0,
            aoEscolher: () => {
              imprimirPdfRecursos(itens, modulo, situacao, rotuloVertical);
            },
          },
        ]}
        acoes={
          temAcoesBarra ? (
            <div className="flex items-center gap-2">
              {podeVerPagamentos && pagamentos.length > 0 && (
                <Botao
                  variante="secundaria"
                  icone="wallet"
                  onClick={() => definirModalPagamentosAberto(true)}
                >
                  Pagamentos ({pagamentos.length})
                </Botao>
              )}
              {podeConfigurar && (
                <Botao
                  variante="secundaria"
                  icone="settings"
                  apenasIcone
                  aria-label="Configuração"
                  title="Configuração"
                  onClick={() => irPara(`/recursos/${modulo}/configuracao`)}
                />
              )}
            </div>
          ) : undefined
        }
      />

      <Tabela
        contagem={false}
        dados={itens}
        colunas={colunas}
        obterChave={(item) => item.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        paginacaoExterna={{
          pagina,
          porPagina,
          total,
          aoMudarPagina: definirPagina,
        }}
        aoClicarLinha={(item) => irPara(`/recursos/${modulo}/${item.id}`)}
        vazioTitulo="Nenhum caso"
        compacta
      />

      <ModalPagamentosRecursos
        aberto={modalPagamentosAberto}
        aoFechar={() => definirModalPagamentosAberto(false)}
        moduloPadrao={modulo}
        itens={pagamentos}
        podeConfirmar={podeConfirmarApi}
        aoConfirmado={(moduloEscolhido, recursoId) =>
          irPara(`/recursos/${moduloEscolhido}/${recursoId}`)
        }
      />
    </div>
  );
}
