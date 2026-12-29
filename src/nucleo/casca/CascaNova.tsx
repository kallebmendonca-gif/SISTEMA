import { useLayoutEffect, useMemo, type ReactNode } from 'react';
import { Botao, Icone, ID_TOPO_SELETORES, ID_TOPO_TITULO, LogoEscritorio, ModuloNaMoldura } from '../../design-system';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu } from '../tipos';
import { SECAO_INICIO, agruparItensMenuPorSecoes } from './agruparMenu';
import { BuscaCliente } from './BuscaCliente';
import type { FuncaoAberta } from './funcaoAtual';
import { MenuUsuario } from './MenuUsuario';

/** os módulos que já vestem a identidade nova */
export const MODULOS_NOVOS = new Set(['financeiro', 'cobranca', 'comissoes', 'defeso', 'previdenciario', 'clientes', 'judicial', 'ged', 'atendimento', 'rh', 'dp', 'gestor', 'closer', 'controladoria']);

/**
 * A moldura da identidade nova: trilho flutuante de ícones (abre ao passar o mouse), as funções do módulo em
 * pílulas no alto e a nuvem na cor do escritório atrás de tudo.
 */
/** a função aberta fica à vista rolando só a faixa dela, sem mover a página */
function aVista(botao: HTMLButtonElement | null) {
  const faixa = botao?.parentElement;
  if (botao && faixa && faixa.scrollWidth > faixa.clientWidth) faixa.scrollLeft = botao.offsetLeft - faixa.offsetLeft - (faixa.clientWidth - botao.clientWidth) / 2;
}

export function CascaNova({
  itens,
  itemAtivo,
  aberta,
  aoAbrirMenuMobile,
  children,
}: {
  itens: ItemMenu[];
  itemAtivo?: string;
  aberta: FuncaoAberta | null;
  aoAbrirMenuMobile: () => void;
  children: ReactNode;
}) {
  const { config, tema, modo, alternarModo } = useConfiguracao();
  const { irPara } = useNavegacao();
  const grupos = useMemo(() => agruparItensMenuPorSecoes(itens, config.casca.secoes ?? []), [itens, config.casca.secoes]);

  // no documento, para os diálogos saírem vestidos também
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-visual', 'novo');
    return () => document.documentElement.removeAttribute('data-visual');
  }, []);

  const funcoes = aberta?.item.subitens ?? [];
  const configuracao = funcoes.find((s) => s.engrenagem && s.origem === aberta?.funcao.origem) ?? funcoes.find((s) => s.engrenagem);
  const nomeModulo = itens.find((i) => i.id === itemAtivo)?.rotulo;
  const rotuloModo = modo === 'escuro' ? 'Modo claro' : 'Modo escuro';

  const modulo = (item: Pick<ItemMenu, 'id' | 'rotulo' | 'icone' | 'caminho' | 'subitens'>, abreGrupo: boolean) => {
    const Contador = item.id === itemAtivo ? undefined : item.subitens?.find((s) => s.Contador)?.Contador;
    return (
      <button
        key={item.id}
        type="button"
        className="nova-modulo"
        data-grupo={abreGrupo || undefined}
        aria-current={item.id === itemAtivo ? 'page' : undefined}
        aria-label={item.rotulo}
        onClick={() => irPara(item.caminho)}
      >
        <i>
          <Icone nome={item.icone} tamanho={18} />
        </i>
        {Contador && <Contador exibir={(n) => <em>{n > 99 ? '99+' : n}</em>} />}
        {item.rotulo}
      </button>
    );
  };

  return (
    <div className="nova-casca">
      <div className="nova-nuvem" aria-hidden="true" />

      <aside className="nova-trilho" aria-label="Módulos">
        <button type="button" className="nova-marca" aria-label="Início" onClick={() => irPara('/')}>
          <span>
            <LogoEscritorio logo={tema.logo} className="h-7 w-7" />
          </span>
          {tema.sigla}
        </button>
        <nav aria-label="Navegação principal">
          {modulo({ id: 'inicio', rotulo: 'Início', icone: 'home', caminho: '/' }, false)}
          {itens.filter((i) => i.secao === SECAO_INICIO).map((i) => modulo(i, false))}
          {grupos.map((g) => g.itens.map((i, n) => modulo(i, n === 0)))}
        </nav>
      </aside>

      <div className="nova-corpo">
        <header className="nova-topo">
          <Botao variante="fantasma" apenasIcone icone="menu" aria-label="Abrir menu" className="md:hidden" onClick={aoAbrirMenuMobile} />
          <span className="nova-sigla">{nomeModulo ?? tema.sigla}</span>
          {aberta && (
            <nav className="nova-funcoes" aria-label={aberta.item.rotulo}>
              {funcoes
                .filter((s) => !s.engrenagem)
                .map((s) => (
                  <button key={s.id} ref={s.id === aberta.funcao.id ? aVista : undefined} type="button" aria-current={s.id === aberta.funcao.id ? 'page' : undefined} onClick={() => irPara(s.caminho)}>
                    {s.rotulo}
                    {s.Contador && <s.Contador exibir={(n) => <em>{n > 99 ? '99+' : n}</em>} />}
                  </button>
                ))}
            </nav>
          )}
          <div className="nova-direita">
            <div className="nova-busca">
              <BuscaCliente rotulo="Buscar cliente" />
            </div>
            {configuracao && (
              <button
                type="button"
                className="nova-redondo"
                aria-label={configuracao.rotulo}
                title={configuracao.rotulo}
                aria-current={configuracao.id === aberta?.funcao.id ? 'page' : undefined}
                onClick={() => irPara(configuracao.caminho)}
              >
                <Icone nome="settings" tamanho={17} />
              </button>
            )}
            <button type="button" className="nova-redondo" aria-label={rotuloModo} title={rotuloModo} onClick={alternarModo}>
              <Icone nome={modo === 'escuro' ? 'sun' : 'moon'} tamanho={17} />
            </button>
            <MenuUsuario compacto noTopo />
          </div>
        </header>

        <div className="nova-cabecalho">
          <div id={ID_TOPO_TITULO} />
          <div id={ID_TOPO_SELETORES} className="flex flex-wrap items-center gap-2 empty:hidden" />
        </div>
        <main>
          <ModuloNaMoldura.Provider value={nomeModulo ?? ''}>{children}</ModuloNaMoldura.Provider>
        </main>
      </div>
    </div>
  );
}
