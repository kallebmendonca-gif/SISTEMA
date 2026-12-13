import { useEffect, useMemo, useRef, useState } from 'react';
import { Botao, Campo, ID_TOPO_ACOES, ID_TOPO_TITULO, Icone, LogoEscritorio, juntarClasses } from '../../design-system';
import { useBuscaClientes } from '../../modulos/gerais/clientes/servicos/useClientes';
import { useAcessos, usePermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { emDemonstracao } from '../../demonstracao/ativacao';
import { ModalTrocarSenha } from './ModalTrocarSenha';

export interface PropriedadesBarraSuperior {
  aoAbrirMenuMobile: () => void;
  /** a área do logo acompanha a largura da barra lateral */
  menuRecolhido: boolean;
}

/** cabeçalho de largura total: logo, busca (preenche o meio), modo de cor e o usuário */
export function BarraSuperior({ aoAbrirMenuMobile, menuRecolhido }: PropriedadesBarraSuperior) {
  const { config, tema, modo, alternarModo } = useConfiguracao();
  const { usuarioAtual, sair } = useAcessos();
  const [menuUsuarioAberto, definirMenuUsuarioAberto] = useState(false);
  const [trocarSenhaAberto, definirTrocarSenhaAberto] = useState(false);
  const [saindo, definirSaindo] = useState(false);
  const menuUsuarioRef = useRef<HTMLDivElement>(null);
  const { irPara, caminhoAtual } = useNavegacao();
  // na lista de clientes a busca da própria lista já faz isso: não repetir
  const podeVerClientes = usePermissao('clientes:cliente:ver') && caminhoAtual !== '/clientes';

  const [termoBusca, definirTermoBusca] = useState('');
  const [mostrarResultados, definirMostrarResultados] = useState(false);
  const containerBuscaRef = useRef<HTMLDivElement>(null);

  const { resultados, buscando } = useBuscaClientes(termoBusca, podeVerClientes);

  const mapaUnidades = useMemo(
    () => Object.fromEntries(config.unidades.map((u) => [u.id, u.nome])),
    [config.unidades],
  );

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (
        containerBuscaRef.current &&
        !containerBuscaRef.current.contains(evento.target as Node)
      ) {
        definirMostrarResultados(false);
      }
      if (menuUsuarioRef.current && !menuUsuarioRef.current.contains(evento.target as Node)) {
        definirMenuUsuarioAberto(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, []);

  return (
    <header className="sobre-marca sticky top-0 z-30 bg-lateral">
      <div className="flex h-topo items-center gap-3 pr-4 lg:pr-6">
        <div
          className={juntarClasses(
            'flex shrink-0 items-center gap-2 pl-4 transition-all duration-200',
            menuRecolhido ? 'md:w-menu-recolhido md:justify-center md:pl-0' : 'md:w-menu md:pl-6',
          )}
        >
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone="menu"
            aria-label="Abrir menu"
            onClick={aoAbrirMenuMobile}
            className="md:hidden"
          />
          <button
            type="button"
            onClick={() => irPara('/')}
            title={tema.nomeEscritorio}
            className="flex min-w-0 items-center gap-2.5 rounded-padrao p-1 cursor-pointer"
          >
            <LogoEscritorio logo={tema.logo} className="h-8 w-8 shrink-0" />
            {!menuRecolhido && (
              <span className="hidden truncate font-titulo text-xl font-bold tracking-tight text-[var(--cor-logo)] sm:inline">
                {tema.sigla}
              </span>
            )}
          </button>
        </div>

        {/* a página põe aqui a trilha e o título (CabecalhoPagina) */}
        <div id={ID_TOPO_TITULO} className="flex min-w-0 shrink items-center md:pl-1 lg:pl-5" />

        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {emDemonstracao() && (
            <a
              href="?demo=0"
              title="Sair da demonstração"
              className="shrink-0 rounded-full bg-alerta px-3 py-1 text-xs font-semibold text-white"
            >
              Demonstração
            </a>
          )}
          {podeVerClientes && (
            <div ref={containerBuscaRef} className="relative w-full max-w-md">
              <Campo
                tipo="busca"
                valor={termoBusca}
                aoMudar={(v) => {
                  definirTermoBusca(v);
                  if (v.trim().length >= 2) definirMostrarResultados(true);
                }}
                onFocus={() => {
                  if (resultados.length > 0) definirMostrarResultados(true);
                }}
                placeholder="Buscar cliente por nome ou CPF"
                aria-label="Buscar cliente por nome ou CPF"
              />

              {mostrarResultados && termoBusca.trim().length >= 2 && (
                <div
                  role="listbox"
                  aria-label="Resultados da busca"
                  className="fora-da-marca absolute left-0 right-0 top-full mt-1.5 z-40 rounded-lg border border-borda-forte bg-superficie py-1.5 max-h-80 overflow-y-auto"
                >
                  {buscando ? (
                    <p className="px-3.5 py-2 text-xs text-texto-suave">
                      Buscando...
                    </p>
                  ) : resultados.length === 0 ? (
                    <p className="px-3.5 py-2 text-xs text-texto-suave">
                      Nenhum cliente encontrado
                    </p>
                  ) : (
                    resultados.map((cli) => (
                      <button
                        key={cli.id}
                        type="button"
                        onClick={() => {
                          definirMostrarResultados(false);
                          definirTermoBusca('');
                          irPara(`/clientes/${cli.id}`);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm hover:bg-superficie-elevada transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-texto truncate">
                            {cli.nome}
                          </p>
                          <p className="text-xs text-texto-suave tabular-nums">
                            {cli.cpf} · {mapaUnidades[cli.regiaoId] ?? cli.regiaoId}
                          </p>
                        </div>
                        <Icone
                          nome="arrow-right"
                          tamanho={14}
                          className="shrink-0 text-texto-suave"
                        />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* e aqui as ações da página */}
        <div id={ID_TOPO_ACOES} className="flex shrink-0 items-center gap-2 empty:hidden" />

        <Botao
          variante="fantasma"
          tamanho="md"
          apenasIcone
          icone={modo === 'escuro' ? 'sun' : 'moon'}
          aria-label={
            modo === 'escuro'
              ? 'Alternar para modo claro'
              : 'Alternar para modo escuro'
          }
          title={modo === 'escuro' ? 'Modo claro' : 'Modo escuro'}
          onClick={alternarModo}
        />

        {usuarioAtual && (
          <div ref={menuUsuarioRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Menu do usuário"
              aria-expanded={menuUsuarioAberto}
              onClick={() => definirMenuUsuarioAberto((v) => !v)}
              className="flex items-center gap-2.5 rounded-full py-1 pl-3 pr-1 transition-colors hover:bg-superficie-elevada cursor-pointer"
            >
              <span className="hidden max-w-40 truncate text-sm font-medium text-texto lg:inline">
                {usuarioAtual.nome.split(' ')[0]}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primaria text-xs font-semibold text-primaria-texto">
                {usuarioAtual.nome
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')
                  .toUpperCase()}
              </span>
            </button>

            {menuUsuarioAberto && (
              <div
                role="dialog"
                aria-label="Menu do usuário"
                className="fora-da-marca absolute right-0 top-full z-50 mt-2 w-64 space-y-2.5 rounded-lg border border-borda-forte bg-superficie p-3 shadow-lg"
              >
                <div className="min-w-0 px-1">
                  <p className="truncate text-sm font-medium text-texto">{usuarioAtual.nome}</p>
                  <p className="truncate text-xs text-texto-suave">{usuarioAtual.emailLogin}</p>
                </div>
                <div className="space-y-1 border-t border-borda pt-2">
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="key"
                    className="w-full justify-start"
                    onClick={() => {
                      definirMenuUsuarioAberto(false);
                      definirTrocarSenhaAberto(true);
                    }}
                  >
                    Trocar senha
                  </Botao>
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="palette"
                    className="w-full justify-start"
                    onClick={() => {
                      definirMenuUsuarioAberto(false);
                      irPara('/design-system');
                    }}
                  >
                    Catálogo
                  </Botao>
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="log-out"
                    className="w-full"
                    carregando={saindo}
                    onClick={async () => {
                      definirSaindo(true);
                      try {
                        await sair();
                      } finally {
                        definirSaindo(false);
                        definirMenuUsuarioAberto(false);
                        irPara('/login');
                      }
                    }}
                  >
                    Sair
                  </Botao>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <ModalTrocarSenha aberto={trocarSenhaAberto} aoFechar={() => definirTrocarSenhaAberto(false)} />
    </header>
  );
}
