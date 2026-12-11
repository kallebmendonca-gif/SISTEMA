import { Suspense } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoVazio,
  Kpi,
  ModeloPainel,
  Selo,
} from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useContribuicoes, useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';

export function TelaInicio() {
  const { config, tema } = useConfiguracao();
  const { cartoesInicio, manifestosAtivos } = useModulos();
  const pendencias = useContribuicoes('pendencias');
  const { irPara } = useNavegacao();

  return (
    <ModeloPainel
      titulo="Início"
      trilha={[tema.sigla, 'Início']}
      kpis={
        <>
          <Kpi rotulo="Módulos ativos" valor={manifestosAtivos.length} icone="layers" />
          <Kpi
            rotulo={config.escritorio.rotulos.unidades ?? 'Unidades'}
            valor={config.unidades.length}
            tom="info"
            icone="building"
          />
          <Kpi
            rotulo="Setores"
            valor={cartoesInicio.length}
            tom="sucesso"
            icone="layout-dashboard"
          />
          <Kpi
            rotulo="Pendências"
            valor={pendencias.reduce((acc, p) => acc + p.quantidade, 0)}
            tom={pendencias.length > 0 ? 'alerta' : 'sucesso'}
            icone="alerta"
          />
        </>
      }
    >
      {cartoesInicio.length > 0 && (
        <section aria-label="Setores" className="space-y-3">
          <h2 className="font-titulo text-lg font-semibold text-texto">
            Setores
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cartoesInicio.map((cartao) => {
              const ComponenteCartao = cartao.componente;
              return (
                <Suspense
                  key={cartao.id}
                  fallback={<EstadoCarregando variante="linhas" quantidade={2} />}
                >
                  <ComponenteCartao />
                </Suspense>
              );
            })}
          </div>
        </section>
      )}

      <section aria-label="Pontos de atenção" className="space-y-3">
        <h2 className="font-titulo text-lg font-semibold text-texto">
          Pontos de atenção
        </h2>

        {pendencias.length === 0 ? (
          <EstadoVazio icone="check-circle" titulo="Nenhuma pendência" />
        ) : (
          <Cartao>
            <CabecalhoCartao titulo="Pendências" />
            <CorpoCartao className="divide-y divide-borda p-0">
              {pendencias.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <p className="text-sm font-medium text-texto">
                      {item.titulo}
                    </p>
                    <Selo tom={item.tom} icone="alerta">
                      {item.quantidade}
                    </Selo>
                  </div>
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    iconeDireita="arrow-right"
                    onClick={() => irPara(item.caminho)}
                  >
                    Abrir
                  </Botao>
                </div>
              ))}
            </CorpoCartao>
          </Cartao>
        )}
      </section>
    </ModeloPainel>
  );
}
