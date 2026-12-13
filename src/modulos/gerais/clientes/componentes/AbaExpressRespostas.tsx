import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ColunaFila,
  DestaqueVazio,
  Filtros,
  ItemFila,
  PainelMarca,
  TituloPainelMarca,
  filaNoTopo,
  tempoDesde,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import {
  ESTILO_SITUACAO_CADASTRO_APP,
  ESTILO_SITUACAO_EXPRESS,
  OPCOES_SITUACAO_EXPRESS,
} from '../servicos/codigosClientes';
import { useFilaExpressRespostas } from '../servicos/useClientes';
import type { FiltroSituacaoExpress, RespostaExpress } from '../tipos';
import { PainelDetalheExpress } from './PainelDetalheExpress';

function situacaoDe(r: RespostaExpress) {
  return r.cadastro
    ? (ESTILO_SITUACAO_CADASTRO_APP[r.cadastro.situacao] ?? ESTILO_SITUACAO_CADASTRO_APP.em_analise)
    : ESTILO_SITUACAO_EXPRESS[r.situacao];
}

// fila do Express no bloco da marca: a resposta escolhida abre ao lado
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

  // tela larga: a primeira resposta já abre
  useEffect(() => {
    if (abertoId || respostas.length === 0) return;
    if (window.matchMedia('(min-width: 1024px)').matches) definirAbertoId(respostas[0].id);
  }, [abertoId, respostas]);

  const rotuloFiltro = OPCOES_SITUACAO_EXPRESS.find((o) => o.valor === situacao)?.rotulo ?? 'Todas';

  const noTopo = filaNoTopo(respostas.length);
  const fila = (
    <ColunaFila ocultarNoCelular={Boolean(abertoId)} emGrade={noTopo}>
      {carregando && respostas.length === 0 && (
        <p className="px-3 py-6 text-center text-sm text-texto-suave">Carregando…</p>
      )}
      {erro && (
        <button
          type="button"
          onClick={recarregar}
          className="w-full rounded-xl px-3 py-6 text-center text-sm text-texto-suave hover:bg-superficie cursor-pointer"
        >
          {erro}
        </button>
      )}
      {respostas.map((r) => {
        const regiao = r.regiaoNome || (r.regiaoId ? mapaUnidades[r.regiaoId] : '');
        return (
          <ItemFila
            key={r.id}
            nome={r.nome}
            apoio={[r.indicadoPorNome, regiao, tempoDesde(r.respondidoEm)].filter(Boolean).join(' · ')}
            // igual ao filtro já está no título
            pilula={situacaoDe(r).rotulo === rotuloFiltro ? undefined : situacaoDe(r).rotulo}
            tomPilula={situacaoDe(r).tom}
            ativo={r.id === abertoId}
            aoClicar={() => definirAbertoId(r.id)}
          />
        );
      })}
    </ColunaFila>
  );

  return (
    <PainelMarca
      abas={abas}
      titulo={<TituloPainelMarca contagem={carregando ? undefined : respostas.length}>{rotuloFiltro}</TituloPainelMarca>}
      acoes={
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
              padrao: 'reservado',
              aoMudar: (v) => definirSituacao((v || 'todas') as FiltroSituacaoExpress),
              opcoes: OPCOES_SITUACAO_EXPRESS.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
            },
          ]}
        />
      }
      lateral={fila}
      lateralNoTopo={noTopo}
    >
      {abertoId ? (
        <PainelDetalheExpress respostaId={abertoId} aoFechar={() => definirAbertoId(null)} />
      ) : (
        !carregando && !erro && respostas.length === 0 && <DestaqueVazio titulo="Nenhuma resposta encontrada" />
      )}
    </PainelMarca>
  );
}
