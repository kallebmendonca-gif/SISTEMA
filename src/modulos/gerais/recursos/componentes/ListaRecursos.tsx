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
import type { ColunaTabela, FiltroSelecao, ItemAba, OpcaoSelecao } from '../../../../design-system';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  DIAS_ALERTA_RECURSO,
  GRUPO_MOTIVO_META,
  ORDEM_SITUACOES_RECURSO,
  ROTULO_ABA_SITUACAO_RECURSO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  ROTULO_VERTICAL_RECURSO,
  particionarMotivosVisiveis,
  resolverVerticaisRecursosAtivos,
  rotuloDiasAberto,
} from '../servicos/codigosRecursos';
import { baixarExcelRecursos, imprimirPdfRecursos } from '../servicos/exportarRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type {
  ConfiguracaoRecursoModulo,
  ContagemRecursos,
  GrupoMotivoRecurso,
  ItemListaRecurso,
  ModuloRecurso,
  SituacaoRecurso,
} from '../tipos';

export interface PropriedadesListaRecursos {
  modulo: ModuloRecurso;
}

const CONTAGEM_INICIAL: ContagemRecursos = { andamento: 0, finalizado: 0, quebra: 0 };

/** Lista de Recursos parametrizada por vertical (Defeso ou Previdenciário). */
export function ListaRecursos({ modulo }: PropriedadesListaRecursos) {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('recursos:processo:ver');
  const podeConfigurar = usePermissao('recursos:config:editar');

  const verticaisAtivos = useMemo(
    () => resolverVerticaisRecursosAtivos(config.escritorio.modulosAtivos),
    [config.escritorio.modulosAtivos],
  );
  const rotuloVertical =
    config.escritorio.rotulos[modulo] ?? ROTULO_VERTICAL_RECURSO[modulo];

  const [situacao, definirSituacao] = useState<SituacaoRecurso>('andamento');
  const [busca, definirBusca] = useState('');
  const [buscaDebounced, definirBuscaDebounced] = useState('');
  const [grupo, definirGrupo] = useState<GrupoMotivoRecurso | ''>('');
  const [motivo, definirMotivo] = useState('');
  const [regiao, definirRegiao] = useState('');
  const [ciclo, definirCiclo] = useState('');
  const [pagina, definirPagina] = useState(1);

  const [itens, definirItens] = useState<ItemListaRecurso[]>([]);
  const [total, definirTotal] = useState(0);
  const [porPagina, definirPorPagina] = useState(50);
  const [contagem, definirContagem] = useState<ContagemRecursos>(CONTAGEM_INICIAL);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [configRecurso, definirConfigRecurso] = useState<ConfiguracaoRecursoModulo>({
    motivos: [],
    criterios: [],
  });

  // Limpa filtros específicos ao trocar de vertical
  useEffect(() => {
    definirSituacao('andamento');
    definirBusca('');
    definirBuscaDebounced('');
    definirGrupo('');
    definirMotivo('');
    definirRegiao('');
    definirCiclo('');
    definirPagina(1);
  }, [modulo]);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaDebounced(busca), 250);
    return () => window.clearTimeout(t);
  }, [busca]);

  useEffect(() => {
    definirPagina(1);
  }, [situacao, buscaDebounced, grupo, motivo, regiao, ciclo]);

  // Carrega motivos da configuração do vertical para popular o filtro de Motivo
  useEffect(() => {
    let cancelado = false;
    void servicoRecursosApi
      .obterConfiguracao(modulo)
      .then((c) => {
        if (!cancelado) definirConfigRecurso(c);
      })
      .catch(() => {
        if (!cancelado) definirConfigRecurso({ motivos: [], criterios: [] });
      });
    return () => {
      cancelado = true;
    };
  }, [modulo]);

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
          motivo,
          regiao,
          ciclo: modulo === 'defeso' ? ciclo : '',
          pagina,
        });
        if (!sinal?.cancelado) {
          definirItens(r.itens);
          definirTotal(r.total);
          definirPorPagina(r.porPagina);
          definirContagem(r.contagem);
        }
      } catch (e) {
        if (!sinal?.cancelado) {
          definirErro(e instanceof Error ? e.message : 'Erro ao carregar recursos');
        }
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [modulo, situacao, buscaDebounced, grupo, motivo, regiao, ciclo, pagina],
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

  const opcoesMotivos = useMemo<OpcaoSelecao[]>(() => {
    const lista = configRecurso.motivos.filter((m) => (!grupo || m.grupo === grupo) && m.ativo);
    return lista.map((m) => ({
      valor: m.id,
      rotulo: m.rotulo,
      grupo: GRUPO_MOTIVO_META[m.grupo].rotulo,
    }));
  }, [configRecurso.motivos, grupo]);

  const selecoesFiltros = useMemo<FiltroSelecao[]>(() => {
    const lista: FiltroSelecao[] = [
      {
        id: 'grupo',
        rotulo: 'Tipo de pendência',
        valor: grupo,
        aoMudar: (v) => {
          definirGrupo(v as GrupoMotivoRecurso | '');
          definirMotivo('');
        },
        opcoes: [
          { valor: 'cliente', rotulo: GRUPO_MOTIVO_META.cliente.rotulo },
          { valor: 'sistema', rotulo: GRUPO_MOTIVO_META.sistema.rotulo },
        ],
      },
      {
        id: 'motivo',
        rotulo: 'Motivo',
        valor: motivo,
        aoMudar: definirMotivo,
        opcoes: opcoesMotivos,
      },
    ];

    if (regioes.length > 1) {
      lista.push({
        id: 'regiao',
        rotulo: `Todas as ${config.escritorio.rotulos.unidades.toLowerCase()}`,
        valor: regiao,
        aoMudar: definirRegiao,
        opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
      });
    }

    if (modulo === 'defeso' && ciclosDefeso.length > 0) {
      lista.push({
        id: 'ciclo',
        rotulo: 'Todos os ciclos',
        valor: ciclo,
        aoMudar: definirCiclo,
        opcoes: ciclosDefeso.map((c) => ({ valor: c.id, rotulo: c.rotulo })),
      });
    }

    return lista;
  }, [
    grupo,
    motivo,
    opcoesMotivos,
    regioes,
    regiao,
    config.escritorio.rotulos.unidades,
    modulo,
    ciclosDefeso,
    ciclo,
  ]);

  const temFiltro = Boolean(busca || grupo || motivo || regiao || (modulo === 'defeso' && ciclo));

  const abas: ItemAba[] = ORDEM_SITUACOES_RECURSO.map((s) => ({
    id: s,
    rotulo: ROTULO_ABA_SITUACAO_RECURSO[s],
    contador: contagem[s],
  }));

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
        id: 'motivos',
        cabecalho: 'Motivos',
        classeCabecalho: 'hidden sm:table-cell',
        classeCelula: 'hidden sm:table-cell',
        renderizar: (item) => {
          if (item.motivos.length === 0) {
            return <span className="text-texto-suave">—</span>;
          }
          const { visiveis, restantes } = particionarMotivosVisiveis(item.motivos, 2);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {visiveis.map((m) => (
                <Selo key={m.id} tom={GRUPO_MOTIVO_META[m.grupo].tom} semIcone>
                  {m.rotulo}
                </Selo>
              ))}
              {restantes.length > 0 && (
                <Dica
                  rotulo={`Mais ${restantes.length} motivos`}
                  gatilho={
                    <Selo tom="neutro" semIcone>
                      +{restantes.length}
                    </Selo>
                  }
                >
                  {restantes.map((m) => m.rotulo).join(' · ')}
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

    if (situacao === 'quebra') {
      base.push({
        id: 'encaminhado',
        cabecalho: 'Encaminhado',
        renderizar: (item) => {
          if (!item.encaminhado) {
            return <span className="text-texto-suave">—</span>;
          }
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-texto">
                {ROTULO_DESTINO_ENCAMINHAMENTO[item.encaminhado.destino]}
              </span>
              <Selo tom={item.encaminhado.recebido ? 'sucesso' : 'alerta'} semIcone>
                {item.encaminhado.recebido ? 'Recebido' : 'Aguardando'}
              </Selo>
            </div>
          );
        },
      });
    }

    return base;
  }, [situacao]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Recursos"
        trilha={['Início', 'Recursos', rotuloVertical]}
        acoes={
          verticaisAtivos.length > 1 ? (
            <div className="w-44">
              <Selecao
                aria-label="Vertical"
                valor={modulo}
                aoMudar={(v) => irPara(`/recursos/${v}`)}
                opcoes={verticaisAtivos.map((v) => ({
                  valor: v,
                  rotulo: config.escritorio.rotulos[v] ?? ROTULO_VERTICAL_RECURSO[v],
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
          definirMotivo('');
          definirRegiao('');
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
          podeConfigurar ? (
            <Botao
              variante="secundaria"
              icone="settings"
              apenasIcone
              aria-label="Configuração"
              title="Configuração"
              onClick={() => irPara(`/recursos/${modulo}/configuracao`)}
            />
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
        vazioTitulo="Nenhum recurso"
        compacta
      />
    </div>
  );
}
