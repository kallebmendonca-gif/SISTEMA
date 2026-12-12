import { useMemo, useState } from 'react';
import {
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Filtros,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, TomSemantico } from '../../../../design-system';
import {
  SePode,
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_ORIGEM,
  ESTILO_PENDENCIA,
  ESTILO_SITUACAO_GOV,
  OPCOES_NIVEL_GOV,
  OPCOES_ORIGEM,
  OPCOES_PENDENCIA,
  OPCOES_SITUACAO_GOV,
  formatarDataIsoBr,
  rotuloNivelGov,
  rotuloSituacaoGov,
} from '../servicos/codigosClientes';
import {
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

interface SeloServicoInfo {
  id: string;
  icone: string;
  rotuloCurto: string;
  tom: TomSemantico;
}

const ESTILO_MODULO_SERVICO: Record<
  string,
  { icone: string; rotuloCurto: string; tom: TomSemantico }
> = {
  defeso: { icone: 'waves', rotuloCurto: 'Defeso', tom: 'marca' },
  previdenciario: {
    icone: 'scale',
    rotuloCurto: 'Previdenciário',
    tom: 'info',
  },
  recursos: { icone: 'file-check', rotuloCurto: 'Recurso', tom: 'alerta' },
  judicial: { icone: 'gavel', rotuloCurto: 'Judicial', tom: 'info' },
  closer: { icone: 'handshake', rotuloCurto: 'Closer', tom: 'neutro' },
};

const POR_PAGINA_PADRAO = 50;

function mapearServicosParaSelos(
  servicos?: ServicoClienteApiItem[],
): SeloServicoInfo[] {
  if (!servicos || servicos.length === 0) return [];
  return servicos.map((serv) => {
    const chaveModulo = serv.modulo.toLowerCase();
    const cfg = ESTILO_MODULO_SERVICO[chaveModulo] ?? {
      icone: 'briefcase',
      rotuloCurto: serv.titulo || serv.modulo,
      tom: 'neutro' as TomSemantico,
    };

    const rotuloCurto = serv.titulo?.trim() || cfg.rotuloCurto;
    return {
      id: serv.id,
      icone: cfg.icone,
      rotuloCurto,
      tom: cfg.tom,
    };
  });
}

function renderizarSelosServicos(servicos: SeloServicoInfo[]) {
  if (servicos.length === 0) {
    return <span className="text-xs text-texto-suave">—</span>;
  }

  const visiveis = servicos.slice(0, 2);
  const restantes = servicos.length - visiveis.length;
  const listaCompleta = servicos.map((s) => s.rotuloCurto).join(', ');

  return (
    <div
      className="flex flex-wrap items-center gap-1"
      title={listaCompleta}
      aria-label={listaCompleta}
    >
      {visiveis.map((serv) => (
        <Selo key={serv.id} tom={serv.tom} icone={serv.icone}>
          {serv.rotuloCurto}
        </Selo>
      ))}
      {restantes > 0 && (
        <Selo tom="neutro" semIcone title={listaCompleta}>
          +{restantes}
        </Selo>
      )}
    </div>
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
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:ver');

  const [busca, definirBusca] = useState('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [localidadeId, definirLocalidadeId] = useState('');
  const [situacao, definirSituacao] = useState<FiltroSituacaoCliente>('ativo');
  const [nivelGov, definirNivelGov] = useState<'' | NivelGov>('');
  const [situacaoGov, definirSituacaoGov] = useState<'' | SituacaoGov>('');
  const [pendencia, definirPendencia] = useState<FiltroPendenciaCliente>('');
  const [origem, definirOrigem] = useState<'' | OrigemCliente>('');
  const [indicadoPor, definirIndicadoPor] = useState('');
  const indicadores = useIndicadores();
  const [pagina, definirPagina] = useState(1);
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
        c.pendencias.map((p) => ESTILO_PENDENCIA[p].rotulo).join(', '),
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
            c.pendencias.map((p) => ESTILO_PENDENCIA[p].rotulo).join(', ') || '—';
          return `<tr>
            <td><strong>${escaparHtml(c.nome)}</strong><br/><span>${escaparHtml(c.cpf)}</span></td>
            <td>${escaparHtml(nomeRegiao(c))}${c.localidadeNome ? `<br/><span>${escaparHtml(c.localidadeNome)}</span>` : ''}</td>
            <td>${escaparHtml(c.telefone || '—')}</td>
            <td>${escaparHtml(rotuloNivelGov(c.senhaGov?.nivel))}<br/><span>${escaparHtml(rotuloSituacaoGov(c.senhaGov?.situacao))}</span></td>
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
        <th>Gov.br</th>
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
        classeCelula: 'max-w-48',
        renderizar: (c) => (
          <div className="flex flex-col min-w-0 max-w-48">
            <span className="font-medium text-texto truncate">{c.nome}</span>
            <span className="text-xs tabular-nums text-texto-suave">
              {c.cpf}
            </span>
          </div>
        ),
      },
      {
        id: 'regiao',
        cabecalho: `${config.escritorio.rotulos.unidade ?? 'Região'} / Localidade`,
        ordenavel: true,
        valorOrdenacao: (c) =>
          c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId,
        classeCelula: 'max-w-36',
        renderizar: (c) => (
          <div className="flex flex-col min-w-0 max-w-36">
            <span className="text-sm text-texto truncate">
              {c.regiaoNome || mapaUnidades[c.regiaoId] || c.regiaoId}
            </span>
            <span className="text-xs text-texto-suave truncate">
              {c.localidadeNome || '—'}
            </span>
          </div>
        ),
      },
      {
        id: 'telefone',
        cabecalho: 'Telefone',
        classeCelula: 'whitespace-nowrap',
        renderizar: (c) => (
          <span className="text-sm tabular-nums text-texto">
            {c.telefone || '—'}
          </span>
        ),
      },
      {
        id: 'gov',
        cabecalho: 'Gov.br',
        renderizar: (c) => {
          const nivel = c.senhaGov?.nivel ?? 'nao_identificado';
          const sit = c.senhaGov?.situacao ?? 'aguardando';
          const estNivel = ESTILO_NIVEL_GOV[nivel];
          const estSit = ESTILO_SITUACAO_GOV[sit];
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Selo tom={estNivel.tom}>{estNivel.rotulo}</Selo>
              <span className="text-xs text-texto-suave whitespace-nowrap">
                {estSit.rotulo}
              </span>
            </div>
          );
        },
      },
      {
        id: 'servicos',
        cabecalho: 'Serviços',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell',
        renderizar: (c) =>
          renderizarSelosServicos(mapearServicosParaSelos(c.servicos)),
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
              {c.pendencias.map((p) => {
                const cfg = ESTILO_PENDENCIA[p];
                return (
                  <Selo key={p} tom={cfg.tom} icone={cfg.icone}>
                    {cfg.rotulo}
                  </Selo>
                );
              })}
            </div>
          );
        },
      },
      {
        id: 'origem',
        cabecalho: 'Origem',
        classeCabecalho: 'hidden xl:table-cell',
        classeCelula: 'hidden xl:table-cell',
        renderizar: (c) => (
          <Selo tom={ESTILO_ORIGEM[c.origem].tom}>{ESTILO_ORIGEM[c.origem].rotulo}</Selo>
        ),
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (c) => (
          <Selo tom={c.situacao === 'ativo' ? 'sucesso' : 'neutro'}>
            {c.situacao === 'ativo' ? 'Ativo' : 'Inativo'}
          </Selo>
        ),
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  const selecoesFiltro = useMemo(() => {
    const lista = [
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
          { valor: 'qualquer', rotulo: 'Qualquer pendência' },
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-texto-suave tabular-nums">
          <span>
            {total} {total === 1 ? 'cliente' : 'clientes'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="file-spreadsheet"
            carregando={exportando === 'csv'}
            disabled={total === 0 || exportando !== null}
            onClick={() => void exportarCsv()}
          >
            Exportar Excel
          </Botao>
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="printer"
            carregando={exportando === 'pdf'}
            disabled={total === 0 || exportando !== null}
            onClick={() => void exportarPdf()}
          >
            Exportar PDF
          </Botao>
          <SePode permissao="clientes:cliente:criar">
            <Botao
              variante="primaria"
              tamanho="sm"
              icone="plus"
              onClick={() => irPara('/clientes/novo')}
            >
              Cadastrar cliente
            </Botao>
          </SePode>
        </div>
      </div>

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
          aoClicarLinha={(c) => irPara(`/clientes/${c.id}`)}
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
                const servicos = mapearServicosParaSelos(c.servicos);
                const estNivel =
                  ESTILO_NIVEL_GOV[c.senhaGov?.nivel ?? 'nao_identificado'];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => irPara(`/clientes/${c.id}`)}
                    className="w-full rounded-lg border border-borda bg-superficie p-3.5 text-left space-y-2.5 transition-colors hover:bg-superficie-elevada/50 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-texto truncate">
                          {c.nome}
                        </p>
                        <p className="text-xs tabular-nums text-texto-suave">
                          {c.cpf}
                        </p>
                      </div>
                      <Selo tom={c.situacao === 'ativo' ? 'sucesso' : 'neutro'}>
                        {c.situacao === 'ativo' ? 'Ativo' : 'Inativo'}
                      </Selo>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-texto truncate">{nomeRegiao(c)}</p>
                        <p className="text-texto-suave truncate">
                          {c.localidadeNome || '—'}
                        </p>
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-texto tabular-nums truncate">
                          {c.telefone || '—'}
                        </p>
                        <p className="text-texto-suave truncate">
                          gov.br {estNivel.rotulo}
                        </p>
                      </div>
                    </div>

                    {(servicos.length > 0 || c.pendencias.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-borda">
                        {servicos.length > 0 && renderizarSelosServicos(servicos)}
                        {c.pendencias.map((p) => {
                          const cfg = ESTILO_PENDENCIA[p];
                          return (
                            <Selo key={p} tom={cfg.tom} icone={cfg.icone}>
                              {cfg.rotulo}
                            </Selo>
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borda bg-superficie px-3.5 py-2.5 text-xs text-texto-suave">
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
            </div>
          </>
        )}
      </div>
    </div>
  );
}
