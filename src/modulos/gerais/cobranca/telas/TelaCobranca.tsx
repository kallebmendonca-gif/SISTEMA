import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Abas,
  Botao,
  COLUNA_CLIENTE_FILA,
  COLUNA_FILA,
  ClienteFila,
  Kpi,
  CabecalhoPagina,
  Filtros,
  Tabela,
  GradeKpis,
  textoDias,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import {
  ROTULO_SITUACAO_COBRANCA,
  servicoCobrancaApi,
  type ClienteCobranca,
  type ListaCobranca,
  type SituacaoCobranca,
} from '../servicos/servicoCobrancaApi';
import { rotuloCiclo } from '../../../verticais/defeso/servicos/codigosDefeso';

const ORDEM: SituacaoCobranca[] = ['atrasada', 'a_vencer', 'devendo', 'aguardando', 'em_dia', 'sem_cobranca'];
const VAZIA: ListaCobranca = {
  clientes: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  indicadores: { atrasados: 0, aReceber: 0, encargos: 0, aVencer: 0 },
  modulos: [],
  ciclos: [],
};
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

/** Todos os clientes pelo lado do dinheiro: quem está atrasado primeiro, quem não tem cobrança por último. */
export default function TelaCobranca() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('cobranca:parcela:ver');

  const [modulo, definirModulo] = useEstadoGuardado('cobranca.modulo', '');
  const [ciclo, definirCiclo] = useEstadoGuardado('cobranca.ciclo', '');
  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoCobranca | ''>('cobranca.situacao', '');
  const [regiaoId, definirRegiaoId] = useEstadoGuardado('cobranca.regiaoId', '');
  const [busca, definirBusca] = useEstadoGuardado('cobranca.busca', '');
  const [buscaFeita, definirBuscaFeita] = useState(busca);
  const [pagina, definirPagina] = useEstadoGuardado('cobranca.pagina', 1);
  const [lista, definirLista] = useState<ListaCobranca>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaFeita(busca), 300);
    return () => window.clearTimeout(t);
  }, [busca]);
  useEtapaPedida((pedida) => {
    definirModulo('');
    definirCiclo('');
    definirRegiaoId('');
    definirBusca('');
    definirSituacao(pedida as SituacaoCobranca | '');
  });
  // trocar etapa ou filtro volta para a primeira página; voltar do cliente, não
  const recorte = [modulo, ciclo, situacao, regiaoId, buscaFeita].join('|');
  const recorteAnterior = useRef(recorte);
  useEffect(() => {
    if (recorte === recorteAnterior.current) return;
    recorteAnterior.current = recorte;
    definirPagina(1);
  }, [recorte, definirPagina]);
  const guardarRolagem = useRolagemGuardada('cobranca', !carregando);

  useEffect(() => {
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    servicoCobrancaApi
      .listar({ modulo, ciclo, situacao, regiaoId, busca: buscaFeita, pagina })
      .then((r) => !cancelado && definirLista(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [modulo, ciclo, situacao, regiaoId, buscaFeita, pagina, recarga]);

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );

  const total = ORDEM.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0);
  const abas: ItemAba[] = [
    { id: '', rotulo: 'Todos', contador: carregando && total === 0 ? undefined : total },
    // situação sem ninguém não ocupa a barra
    ...ORDEM.filter((s) => s === situacao || (lista.contagem[s] ?? 0) > 0).map((s) => ({ id: s, rotulo: ROTULO_SITUACAO_COBRANCA[s], contador: lista.contagem[s] ?? 0 })),
  ];

  const colunas: ColunaTabela<ClienteCobranca>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (c) => (
        <ClienteFila nome={c.nome} apoio={`${formatarCpf(c.cpf)} · ${c.localidadeNome}`} noCelular={<SituacaoDaCobranca c={c} />} />
      ),
    },
    {
      id: 'servicos',
      cabecalho: 'Serviços',
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell',
      renderizar: (c) =>
        c.servicos.length ? (
          <span className="text-texto-suave">
            {c.servicos.slice(0, 2).map((s) => s.titulo).join(', ')}
            {c.servicos.length > 2 ? ` e mais ${c.servicos.length - 2}` : ''}
          </span>
        ) : (
          <span className="text-texto-suave">—</span>
        ),
    },
    {
      id: 'parcelas',
      cabecalho: 'Parcelas',
      classeCabecalho: 'hidden sm:table-cell',
      classeCelula: 'hidden sm:table-cell tabular-nums',
      renderizar: (c) => (
        <>
          {c.parcelas ? <span className="whitespace-nowrap">{`${c.pagas}/${c.parcelas} pagas`}</span> : !c.aConfirmar && <span className="text-texto-suave">—</span>}
          {c.aConfirmar > 0 && <span className="block whitespace-nowrap text-xs text-texto-suave">{c.aConfirmar} a confirmar</span>}
        </>
      ),
    },
    {
      id: 'situacao',
      cabecalho: 'Prazo',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (c) => <SituacaoDaCobranca c={c} />,
    },
    {
      id: 'deve',
      cabecalho: 'Deve',
      alinhamento: 'direita',
      renderizar: (c) =>
        c.deve > 0 ? (
          <span className="font-semibold tabular-nums text-texto">
            {formatarMoedaSimples(c.deve)}
          </span>
        ) : c.semValor ? (
          <span className="text-xs text-texto-suave">A definir</span>
        ) : (
          <span className="text-texto-suave">—</span>
        ),
    },
  ];

  const { indicadores } = lista;
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Clientes"
      />

      {/* quantos estão atrasados já aparece na aba Atrasados */}
      <GradeKpis>
        <Kpi rotulo="A receber" valor={formatarMoedaSimples(indicadores.aReceber)} />
        <Kpi rotulo="Multa e juros" valor={formatarMoedaSimples(indicadores.encargos)} />
        <Kpi rotulo="Títulos a vencer" valor={String(indicadores.aVencer)} />
      </GradeKpis>

      <Abas variante="etapas" itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoCobranca | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        acoes={
          <>
            <Botao icone="credit-card" onClick={() => irPara('/cobranca/boletos')}>
              Boletos
            </Botao>
            <Botao variante="secundaria" icone="bell" onClick={() => irPara('/cobranca/lembretes')}>
              Lembretes
            </Botao>
          </>
        }
        temFiltroAtivo={Boolean(regiaoId || busca || modulo)}
        aoLimpar={() => {
          definirRegiaoId('');
          definirBusca('');
          definirModulo('');
          definirCiclo('');
        }}
        selecoes={[
          {
            id: 'modulo',
            rotulo: 'Todos os módulos',
            valor: modulo,
            aoMudar: (v) => {
              definirModulo(v);
              definirCiclo('');
            },
            opcoes: lista.modulos.map((m) => ({
              valor: m.id,
              rotulo: m.id === 'defeso' ? (config.escritorio.rotulos.defeso ?? m.nome) : m.nome,
            })),
          },
          ...(modulo === 'defeso' && lista.ciclos.length > 1
            ? [
                {
                  id: 'ciclo',
                  rotulo: 'Todos os ciclos',
                  valor: ciclo,
                  aoMudar: definirCiclo,
                  opcoes: lista.ciclos.map((c) => ({ valor: c, rotulo: rotuloCiclo(c) })),
                },
              ]
            : []),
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
        ]}
      />

      <Tabela
        contagem={false}
        dados={lista.clientes}
        colunas={colunas}
        obterChave={(c) => c.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => definirRecarga((n) => n + 1)}
        paginacaoExterna={{ pagina: lista.pagina, porPagina: lista.porPagina, total: lista.total, aoMudarPagina: definirPagina }}
        aoClicarLinha={(c) => {
          guardarRolagem();
          irPara(`/cobranca/clientes/${c.id}`);
        }}
        vazioTitulo="Nenhum cliente encontrado"
      />
    </div>
  );
}

/** vermelho só no atraso; as outras situações em texto comum */
function SituacaoDaCobranca({ c }: { c: ClienteCobranca }) {
  return (
    <div className="tabular-nums">
      {c.situacao === 'atrasada' ? (
        <p className="font-semibold text-perigo">Vencido há {textoDias(c.maiorAtraso)}</p>
      ) : (
        <p className={c.situacao === 'a_vencer' ? 'font-semibold text-alerta' : 'text-texto'}>
          {c.situacao === 'a_vencer' ? 'Vence em breve' : ROTULO_SITUACAO_COBRANCA[c.situacao]}
        </p>
      )}
      {(c.atrasadas > 1 || c.promessaEm) && (
        <p className="text-xs text-texto-suave">
          {[c.atrasadas > 1 && `${c.atrasadas} parcelas`, c.promessaEm && `Promessa ${c.promessaEm.split('-').reverse().join('/')}`].filter(Boolean).join(' · ')}
        </p>
      )}
    </div>
  );
}
