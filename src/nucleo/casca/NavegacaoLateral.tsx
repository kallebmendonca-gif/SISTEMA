import { useEffect, useMemo, useRef } from 'react';
import { Botao, Gaveta, Icone, LogoEscritorio, juntarClasses } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu, SubitemMenu } from '../tipos';
import { SECAO_INICIO, agruparItensMenuPorSecoes } from './agruparMenu';
import { MenuUsuario } from './MenuUsuario';

export interface PropriedadesNavegacaoLateral {
  itens: ItemMenu[];
  itemAtivo?: string;
  /** a página mostra a linha de funções do módulo aberto */
  comLinha: boolean;
  recolhida: boolean;
  aoAlternarRecolhida: () => void;
  gavetaMobileAberta: boolean;
  aoFecharGavetaMobile: () => void;
  /** só a gaveta do celular: a moldura nova tem o próprio trilho */
  soGaveta?: boolean;
}

/**
 * Barra lateral na cor do escritório, da altura da janela: o logo, os módulos e, no pé, o usuário.
 * O módulo aberto toma o fundo da página e se funde a ela. Os grupos se separam por espaço, sem nome;
 * a altura das linhas acompanha a da janela, para os módulos caberem sem rolar.
 */
export function NavegacaoLateral({
  itens,
  itemAtivo,
  comLinha,
  recolhida,
  aoAlternarRecolhida,
  gavetaMobileAberta,
  aoFecharGavetaMobile,
  soGaveta = false,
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

  function renderizarModulos(compacto: boolean, naGaveta: boolean) {
    const inicio = itens.filter((item) => item.secao === SECAO_INICIO);
    return (
      <nav
        aria-label="Navegação principal"
        className={juntarClasses(
          'flex min-h-0 flex-1 flex-col overflow-y-auto pt-1 pb-4 -mb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          compacto ? 'pl-2' : 'pl-3',
          naGaveta && 'pr-3',
        )}
      >
        <BotaoItemMenu
          rotulo="Início"
          icone="home"
          ativo={caminhoAtual === '/'}
          compacto={compacto}
          fundido={!naGaveta}
          aoClicar={() => navegarPara('/')}
        />
        {[{ id: SECAO_INICIO, itens: inicio }, ...grupos].map((grupo) =>
          grupo.itens.map((item, n) => {
            const ativo = item.id === itemAtivo;
            return (
              <BotaoItemMenu
                key={item.id}
                rotulo={item.rotulo}
                icone={item.icone}
                ativo={ativo}
                compacto={compacto}
                fundido={!naGaveta}
                abreGrupo={n === 0 && grupo.id !== SECAO_INICIO}
                // com as abas do módulo na página, o número já está nelas
                contadores={grupo.id === SECAO_INICIO || (ativo && comLinha) ? undefined : item.subitens?.filter((s) => s.Contador)}
                aoClicar={() => navegarPara(item.caminho)}
              />
            );
          }),
        )}
      </nav>
    );
  }

  const rotuloRecolher = recolhida ? 'Abrir menu' : 'Recolher menu';
  return (
    <>
      {!soGaveta && (
      <aside
        aria-label="Barra lateral de navegação"
        className={juntarClasses(
          'sticky top-0 z-40 hidden h-dvh shrink-0 bg-lateral text-lateral-texto md:flex md:flex-col',
          recolhida ? 'w-menu-recolhido' : 'w-menu',
        )}
      >
        <div className={juntarClasses('sobre-marca flex shrink-0 items-center', recolhida ? 'flex-col pt-2' : 'h-topo gap-2 pr-3 pl-5')}>
          <button
            type="button"
            onClick={() => navegarPara('/')}
            title={tema.nomeEscritorio}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-padrao p-1"
          >
            <LogoEscritorio logo={tema.logo} className="h-8 w-8 shrink-0" />
            {!recolhida && (
              <span className="truncate font-titulo text-xl font-bold tracking-tight text-[var(--cor-logo)]">{tema.sigla}</span>
            )}
          </button>
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone={recolhida ? 'panel-open' : 'panel-close'}
            aria-label={rotuloRecolher}
            aria-expanded={!recolhida}
            title={rotuloRecolher}
            onClick={aoAlternarRecolhida}
          />
        </div>
        {renderizarModulos(recolhida, false)}
        <MenuUsuario compacto={recolhida} />
      </aside>
      )}

      <div className="md:hidden">
        <Gaveta aberto={gavetaMobileAberta} aoFechar={aoFecharGavetaMobile} titulo={tema.nomeEscritorio} lado="esquerda">
          <div className="-m-5 flex h-[calc(100%+2.5rem)] flex-col bg-lateral text-lateral-texto">
            {renderizarModulos(false, true)}
            <MenuUsuario compacto={false} />
          </div>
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
  fundido,
  abreGrupo = false,
  contadores,
  aoClicar,
}: {
  rotulo: string;
  icone: string;
  ativo: boolean;
  compacto: boolean;
  /** encosta na página: o aberto se funde a ela */
  fundido: boolean;
  abreGrupo?: boolean;
  contadores?: SubitemMenu[];
  aoClicar: () => void;
}) {
  // o item aberto fica à vista, mesmo no fim do menu
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ativo) return;
    // depois de o menu montar
    const t = window.setTimeout(() => {
      const menu = ref.current?.parentElement;
      if (!ref.current || !menu) return;
      // só o menu rola, nunca a página
      const i = ref.current.getBoundingClientRect();
      const m = menu.getBoundingClientRect();
      if (i.top < m.top || i.bottom > m.bottom) menu.scrollTop += i.top - m.top - (m.height - i.height) / 2;
    }, 50);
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
        'relative flex max-h-11 flex-1 cursor-pointer items-center text-sm font-medium transition-colors duration-150',
        fundido ? 'rounded-l-lg' : 'rounded-lg',
        compacto ? 'min-h-7.5 basis-7.5 justify-center pr-2' : 'min-h-8 basis-8 gap-3 px-3',
        abreGrupo && 'mt-2',
        ativo
          ? 'bg-fundo font-semibold text-texto'
          : 'text-lateral-texto/80 hover:bg-lateral-texto/10 hover:text-lateral-texto',
      )}
    >
      {ativo && fundido && (
        <>
          <Recorte className="bottom-full" />
          <Recorte className="top-full -scale-y-100" />
        </>
      )}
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
                    ativo ? 'text-texto-suave' : 'text-lateral-ativo',
                    compacto && 'absolute top-0 right-1.5 text-[0.625rem] leading-none',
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

/** o canto que liga o módulo aberto à página */
function Recorte({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 1 1" aria-hidden="true" className={juntarClasses('pointer-events-none absolute right-0 h-(--raio-lg) w-(--raio-lg) fill-fundo', className)}>
      <path d="M1 0A1 1 0 0 1 0 1H1Z" />
    </svg>
  );
}
