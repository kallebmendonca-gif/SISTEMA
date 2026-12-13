import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Abas,
  Botao,
  CabecalhoPagina,
  EstadoVazio,
  Filtros,
  Selecao,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import {
  formatarDataIsoBr,
  formatarMoedaSimples,
} from '../../../gerais/clientes/servicos/codigosClientes';
import {
  ID_ABA_TRATAR,
  notificacaoVencida,
  ORDEM_SITUACOES,
  pendenciasPreparacao,
  ROTULO_ABA_TRATAR,
  ROTULO_TIPO_CLIENTE,
  ROTULO_SITUACAO_RGP,
  SITUACOES_DEFESO,
  TOM_SITUACAO_RGP,
  type SetorTratamentoDefeso,
  type SituacaoRgp,
} from '../servicos/codigosDefeso';
import { AbaTratamentoDefeso } from '../componentes/AbaTratamentoDefeso';
import { useCicloDefeso } from '../servicos/useCicloDefeso';
import { useTratamentoDefeso } from '../servicos/useTratamentoDefeso';
import type { ServicoDefeso, SituacaoDefeso, TipoClienteDefeso } from '../tipos';

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

export default function TelaDefeso() {
  const { config } = useConfiguracao();
  const { irPara, buscaAtual } = useNavegacao();
  const parametros = useParametrosRota<{ ciclo: string }>();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('defeso:cliente:ver');
  const veDinheiro = usePermissao('defeso:pagamento:ver');
  const podeConfigurar = usePermissao('defeso:config:editar');

  // o mais novo primeiro
  const ciclos = useMemo(
    () => [...config.defeso.ciclos].sort((a, b) => b.id.localeCompare(a.id)),
    [config.defeso.ciclos],
  );
  const ciclo = ciclos.find((c) => c.id === parametros.ciclo) ?? ciclos[0];

  useEffect(() => {
    if (ciclo && parametros.ciclo !== ciclo.id) irPara(`/defeso/${ciclo.id}`);
  }, [ciclo, parametros.ciclo, irPara]);

  const abaPedida = new URLSearchParams(buscaAtual).get('aba');
  const [abaAtiva, definirAbaAtiva] = useState<SituacaoDefeso | '' | typeof ID_ABA_TRATAR>(() =>
    abaPedida === ID_ABA_TRATAR ? ID_ABA_TRATAR : '',
  );

  useEffect(() => {
    if (abaPedida === ID_ABA_TRATAR) {
      definirAbaAtiva(ID_ABA_TRATAR);
    }
  }, [abaPedida]);

  const naAbaTratar = abaAtiva === ID_ABA_TRATAR;
  const situacao: SituacaoDefeso | '' = naAbaTratar ? '' : abaAtiva;

  const [regiaoId, definirRegiaoId] = useState('');
  const [tipo, definirTipo] = useState<TipoClienteDefeso | ''>('');
  const [pendencia, definirPendencia] = useState<'reap' | 'gps' | ''>('');
  const [aviso, definirAviso] = useState<'' | 'saldo' | 'vencidos'>('');
  const [busca, definirBusca] = useState('');
  const [pagina, definirPagina] = useState(1);

  const [buscaTratamento, definirBuscaTratamento] = useState('');
  const [setorTratamento, definirSetorTratamento] = useState<SetorTratamentoDefeso | ''>('');
  const [rgpTratamento, definirRgpTratamento] = useState<SituacaoRgp | ''>('');
  const [regiaoTratamento, definirRegiaoTratamento] = useState('');
  const [paginaTratamento, definirPaginaTratamento] = useState(1);

  // trocar ciclo ou filtro volta para a primeira página
  useEffect(() => definirPagina(1), [ciclo?.id, situacao, regiaoId, tipo, pendencia, aviso, busca]);
  useEffect(
    () => definirPaginaTratamento(1),
    [ciclo?.id, buscaTratamento, setorTratamento, rgpTratamento, regiaoTratamento],
  );

  const lista = useCicloDefeso({
    ciclo: ciclo?.id ?? '',
    situacao,
    regiaoId,
    tipo,
    pendencia,
    saldo: aviso === 'saldo',
    vencidos: aviso === 'vencidos',
    busca,
    pagina,
  });

  const tratamento = useTratamentoDefeso({
    ciclo: ciclo?.id ?? '',
    busca: naAbaTratar ? buscaTratamento : '',
    setor: naAbaTratar ? setorTratamento : '',
    rgp: naAbaTratar ? rgpTratamento : '',
    regiaoId: naAbaTratar ? regiaoTratamento : '',
    pagina: naAbaTratar ? paginaTratamento : 1,
  });

  // a base escolhe só entre as regiões dela
  const regioes = useMemo(
    () =>
      escopo === 'todas'
        ? config.unidades
        : config.unidades.filter((u) => usuario?.unidades.includes(u.id)),
    [config.unidades, escopo, usuario],
  );

  const totalCiclo = ORDEM_SITUACOES.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0);
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todos', contador: totalCiclo },
    ...ORDEM_SITUACOES.map((s) => ({
      id: s,
      rotulo: SITUACOES_DEFESO[s].rotulo,
      contador: lista.contagem[s] ?? 0,
    })),
    { id: ID_ABA_TRATAR, rotulo: ROTULO_ABA_TRATAR, contador: tratamento.totalAba },
  ];

  const colunas = useMemo<ColunaTabela<ServicoDefeso>[]>(() => {
    const base: ColunaTabela<ServicoDefeso>[] = [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (s) => <CelulaCliente s={s} veDinheiro={veDinheiro} />,
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (s) => <Selo tom={SITUACOES_DEFESO[s.situacao].tom}>{SITUACOES_DEFESO[s.situacao].rotulo}</Selo>,
      },
      {
        id: 'rgp',
        cabecalho: 'RGP',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (s) =>
          s.rgpSituacao ? (
            <div className="space-y-0.5">
              <Selo tom={TOM_SITUACAO_RGP[s.rgpSituacao]}>{ROTULO_SITUACAO_RGP[s.rgpSituacao]}</Selo>
              {s.setor && <p className="text-xs text-texto-suave">{s.setor}</p>}
            </div>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
      {
        id: 'requerimento',
        cabecalho: 'Requerimento',
        classeCabecalho: 'hidden md:table-cell',
        classeCelula: 'hidden md:table-cell',
        renderizar: (s) =>
          s.requerimentoEm ? (
            <div className="text-xs tabular-nums">
              <p className="text-texto">{formatarDataIsoBr(s.requerimentoEm)}</p>
              {s.protocolo && <p className="text-texto-suave">{s.protocolo}</p>}
            </div>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      },
      {
        id: 'detalhe',
        cabecalho: 'Detalhe',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell',
        renderizar: (s) => <Detalhe s={s} />,
      },
    ];
    if (veDinheiro) {
      base.push({
        id: 'saldo',
        cabecalho: 'Saldo',
        alinhamento: 'direita',
        renderizar: (s) =>
          s.saldo && s.saldo > 0 ? (
            <span className="tabular-nums font-medium text-perigo">{formatarMoedaSimples(s.saldo)}</span>
          ) : (
            <span className="text-texto-suave">—</span>
          ),
      });
    }
    return base;
  }, [veDinheiro]);

  if (!ciclo) {
    return (
      <div className="space-y-6">
        <CabecalhoPagina
          titulo={config.escritorio.rotulos.defeso ?? 'Defeso'}
          acoes={
            podeConfigurar ? (
              <Botao variante="secundaria" icone="settings" onClick={() => irPara('/defeso/configuracao')}>
                Configuração
              </Botao>
            ) : undefined
          }
        />
        <EstadoVazio icone="waves" titulo="Nenhum ciclo configurado" />
      </div>
    );
  }

  const { avisos } = lista;
  const temFiltro = Boolean(regiaoId || tipo || pendencia || aviso || busca);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={config.escritorio.rotulos.defeso ?? 'Defeso'}
        acoes={
          <div className="flex items-center gap-2">
            <Selecao
              aria-label="Ciclo"
              opcoes={ciclos.map((c) => ({ valor: c.id, rotulo: c.rotulo }))}
              valor={ciclo.id}
              aoMudar={(id) => irPara(`/defeso/${id}`)}
            />
            {podeConfigurar && (
              <Botao variante="secundaria" icone="settings" onClick={() => irPara('/defeso/configuracao')}>
                Configuração
              </Botao>
            )}
          </div>
        }
      />

      {!naAbaTratar && (avisos.vencidos > 0 || avisos.devem > 0) && (
        <div className="space-y-2">
          {avisos.vencidos > 0 && (
            <Aviso tom="perigo" ativo={aviso === 'vencidos'} aoAlternar={() => definirAviso(aviso === 'vencidos' ? '' : 'vencidos')}>
              {avisos.vencidos} {avisos.vencidos === 1 ? 'notificação vencida' : 'notificações vencidas'}
            </Aviso>
          )}
          {avisos.devem > 0 && (
            <Aviso tom="perigo" ativo={aviso === 'saldo'} aoAlternar={() => definirAviso(aviso === 'saldo' ? '' : 'saldo')}>
              {avisos.devem} {avisos.devem === 1 ? 'cliente deve' : 'clientes devem'} saldo remanescente
              {avisos.saldo !== null && `: ${formatarMoedaSimples(avisos.saldo)}`}
            </Aviso>
          )}
        </div>
      )}

      <Abas
        itens={abas}
        ativa={abaAtiva}
        aoSelecionar={(id) => {
          const proxima = id as SituacaoDefeso | '' | typeof ID_ABA_TRATAR;
          definirAbaAtiva(proxima);
          if (abaPedida === ID_ABA_TRATAR && proxima !== ID_ABA_TRATAR) {
            irPara(`/defeso/${ciclo.id}`, { substituir: true });
          }
        }}
      />

      {naAbaTratar ? (
        <AbaTratamentoDefeso
          itens={tratamento.itens}
          total={tratamento.total}
          pagina={tratamento.pagina}
          porPagina={tratamento.porPagina}
          carregando={tratamento.carregando}
          erro={tratamento.erro}
          recarregar={tratamento.recarregar}
          busca={buscaTratamento}
          aoMudarBusca={definirBuscaTratamento}
          setor={setorTratamento}
          aoMudarSetor={definirSetorTratamento}
          rgp={rgpTratamento}
          aoMudarRgp={definirRgpTratamento}
          regiaoId={regiaoTratamento}
          aoMudarRegiaoId={definirRegiaoTratamento}
          aoMudarPagina={definirPaginaTratamento}
          regioes={regioes}
          rotuloUnidades={config.escritorio.rotulos.unidades ?? 'regiões'}
          aoAbrirItem={(item) => irPara(`/defeso/${ciclo.id}/tratar/${item.servicoId}`)}
        />
      ) : (
        <>
          <Filtros
            busca={busca}
            aoMudarBusca={definirBusca}
            placeholderBusca="Nome, CPF ou protocolo"
            temFiltroAtivo={temFiltro}
            aoLimpar={() => {
              definirRegiaoId('');
              definirTipo('');
              definirPendencia('');
              definirAviso('');
              definirBusca('');
            }}
            selecoes={[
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
              {
                id: 'tipo',
                rotulo: 'Todas as classificações',
                valor: tipo,
                aoMudar: (v: string) => definirTipo(v as TipoClienteDefeso | ''),
                opcoes: [
                  { valor: 'metade', rotulo: 'Metade' },
                  { valor: 'manutencao', rotulo: 'Aditivo/Manutenção' },
                ],
              },
              {
                id: 'pendencia',
                rotulo: 'Com e sem pendência',
                valor: pendencia,
                aoMudar: (v: string) => definirPendencia(v as 'reap' | 'gps' | ''),
                opcoes: [
                  { valor: 'reap', rotulo: 'Falta REAP' },
                  { valor: 'gps', rotulo: 'Falta GPS' },
                ],
              },
            ]}
          />

          <Tabela
            contagem={false}
            dados={lista.servicos}
            colunas={colunas}
            obterChave={(s) => s.id}
            carregando={lista.carregando}
            erro={lista.erro}
            aoTentarNovamente={lista.recarregar}
            paginacaoExterna={{
              pagina: lista.pagina,
              porPagina: lista.porPagina,
              total: lista.total,
              aoMudarPagina: definirPagina,
            }}
            aoClicarLinha={(s) => irPara(`/defeso/${ciclo?.id ?? parametros.ciclo}/${s.id}`)}
            vazioTitulo={totalCiclo === 0 && !temFiltro ? 'Nenhum cliente no ciclo' : 'Nenhum cliente encontrado'}
            compacta
          />
        </>
      )}
    </div>
  );
}

function CelulaCliente({ s, veDinheiro }: { s: ServicoDefeso; veDinheiro: boolean }) {
  const pend = pendenciasPreparacao(s);
  const semSenha = s.govSituacao !== 'aprovado' || !['prata', 'ouro'].includes(s.govNivel);
  return (
    <div className="min-w-0 space-y-0.5">
      <p className={`truncate font-medium ${s.deve ? 'text-perigo' : 'text-texto'}`}>{s.nome}</p>
      <p className="truncate text-xs text-texto-suave tabular-nums">
        {formatarCpf(s.cpf)} · {s.localidadeNome}
        {s.regiaoCodigo !== null ? ` · Região ${s.regiaoCodigo}` : ''}
        {s.tipoCliente ? ` · ${ROTULO_TIPO_CLIENTE[s.tipoCliente]}` : ''}
      </p>
      {(pend.length > 0 || semSenha || (s.deve && !veDinheiro)) && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {pend.map((p) => (
            <Selo key={p} tom="alerta" semIcone>
              Falta {p}
            </Selo>
          ))}
          {semSenha && (
            <Selo tom="alerta" semIcone>
              Senha Gov
            </Selo>
          )}
          {s.deve && !veDinheiro && (
            <Selo tom="perigo" semIcone>
              Deve saldo
            </Selo>
          )}
        </div>
      )}
    </div>
  );
}

function Detalhe({ s }: { s: ServicoDefeso }) {
  if (s.situacao === 'notificado') {
    const vencida = notificacaoVencida(s.prazoNotificacao);
    return (
      <div className="text-xs">
        {s.exigencia && <p className="text-texto line-clamp-2">{s.exigencia}</p>}
        {s.prazoNotificacao && (
          <p className={`tabular-nums ${vencida ? 'font-medium text-perigo' : 'text-alerta'}`}>
            {vencida ? 'Venceu em' : 'Prazo'} {formatarDataIsoBr(s.prazoNotificacao)}
          </p>
        )}
      </div>
    );
  }
  if (s.situacao === 'deferido' && s.deferidoEm) {
    return <span className="text-xs tabular-nums text-texto-suave">Deferido em {formatarDataIsoBr(s.deferidoEm)}</span>;
  }
  if (s.situacao === 'indeferido' && s.motivo) {
    return <span className="text-xs text-perigo line-clamp-2">{s.motivo}</span>;
  }
  return <span className="text-texto-suave">—</span>;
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
  children: ReactNode;
}) {
  const cores =
    tom === 'perigo'
      ? 'border-perigo/40 bg-perigo-suave/60 text-perigo'
      : 'border-alerta/40 bg-alerta-suave text-alerta';
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2 text-sm ${cores}`}>
      <span className="font-medium">{children}</span>
      <Botao variante="secundaria" tamanho="sm" onClick={aoAlternar}>
        {ativo ? 'Mostrar todos' : 'Ver'}
      </Botao>
    </div>
  );
}
