import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Filtros,
  PainelItemAberto,
  Selo,
  Tabela,
  navegacaoNaFila,
  haQuanto,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import {
  OPCOES_SITUACAO_EXPRESS,
  formatarDataHoraBr,
  formatarDataIsoBr,
  reservaPrestesAVencer,
  situacaoNaFilaExpress,
} from '../servicos/codigosClientes';
import { useFilaExpressRespostas } from '../servicos/useClientes';
import type { FiltroSituacaoExpress, RespostaExpress } from '../tipos';
import { PainelDetalheExpress } from './PainelDetalheExpress';

/** lista das respostas do Express; a escolhida abre no lugar dela */
export function AbaExpressRespostas({ abas }: { abas?: ReactNode }) {
  const { config } = useConfiguracao();

  const [situacao, definirSituacao] = useState<FiltroSituacaoExpress>('reservado');
  const [busca, definirBusca] = useState('');
  const [abertoId, definirAbertoId] = useState<string | null>(null);

  const { respostas, carregando, erro, recarregar } = useFilaExpressRespostas({ situacao, busca });

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  if (abertoId) {
    return (
      <PainelItemAberto rotuloVoltar="Express" aoVoltar={() => definirAbertoId(null)} navegacao={navegacaoNaFila(respostas, abertoId, definirAbertoId)}>
        <PainelDetalheExpress respostaId={abertoId} aoFechar={() => definirAbertoId(null)} />
      </PainelItemAberto>
    );
  }

  const nomeRegiao = (r: RespostaExpress) => r.regiaoNome || (r.regiaoId ? mapaUnidades[r.regiaoId] : '') || '—';
  const ReservadoAte = ({ r }: { r: RespostaExpress }) =>
    r.reservaAte ? (
      <span className={r.situacao === 'reservado' && reservaPrestesAVencer(r.reservaAte) ? 'text-alerta' : undefined}>{formatarDataIsoBr(r.reservaAte)}</span>
    ) : (
      <>—</>
    );

  const colunas: ColunaTabela<RespostaExpress>[] = [
    {
      id: 'nome',
      cabecalho: 'Nome',
      ordenavel: true,
      valorOrdenacao: (r) => r.nome,
      renderizar: (r) => (
        <span className="block">
          {r.nome}
          <span className="block text-xs font-normal tabular-nums text-texto-suave">{r.cpf}</span>
          {/* no celular, o que as colunas escondidas mostram */}
          <span className="block text-xs font-normal text-texto-suave md:hidden">
            {[r.telefone, nomeRegiao(r)].filter(Boolean).join(' · ')}
          </span>
          <span className="block text-xs font-normal text-texto-suave md:hidden">{r.indicadoPorNome}</span>
        </span>
      ),
    },
    {
      id: 'telefone',
      cabecalho: 'Telefone',
      classeCabecalho: 'hidden lg:table-cell',
      classeCelula: 'hidden lg:table-cell whitespace-nowrap tabular-nums',
      renderizar: (r) => r.telefone || '—',
    },
    {
      id: 'regiao',
      cabecalho: config.escritorio.rotulos.unidade ?? 'Região',
      ordenavel: true,
      valorOrdenacao: nomeRegiao,
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell',
      renderizar: nomeRegiao,
    },
    {
      id: 'indicadoPor',
      cabecalho: 'Indicado por',
      ordenavel: true,
      valorOrdenacao: (r) => r.indicadoPorNome,
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell',
      renderizar: (r) => r.indicadoPorNome,
    },
    {
      id: 'respondido',
      cabecalho: 'Respondido',
      ordenavel: true,
      valorOrdenacao: (r) => -new Date(r.respondidoEm).getTime(),
      classeCabecalho: 'hidden md:table-cell',
      classeCelula: 'hidden md:table-cell whitespace-nowrap tabular-nums',
      renderizar: (r) => <span title={formatarDataHoraBr(r.respondidoEm)}>{haQuanto(r.respondidoEm)}</span>,
    },
    {
      id: 'reservadoAte',
      cabecalho: 'Reservado até',
      ordenavel: true,
      valorOrdenacao: (r) => r.reservaAte ?? '',
      classeCabecalho: 'hidden sm:table-cell',
      classeCelula: 'hidden sm:table-cell whitespace-nowrap tabular-nums',
      renderizar: (r) => <ReservadoAte r={r} />,
    },
    {
      id: 'situacao',
      cabecalho: 'Situação',
      renderizar: (r) => {
        const sit = situacaoNaFilaExpress(r);
        return <Selo tom={sit.tom}>{sit.rotulo}</Selo>;
      },
    },
  ];
  const temFiltro = Boolean(situacao !== 'reservado' || busca.trim());

  return (
    <div className="space-y-4">
      {abas}
      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Buscar por nome ou CPF"
        temFiltroAtivo={temFiltro}
        aoLimpar={() => {
          definirSituacao('reservado');
          definirBusca('');
        }}
        selecoes={[
          {
            id: 'situacao-express',
            rotulo: 'Situação',
            valor: situacao,
            padrao: 'reservado',
            aoMudar: (v) => definirSituacao((v || 'todas') as FiltroSituacaoExpress),
            opcoes: OPCOES_SITUACAO_EXPRESS.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
          },
        ]}
      />
      <Tabela
        dados={respostas}
        colunas={colunas}
        obterChave={(r) => r.id}
        itensPorPagina={50}
        carregando={carregando && respostas.length === 0}
        erro={erro}
        aoTentarNovamente={recarregar}
        aoClicarLinha={(r) => definirAbertoId(r.id)}
        contagem={temFiltro}
        vazioTitulo={temFiltro ? 'Nenhuma resposta encontrada' : 'Nenhuma resposta do Express'}
        compacta
      />
    </div>
  );
}
