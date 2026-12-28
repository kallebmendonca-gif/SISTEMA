import { Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { EstadoCarregando, TituloModulo } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';
import { BarraSuperior } from './BarraSuperior';
import { CascaNova, MODULOS_NOVOS } from './CascaNova';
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
  const titulo = useMemo(() => (modulo ? { modulo } : null), [modulo]);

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

  const itemAtivo = acharItem(itensMenu, caminhoAtual, buscaAtual)?.id;
  // a Configuração de todo módulo já veste a identidade nova
  const configurando = aberta?.funcao.engrenagem || caminhoAtual.endsWith('/configuracao');
  // e a ficha do cliente com a edição dela, aonde todos os módulos levam (a lista e a Validação ainda não)
  const naFichaCliente = /^\/clientes\/(?!novo$)[^/]+(\/editar)?$/.test(caminhoAtual);
  if (itemAtivo && (MODULOS_NOVOS.has(itemAtivo) || configurando || naFichaCliente)) {
    return (
      <>
        <CascaNova itens={itensMenu} itemAtivo={itemAtivo} aberta={aberta} aoAbrirMenuMobile={() => definirGavetaMobileAberta(true)}>
          <Suspense fallback={<EstadoCarregando variante="cartoes" quantidade={4} />}>{children}</Suspense>
        </CascaNova>
        <NavegacaoLateral
          soGaveta
          itens={itensMenu}
          itemAtivo={itemAtivo}
          comLinha={Boolean(linha)}
          recolhida={false}
          aoAlternarRecolhida={() => undefined}
          gavetaMobileAberta={gavetaMobileAberta}
          aoFecharGavetaMobile={() => definirGavetaMobileAberta(false)}
        />
        <ServicoSobreposto />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-fundo text-texto">
      {config.casca.navegacao === 'lateral' && (
        <NavegacaoLateral
          itens={itensMenu}
          itemAtivo={itemAtivo}
          comLinha={Boolean(linha)}
          recolhida={recolhida}
          aoAlternarRecolhida={() => definirRecolhida((atual) => !atual)}
          gavetaMobileAberta={gavetaMobileAberta}
          aoFecharGavetaMobile={() => definirGavetaMobileAberta(false)}
        />
      )}
      <div className="min-w-0 flex-1">
        <BarraSuperior aoAbrirMenuMobile={() => definirGavetaMobileAberta(true)} />
        <main className="overflow-x-clip px-4 pt-2 pb-8 lg:px-8">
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
