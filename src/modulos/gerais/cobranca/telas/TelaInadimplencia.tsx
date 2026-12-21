import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Abas,
  CabecalhoPagina,
  EstadoCarregando,
  EstadoErro,
  formatarMoedaBrl,
  Kpi,
  Tabela,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { servicoCobrancaApi, type GrupoInadimplencia, type Inadimplencia } from '../servicos/servicoCobrancaApi';

type Linha = GrupoInadimplencia & { id: string; rotulo: string };

const rotuloFaixa = (f: { de: number; ate: number | null }) => (f.ate === null ? `Mais de ${f.de - 1} dias` : `${f.de} a ${f.ate} dias`);
const contagem = (g: GrupoInadimplencia) =>
  `${g.titulos} ${g.titulos === 1 ? 'título' : 'títulos'} · ${g.clientes} ${g.clientes === 1 ? 'cliente' : 'clientes'}`;

/** inadimplência: o que venceu e não foi pago, por faixa de atraso, módulo e região */
export default function TelaInadimplencia() {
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
          <span className="tabular-nums text-texto-suave">{l.valores[i] ? formatarMoedaBrl(l.valores[i]) : '—'}</span>
        ),
      })),
      {
        id: 'valor',
        cabecalho: 'Total',
        alinhamento: 'direita',
        renderizar: (l) => <span className="tabular-nums font-semibold text-perigo">{formatarMoedaBrl(l.valor)}</span>,
      },
    ],
    [dados, visao],
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Inadimplência" trilha={['Início', 'Financeiro', 'Inadimplência']} />

      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !dados ? (
        <EstadoCarregando />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Kpi rotulo="Vencido" valor={formatarMoedaBrl(dados.total.valor)} descricao={contagem(dados.total)} lingueta="perigo" />
            {dados.faixas.map((f) => (
              <Kpi key={f.de} rotulo={rotuloFaixa(f)} valor={formatarMoedaBrl(f.valor)} descricao={contagem(f)} />
            ))}
          </div>

          <Abas
            itens={[
              { id: 'regioes', rotulo: 'Por região' },
              { id: 'modulos', rotulo: 'Por módulo' },
            ]}
            ativa={visao}
            aoSelecionar={(id) => definirVisao(id as 'regioes' | 'modulos')}
          />

          <Tabela
            compacta
            dados={visao === 'regioes' ? dados.regioes : dados.modulos}
            colunas={colunas}
            obterChave={(l) => l.id}
            vazioTitulo="Nada vencido"
          />
        </>
      )}
    </div>
  );
}
