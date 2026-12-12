import { useMemo, useState } from 'react';
import { Filtros, Selo, Tabela } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_EXPRESS,
  ESTILO_SITUACAO_GOV,
  OPCOES_SITUACAO_EXPRESS,
  formatarDataHoraBr,
  formatarDataIsoBr,
  reservaPrestesAVencer,
} from '../servicos/codigosClientes';
import { useFilaExpressRespostas } from '../servicos/useClientes';
import type { FiltroSituacaoExpress, RespostaExpress } from '../tipos';
import { PainelDetalheExpress } from './PainelDetalheExpress';

export function AbaExpressRespostas() {
  const { config } = useConfiguracao();

  const [situacao, definirSituacao] =
    useState<FiltroSituacaoExpress>('reservado');
  const [busca, definirBusca] = useState('');
  const [abertoId, definirAbertoId] = useState<string | null>(null);

  const { respostas, carregando, erro, recarregar } = useFilaExpressRespostas({
    situacao,
    busca,
  });

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  const colunas: ColunaTabela<RespostaExpress>[] = useMemo(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        ordenavel: true,
        valorOrdenacao: (r) => r.nome,
        classeCabecalho: 'px-3',
        classeCelula: 'px-3 max-w-[210px]',
        renderizar: (r) => (
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-medium text-texto truncate" title={r.nome}>
              {r.nome}
            </span>
            <span className="text-xs tabular-nums text-texto-suave">
              {r.cpf}
            </span>
            {r.emCadastroNoApp && (
              <div className="pt-0.5">
                <Selo tom="info" semIcone>
                  Em cadastro no APP
                </Selo>
              </div>
            )}
            {r.situacao === 'sem_reserva' && r.semReserva?.mensagem && (
              <span className="text-xs text-alerta whitespace-normal">
                {r.semReserva.mensagem}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'telefone',
        cabecalho: 'Telefone',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5',
        renderizar: (r) => (
          <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
            {r.telefone || '—'}
          </span>
        ),
      },
      {
        id: 'indicadoPor',
        cabecalho: 'Indicado por',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 max-w-[130px]',
        renderizar: (r) => (
          <span
            className="block text-xs text-texto truncate"
            title={r.indicadoPorNome}
          >
            {r.indicadoPorNome}
          </span>
        ),
      },
      {
        id: 'regiao',
        cabecalho: config.escritorio.rotulos.unidade ?? 'Região',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5 max-w-[96px]',
        renderizar: (r) => {
          const nomeRegiao =
            r.regiaoNome || (r.regiaoId ? mapaUnidades[r.regiaoId] : '') || '—';
          return (
            <span
              className="block text-xs text-texto truncate"
              title={nomeRegiao}
            >
              {nomeRegiao}
            </span>
          );
        },
      },
      {
        id: 'respondidoEm',
        cabecalho: 'Respondido em',
        ordenavel: true,
        valorOrdenacao: (r) => r.respondidoEm,
        classeCabecalho: 'px-2.5 whitespace-nowrap',
        classeCelula: 'px-2.5',
        renderizar: (r) => {
          const formatado = formatarDataHoraBr(r.respondidoEm);
          const [data, hora] = formatado.split(' ');
          return (
            <div className="flex flex-col text-xs tabular-nums text-texto-suave leading-tight">
              <span>{data}</span>
              {hora && <span>{hora}</span>}
            </div>
          );
        },
      },
      {
        id: 'reservaAte',
        cabecalho: 'Reservado até',
        ordenavel: true,
        valorOrdenacao: (r) => r.reservaAte ?? '',
        classeCabecalho: 'px-2.5 whitespace-nowrap',
        classeCelula: 'px-2.5',
        renderizar: (r) => {
          if (!r.reservaAte) {
            return <span className="text-xs text-texto-suave">—</span>;
          }
          const atencao =
            r.situacao === 'reservado' && reservaPrestesAVencer(r.reservaAte);
          return atencao ? (
            <Selo tom="alerta">{formatarDataIsoBr(r.reservaAte)}</Selo>
          ) : (
            <span className="text-xs tabular-nums text-texto-suave whitespace-nowrap">
              {formatarDataIsoBr(r.reservaAte)}
            </span>
          );
        },
      },
      {
        id: 'gov',
        cabecalho: 'Gov.br',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5',
        renderizar: (r) => {
          if (!r.govConferido) {
            return (
              <Selo tom="neutro" semIcone>
                A conferir
              </Selo>
            );
          }
          const nivel = r.govNivel ? ESTILO_NIVEL_GOV[r.govNivel] : null;
          const sit = r.govSituacao ? ESTILO_SITUACAO_GOV[r.govSituacao] : null;
          return (
            <div className="flex flex-col items-start gap-0.5">
              {nivel && (
                <Selo tom={nivel.tom} semIcone>
                  {nivel.rotulo}
                </Selo>
              )}
              {sit && (
                <span className="text-xs text-texto-suave whitespace-nowrap">
                  {sit.rotulo}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        classeCabecalho: 'px-2.5',
        classeCelula: 'px-2.5',
        renderizar: (r) => {
          const s = ESTILO_SITUACAO_EXPRESS[r.situacao];
          return (
            <Selo tom={s.tom} semIcone>
              {s.rotulo}
            </Selo>
          );
        },
      },
    ],
    [config.escritorio.rotulos.unidade, mapaUnidades],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-texto-suave tabular-nums">
          {respostas.length}{' '}
          {respostas.length === 1 ? 'resposta' : 'respostas'}
        </span>
      </div>

      <Filtros
        busca={busca}
        aoMudarBusca={definirBusca}
        placeholderBusca="Nome ou CPF"
        temFiltroAtivo={Boolean(situacao !== 'reservado' || busca.trim())}
        aoLimpar={() => {
          definirSituacao('reservado');
          definirBusca('');
        }}
        selecoes={[
          {
            id: 'situacao-express',
            rotulo: 'Situação',
            valor: situacao,
            aoMudar: (v) =>
              definirSituacao((v || 'todas') as FiltroSituacaoExpress),
            opcoes: OPCOES_SITUACAO_EXPRESS.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            })),
          },
        ]}
      />

      <Tabela
        dados={respostas}
        colunas={colunas}
        obterChave={(r) => r.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={recarregar}
        aoClicarLinha={(r) => definirAbertoId(r.id)}
        vazioTitulo="Nenhuma resposta encontrada"
        compacta
      />

      <PainelDetalheExpress
        respostaId={abertoId}
        aoFechar={() => definirAbertoId(null)}
      />
    </div>
  );
}
