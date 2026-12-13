import { useMemo } from 'react';
import { Botao, Gaveta, Icone, juntarClasses } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu } from '../tipos';
import { agruparItensMenuPorSecoes } from './agruparMenu';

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
          className={juntarClasses('flex-1 space-y-5 overflow-y-auto py-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', compacto ? 'px-2' : 'px-4')}
        >
          <div className="space-y-1">
            <BotaoItemMenu
              rotulo="Início"
              icone="home"
              ativo={caminhoAtual === '/'}
              compacto={compacto}
              aoClicar={() => navegarPara('/')}
            />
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
                const ativo =
                  caminhoAtual === item.caminho ||
                  (item.caminho !== '/' && caminhoAtual.startsWith(`${item.caminho}/`));
                return (
                  <BotaoItemMenu
                    key={item.id}
                    rotulo={item.rotulo}
                    icone={item.icone}
                    ativo={ativo}
                    compacto={compacto}
                    aoClicar={() => navegarPara(item.caminho)}
                  />
                );
              })}
            </div>
          ))}
        </nav>

        <div className={juntarClasses('hidden shrink-0 pb-5 md:flex', compacto ? 'justify-center' : 'px-4')}>
          <button
            type="button"
            onClick={aoAlternarRecolhida}
            aria-label={compacto ? 'Expandir menu' : 'Recolher menu'}
            title={compacto ? 'Expandir menu' : 'Recolher menu'}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm text-lateral-texto/70 transition-colors hover:bg-lateral-texto/10 hover:text-lateral-texto cursor-pointer"
          >
            <Icone nome={compacto ? 'panel-open' : 'panel-close'} tamanho={17} />
            {!compacto && <span>Recolher</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <aside
        aria-label="Barra lateral de navegação"
        className={juntarClasses(
          'sticky top-topo hidden h-[calc(100vh-var(--spacing-topo))] shrink-0 overflow-hidden rounded-tr-[2.5rem] transition-all duration-200 md:flex md:flex-col',
          recolhida ? 'w-menu-recolhido' : 'w-menu',
        )}
      >
        {renderizarConteudo(recolhida)}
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
  return (
    <button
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
