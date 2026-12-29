import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Abas, CabecalhoPagina, Chaves, formatarMoedaBrl } from '../../../../design-system';
import type { FiltroSelecao, ItemAba, PropriedadesFiltros } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useModuloAlcancado } from '../../../../nucleo/modulos/useModuloAlcancado';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { rotuloCiclo } from '../../../verticais/defeso/servicos/codigosDefeso';
import { OutrasReceitas } from '../../financeiro/componentes/OutrasReceitas';
import { servicoFinanceiroApi } from '../../financeiro/servicos/servicoFinanceiroApi';
import { ReceberBoletos } from '../componentes/ReceberBoletos';
import { ReceberClientes } from '../componentes/ReceberClientes';
import { ReceberLembretes } from '../componentes/ReceberLembretes';
import { Recebidos } from '../componentes/Recebidos';
import { Restricoes } from '../componentes/Restricoes';
import { agruparRestricoes, listarRestricoes } from '../servicos/restricoes';
import { cartoesReceber, etapaDaSituacao, type EtapaReceber, type ResumoReceber } from '../servicos/etapasReceber';
import { ROTULO_SITUACAO_COBRANCA, servicoCobrancaApi, type SituacaoCobranca } from '../servicos/servicoCobrancaApi';

const RESUMO_VAZIO: ResumoReceber = { lista: null, boletos: null, lembretes: null, vencido: null, outras: null, restricoes: null };
/** as situações que não têm etapa própria: filtro de Todos */
const SITUACOES_TODOS: SituacaoCobranca[] = ['devendo', 'aguardando', 'em_dia', 'sem_cobranca'];

/** Receber: o que falta resolver primeiro (atrasados, sem boleto, lembretes, a confirmar), depois a consulta; ao lado, o que já entrou. */
export default function TelaCobranca() {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('cobranca:parcela:ver');
  const veReceitas = useModuloAlcancado('financeiro', 'financeiro:lancamento:ver');

  const [parte, definirParte] = useEstadoGuardado<'a_receber' | 'recebidos'>('cobranca.parte', 'a_receber');
  const [etapa, definirEtapa] = useEstadoGuardado<EtapaReceber>('cobranca.etapa', 'atrasada');
  const [modulo, definirModulo] = useEstadoGuardado('cobranca.modulo', '');
  const [ciclo, definirCiclo] = useEstadoGuardado('cobranca.ciclo', '');
  const [situacao, definirSituacao] = useEstadoGuardado<SituacaoCobranca | ''>('cobranca.situacao', '');
  const [regiaoId, definirRegiaoId] = useEstadoGuardado('cobranca.regiaoId', '');
  const [busca, definirBusca] = useEstadoGuardado('cobranca.busca', '');
  const [buscaFeita, definirBuscaFeita] = useState(busca);
  const [resumo, definirResumo] = useState<ResumoReceber>(RESUMO_VAZIO);
  const pedido = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => definirBuscaFeita(busca), 300);
    return () => window.clearTimeout(t);
  }, [busca]);

  const limpar = () => {
    definirModulo('');
    definirCiclo('');
    definirRegiaoId('');
    definirSituacao('');
    definirBusca('');
  };
  useEtapaPedida((pedida) => {
    limpar();
    definirParte('a_receber');
    const destino = etapaDaSituacao(pedida);
    definirEtapa(destino.etapa);
    definirSituacao(destino.situacao);
  });

  // os números dos cartões: cada parte aparece quando chega, e uma que falhe não derruba as outras
  const carregarResumo = useCallback(() => {
    const meu = ++pedido.current;
    const recorte = { modulo, regiaoId, busca: '', pagina: 1 };
    const guardar = <K extends keyof ResumoReceber>(chave: K, busca: Promise<ResumoReceber[K]>) =>
      void busca.then(
        (v) => meu === pedido.current && definirResumo((r) => ({ ...r, [chave]: v })),
        () => meu === pedido.current && definirResumo((r) => ({ ...r, [chave]: null })),
      );
    guardar('lista', servicoCobrancaApi.listar({ ...recorte, ciclo, situacao: '' }));
    guardar('boletos', servicoCobrancaApi.listarBoletos({ ...recorte, situacao: 'a_gerar' }).then((r) => r.resumo));
    guardar('lembretes', servicoCobrancaApi.listarLembretes().then((r) => r.length));
    guardar(
      'restricoes',
      listarRestricoes(recorte).then((lista) => {
        const { resolver, ativas } = agruparRestricoes(lista);
        const abertas = [...resolver, ...ativas];
        return { quantas: abertas.length, valor: abertas.reduce((n, r) => n + r.valor, 0), retirar: resolver.filter((r) => r.etapa === 'a_retirar').length };
      }),
    );
    // a inadimplência é do escritório todo: com filtro, o valor do cartão não aparece
    guardar('vencido', modulo || regiaoId ? Promise.resolve(null) : servicoCobrancaApi.obterInadimplencia().then((r) => r.total.valor));
    guardar(
      'outras',
      veReceitas
        ? servicoFinanceiroApi
            .listarLancamentos({ tipo: 'receita', situacao: 'em_aberto', busca: '', conta: '', categoria: '', pagina: 1 }, 1)
            .then((r) => ({ quantas: r.total, valor: r.resumo.aReceber }))
        : Promise.resolve(null),
    );
  }, [modulo, ciclo, regiaoId, veReceitas]);
  useEffect(() => carregarResumo(), [carregarResumo]);

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );
  const itens: ItemAba[] = cartoesReceber(resumo, etapa, veReceitas).map((c) => ({
    id: c.id,
    rotulo: c.rotulo,
    contador: c.quantos?.toLocaleString('pt-BR'),
    apoio: c.valor === null ? undefined : formatarMoedaBrl(c.valor),
    alerta: c.alerta,
  }));

  const jaEntrou = parte === 'recebidos';
  const deClientes = !jaEntrou && !['sem_boleto', 'boletos', 'lembretes', 'outras', 'restricoes'].includes(etapa);
  const modulos = resumo.lista?.modulos ?? [];
  const ciclos = resumo.lista?.ciclos ?? [];
  const selecoes: FiltroSelecao[] = [
    ...(!jaEntrou && etapa === 'todos'
      ? [
          {
            id: 'situacao',
            rotulo: 'Todas as situações',
            valor: situacao,
            aoMudar: (v: string) => definirSituacao(v as SituacaoCobranca | ''),
            opcoes: [
              { valor: '', rotulo: 'Todas as situações' },
              ...SITUACOES_TODOS.map((s) => {
                const quantos = resumo.lista?.contagem[s];
                return { valor: s, rotulo: `${ROTULO_SITUACAO_COBRANCA[s]}${quantos ? ` (${quantos.toLocaleString('pt-BR')})` : ''}` };
              }),
            ],
          },
        ]
      : []),
    {
      id: 'modulo',
      rotulo: 'Todos os módulos',
      valor: modulo,
      aoMudar: (v) => {
        definirModulo(v);
        definirCiclo('');
      },
      opcoes: modulos.map((m) => ({ valor: m.id, rotulo: m.id === 'defeso' ? (config.escritorio.rotulos.defeso ?? m.nome) : m.nome })),
    },
    ...(deClientes && modulo === 'defeso' && ciclos.length > 1
      ? [{ id: 'ciclo', rotulo: 'Todos os ciclos', valor: ciclo, aoMudar: definirCiclo, opcoes: ciclos.map((c) => ({ valor: c, rotulo: rotuloCiclo(c) })) }]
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
  ];
  const barra: PropriedadesFiltros = {
    busca,
    aoMudarBusca: definirBusca,
    placeholderBusca: 'Nome ou CPF',
    selecoes,
    temFiltroAtivo: Boolean(regiaoId || busca || modulo || (!jaEntrou && etapa === 'todos' && situacao)),
    aoLimpar: limpar,
  };

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Receber"
        trilha={['Início', 'Financeiro', 'Receber']}
        seletores={
          <Chaves
            rotulo="Parte do Receber"
            opcoes={[
              { id: 'a_receber', rotulo: 'A receber' },
              { id: 'recebidos', rotulo: 'Recebidos' },
            ]}
            valor={parte}
            aoMudar={definirParte}
          />
        }
      />

      {!jaEntrou && <Abas variante="etapas" itens={itens} ativa={etapa} aoSelecionar={(id) => definirEtapa(id as EtapaReceber)} />}

      {jaEntrou ? (
        <Recebidos
          filtro={{ modulo, regiaoId, busca: buscaFeita }}
          barra={barra}
          aoAbrirOutras={() => {
            definirParte('a_receber');
            definirEtapa('outras');
          }}
        />
      ) : etapa === 'lembretes' ? (
        <ReceberLembretes aoMudar={carregarResumo} />
      ) : etapa === 'restricoes' ? (
        <Restricoes filtro={{ modulo, regiaoId, busca: buscaFeita }} barra={barra} aoMudar={carregarResumo} />
      ) : etapa === 'outras' ? (
        <OutrasReceitas aoMudar={carregarResumo} />
      ) : etapa === 'sem_boleto' || etapa === 'boletos' ? (
        <ReceberBoletos key={etapa} emitidos={etapa === 'boletos'} filtro={{ modulo, regiaoId, busca: buscaFeita }} barra={barra} aoMudar={carregarResumo} />
      ) : (
        <ReceberClientes filtro={{ modulo, ciclo, regiaoId, busca: buscaFeita, situacao: etapa === 'todos' ? situacao : etapa }} barra={barra} />
      )}
    </div>
  );
}
