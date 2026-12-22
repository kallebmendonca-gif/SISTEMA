import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ColunaFila,
  DestaqueVazio,
  Filtros,
  ItemFila,
  PainelMarca,
  TituloPainelMarca,
  navegacaoNaFila,
  tempoDesde,
} from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import {
  OPCOES_SITUACAO_EXPRESS,
  situacaoNaFilaExpress,
} from '../servicos/codigosClientes';
import { useFilaExpressRespostas } from '../servicos/useClientes';
import type { FiltroSituacaoExpress, RespostaExpress } from '../tipos';
import { PainelDetalheExpress } from './PainelDetalheExpress';

function situacaoDe(r: RespostaExpress) {
  return situacaoNaFilaExpress(r);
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


  const rotuloFiltro = OPCOES_SITUACAO_EXPRESS.find((o) => o.valor === situacao)?.rotulo ?? 'Todas';

  const fila = (
    <ColunaFila emGrade>
      {carregando && respostas.length === 0 && (
        <p className="px-3 py-6 text-center text-sm text-texto-suave">Carregando…</p>
      )}
      {erro && (
        <button
          type="button"
          onClick={recarregar}
          className="w-full rounded-padrao px-3 py-6 text-center text-sm text-texto-suave hover:bg-superficie cursor-pointer"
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
      lateralNoTopo
      navegacao={navegacaoNaFila(respostas, abertoId, definirAbertoId, () => definirAbertoId(null))}
    >
      {abertoId ? (
        <PainelDetalheExpress respostaId={abertoId} aoFechar={() => definirAbertoId(null)} ocultarSituacao={situacao !== 'todas'} />
      ) : (
        !carregando && !erro && respostas.length === 0 && <DestaqueVazio titulo="Nenhuma resposta encontrada" />
      )}
    </PainelMarca>
  );
}
