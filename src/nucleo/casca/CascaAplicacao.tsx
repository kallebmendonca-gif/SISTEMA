import { Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { EstadoCarregando } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { BarraSuperior } from './BarraSuperior';
import { NavegacaoLateral } from './NavegacaoLateral';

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
    <div className="flex min-h-screen bg-fundo text-texto">
      {config.casca.navegacao === 'lateral' && (
        <NavegacaoLateral
          itens={itensMenu}
          recolhida={recolhida}
          aoAlternarRecolhida={() => definirRecolhida((atual) => !atual)}
          gavetaMobileAberta={gavetaMobileAberta}
          aoFecharGavetaMobile={() => definirGavetaMobileAberta(false)}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <BarraSuperior
          aoAbrirMenuMobile={() => definirGavetaMobileAberta(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          <Suspense fallback={<EstadoCarregando variante="cartoes" quantidade={4} />}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
