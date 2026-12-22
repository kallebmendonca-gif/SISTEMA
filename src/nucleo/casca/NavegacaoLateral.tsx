import { useEffect, useMemo, useRef } from 'react';
import { Botao, Gaveta, Icone, juntarClasses } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu, SubitemMenu } from '../tipos';
import { SECAO_INICIO, agruparItensMenuPorSecoes } from './agruparMenu';

export interface PropriedadesNavegacaoLateral {
  itens: ItemMenu[];
  itemAtivo?: string;
  /** a página mostra a linha de funções do módulo aberto */
  comLinha: boolean;
  recolhida: boolean;
  aoAlternarRecolhida: () => void;
  gavetaMobileAberta: boolean;
  aoFecharGavetaMobile: () => void;
}

/**
 * Barra lateral na cor principal, abaixo do cabeçalho, com o canto de cima arredondado
 * (o logo e o usuário ficam no cabeçalho).
 */
export function NavegacaoLateral({
  itens,
  itemAtivo,
  comLinha,
  recolhida,
  aoAlternarRecolhida,
  gavetaMobileAberta,
  aoFecharGavetaMobile,
}: PropriedadesNavegacaoLateral) {
  const { config, tema } = useConfiguracao();
  const { caminhoAtual, irPara } = useNavegacao();

  const grupos = useMemo(
    () => agruparItensMenuPorSecoes(itens, config.casca.secoes ?? []),
    [itens, config.casca.secoes],
  );

  function navegarPara(caminho: string) {
    irPara(caminho);
    aoFecharGavetaMobile();
  }

  function renderizarConteudo(compacto: boolean) {
    return (
      <div className="flex h-full flex-col bg-lateral text-lateral-texto">
        <nav
          aria-label="Navegação principal"
          className={juntarClasses('flex-1 space-y-5 overflow-y-auto pt-4 pb-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', compacto ? 'px-2' : 'px-4')}
        >
          <div className="space-y-1">
            <BotaoItemMenu
              rotulo="Início"
              icone="home"
              ativo={caminhoAtual === '/'}
              compacto={compacto}
              aoClicar={() => navegarPara('/')}
            />
            {itens
              .filter((item) => item.secao === SECAO_INICIO)
              .map((item) => (
                <BotaoItemMenu
                  key={item.id}
                  rotulo={item.rotulo}
                  icone={item.icone}
                  ativo={item.id === itemAtivo}
                  compacto={compacto}
                  aoClicar={() => navegarPara(item.caminho)}
                />
              ))}
          </div>

          {grupos.map((grupo) => (
            <div key={grupo.id} className="space-y-1">
              {compacto ? (
                <div className="mx-3 my-2 border-t border-lateral-texto/20" />
              ) : (
                <p className="px-3 pb-1 text-xs font-medium text-lateral-texto/60">
                  {grupo.rotulo}
                </p>
              )}
              {grupo.itens.map((item) => {
                const ativo = item.id === itemAtivo;
                return (
                  <BotaoItemMenu
                    key={item.id}
                    rotulo={item.rotulo}
                    icone={item.icone}
                    ativo={ativo}
                    compacto={compacto}
                    // com a linha de funções aberta, o número já está nela
                    contadores={ativo && comLinha ? undefined : item.subitens?.filter((s) => s.Contador)}
                    aoClicar={() => navegarPara(item.caminho)}
                  />
                );
              })}
            </div>
          ))}
        </nav>

      </div>
    );
  }

  return (
    <>
      <aside
        aria-label="Barra lateral de navegação"
        className={juntarClasses(
          'group/lateral sticky top-topo z-20 hidden h-[calc(100vh-var(--spacing-topo))] shrink-0 transition-all duration-200 md:flex md:flex-col',
          recolhida ? 'w-menu-recolhido' : 'w-menu',
        )}
      >
        <div className="h-full overflow-hidden">{renderizarConteudo(recolhida)}</div>

        {/* alça na borda: recolhe e abre o menu */}
        <button
          type="button"
          onClick={aoAlternarRecolhida}
          aria-label={recolhida ? 'Abrir menu' : 'Recolher menu'}
          aria-expanded={!recolhida}
          title={recolhida ? 'Abrir menu' : 'Recolher menu'}
          className={juntarClasses(
            'absolute -right-3 top-16 flex h-6 w-6 items-center justify-center rounded-full border border-borda-forte bg-superficie text-texto-suave cursor-pointer',
            'transition-[opacity,color] duration-150 hover:text-texto focus-visible:opacity-100',
            // aberto: aparece ao passar no menu; recolhido: sempre à vista
            recolhida ? 'opacity-100' : 'opacity-0 group-hover/lateral:opacity-100',
          )}
        >
          <Icone nome="chevron-left" tamanho={14} className={juntarClasses('transition-transform duration-200', recolhida && 'rotate-180')} />
        </button>
      </aside>

      <div className="md:hidden">
        <Gaveta aberto={gavetaMobileAberta} aoFechar={aoFecharGavetaMobile} titulo={tema.nomeEscritorio} lado="esquerda">
          <div className="-m-5 h-full">{renderizarConteudo(false)}</div>
        </Gaveta>
      </div>
    </>
  );
}

function BotaoItemMenu({
  rotulo,
  icone,
  ativo,
  compacto,
  contadores,
  aoClicar,
}: {
  rotulo: string;
  icone: string;
  ativo: boolean;
  compacto: boolean;
  contadores?: SubitemMenu[];
  aoClicar: () => void;
}) {
  // o item aberto fica à vista, mesmo no fim do menu
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ativo) return;
    // depois de o menu montar
    const t = window.setTimeout(() => ref.current?.scrollIntoView({ block: 'center' }), 50);
    return () => window.clearTimeout(t);
  }, [ativo]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={aoClicar}
      title={compacto ? rotulo : undefined}
      aria-current={ativo ? 'page' : undefined}
      className={juntarClasses(
        'relative flex w-full items-center rounded-full text-sm font-medium transition-colors duration-150 cursor-pointer',
        compacto ? 'h-10 justify-center px-0' : 'gap-3 px-3 py-2.5',
        ativo
          ? 'bg-lateral-ativo text-lateral-ativo-texto'
          : 'text-lateral-texto/80 hover:bg-lateral-texto/10 hover:text-lateral-texto',
      )}
    >
      <Icone nome={icone} tamanho={18} className="shrink-0" />
      {!compacto && <span className="min-w-0 flex-1 truncate text-left">{rotulo}</span>}
      {contadores?.map(
        (s) =>
          s.Contador && (
            <s.Contador
              key={s.id}
              exibir={(n) => (
                <span
                  title={s.rotulo}
                  className={juntarClasses(
                    'shrink-0 text-xs font-semibold tabular-nums',
                    !ativo && 'text-lateral-ativo',
                    compacto && 'absolute top-0.5 right-0.5 text-[0.625rem] leading-none',
                  )}
                >
                  {n > 999 ? '999+' : n}
                </span>
              )}
            />
          ),
      )}
    </button>
  );
}
