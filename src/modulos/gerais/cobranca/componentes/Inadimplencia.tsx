import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EstadoCarregando,
  EstadoErro,
  Filtros,
  formatarMoedaBrl,
  GraficoColunas,
  Painel,
  Selecao,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { servicoCobrancaApi, type GrupoInadimplencia, type Inadimplencia } from '../servicos/servicoCobrancaApi';

type Linha = GrupoInadimplencia & { id: string; rotulo: string };

const rotuloFaixa = (f: { de: number; ate: number | null }) => (f.ate === null ? `Mais de ${f.de - 1} dias` : `${f.de} a ${f.ate} dias`);
const contagem = (g: GrupoInadimplencia) =>
  `${g.titulos} ${g.titulos === 1 ? 'título' : 'títulos'} · ${g.clientes} ${g.clientes === 1 ? 'cliente' : 'clientes'}`;

/** inadimplência: o que venceu e não foi pago, por faixa de atraso, módulo e região */
export function Inadimplencia() {
  const [dados, definirDados] = useState<Inadimplencia | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [visao, definirVisao] = useState<'regioes' | 'modulos'>('regioes');

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirDados(await servicoCobrancaApi.obterInadimplencia());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<Linha>[]>(
    () => [
      {
        id: 'rotulo',
        cabecalho: visao === 'regioes' ? 'Região' : 'Módulo',
        renderizar: (l) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate font-medium text-texto">{l.rotulo}</p>
            <p className="truncate text-xs text-texto-suave">{contagem(l)}</p>
          </div>
        ),
      },
      ...(dados?.faixas ?? []).map((f, i) => ({
        id: `faixa_${i}`,
        cabecalho: rotuloFaixa(f),
        alinhamento: 'direita' as const,
        renderizar: (l: Linha) => (
          <span className={`tabular-nums ${l.id === 'total' ? 'font-semibold text-texto' : 'text-texto-suave'}`}>{l.valores[i] ? formatarMoedaBrl(l.valores[i]) : '—'}</span>
        ),
      })),
      {
        id: 'valor',
        cabecalho: 'Total',
        alinhamento: 'direita',
        renderizar: (l) => <span className="tabular-nums font-semibold text-texto">{formatarMoedaBrl(l.valor)}</span>,
      },
    ],
    [dados, visao],
  );

  const linhas: Linha[] = (visao === 'regioes' ? dados?.regioes : dados?.modulos) ?? [];
  // a soma vem primeiro, por faixa; as linhas abaixo dizem de onde ela vem
  const totalGeral: Linha = {
    id: 'total',
    rotulo: 'Total',
    valores: (dados?.faixas ?? []).map((f) => f.valor),
    valor: dados?.total.valor ?? 0,
    titulos: dados?.total.titulos ?? 0,
    clientes: dados?.total.clientes ?? 0,
  };

  return (
    <div className="space-y-4">
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <Filtros
            recorte={
              <Selecao
                aria-label="Dividir por"
                className="w-40"
                valor={visao}
                aoMudar={(v) => definirVisao(v as 'regioes' | 'modulos')}
                opcoes={[
                  { valor: 'regioes', rotulo: 'Por região' },
                  { valor: 'modulos', rotulo: 'Por módulo' },
                ]}
              />
            }
          />

          <Painel titulo="Vencido por tempo de atraso">
            <GraficoColunas className="mt-4 h-56" nome="Vencido" destaque={dados.faixas.reduce((m, f, i, todas) => (f.valor > todas[m].valor ? i : m), 0)} dados={dados.faixas.map((f) => ({ rotulo: rotuloFaixa(f), valor: f.valor }))} />
          </Painel>

          <Tabela
            contagem={false}
            compacta
            dados={linhas.length ? [totalGeral, ...linhas] : []}
            colunas={colunas}
            obterChave={(l) => l.id}
            vazioTitulo="Nada vencido"
          />
        </>
      )}
    </div>
  );
}
