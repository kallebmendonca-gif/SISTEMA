import { useMemo, useState } from 'react';
import {
  Botao,
  COLUNA_CLIENTE_FILA,
  ClienteFila,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Filtros,
  Icone,
  NumerosRecorte,
  Selo,
  Tabela,
  useAviso,
  Cartao,
} from '../../../../design-system';
import type { ColunaTabela, FiltroSelecao } from '../../../../design-system';
import {
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useCadastroManual } from '../../../../nucleo/modulos/useCadastroManual';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import {
  ESTILO_ORIGEM,
  OPCOES_NIVEL_GOV,
  OPCOES_ORIGEM,
  OPCOES_PENDENCIA,
  OPCOES_SITUACAO_GOV,
  formatarDataIsoBr,
  rotuloNivelGov,
  rotuloSituacaoGov,
  selosPendencia,
} from '../servicos/codigosClientes';
import {
  useContagemClientes,
  useIndicadores,
  useListaClientes,
  useLocalidadesRegiao,
} from '../servicos/useClientes';
import type {
  Cliente,
  FiltroPendenciaCliente,
  FiltroSituacaoCliente,
  NivelGov,
  OrigemCliente,
  ServicoClienteApiItem,
  SituacaoGov,
} from '../tipos';

const ICONE_MODULO_SERVICO: Record<string, string> = {
  defeso: 'waves',
  previdenciario: 'scale',
  recursos: 'file-check',
  judicial: 'gavel',
  closer: 'handshake',
};

const POR_PAGINA_PADRAO = 50;

/** os números no alto: os clientes ativos e cada pendência */
const RECORTES: Array<{ id: FiltroPendenciaCliente; rotulo: string }> = [
  { id: '', rotulo: 'Clientes ativos' },
  { id: 'qualquer', rotulo: 'Com pendência' },
  ...OPCOES_PENDENCIA.map((o) => ({ id: o.valor, rotulo: o.rotulo })),
];
const IDS_RECORTES = RECORTES.map((r) => r.id);

/** serviço é informação, não alerta: texto com o ícone do módulo. Cor, nesta lista, só na pendência */
function ServicosCliente({ servicos = [] }: { servicos?: ServicoClienteApiItem[] }) {
  if (servicos.length === 0) return <span className="text-texto-suave">—</span>;
  const restantes = servicos.length - 2;
  return (
    <ul className="space-y-0.5" title={servicos.map((s) => s.titulo || s.modulo).join(', ')}>
      {servicos.slice(0, 2).map((s, i) => (
        <li key={s.id} className="flex items-start gap-2 text-sm text-texto">
          <Icone
            nome={ICONE_MODULO_SERVICO[s.modulo.toLowerCase()] ?? 'briefcase'}
            tamanho={14}
            className="mt-0.5 shrink-0 text-texto-suave"
          />
          <span className="min-w-0">
            {s.titulo?.trim() || s.modulo}
            {i === 1 && restantes > 0 && <span className="text-texto-suave"> +{restantes}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function AbaListaClientes() {
  const { config } = useConfiguracao();
  const { pode: podeCadastrar } = useCadastroManual();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:ver');

  const [busca, definirBusca] = useEstadoGuardado('clientes.busca', '');
  const [regiaoId, definirRegiaoId] = useEstadoGuardado('clientes.regiaoId', '');
  const [localidadeId, definirLocalidadeId] = useEstadoGuardado('clientes.localidadeId', '');
  const [situacao, definirSituacao] = useEstadoGuardado<FiltroSituacaoCliente>('clientes.situacao', 'ativo');
  const [nivelGov, definirNivelGov] = useEstadoGuardado<'' | NivelGov>('clientes.nivelGov', '');
  const [situacaoGov, definirSituacaoGov] = useEstadoGuardado<'' | SituacaoGov>('clientes.situacaoGov', '');
  const [pendencia, definirPendencia] = useEstadoGuardado<FiltroPendenciaCliente>('clientes.pendencia', '');
  const [origem, definirOrigem] = useEstadoGuardado<'' | OrigemCliente>('clientes.origem', '');
  const [indicadoPor, definirIndicadoPor] = useEstadoGuardado('clientes.indicadoPor', '');
  const indicadores = useIndicadores();
  const [pagina, definirPagina] = useEstadoGuardado('clientes.pagina', 1);
  const [exportando, definirExportando] = useState<null | 'csv' | 'pdf'>(null);

  const { localidades } = useLocalidadesRegiao(regiaoId || undefined);

  const {
    clientes,
    total,
    pagina: paginaResposta,
    porPagina,
    carregando,
    erro,
    recarregar,
    exportarTodos,
  } = useListaClientes({
    busca,
    regiaoId,
    localidadeId,
    situacao,
    nivelGov,
    situacaoGov,
    pendencia,
    origem,
    indicadoPor,
    pagina,
    porPagina: POR_PAGINA_PADRAO,
  });

  const numeros = useContagemClientes(IDS_RECORTES, regiaoId, localidadeId);

  const guardarRolagem = useRolagemGuardada('clientes', !carregando);
  const abrir = (id: string) => {
    guardarRolagem();
    irPara(`/clientes/${id}`, { origem: 'Clientes' });
  };

  const unidadesVisiveis = useMemo(() => {
    if (
      escopo === 'minhas-unidades' &&
      usuario &&
      usuario.unidades.length > 0
    ) {
      return config.unidades.filter((u) => usuario.unidades.includes(u.id));
    }
    return config.unidades;
  }, [config.unidades, escopo, usuario]);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  function nomeRegiao(c: Cliente): string {
    return c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId;
  }

  async function exportarCsv() {
    definirExportando('csv');
    try {
      const todos = await exportarTodos();
      const cabecalho = [
        'Nome',
        'CPF',
        'Telefone',
        'Região',
        'Localidade',
        'Nível gov.br',
        'Situação gov.br',
        'Serviços',
        'Pendências',
        'Situação',
        'Cadastrado em',
      ];
      const linhas = todos.map((c) => [
        c.nome,
        c.cpf,
        c.telefone || '',
        nomeRegiao(c),
        c.localidadeNome ?? '',
        rotuloNivelGov(c.senhaGov?.nivel),
        rotuloSituacaoGov(c.senhaGov?.situacao),
        (c.servicos ?? []).map((s) => s.titulo).join(', '),
        selosPendencia(c.pendencias, c.senhaGov).map((p) => p.rotulo).join(', '),
        c.situacao === 'ativo' ? 'Ativo' : 'Inativo',
        formatarDataIsoBr(c.criadoEm),
      ]);
      const csv =
        '\uFEFF' +
        [cabecalho, ...linhas]
          .map((cols) =>
            cols.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'),
          )
          .join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `clientes-${config.escritorio.id}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      notificar({
        tom: 'sucesso',
        titulo: `Exportados ${todos.length} clientes (CSV)`,
      });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao exportar CSV',
      });
    } finally {
      definirExportando(null);
    }
  }

  async function exportarPdf() {
    definirExportando('pdf');
    try {
      const todos = await exportarTodos();
      const linhasHtml = todos
        .map((c) => {
          const servs = (c.servicos ?? []).map((s) => s.titulo).join(', ') || '—';
          const pends =
            selosPendencia(c.pendencias, c.senhaGov).map((p) => p.rotulo).join(', ') || '—';
          return `<tr>
            <td><strong>${escaparHtml(c.nome)}</strong><br/><span>${escaparHtml(c.cpf)}</span></td>
            <td>${escaparHtml(nomeRegiao(c))}${c.localidadeNome ? `<br/><span>${escaparHtml(c.localidadeNome)}</span>` : ''}</td>
            <td>${escaparHtml(c.telefone || '—')}</td>
            <td>${escaparHtml(servs)}</td>
            <td>${escaparHtml(pends)}</td>
            <td>${c.situacao === 'ativo' ? 'Ativo' : 'Inativo'}</td>
          </tr>`;
        })
        .join('');

      const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Clientes — ${escaparHtml(config.escritorio.nome)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; font-size: 11px; color: black; margin: 16px; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  p { margin: 0 0 12px; color: dimgray; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid silver; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: whitesmoke; font-weight: 600; }
  td span { color: dimgray; font-size: 10px; }
</style>
</head>
<body>
  <h1>Clientes — ${escaparHtml(config.escritorio.nome)}</h1>
  <p>Total: ${todos.length} ${todos.length === 1 ? 'registro' : 'registros'}</p>
  <table>
    <thead>
      <tr>
        <th>Nome / CPF</th>
        <th>Região / Localidade</th>
        <th>Telefone</th>
        <th>Serviços</th>
        <th>Pendências</th>
        <th>Situação</th>
      </tr>
    </thead>
    <tbody>${linhasHtml}</tbody>
  </table>
</body>
</html>`;

      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.className = 'sr-only';
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      }
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao exportar PDF',
      });
    } finally {
      definirExportando(null);
    }
  }

  const colunas: ColunaTabela<Cliente>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (c) => c.nome,
        classeCelula: `min-w-52 ${COLUNA_CLIENTE_FILA}`,
        renderizar: (c) => (
          <ClienteFila
            nome={c.nome}
            // ativo é o normal: só o inativo ganha selo
            apoio={c.situacao === 'ativo' ? c.cpf : <>{c.cpf} <Selo tom="neutro">Inativo</Selo></>}
          />
        ),
      },
      {
        id: 'regiao',
        cabecalho: `${config.escritorio.rotulos.unidade ?? 'Região'} / Localidade`,
        ordenavel: true,
        valorOrdenacao: (c) =>
          c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId,
        renderizar: (c) => (
          <>
            <span className="block">{c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId}</span>
            {c.localidadeNome && <span className="block text-xs text-texto-suave">{c.localidadeNome}</span>}
          </>
        ),
      },
      {
        id: 'servicos',
        cabecalho: 'Serviços',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell xl:whitespace-nowrap',
        renderizar: (c) => <ServicosCliente servicos={c.servicos} />,
      },
      {
        id: 'pendencias',
        cabecalho: 'Pendências',
        renderizar: (c) => {
          if (c.pendencias.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {selosPendencia(c.pendencias, c.senhaGov).map((p) => (
                <Selo key={p.chave} tom={p.tom} icone={p.icone}>
                  {p.rotulo}
                </Selo>
              ))}
            </div>
          );
        },
      },
      {
        id: 'origem',
        cabecalho: 'Origem',
        classeCabecalho: 'hidden 2xl:table-cell',
        classeCelula: 'hidden 2xl:table-cell',
        renderizar: (c) => (
          <span className="text-texto-suave">{ESTILO_ORIGEM[c.origem].rotulo}</span>
        ),
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  const selecoesFiltro = useMemo(() => {
    const lista: FiltroSelecao[] = [
      {
        id: 'regiao',
        rotulo: `Todas as ${config.escritorio.rotulos.unidades ?? 'regiões'}`,
        valor: regiaoId,
        aoMudar: (v: string) => {
          definirRegiaoId(v);
          definirLocalidadeId('');
          definirPagina(1);
        },
        opcoes: unidadesVisiveis.map((u) => ({
          valor: u.id,
          rotulo: u.nome,
        })),
      },
    ];

    if (regiaoId) {
      lista.push({
        id: 'localidade',
        rotulo: 'Todas as localidades',
        valor: localidadeId,
        aoMudar: (v: string) => {
          definirLocalidadeId(v);
          definirPagina(1);
        },
        opcoes: localidades.map((l) => ({
          valor: l.id,
          rotulo: l.nome,
        })),
      });
    }

    lista.push(
      {
        id: 'situacao',
        rotulo: 'Situação',
        valor: situacao,
        padrao: 'ativo',
        aoMudar: (v: string) => {
          definirSituacao((v || 'todos') as FiltroSituacaoCliente);
          definirPagina(1);
        },
        opcoes: [
          { valor: 'ativo', rotulo: 'Ativos' },
          { valor: 'inativo', rotulo: 'Inativos' },
          { valor: 'todos', rotulo: 'Todos' },
        ],
      },
      {
        id: 'nivelGov',
        rotulo: 'Nível gov.br',
        valor: nivelGov,
        aoMudar: (v: string) => {
          definirNivelGov(v as '' | NivelGov);
          definirPagina(1);
        },
        opcoes: OPCOES_NIVEL_GOV.map((o) => ({
          valor: o.valor,
          rotulo: o.rotulo,
        })),
      },
      {
        id: 'situacaoGov',
        rotulo: 'Situação gov.br',
        valor: situacaoGov,
        aoMudar: (v: string) => {
          definirSituacaoGov(v as '' | SituacaoGov);
          definirPagina(1);
        },
        opcoes: OPCOES_SITUACAO_GOV.map((o) => ({
          valor: o.valor,
          rotulo: o.rotulo,
        })),
      },
      {
        id: 'pendencia',
        rotulo: 'Pendência',
        valor: pendencia,
        aoMudar: (v: string) => {
          definirPendencia(v as FiltroPendenciaCliente);
          definirPagina(1);
        },
        opcoes: [
          { valor: 'qualquer', rotulo: 'Com pendência' },
          ...OPCOES_PENDENCIA.map((o) => ({
            valor: o.valor,
            rotulo: o.rotulo,
          })),
        ],
      },
      {
        id: 'origem',
        rotulo: 'Todas as origens',
        valor: origem,
        aoMudar: (v: string) => {
          definirOrigem(v as '' | OrigemCliente);
          definirPagina(1);
        },
        opcoes: OPCOES_ORIGEM.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
      },
    );
    if (indicadores.podeVer) {
      lista.push({
        id: 'indicadoPor',
        rotulo: 'Indicado por',
        valor: indicadoPor,
        aoMudar: (v: string) => {
          definirIndicadoPor(v);
          definirPagina(1);
        },
        opcoes: indicadores.pessoas.map((p) => ({ valor: p.id, rotulo: p.nome })),
      });
    }

    return lista;
  }, [
    config.escritorio.rotulos.unidades,
    regiaoId,
    localidadeId,
    localidades,
    unidadesVisiveis,
    situacao,
    nivelGov,
    situacaoGov,
    pendencia,
    origem,
    indicadoPor,
    indicadores.podeVer,
    indicadores.pessoas,
  ]);

  const temFiltro = Boolean(
    busca ||
      regiaoId ||
      localidadeId ||
      situacao !== 'ativo' ||
      nivelGov ||
      situacaoGov ||
      pendencia ||
      origem ||
      indicadoPor,
  );

  const totalPaginas = Math.max(1, Math.ceil(total / Math.max(1, porPagina)));
  const inicio = (paginaResposta - 1) * porPagina;
  const fim = Math.min(inicio + clientes.length, total);

  return (
    <div className="space-y-4">
      <NumerosRecorte
        rotulo="Clientes ativos e pendências"
        itens={RECORTES.map((r) => ({ ...r, valor: numeros[r.id] ?? null }))}
        ativo={situacao === 'ativo' ? pendencia : '-'}
        aoEscolher={(id) => {
          definirSituacao('ativo');
          definirPendencia(id as FiltroPendenciaCliente);
          definirPagina(1);
        }}
      />
      <Filtros
        busca={busca}
        aoMudarBusca={(v) => {
          definirBusca(v);
          definirPagina(1);
        }}
        placeholderBusca="Buscar por nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirBusca('');
          definirRegiaoId('');
          definirLocalidadeId('');
          definirSituacao('ativo');
          definirNivelGov('');
          definirSituacaoGov('');
          definirPendencia('');
          definirOrigem('');
          definirIndicadoPor('');
          definirPagina(1);
        }}
        selecoes={selecoesFiltro}
        acoes={
          podeCadastrar ? (
            <Botao variante="primaria" icone="plus" onClick={() => irPara('/clientes/novo')}>
              Cadastrar cliente
            </Botao>
          ) : undefined
        }
        exportar={[
          {
            id: 'excel',
            rotulo: 'Excel',
            icone: 'file-spreadsheet',
            carregando: exportando === 'csv',
            desabilitada: total === 0,
            aoEscolher: exportarCsv,
          },
          {
            id: 'pdf',
            rotulo: 'PDF',
            icone: 'printer',
            carregando: exportando === 'pdf',
            desabilitada: total === 0,
            aoEscolher: exportarPdf,
          },
        ]}
      />

      <div className="hidden md:block">
        <Tabela
          dados={clientes}
          colunas={colunas}
          obterChave={(c) => c.id}
          carregando={carregando}
          erro={erro}
          aoTentarNovamente={recarregar}
          paginacaoExterna={{
            pagina: paginaResposta,
            porPagina,
            total,
            aoMudarPagina: definirPagina,
          }}
          aoClicarLinha={(c) => abrir(c.id)}
          vazioTitulo="Nenhum cliente encontrado"
          compacta
        />
      </div>

      <div className="md:hidden space-y-3" aria-label="Lista de clientes">
        {carregando ? (
          <EstadoCarregando variante="cartoes" quantidade={4} />
        ) : erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />
        ) : clientes.length === 0 ? (
          <EstadoVazio titulo="Nenhum cliente encontrado" />
        ) : (
          <>
            <div className="space-y-2.5">
              {clientes.map((c) => {
                const pendencias = selosPendencia(c.pendencias, c.senhaGov);
                return (
                  <Cartao key={c.id} aoClicar={() => abrir(c.id)} className="space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-texto">
                          {c.nome}
                        </p>
                        <p className="text-xs tabular-nums text-texto-suave">
                          {c.cpf}
                        </p>
                      </div>
                      {c.situacao !== 'ativo' && <Selo tom="neutro">Inativo</Selo>}
                    </div>

                    <p className="text-xs text-texto-suave">
                      {[nomeRegiao(c), c.localidadeNome].filter(Boolean).join(' · ')}
                    </p>

                    {(c.servicos ?? []).length > 0 && <ServicosCliente servicos={c.servicos} />}
                    {pendencias.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {pendencias.map((p) => (
                          <Selo key={p.chave} tom={p.tom} icone={p.icone}>
                            {p.rotulo}
                          </Selo>
                        ))}
                      </div>
                    )}
                  </Cartao>
                );
              })}
            </div>

            <Cartao className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs text-texto-suave">
              <span className="tabular-nums">
                Mostrando {inicio + 1}–{fim} de {total}
              </span>
              {totalPaginas > 1 && (
                <div className="flex items-center gap-1.5">
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="chevron-left"
                    disabled={paginaResposta <= 1}
                    onClick={() => definirPagina((p) => Math.max(1, p - 1))}
                  >
                    Anterior
                  </Botao>
                  <span className="px-1.5 font-medium text-texto tabular-nums">
                    {paginaResposta} / {totalPaginas}
                  </span>
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    iconeDireita="chevron-right"
                    disabled={paginaResposta >= totalPaginas}
                    onClick={() =>
                      definirPagina((p) => Math.min(totalPaginas, p + 1))
                    }
                  >
                    Próxima
                  </Botao>
                </div>
              )}
            </Cartao>
          </>
        )}
      </div>
    </div>
  );
}
