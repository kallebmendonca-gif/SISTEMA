import { useMemo, useState } from 'react';
import {
  Botao,
  Caixa,
  Filtros,
  Icone,
  Selo,
  Tabela,
  formatarDataBr,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import {
  SePode,
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { obterPendenciasCliente } from '../servicos/regrasClientes';
import { useListaClientes } from '../servicos/useClientes';
import type { Cliente, NivelGov, TipoPendenciaCliente } from '../tipos';

const ICONES_SERVICOS: Record<string, { icone: string; rotulo: string }> = {
  defeso: { icone: 'waves', rotulo: 'Defeso' },
  previdenciario: { icone: 'scale', rotulo: 'Previdenciário' },
  recursos: { icone: 'file-check', rotulo: 'Recursos' },
  judicial: { icone: 'gavel', rotulo: 'Judicial' },
};

const SELOS_PENDENCIA: Record<
  TipoPendenciaCliente,
  { rotulo: string; tom: 'alerta' | 'perigo'; icone: string }
> = {
  sem_senha_gov: {
    rotulo: 'Sem Senha Gov',
    tom: 'alerta',
    icone: 'key',
  },
  conta_bronze: {
    rotulo: 'Conta Bronze',
    tom: 'perigo',
    icone: 'alert',
  },
  saldo_devedor: {
    rotulo: 'Saldo devedor',
    tom: 'alerta',
    icone: 'wallet',
  },
};

export function AbaListaClientes() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:ver');

  const [busca, definirBusca] = useState('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [situacao, definirSituacao] = useState<'' | 'ativo' | 'inativo'>('');
  const [nivelGov, definirNivelGov] = useState<'' | NivelGov | 'sem_senha'>('');
  const [comPendencia, definirComPendencia] = useState(false);

  const { clientes, resumosFinanceiros, carregando, erro, recarregar } =
    useListaClientes({
      busca,
      regiaoId,
      situacao,
      nivelGov,
      comPendencia,
    });

  const unidadesVisiveis = useMemo(() => {
    if (escopo === 'minhas-unidades' && usuario) {
      return config.unidades.filter((u) => usuario.unidades.includes(u.id));
    }
    return config.unidades;
  }, [config.unidades, escopo, usuario]);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  function exportarCsv() {
    const cabecalho = [
      'Nome',
      'CPF',
      'Telefone',
      'Região',
      'Localidade',
      'Situação',
      'Nível gov.br',
      'Cadastrado em',
    ];
    const linhas = clientes.map((c) => [
      c.nome,
      c.cpf,
      c.telefone,
      mapaUnidades[c.regiaoId] ?? c.regiaoId,
      c.localidade ?? '',
      c.situacao === 'ativo' ? 'Ativo' : 'Inativo',
      c.senhaGov?.definida ? c.senhaGov.nivel : 'Sem senha',
      formatarDataBr(c.criadoEm),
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
      titulo: `Exportados ${clientes.length} clientes (CSV)`,
    });
  }

  function exportarPdf() {
    window.print();
  }

  const colunas: ColunaTabela<Cliente>[] = useMemo(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        ordenavel: true,
        valorOrdenacao: (c) => c.nome,
        renderizar: (c) => (
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-medium text-texto truncate">{c.nome}</span>
            {c.situacao === 'inativo' && <Selo tom="neutro">Inativo</Selo>}
          </div>
        ),
      },
      {
        id: 'cpf',
        cabecalho: 'CPF',
        ordenavel: true,
        valorOrdenacao: (c) => c.cpf,
        renderizar: (c) => (
          <span className="tabular-nums whitespace-nowrap text-texto">
            {c.cpf}
          </span>
        ),
      },
      {
        id: 'telefone',
        cabecalho: 'Telefone',
        renderizar: (c) => (
          <span className="tabular-nums whitespace-nowrap text-texto-suave">
            {c.telefone}
          </span>
        ),
      },
      {
        id: 'regiao',
        cabecalho: `${config.escritorio.rotulos.unidade ?? 'Região'} / Localidade`,
        ordenavel: true,
        valorOrdenacao: (c) => mapaUnidades[c.regiaoId] ?? c.regiaoId,
        renderizar: (c) => (
          <div className="flex flex-col whitespace-nowrap">
            <span className="text-sm text-texto">
              {mapaUnidades[c.regiaoId] ?? c.regiaoId}
            </span>
            {c.localidade && (
              <span className="text-xs text-texto-suave">{c.localidade}</span>
            )}
          </div>
        ),
      },
      {
        id: 'servicos',
        cabecalho: 'Serviços',
        renderizar: (c) => {
          const lista = resumosFinanceiros[c.id]?.servicosAtivos ?? [];
          if (lista.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          return (
            <div className="flex items-center gap-1.5">
              {lista.map((modId) => {
                const info = ICONES_SERVICOS[modId];
                if (!info) return null;
                return (
                  <span
                    key={modId}
                    title={info.rotulo}
                    aria-label={info.rotulo}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-borda bg-superficie-elevada text-texto-suave"
                  >
                    <Icone nome={info.icone} tamanho={14} />
                  </span>
                );
              })}
            </div>
          );
        },
      },
      {
        id: 'pendencias',
        cabecalho: 'Pendências',
        renderizar: (c) => {
          const saldo = resumosFinanceiros[c.id]?.saldoRemanescente ?? 0;
          const pendencias = obterPendenciasCliente(c, saldo);
          if (pendencias.length === 0) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {pendencias.map((p) => {
                const cfg = SELOS_PENDENCIA[p];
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
        id: 'criadoEm',
        cabecalho: 'Cadastrado em',
        ordenavel: true,
        valorOrdenacao: (c) => c.criadoEm,
        renderizar: (c) => (
          <span className="tabular-nums whitespace-nowrap text-texto-suave">
            {formatarDataBr(c.criadoEm)}
          </span>
        ),
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades, resumosFinanceiros],
  );

  const temFiltro = Boolean(
    busca || regiaoId || situacao || nivelGov || comPendencia,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-texto-suave tabular-nums">
          <span>
            {clientes.length}{' '}
            {clientes.length === 1 ? 'cliente' : 'clientes'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="file-spreadsheet"
            onClick={exportarCsv}
            disabled={clientes.length === 0}
          >
            Exportar Excel
          </Botao>
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="printer"
            onClick={exportarPdf}
            disabled={clientes.length === 0}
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
        aoMudarBusca={definirBusca}
        placeholderBusca="Buscar por nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirBusca('');
          definirRegiaoId('');
          definirSituacao('');
          definirNivelGov('');
          definirComPendencia(false);
        }}
        selecoes={[
          {
            id: 'regiao',
            rotulo: `Todas as ${config.escritorio.rotulos.unidades ?? 'regiões'}`,
            valor: regiaoId,
            aoMudar: definirRegiaoId,
            opcoes: unidadesVisiveis.map((u) => ({
              valor: u.id,
              rotulo: u.nome,
            })),
          },
          {
            id: 'situacao',
            rotulo: 'Todas as situações',
            valor: situacao,
            aoMudar: (v) => definirSituacao(v as '' | 'ativo' | 'inativo'),
            opcoes: [
              { valor: 'ativo', rotulo: 'Ativo' },
              { valor: 'inativo', rotulo: 'Inativo' },
            ],
          },
          {
            id: 'nivelGov',
            rotulo: 'Nível gov.br',
            valor: nivelGov,
            aoMudar: (v) =>
              definirNivelGov(v as '' | NivelGov | 'sem_senha'),
            opcoes: [
              { valor: 'ouro', rotulo: 'Ouro' },
              { valor: 'prata', rotulo: 'Prata' },
              { valor: 'bronze', rotulo: 'Bronze' },
              { valor: 'nao_identificado', rotulo: 'Não identificado' },
              { valor: 'sem_senha', rotulo: 'Sem Senha Gov' },
            ],
          },
        ]}
        acoes={
          <div className="flex items-center px-1">
            <Caixa
              rotulo="Com pendência"
              marcado={comPendencia}
              aoMudar={definirComPendencia}
            />
          </div>
        }
      />

      <Tabela
        dados={clientes}
        colunas={colunas}
        obterChave={(c) => c.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        itensPorPagina={10}
        aoClicarLinha={(c) => irPara(`/clientes/${c.id}`)}
        vazioTitulo="Nenhum cliente encontrado"
      />
    </div>
  );
}
