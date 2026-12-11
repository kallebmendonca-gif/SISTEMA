import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Botao,
  Gaveta,
  Icone,
  LogoEscritorio,
  Selecao,
  juntarClasses,
} from '../../design-system';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import type { ItemMenu, SecaoMenu } from '../tipos';

export interface PropriedadesNavegacaoLateral {
  itens: ItemMenu[];
  recolhida: boolean;
  aoAlternarRecolhida: () => void;
  gavetaMobileAberta: boolean;
  aoFecharGavetaMobile: () => void;
}

const ORDEM_SECOES: Array<{ id: SecaoMenu; rotulo: string }> = [
  { id: 'verticais', rotulo: 'Verticais' },
  { id: 'operacao', rotulo: 'Operação' },
  { id: 'gestao', rotulo: 'Gestão' },
];

export function NavegacaoLateral({
  itens,
  recolhida,
  aoAlternarRecolhida,
  gavetaMobileAberta,
  aoFecharGavetaMobile,
}: PropriedadesNavegacaoLateral) {
  const { tema, temasDisponiveis, modo, alternarModo, selecionarTema } =
    useConfiguracao();
  const { usuarioAtual, usuariosDisponiveis, perfis, selecionarUsuario, sair } =
    useAcessos();
  const { caminhoAtual, irPara } = useNavegacao();

  const [menuUsuarioAberto, definirMenuUsuarioAberto] = useState(false);
  const menuUsuarioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuUsuarioAberto) return;
    function aoClicarFora(evento: MouseEvent) {
      if (
        menuUsuarioRef.current &&
        !menuUsuarioRef.current.contains(evento.target as Node)
      ) {
        definirMenuUsuarioAberto(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [menuUsuarioAberto]);

  const grupos = useMemo(() => {
    return ORDEM_SECOES.map((secao) => ({
      ...secao,
      itens: itens.filter((item) => item.secao === secao.id),
    })).filter((grupo) => grupo.itens.length > 0);
  }, [itens]);

  const nomesPerfisUsuario = useMemo(() => {
    if (!usuarioAtual) return '';
    return usuarioAtual.perfis
      .map((id) => perfis.find((p) => p.id === id)?.nome ?? id)
      .join(', ');
  }, [usuarioAtual, perfis]);

  const opcoesUsuarios = useMemo(
    () =>
      usuariosDisponiveis.map((u) => {
        const nomes = u.perfis
          .map((id) => perfis.find((p) => p.id === id)?.nome ?? id)
          .join(', ');
        return { valor: u.pessoaId, rotulo: `${u.nome} (${nomes})` };
      }),
    [usuariosDisponiveis, perfis],
  );

  function navegarPara(caminho: string) {
    irPara(caminho);
    aoFecharGavetaMobile();
  }

  function renderizarConteudo(modoCompacto: boolean) {
    return (
      <div className="flex h-full flex-col bg-superficie">
        <div
          className={juntarClasses(
            'flex h-topo shrink-0 items-center border-b border-borda px-3',
            modoCompacto ? 'justify-center' : 'justify-between gap-2',
          )}
        >
          <button
            type="button"
            onClick={() => navegarPara('/')}
            title={tema.nomeEscritorio}
            className={juntarClasses(
              'flex min-w-0 items-center gap-2.5 rounded-padrao p-1 text-left transition-colors hover:bg-superficie-elevada',
              modoCompacto && 'justify-center',
            )}
          >
            <LogoEscritorio logo={tema.logo} className="h-8 w-8 shrink-0" />
            {!modoCompacto && (
              <div className="min-w-0">
                <p className="font-titulo text-sm font-semibold leading-tight text-texto truncate">
                  {tema.sigla}
                </p>
                <p className="text-xs leading-tight text-texto-suave truncate">
                  {tema.nomeEscritorio}
                </p>
              </div>
            )}
          </button>

          {!modoCompacto && (
            <Botao
              variante="fantasma"
              tamanho="sm"
              apenasIcone
              icone="panel-close"
              aria-label="Recolher menu"
              onClick={aoAlternarRecolhida}
              className="hidden md:inline-flex"
            />
          )}
        </div>

        <nav
          aria-label="Navegação principal"
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
        >
          <div className="space-y-1">
            <BotaoItemMenu
              rotulo="Início"
              icone="home"
              ativo={caminhoAtual === '/'}
              compacto={modoCompacto}
              aoClicar={() => navegarPara('/')}
            />
          </div>

          {grupos.map((grupo) => (
            <div key={grupo.id} className="space-y-1">
              {!modoCompacto ? (
                <p className="px-2.5 pb-1 text-xs font-medium text-texto-suave">
                  {grupo.rotulo}
                </p>
              ) : (
                <div className="mx-2 my-2 border-t border-borda" />
              )}
              {grupo.itens.map((item) => {
                const ativo =
                  caminhoAtual === item.caminho ||
                  (item.caminho !== '/' &&
                    caminhoAtual.startsWith(`${item.caminho}/`));
                return (
                  <BotaoItemMenu
                    key={item.id}
                    rotulo={item.rotulo}
                    icone={item.icone}
                    ativo={ativo}
                    compacto={modoCompacto}
                    aoClicar={() => navegarPara(item.caminho)}
                  />
                );
              })}
            </div>
          ))}
        </nav>

        <div
          ref={menuUsuarioRef}
          className="relative shrink-0 border-t border-borda p-2.5 space-y-2"
        >
          {modoCompacto && (
            <div className="hidden md:flex justify-center">
              <Botao
                variante="fantasma"
                tamanho="sm"
                apenasIcone
                icone="panel-open"
                aria-label="Expandir menu"
                onClick={aoAlternarRecolhida}
              />
            </div>
          )}

          {menuUsuarioAberto && (
            <div
              role="dialog"
              aria-label="Menu do usuário"
              className="absolute bottom-full left-2.5 right-2.5 mb-2 z-50 min-w-60 rounded-lg border border-borda-forte bg-superficie p-3.5 space-y-3"
            >
              <Selecao
                rotulo="Ver como"
                aria-label="Ver como usuário"
                valor={usuarioAtual?.pessoaId ?? ''}
                aoMudar={(id) => {
                  selecionarUsuario(id);
                  definirMenuUsuarioAberto(false);
                }}
                opcoes={opcoesUsuarios}
              />

              <Selecao
                rotulo="Escritório"
                aria-label="Selecionar tema do escritório"
                valor={tema.id}
                aoMudar={(id) => {
                  void selecionarTema(id);
                  definirMenuUsuarioAberto(false);
                }}
                opcoes={temasDisponiveis.map((t) => ({
                  valor: t.id,
                  rotulo: `${t.sigla} — ${t.nomeEscritorio}`,
                }))}
              />

              <div className="flex items-center justify-between gap-2 border-t border-borda pt-2.5">
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone={modo === 'escuro' ? 'sun' : 'moon'}
                  onClick={alternarModo}
                >
                  {modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}
                </Botao>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="palette"
                  onClick={() => {
                    definirMenuUsuarioAberto(false);
                    navegarPara('/design-system');
                  }}
                >
                  Catálogo
                </Botao>
              </div>

              <div className="border-t border-borda pt-2">
                <Botao
                  variante="secundaria"
                  tamanho="sm"
                  icone="log-out"
                  className="w-full"
                  onClick={() => {
                    definirMenuUsuarioAberto(false);
                    sair();
                    navegarPara('/login');
                  }}
                >
                  Trocar conta
                </Botao>
              </div>
            </div>
          )}

          {usuarioAtual && (
            <button
              type="button"
              aria-label="Menu do usuário"
              aria-expanded={menuUsuarioAberto}
              onClick={() => definirMenuUsuarioAberto((v) => !v)}
              title={`${usuarioAtual.nome} · ${nomesPerfisUsuario}`}
              className={juntarClasses(
                'flex w-full items-center rounded-padrao bg-superficie-elevada/60 p-2 text-left transition-colors hover:bg-superficie-elevada',
                modoCompacto ? 'justify-center' : 'justify-between gap-2',
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-padrao bg-primaria text-xs font-semibold text-primaria-texto">
                  {usuarioAtual.nome
                    .split(' ')
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()}
                </span>
                {!modoCompacto && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-texto truncate">
                      {usuarioAtual.nome}
                    </p>
                    <p className="text-xs text-texto-suave truncate">
                      {nomesPerfisUsuario}
                    </p>
                  </div>
                )}
              </div>

              {!modoCompacto && (
                <Icone
                  nome={menuUsuarioAberto ? 'chevron-down' : 'chevron-up'}
                  tamanho={15}
                  className="shrink-0 text-texto-suave"
                />
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <aside
        aria-label="Barra lateral de navegação"
        className={juntarClasses(
          'hidden md:flex md:flex-col shrink-0 border-r border-borda transition-all duration-200',
          recolhida ? 'w-menu-recolhido' : 'w-menu',
        )}
      >
        {renderizarConteudo(recolhida)}
      </aside>

      <div className="md:hidden">
        <Gaveta
          aberto={gavetaMobileAberta}
          aoFechar={aoFecharGavetaMobile}
          titulo={tema.nomeEscritorio}
          lado="esquerda"
        >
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
        'flex w-full items-center rounded-padrao text-sm font-medium transition-colors duration-150',
        compacto ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 py-2',
        ativo
          ? 'bg-primaria-suave text-primaria'
          : 'text-texto-suave hover:bg-superficie-elevada hover:text-texto',
      )}
    >
      <Icone nome={icone} tamanho={17} className="shrink-0" />
      {!compacto && <span className="truncate">{rotulo}</span>}
    </button>
  );
}
