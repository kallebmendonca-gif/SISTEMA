import { useEffect, useMemo, useRef } from 'react';
import { Botao, Gaveta, Icone, juntarClasses } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu, SubitemMenu } from '../tipos';
import { SECAO_INICIO, agruparItensMenuPorSecoes } from './agruparMenu';

export interface PropriedadesNavegacaoLateral {
  itens: ItemMenu[];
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
  recolhida,
  aoAlternarRecolhida,
  gavetaMobileAberta,
  aoFecharGavetaMobile,
}: PropriedadesNavegacaoLateral) {
  const { config, tema } = useConfiguracao();
  const { caminhoAtual, buscaAtual, irPara } = useNavegacao();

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
                  ativo={caminhoAtual === item.caminho || caminhoAtual.startsWith(`${item.caminho}/`)}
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
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-lateral-texto/60">
                  {grupo.rotulo}
                </p>
              )}
              {grupo.itens.map((item) => {
                const dentro = (c: string) => caminhoAtual === c || (c !== '/' && caminhoAtual.startsWith(`${c}/`));
                // aberto também nas seções que vêm de outro módulo (ex.: Cobrança dentro do Financeiro)
                const ativo = dentro(item.caminho) || Boolean(item.subitens?.some((s) => dentro(s.caminho.split('?')[0])));
                const secoes = ativo && !compacto ? item.subitens : undefined;
                const secaoAtiva = secoes ? secaoAtual(secoes, caminhoAtual, buscaAtual) : undefined;
                return (
                  <div key={item.id} className="space-y-1">
                    <BotaoItemMenu
                      rotulo={item.rotulo}
                      icone={item.icone}
                      ativo={ativo}
                      compacto={compacto}
                      aoClicar={() => navegarPara(item.caminho)}
                    />
                    {secoes && (
                      <div className="space-y-0.5 rounded-2xl bg-lateral-texto/8 p-1.5">
                        {secoes.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => navegarPara(s.caminho)}
                            aria-current={s.id === secaoAtiva ? 'page' : undefined}
                            className={juntarClasses(
                              'flex w-full items-center justify-between gap-2 rounded-full py-1.5 pl-[2.625rem] pr-3 text-left text-sm transition-colors cursor-pointer',
                              s.id === secaoAtiva
                                ? 'font-semibold text-lateral-texto'
                                : 'text-lateral-texto/70 hover:bg-lateral-texto/10 hover:text-lateral-texto',
                            )}
                          >
                            <span className="truncate">{s.rotulo}</span>
                            {s.Contador && <s.Contador />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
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
            'absolute -right-3 top-16 flex h-6 w-6 items-center justify-center rounded-full border border-borda-forte bg-superficie text-texto-suave shadow-sm cursor-pointer',
            'transition-[opacity,color,transform] duration-150 hover:scale-110 hover:text-texto focus-visible:opacity-100',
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
  aoClicar,
}: {
  rotulo: string;
  icone: string;
  ativo: boolean;
  compacto: boolean;
  aoClicar: () => void;
}) {
  // o item aberto fica à vista, mesmo no fim do menu
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ativo) return;
    // depois de o menu montar e abrir as seções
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
        'flex w-full items-center rounded-full text-sm font-medium transition-colors duration-150 cursor-pointer',
        compacto ? 'h-10 justify-center px-0' : 'gap-3 px-3 py-2.5',
        ativo
          ? 'bg-lateral-ativo text-lateral-ativo-texto shadow-sm'
          : 'text-lateral-texto/80 hover:bg-lateral-texto/10 hover:text-lateral-texto',
      )}
    >
      <Icone nome={icone} tamanho={18} className="shrink-0" />
      {!compacto && <span className="truncate">{rotulo}</span>}
    </button>
  );
}

// a seção aberta: a que tem o mesmo caminho e a mesma ?aba=; sem aba na busca, a seção sem aba
function secaoAtual(secoes: SubitemMenu[], caminho: string, busca: string): string | undefined {
  const aba = new URLSearchParams(busca).get('aba');
  const partes = secoes.map((s) => {
    const [base, consulta = ''] = s.caminho.split('?');
    return { id: s.id, base, aba: new URLSearchParams(consulta).get('aba') };
  });
  const mesmoCaminho = partes.filter((p) => caminho === p.base || caminho.startsWith(`${p.base}/`));
  // o caminho mais longo ganha (/financeiro/lancamentos antes de /financeiro)
  mesmoCaminho.sort((a, b) => b.base.length - a.base.length);
  return (
    (aba ? mesmoCaminho.find((p) => p.aba === aba) : undefined) ??
    mesmoCaminho.find((p) => p.base === caminho && !p.aba) ??
    mesmoCaminho.find((p) => !p.aba)
  )?.id;
}
