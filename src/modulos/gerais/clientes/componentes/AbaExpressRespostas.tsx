import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Filtros,
  PainelItemAberto,
  Selo,
  navegacaoNaFila,
  haQuanto,
} from '../../../../design-system';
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
import { GradePessoas } from './GradePessoas';
import { PainelDetalheExpress } from './PainelDetalheExpress';

const ORDENS = [
  { valor: 'recentes', rotulo: 'Mais recentes primeiro' },
  { valor: 'antigos', rotulo: 'Mais antigos primeiro' },
  { valor: 'reserva', rotulo: 'Reserva que vence antes' },
  { valor: 'nome', rotulo: 'Nome' },
  { valor: 'regiao', rotulo: 'Região' },
  { valor: 'indicadoPor', rotulo: 'Indicado por' },
];

/** lista das respostas do Express; a escolhida abre no lugar dela */
export function AbaExpressRespostas({ abas }: { abas?: ReactNode }) {
  const { config } = useConfiguracao();

  const [situacao, definirSituacao] = useState<FiltroSituacaoExpress>('reservado');
  const [ordem, definirOrdem] = useState('recentes');
  const [busca, definirBusca] = useState('');
  const [abertoId, definirAbertoId] = useState<string | null>(null);

  const { respostas, carregando, erro, recarregar } = useFilaExpressRespostas({ situacao, busca });

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const nomeRegiao = (r: RespostaExpress) => r.regiaoNome || (r.regiaoId ? mapaUnidades[r.regiaoId] : '') || '—';
  const lista = useMemo(() => {
    const porTexto = (de: (r: RespostaExpress) => string) => (a: RespostaExpress, b: RespostaExpress) => de(a).localeCompare(de(b), 'pt-BR');
    const porResposta = (a: RespostaExpress, b: RespostaExpress) => new Date(a.respondidoEm).getTime() - new Date(b.respondidoEm).getTime();
    const comparar =
      ordem === 'nome' ? porTexto((r) => r.nome)
      : ordem === 'regiao' ? porTexto(nomeRegiao)
      : ordem === 'indicadoPor' ? porTexto((r) => r.indicadoPorNome)
      : ordem === 'reserva' ? porTexto((r) => r.reservaAte ?? '9999')
      : ordem === 'antigos' ? porResposta
      : (a: RespostaExpress, b: RespostaExpress) => porResposta(b, a);
    return [...respostas].sort(comparar);
  }, [respostas, ordem, mapaUnidades]); // eslint-disable-line react-hooks/exhaustive-deps

  if (abertoId) {
    return (
      <PainelItemAberto rotuloVoltar="Express" aoVoltar={() => definirAbertoId(null)} navegacao={navegacaoNaFila(lista, abertoId, definirAbertoId)}>
        <PainelDetalheExpress respostaId={abertoId} aoFechar={() => definirAbertoId(null)} />
      </PainelItemAberto>
    );
  }

  const ReservadoAte = ({ r }: { r: RespostaExpress }) =>
    r.reservaAte ? (
      <span className={r.situacao === 'reservado' && reservaPrestesAVencer(r.reservaAte) ? 'text-alerta' : undefined}>{formatarDataIsoBr(r.reservaAte)}</span>
    ) : (
      <>—</>
    );

  const temFiltro = Boolean(situacao !== 'reservado' || busca.trim() || ordem !== 'recentes');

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
          definirOrdem('recentes');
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
          {
            id: 'ordem-express',
            rotulo: 'Ordem',
            valor: ordem,
            padrao: 'recentes',
            aoMudar: (v) => definirOrdem(v || 'recentes'),
            opcoes: ORDENS,
          },
        ]}
      />
      <GradePessoas
        itens={lista}
        carregando={carregando && respostas.length === 0}
        erro={erro}
        aoTentarNovamente={recarregar}
        contagem={temFiltro}
        vazioTitulo={temFiltro ? 'Nenhuma resposta encontrada' : 'Nenhuma resposta do Express'}
        aoAbrir={(r) => definirAbertoId(r.id)}
        pessoa={(r) => {
          const sit = situacaoNaFilaExpress(r);
          return {
            nome: r.nome,
            apoio: r.cpf,
            tempo: <span title={formatarDataHoraBr(r.respondidoEm)}>{haQuanto(r.respondidoEm)}</span>,
            selos: <Selo tom={sit.tom}>{sit.rotulo}</Selo>,
            dados: [
              { rotulo: 'Telefone', valor: r.telefone },
              { rotulo: config.escritorio.rotulos.unidade ?? 'Região', valor: nomeRegiao(r) },
              { rotulo: 'Indicado por', valor: r.indicadoPorNome },
              { rotulo: 'Reservado até', valor: <ReservadoAte r={r} /> },
            ],
          };
        }}
      />
    </div>
  );
}
