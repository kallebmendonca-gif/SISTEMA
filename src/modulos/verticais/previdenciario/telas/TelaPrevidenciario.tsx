import { useMemo } from 'react';
import { CabecalhoPagina, Filtros } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useEstadoGuardado, useRolagemGuardada } from '../../../../nucleo/navegacao/estadoGuardado';
import { useEtapaPedida } from '../../../../nucleo/navegacao/etapaPedida';
import { useServicoAberto } from '../../../../nucleo/servico';
import { QuadroVez, type FiltroVez } from '../componentes/QuadroVez';
import { ORDEM_SITUACOES_PREV, SITUACOES_PREV, useListaPrev, type SituacaoPrev } from '../servicos/servicoPrevidenciarioApi';
import { VEZES, prazoVencido, vezDaSituacao, type VezPrev } from '../servicos/vezPrevidenciario';

/** o que ainda corre vem de uma vez, para trocar de vez sem esperar; os decididos, só quando pedidos */
const ABERTOS = VEZES.filter((v) => v.id !== 'decididos').flatMap((v) => v.situacoes);
const DECIDIDOS = VEZES.find((v) => v.id === 'decididos')!.situacoes;
const VENCIDOS = 'vencidos';

export default function TelaPrevidenciario() {
  const { config } = useConfiguracao();
  const { abrirNaFicha } = useServicoAberto();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('previdenciario:beneficio:ver');

  // guardados: ao voltar da ficha, a tela está como ficou
  const [vez, definirVez] = useEstadoGuardado<VezPrev>('previdenciario.vez', 'escritorio');
  const [recorte, definirRecorte] = useEstadoGuardado<SituacaoPrev | typeof VENCIDOS | ''>('previdenciario.recorte', '');
  const [aberto, definirAberto] = useEstadoGuardado('previdenciario.aberto', '');
  const [beneficio, definirBeneficio] = useEstadoGuardado('previdenciario.beneficio', '');
  const [categoria, definirCategoria] = useEstadoGuardado('previdenciario.categoria', '');
  const [regiaoId, definirRegiaoId] = useEstadoGuardado('previdenciario.regiaoId', '');
  const [busca, definirBusca] = useEstadoGuardado('previdenciario.busca', '');

  const limparFiltros = () => {
    definirBeneficio('');
    definirCategoria('');
    definirRegiaoId('');
    definirBusca('');
  };
  useEtapaPedida((pedida) => {
    limparFiltros();
    const situacao = ORDEM_SITUACOES_PREV.find((s) => s === pedida);
    definirVez(situacao ? vezDaSituacao(situacao) : 'escritorio');
    definirRecorte(situacao ?? '');
  });

  const lista = useListaPrev({ situacao: (vez === 'decididos' ? DECIDIDOS : ABERTOS).join(','), beneficio, categoria, regiaoId, busca });
  const guardarRolagem = useRolagemGuardada('previdenciario', !lista.carregando);

  const regioes = useMemo(
    () => (escopo === 'todas' ? config.unidades : config.unidades.filter((u) => usuario?.unidades.includes(u.id))),
    [config.unidades, escopo, usuario],
  );

  const atual = VEZES.find((v) => v.id === vez) ?? VEZES[0];
  const daVez = useMemo(() => lista.servicos.filter((b) => atual.situacoes.includes(b.situacao)), [lista.servicos, atual]);
  const vencidos = useMemo(() => daVez.filter((b) => prazoVencido(b)), [daVez]);
  // o recorte que deixou de existir (o último vencido saiu) volta para todos
  const recorteAtivo = recorte === VENCIDOS ? (vencidos.length ? recorte : '') : atual.situacoes.includes(recorte as SituacaoPrev) ? recorte : '';
  const itens = recorteAtivo === VENCIDOS ? vencidos : recorteAtivo ? daVez.filter((b) => b.situacao === recorteAtivo) : daVez;

  const filtros: FiltroVez[] = [
    { id: '', rotulo: 'Todos', total: daVez.length },
    ...(atual.situacoes.length > 1
      ? atual.situacoes.map((s) => ({ id: s, rotulo: s === 'em_preparacao' ? 'A requerer' : SITUACOES_PREV[s].rotulo, total: lista.contagem[s] ?? 0 }))
      : []),
    ...(vencidos.length ? [{ id: VENCIDOS, rotulo: 'Vencidos', total: vencidos.length }] : []),
  ];

  // na primeira carga ainda não há número: nada de zero falso
  const semNumero = lista.carregando && Object.keys(lista.contagem).length === 0;
  const totais = Object.fromEntries(
    VEZES.map((v) => [v.id, semNumero ? null : v.situacoes.reduce((n, s) => n + (lista.contagem[s] ?? 0), 0)]),
  ) as Record<VezPrev, number | null>;

  const temFiltro = Boolean(beneficio || categoria || regiaoId || busca);
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Benefícios" trilha={[config.escritorio.rotulos.previdenciario ?? 'Previdenciário']} />

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome, CPF ou protocolo"
        temFiltroAtivo={temFiltro}
        aoLimpar={limparFiltros}
        selecoes={[
          {
            id: 'beneficio',
            rotulo: 'Todos os benefícios',
            valor: beneficio,
            aoMudar: definirBeneficio,
            opcoes: config.previdenciario.beneficios.map((b) => ({ valor: b.id, rotulo: b.rotulo })),
          },
          {
            id: 'categoria',
            rotulo: 'Todas as categorias',
            valor: categoria,
            aoMudar: definirCategoria,
            opcoes: config.previdenciario.categorias.map((c) => ({ valor: c.id, rotulo: c.rotulo })),
          },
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

      <QuadroVez
        vez={atual.id}
        totais={totais}
        alertas={{ escritorio: lista.avisos.vencidos > lista.avisos.vencidosCliente, cliente: lista.avisos.vencidosCliente > 0 }}
        aoMudarVez={(v) => {
          definirVez(v);
          definirRecorte('');
        }}
        filtros={totais[atual.id] ? filtros : []}
        filtro={recorteAtivo}
        aoFiltrar={(id) => definirRecorte(id as SituacaoPrev | '')}
        itens={itens}
        carregando={lista.carregando}
        erro={lista.erro}
        aoTentarNovamente={lista.recarregar}
        aberto={aberto}
        aoAbrir={definirAberto}
        aoIrParaFicha={(b) => {
          definirAberto(b.id);
          guardarRolagem();
          abrirNaFicha('previdenciario', b.id, b.clienteId, config.escritorio.rotulos.previdenciario ?? 'Previdenciário');
        }}
        vazio={temFiltro ? 'Nenhum benefício encontrado' : atual.vazio}
      />
    </div>
  );
}
