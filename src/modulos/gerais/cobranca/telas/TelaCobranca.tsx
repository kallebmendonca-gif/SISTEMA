import { useEffect, useMemo, useState } from 'react';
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
};
const formatarCpf = (cpf: string) =>
  cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : cpf;

/** A fila do Financeiro: clientes com parcelas, quem está atrasado primeiro. */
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
  useEffect(() => definirPagina(1), [ciclo, situacao, regiaoId, buscaFeita]);

  useEffect(() => {
    if (!ciclo) return;
    let cancelado = false;
    definirCarregando(true);
    definirErro(null);
    servicoCobrancaApi
      .listar({ ciclo, situacao, regiaoId, busca: buscaFeita, pagina })
      .then((r) => !cancelado && definirLista(r))
      .catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : 'Erro ao carregar'))
      .finally(() => !cancelado && definirCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [ciclo, situacao, regiaoId, buscaFeita, pagina, recarga]);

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
      renderizar: (c) =>
        c.situacao === 'atrasada' ? (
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

  const acoesCabecalho = podeConfigurar && (
    <Botao variante="secundaria" icone="settings" onClick={() => irPara('/cobranca/configuracao')}>
      Configuração
    </Botao>
  );

  if (!ciclo) {
    return (
      <div className="space-y-6">
        <CabecalhoPagina titulo="Cobrança" acoes={acoesCabecalho || undefined} />
        <EstadoVazio icone="credit-card" titulo="Nenhum ciclo configurado" />
      </div>
    );
  }

  const { indicadores } = lista;
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Cobrança"
        acoes={
          <div className="flex items-center gap-2">
            <Selecao
              aria-label="Ciclo"
              opcoes={ciclos.map((c) => ({ valor: c.id, rotulo: `${config.escritorio.rotulos.defeso ?? 'Defeso'} · ${rotuloCiclo(c.id)}` }))}
              valor={ciclo}
              aoMudar={definirCiclo}
            />
            {acoesCabecalho}
          </div>
        }
      />

      {/* quantos estão atrasados já aparece na aba Atrasados */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="A receber" valor={formatarMoedaSimples(indicadores.aReceber)} />
        <Indicador rotulo="Multa e juros" valor={formatarMoedaSimples(indicadores.encargos)} />
        <Indicador rotulo="Parcelas a vencer" valor={String(indicadores.aVencer)} />
      </div>

      <Abas itens={abas} ativa={situacao} aoSelecionar={(id) => definirSituacao(id as SituacaoCobranca | '')} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(regiaoId || busca)}
        aoLimpar={() => {
          definirRegiaoId('');
          definirBusca('');
        }}
        selecoes={
          regioes.length > 1
            ? [
                {
                  id: 'regiao',
                  rotulo: `Todas as ${(config.escritorio.rotulos.unidades ?? 'regiões').toLowerCase()}`,
                  valor: regiaoId,
                  aoMudar: definirRegiaoId,
                  opcoes: regioes.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []
        }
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
        aoClicarLinha={(c) => irPara(`/cobranca/${c.id}`)}
        vazioTitulo={total === 0 && !regiaoId && !busca ? 'Nenhum cliente com parcelas' : 'Nenhum cliente encontrado'}
        compacta
      />
    </div>
  );
}

function Indicador({ rotulo, valor, perigo }: { rotulo: string; valor: string; perigo?: boolean }) {
  return (
    <div className="rounded-lg border border-borda bg-superficie px-4 py-3">
      <p className="text-xs text-texto-suave">{rotulo}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${perigo ? 'text-perigo' : 'text-texto'}`}>{valor}</p>
    </div>
  );
}
