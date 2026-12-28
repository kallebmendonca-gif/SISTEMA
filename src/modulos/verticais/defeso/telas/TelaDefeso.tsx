import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import {
  Abas,
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  CabecalhoPagina,
  ClienteFila,
  EstadoVazio,
  Filtros,
  PrazoFila,
  Selecao,
  Selo,
  Tabela,
  Mensagem,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { useServicoAberto } from '../../../../nucleo/servico';
import {
  ID_ABA_METAS,
  ID_ABA_TRATAR,
  ORDEM_SITUACOES,
  pendenciasPreparacao,
  ROTULO_ABA_TRATAR,
  ROTULO_SETOR_TRATAMENTO,
  ROTULO_SITUACAO_RGP,
  SITUACOES_DEFESO,
  SITUACOES_RGP_TRATAMENTO,
  type SetorTratamentoDefeso,
  type SituacaoRgp,
} from '../servicos/codigosDefeso';
import { MetasDefeso } from '../componentes/MetasDefeso';
import { useCicloDefeso } from '../servicos/useCicloDefeso';
import { guardarCicloAtualDefeso, lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { useTratamentoDefeso } from '../servicos/useTratamentoDefeso';
import type { ItemTratamentoDefeso, ServicoDefeso, SituacaoDefeso, TipoClienteDefeso } from '../tipos';
import { rotuloCiclo } from '../servicos/codigosDefeso';

const POR_PAGINA = 50;

type EtapaFila = SituacaoDefeso | typeof ID_ABA_TRATAR | '';
/** quem segue no ciclo ou quem ainda aguarda o tratamento do RGP */
type LinhaFila = { id: string; clienteId: string } & (
  | { servico: ServicoDefeso; tratar?: undefined }
  | { servico?: undefined; tratar: ItemTratamentoDefeso }
);

const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

export default function TelaDefeso() {
  const { config } = useConfiguracao();
  const { irPara, buscaAtual } = useNavegacao();
  const { abrirNaFicha } = useServicoAberto();
  const parametros = useParametrosRota<{ ciclo: string }>();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('defeso:cliente:ver');

  // o mais novo primeiro
  const ciclos = useMemo(
    () => [...config.defeso.ciclos].sort((a, b) => b.id.localeCompare(a.id)),
    [config.defeso.ciclos],
  );
  // sem ciclo no endereço (vindo do menu), abre o último escolhido
  const guardado = lerCicloAtualDefeso();
  const ciclo =
    ciclos.find((c) => c.id === parametros.ciclo) ?? ciclos.find((c) => c.id === guardado) ?? ciclos[0];

  useEffect(() => {
    if (!ciclo) return;
    guardarCicloAtualDefeso(ciclo.id);
    if (parametros.ciclo !== ciclo.id) irPara(`/defeso/${ciclo.id}${buscaAtual}`, { substituir: true });
  }, [ciclo, parametros.ciclo, irPara, buscaAtual]);

  const naAbaMetas = new URLSearchParams(buscaAtual).get('aba') === ID_ABA_METAS;
  // guardados: ao voltar da ficha, a fila está como ficou
  const [etapa, definirEtapa] = useEstadoGuardado<EtapaFila>('defeso.etapa', '');
  const tratando = etapa === ID_ABA_TRATAR;
  const situacao = etapa === ID_ABA_TRATAR ? '' : etapa;

  const [regiaoId, definirRegiaoId] = useEstadoGuardado('defeso.regiaoId', '');
  const [tipo, definirTipo] = useEstadoGuardado<TipoClienteDefeso | ''>('defeso.tipo', '');
  const [pendencia, definirPendencia] = useEstadoGuardado<'reap' | 'gps' | ''>('defeso.pendencia', '');
  const [aviso, definirAviso] = useEstadoGuardado<'' | 'vencidos'>('defeso.aviso', '');
  const [busca, definirBusca] = useEstadoGuardado('defeso.busca', '');
  const [pagina, definirPagina] = useEstadoGuardado('defeso.pagina', 1);

  const [setor, definirSetor] = useEstadoGuardado<SetorTratamentoDefeso | ''>('defeso.setor', '');
  const [rgp, definirRgp] = useEstadoGuardado<SituacaoRgp | ''>('defeso.rgp', '');

  const limparFiltros = () => {
    definirRegiaoId('');
    definirTipo('');
    definirPendencia('');
    definirAviso('');
    definirBusca('');
    definirSetor('');
    definirRgp('');
  };
  useEtapaPedida((pedida) => {
    limparFiltros();
    definirEtapa(pedida as EtapaFila);
  });

  // trocar ciclo ou filtro volta para a primeira página
  const recorte = [ciclo?.id, etapa, regiaoId, tipo, pendencia, aviso, busca, setor, rgp].join('|');
  const [recorteDaPagina, definirRecorteDaPagina] = useEstadoGuardado('defeso.recorte', recorte);
  useEffect(() => {
    if (recorte === recorteDaPagina) return;
    definirRecorteDaPagina(recorte);
    definirPagina(1);
  }, [recorte, recorteDaPagina, definirRecorteDaPagina, definirPagina]);
  const lista = useCicloDefeso({
    ciclo: ciclo?.id ?? '',
    situacao,
    regiaoId,
    tipo,
    pendencia,
    vencidos: aviso === 'vencidos',
    busca,
  });
  const tratamento = useTratamentoDefeso({ ciclo: ciclo?.id ?? '', busca, regiaoId });
  const carregando = lista.carregando || tratamento.carregando;
  const guardarRolagem = useRolagemGuardada('defeso', !carregando);

  // quem tem prazo, depois quem aguarda tratamento, depois o caminho do ciclo
  const linhas = useMemo<LinhaFila[]>(() => {
    const doCiclo = lista.servicos.map((s) => ({ id: s.id, clienteId: s.clienteId, servico: s }));
    const aTratar = (itens: ItemTratamentoDefeso[]) => itens.map((t) => ({ id: t.servicoId, clienteId: t.clienteId, tratar: t }));
    if (tratando) {
      return aTratar(tratamento.itens.filter((t) => (!setor || t.setor === setor) && (!rgp || t.rgp.situacao === rgp)));
    }
    // estes filtros são de quem já segue no ciclo
    if (situacao || tipo || pendencia || aviso) return doCiclo;
    const comPrazo = doCiclo.filter((l) => l.servico.situacao === 'notificado');
    return [...comPrazo, ...aTratar(tratamento.itens), ...doCiclo.slice(comPrazo.length)];
  }, [lista.servicos, tratamento.itens, tratando, situacao, tipo, pendencia, aviso, setor, rgp]);

  // a base escolhe só entre as regiões dela
  const regioes = useMemo(
    () =>
      escopo === 'todas'
        ? config.unidades
        : config.unidades.filter((u) => usuario?.unidades.includes(u.id)),
    [config.unidades, escopo, usuario],
  );

  const totalCiclo = ORDEM_SITUACOES.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0) + tratamento.itens.length;
  // na primeira carga ainda não há número: nada de zero falso
  const semNumero = carregando && totalCiclo === 0;
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todos', contador: semNumero ? undefined : totalCiclo },
    { id: ID_ABA_TRATAR, rotulo: ROTULO_ABA_TRATAR, contador: semNumero ? undefined : tratamento.itens.length },
    ...ORDEM_SITUACOES.map((s) => ({
      id: s,
      rotulo: SITUACOES_DEFESO[s].rotulo,
      contador: semNumero ? undefined : (lista.contagem[s] ?? 0),
      alerta: s === 'notificado' && lista.avisos.vencidos > 0,
    })),
  ];

  const colunas = useMemo<ColunaTabela<LinhaFila>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        classeCelula: COLUNA_CLIENTE_FILA,
        renderizar: ({ servico, tratar }) => (
          <ClienteFila
            nome={(servico ?? tratar).nome}
            apoio={[formatarCpf((servico ?? tratar).cpf), servico?.localidadeNome ?? tratar?.localidade].filter(Boolean).join(' · ')}
            noCelular={
              <>
                {!etapa && <EtapaDaLinha servico={servico} />}
                <Prazo servico={servico} tratar={tratar} curto />
              </>
            }
          />
        ),
      },
      // com uma etapa escolhida, todas as linhas diriam o mesmo
      ...(etapa
        ? []
        : [
            {
              id: 'etapa',
              cabecalho: 'Etapa',
              classeCabecalho: COLUNA_FILA,
              classeCelula: COLUNA_FILA,
              renderizar: ({ servico }: LinhaFila) => <EtapaDaLinha servico={servico} />,
            },
          ]),
      {
        id: 'prazo',
        cabecalho: 'Prazo',
        classeCabecalho: COLUNA_FILA,
        classeCelula: COLUNA_FILA,
        renderizar: ({ servico, tratar }) => <Prazo servico={servico} tratar={tratar} />,
      },
      {
        id: 'falta',
        cabecalho: 'O que falta',
        classeCabecalho: 'hidden lg:table-cell',
        classeCelula: 'hidden lg:table-cell w-2/5',
        renderizar: ({ servico, tratar }) =>
          servico ? (
            <OQueFalta s={servico} />
          ) : (
            <div className="space-y-0.5">
              <p className="text-texto">RGP {ROTULO_SITUACAO_RGP[tratar.rgp.situacao].toLowerCase()}</p>
              <p className="text-xs text-texto-suave">{ROTULO_SETOR_TRATAMENTO[tratar.setor]}</p>
            </div>
          ),
      },
    ],
    [etapa],
  );

  if (!ciclo) {
    return (
      <div className="space-y-6">
        <CabecalhoPagina titulo={config.escritorio.rotulos.defeso ?? 'Defeso'} />
        <EstadoVazio icone="waves" titulo="Nenhum ciclo configurado" />
      </div>
    );
  }

  const { avisos } = lista;
  const nomeDoModulo = config.escritorio.rotulos.defeso ?? 'Defeso';
  const temFiltro = Boolean(regiaoId || busca || (tratando ? setor || rgp : tipo || pendencia || aviso));

  const filtrosTratar = [
    {
      id: 'setor',
      rotulo: 'Todos os setores',
      valor: setor,
      aoMudar: (v: string) => definirSetor(v as SetorTratamentoDefeso | ''),
      opcoes: Object.entries(ROTULO_SETOR_TRATAMENTO).map(([valor, rotulo]) => ({ valor, rotulo })),
    },
    {
      id: 'rgp',
      rotulo: 'Todas as situações do RGP',
      valor: rgp,
      aoMudar: (v: string) => definirRgp(v as SituacaoRgp | ''),
      opcoes: SITUACOES_RGP_TRATAMENTO.map((s) => ({ valor: s, rotulo: ROTULO_SITUACAO_RGP[s] })),
    },
  ];

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={nomeDoModulo}
        seletores={
          ciclos.length > 1 ? (
            <Selecao
              aria-label="Ciclo"
              opcoes={ciclos.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))}
              valor={ciclo.id}
              aoMudar={(id) => irPara(`/defeso/${id}${buscaAtual}`)}
            />
          ) : undefined
        }
      />

      {!naAbaMetas && avisos.vencidos > 0 && (
        <Aviso tom="perigo" ativo={aviso === 'vencidos'} aoAlternar={() => definirAviso(aviso === 'vencidos' ? '' : 'vencidos')}>
          {avisos.vencidos} {avisos.vencidos === 1 ? 'notificação vencida' : 'notificações vencidas'}
        </Aviso>
      )}

      {!naAbaMetas && (
        <Abas variante="etapas" itens={abas} ativa={etapa} aoSelecionar={(id) => definirEtapa(id as EtapaFila)} />
      )}

      {naAbaMetas ? (
        <MetasDefeso ciclo={ciclo} />
      ) : (
        <>
          <Filtros
            busca={busca}
            aoMudarBusca={definirBusca}
            placeholderBusca="Nome, CPF ou protocolo"
            temFiltroAtivo={temFiltro}
            aoLimpar={limparFiltros}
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
              ...(tratando ? filtrosTratar : [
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
              ]),
            ]}
          />

          <Tabela
            contagem={false}
            dados={linhas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)}
            colunas={colunas}
            obterChave={(s) => s.id}
            carregando={carregando}
            erro={lista.erro ?? tratamento.erro}
            aoTentarNovamente={() => {
              lista.recarregar();
              tratamento.recarregar();
            }}
            paginacaoExterna={{
              pagina,
              porPagina: POR_PAGINA,
              total: linhas.length,
              aoMudarPagina: definirPagina,
            }}
            aoClicarLinha={(s) => {
              guardarRolagem();
              abrirNaFicha('defeso', s.id, s.clienteId, nomeDoModulo);
            }}
            vazioTitulo={totalCiclo === 0 && !temFiltro ? 'Nenhum cliente no ciclo' : 'Nenhum cliente encontrado'}
          />
        </>
      )}
    </div>
  );
}

function EtapaDaLinha({ servico }: { servico?: ServicoDefeso }) {
  if (!servico) return <Selo tom="neutro">{ROTULO_ABA_TRATAR}</Selo>;
  const { tom, rotulo } = SITUACOES_DEFESO[servico.situacao];
  return <Selo tom={tom}>{rotulo}</Selo>;
}

function Prazo({ servico: s, tratar, curto }: { servico?: ServicoDefeso; tratar?: ItemTratamentoDefeso; curto?: boolean }) {
  if (tratar) return <PrazoFila data={tratar.desde} tipo="espera" curto={curto} />;
  if (s?.situacao === 'notificado') return <PrazoFila data={s.prazoNotificacao} curto={curto} />;
  if (s?.situacao === 'em_analise') return <PrazoFila data={s.requerimentoEm} tipo="espera" curto={curto} />;
  return <PrazoFila data={s?.deferidoEm} tipo="feito" curto={curto} />;
}

function OQueFalta({ s }: { s: ServicoDefeso }) {
  if (s.situacao === 'deferido') return <span className="text-texto-suave">—</span>;
  const texto = s.situacao === 'notificado' ? s.exigencia : s.situacao === 'indeferido' ? s.motivo : null;
  const faltas = [
    ...pendenciasPreparacao(s),
    ...(s.govSituacao !== 'aprovado' || !['prata', 'ouro'].includes(s.govNivel) ? ['Senha Gov'] : []),
    ...(s.rgpSituacao && s.rgpSituacao !== 'ativo' ? [`RGP ${ROTULO_SITUACAO_RGP[s.rgpSituacao].toLowerCase()}`] : []),
  ].join(' · ');
  return (
    <div className="space-y-0.5">
      {texto && <p className="line-clamp-2 text-texto">{texto}</p>}
      {faltas && <p className={texto ? 'text-xs text-texto-suave' : 'text-texto'}>{faltas}</p>}
      {!texto && !faltas && <span className="text-texto-suave">—</span>}
    </div>
  );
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
