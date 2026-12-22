import { Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { EstadoCarregando } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { BarraSuperior } from './BarraSuperior';
import { NavegacaoLateral } from './NavegacaoLateral';
import { ServicoSobreposto } from './ServicoSobreposto';

export function CascaAplicacao({ children }: { children: ReactNode }) {
  const { config } = useConfiguracao();
  const { itensMenu } = useModulos();

  // No tablet (768px-1023px) comeca recolhida; no desktop expandida
  const [recolhida, definirRecolhida] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });
  const [gavetaMobileAberta, definirGavetaMobileAberta] = useState(false);

  useEffect(() => {
    function aoRedimensionar() {
      if (window.innerWidth >= 768 && window.innerWidth < 1024) {
        definirRecolhida(true);
      } else if (window.innerWidth >= 1024) {
        definirRecolhida(false);
      }
    }
    window.addEventListener('resize', aoRedimensionar);
    return () => window.removeEventListener('resize', aoRedimensionar);
  }, []);

  return (
    // fundo do cabeçalho atrás da barra lateral: o canto arredondado dela "sai" do cabeçalho
    <div className="flex min-h-screen flex-col bg-lateral text-texto">
      <BarraSuperior
        aoAbrirMenuMobile={() => definirGavetaMobileAberta(true)}
        menuRecolhido={recolhida}
      />
      <div className="flex min-h-0 flex-1">
        {config.casca.navegacao === 'lateral' && (
          <NavegacaoLateral
            itens={itensMenu}
            recolhida={recolhida}
            aoAlternarRecolhida={() => definirRecolhida((atual) => !atual)}
            gavetaMobileAberta={gavetaMobileAberta}
            aoFecharGavetaMobile={() => definirGavetaMobileAberta(false)}
          />
        )}
        <main className="fora-da-marca w-full min-w-0 flex-1 overflow-x-clip bg-fundo px-4 pt-6 pb-8 md:rounded-tl-painel lg:px-8">
          <Suspense fallback={<EstadoCarregando variante="cartoes" quantidade={4} />}>
            {children}
          </Suspense>
        </main>
      </div>
      <ServicoSobreposto />
    </div>
  );
}
