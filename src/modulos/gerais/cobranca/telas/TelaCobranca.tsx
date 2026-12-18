import { useEffect, useMemo, useState } from 'react';
import {
  Abas,
  Botao,
  Kpi,
  CabecalhoPagina,
  Filtros,
  Selo,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { useEscopoPermissao, usePermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import {
  ROTULO_SITUACAO_COBRANCA,
  servicoCobrancaApi,
  type ClienteCobranca,
  type ListaCobranca,
  type SituacaoCobranca,
} from '../servicos/servicoCobrancaApi';
import { rotuloCiclo } from '../../../verticais/defeso/servicos/codigosDefeso';

const ORDEM: SituacaoCobranca[] = ['atrasada', 'a_vencer', 'devendo', 'aguardando', 'em_dia'];
const VAZIA: ListaCobranca = {
  clientes: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  indicadores: { atrasados: 0, aReceber: 0, encargos: 0, aVencer: 0 },
  modulos: [],
};
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

/** A fila da Cobrança: clientes com títulos de todos os módulos, quem está atrasado primeiro. */
export default function TelaCobranca() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('cobranca:parcela:ver');
  const podeConfigurar = usePermissao('cobranca:config:editar');

  const ciclos = useMemo(
    () => [...config.defeso.ciclos].sort((a, b) => b.id.localeCompare(a.id)),
    [config.defeso.ciclos],
  );
  const [modulo, definirModulo] = useState('');
  const [ciclo, definirCiclo] = useState(ciclos[0]?.id ?? '');
  const [situacao, definirSituacao] = useState<SituacaoCobranca | ''>('');
  const [regiaoId, definirRegiaoId] = useState('');
  const [busca, definirBusca] = useState('');
  const [buscaFeita, definirBuscaFeita] = useState('');
  const [pagina, definirPagina] = useState(1);
  const [lista, definirLista] = useState<ListaCobranca>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [recarga, definirRecarga] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaFeita(busca), 300);
    return () => window.clearTimeout(t);
  }, [busca]);
  useEffect(() => definirPagina(1), [modulo, ciclo, situacao, regiaoId, buscaFeita]);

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
    { id: '', rotulo: 'Todos', contador: total },
    ...ORDEM.map((s) => ({ id: s, rotulo: ROTULO_SITUACAO_COBRANCA[s], contador: lista.contagem[s] ?? 0 })),
  ];

  const colunas: ColunaTabela<ClienteCobranca>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (c) => (
        <div className="min-w-0">
          <p className={`truncate font-medium ${c.deve > 0 && c.atrasadas > 0 ? 'text-perigo' : 'text-texto'}`}>{c.nome}</p>
          <p className="text-xs text-texto-suave">
            {formatarCpf(c.cpf)} · {c.localidadeNome}
            {c.regiaoCodigo ? ` (${c.regiaoCodigo})` : ''}
            {!modulo && c.modulos.length ? ` · ${c.modulos.join(', ')}` : ''}
          </p>
        </div>
      ),
    },
    {
      id: 'parcelas',
      cabecalho: 'Parcelas',
      classeCabecalho: 'hidden sm:table-cell',
      classeCelula: 'hidden sm:table-cell tabular-nums',
      renderizar: (c) => `${c.pagas}/${c.parcelas} pagas`,
    },
    {
      id: 'situacao',
      cabecalho: 'Situação',
      renderizar: (c) => (
        <div className="space-y-1">
        {c.situacao === 'atrasada' ? (
          <Selo tom="perigo">
            {c.atrasadas > 1 ? `${c.atrasadas} atrasadas · ` : ''}
            {c.maiorAtraso} {c.maiorAtraso === 1 ? 'dia' : 'dias'}
          </Selo>
        ) : (
          <Selo
            tom={c.situacao === 'em_dia' ? 'sucesso' : c.situacao === 'a_vencer' ? 'alerta' : c.situacao === 'devendo' ? 'perigo' : 'neutro'}
          >
            {c.situacao === 'a_vencer' ? 'Vence em breve' : ROTULO_SITUACAO_COBRANCA[c.situacao]}
          </Selo>
        )}
        {c.promessaEm && (
          <p className="text-xs text-texto-suave">Promessa {c.promessaEm.split('-').reverse().join('/')}</p>
        )}
        </div>
      ),
    },
    {
      id: 'deve',
      cabecalho: 'Deve',
      alinhamento: 'direita',
      renderizar: (c) =>
        c.deve > 0 ? (
          <span className={`font-semibold tabular-nums ${c.atrasadas > 0 ? 'text-perigo' : 'text-texto'}`}>
            {formatarMoedaSimples(c.deve)}
          </span>
        ) : c.semValor ? (
          <span className="text-xs text-texto-suave">A definir</span>
        ) : (
          <span className="text-texto-suave">—</span>
        ),
    },
  ];

  const botaoConfiguracao = podeConfigurar && (
    <Botao
      variante="secundaria"
      icone="settings"
      apenasIcone
      aria-label="Configuração"
      title="Configuração"
      onClick={() => irPara('/cobranca/configuracao')}
    />
  );

  const { indicadores } = lista;
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Cobrança"
      />

      {/* quantos estão atrasados já aparece na aba Atrasados */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi rotulo="A receber" valor={formatarMoedaSimples(indicadores.aReceber)} />
        <Kpi rotulo="Multa e juros" valor={formatarMoedaSimples(indicadores.encargos)} />
        <Kpi rotulo="Títulos a vencer" valor={String(indicadores.aVencer)} />
      </div>

      <Abas itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoCobranca | '')} />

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
            {botaoConfiguracao}
          </>
        }
        temFiltroAtivo={Boolean(regiaoId || busca || modulo)}
        aoLimpar={() => {
          definirRegiaoId('');
          definirBusca('');
          definirModulo('');
        }}
        selecoes={[
          {
            id: 'modulo',
            rotulo: 'Todos os módulos',
            valor: modulo,
            aoMudar: definirModulo,
            opcoes: lista.modulos.map((m) => ({
              valor: m.id,
              rotulo: m.id === 'defeso' ? (config.escritorio.rotulos.defeso ?? m.nome) : m.nome,
            })),
          },
          ...(modulo === 'defeso' && ciclos.length > 1
            ? [
                {
                  id: 'ciclo',
                  rotulo: 'Ciclo',
                  padrao: ciclos[0].id,
                  valor: ciclo,
                  aoMudar: definirCiclo,
                  opcoes: ciclos.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) })),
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
        aoClicarLinha={(c) => irPara(`/cobranca/clientes/${c.id}`)}
        vazioTitulo={total === 0 && !regiaoId && !busca ? 'Nenhum cliente com títulos' : 'Nenhum cliente encontrado'}
        compacta
      />
    </div>
  );
}

