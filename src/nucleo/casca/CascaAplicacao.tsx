import { Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { EstadoCarregando, TituloModulo } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';
import { BarraSuperior } from './BarraSuperior';
import { FuncoesModulo } from './FuncoesModulo';
import { acharFuncao, acharItem } from './funcaoAtual';
import { NavegacaoLateral } from './NavegacaoLateral';
import { ServicoSobreposto } from './ServicoSobreposto';

export function CascaAplicacao({ children }: { children: ReactNode }) {
  const { config } = useConfiguracao();
  const { itensMenu } = useModulos();
  const { caminhoAtual, buscaAtual } = useNavegacao();
  const aberta = acharFuncao(itensMenu, caminhoAtual, buscaAtual);
  // numa ficha ou formulário a linha sai: a seta do topo leva de volta
  const linha = aberta?.naFuncao ? aberta : null;
  const modulo = linha?.item.rotulo;
  const configuracao = linha?.funcao.engrenagem ? linha.funcao.rotulo : undefined;
  const titulo = useMemo(() => (modulo ? { modulo, configuracao } : null), [modulo, configuracao]);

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
            itemAtivo={acharItem(itensMenu, caminhoAtual, buscaAtual)?.id}
            comLinha={Boolean(linha)}
            recolhida={recolhida}
            aoAlternarRecolhida={() => definirRecolhida((atual) => !atual)}
            gavetaMobileAberta={gavetaMobileAberta}
            aoFecharGavetaMobile={() => definirGavetaMobileAberta(false)}
          />
        )}
        <main className="fora-da-marca w-full min-w-0 flex-1 overflow-x-clip bg-fundo px-4 pt-6 pb-8 md:rounded-tl-painel lg:px-8">
          {linha && <FuncoesModulo aberta={linha} />}
          <TituloModulo.Provider value={titulo}>
            <Suspense fallback={<EstadoCarregando variante="cartoes" quantidade={4} />}>
              {children}
            </Suspense>
          </TituloModulo.Provider>
        </main>
      </div>
      <ServicoSobreposto />
    </div>
  );
}
