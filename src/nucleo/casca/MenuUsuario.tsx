import { useEffect, useRef, useState } from 'react';
import { Botao, juntarClasses } from '../../design-system';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { ModalTrocarSenha } from './ModalTrocarSenha';

/** quem está no sistema e o modo de cor, no pé da barra lateral */
export function MenuUsuario({ compacto, noTopo = false }: { compacto: boolean; noTopo?: boolean }) {
  const { modo, alternarModo } = useConfiguracao();
  const { usuarioAtual, sair } = useAcessos();
  const { irPara } = useNavegacao();
  const [aberto, definirAberto] = useState(false);
  const [trocarSenhaAberto, definirTrocarSenhaAberto] = useState(false);
  const [saindo, definirSaindo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (!raiz.current?.contains(e.target as Node)) definirAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && definirAberto(false);
    document.addEventListener('mousedown', aoClicarFora);
    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  const rotuloModo = modo === 'escuro' ? 'Modo claro' : 'Modo escuro';
  return (
    <div className={noTopo ? 'relative shrink-0' : juntarClasses('sobre-marca relative flex shrink-0 items-center gap-1 bg-lateral py-2', compacto ? 'justify-center px-2' : 'px-3')}>
      {usuarioAtual && (
        <div ref={raiz} className={juntarClasses('relative', !compacto && 'min-w-0 flex-1')}>
          <button
            type="button"
            aria-label="Menu do usuário"
            aria-expanded={aberto}
            title={compacto ? usuarioAtual.nome : undefined}
            onClick={() => definirAberto((v) => !v)}
            className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-full p-1 transition-colors hover:bg-superficie-elevada"
          >
            <span className="iniciais-usuario flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-superficie-elevada text-xs font-semibold text-texto">
              {usuarioAtual.nome
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </span>
            {!compacto && <span className="min-w-0 flex-1 truncate text-left text-sm font-medium text-texto">{usuarioAtual.nome.split(' ')[0]}</span>}
          </button>
      {aberto && (
        <div
          role="dialog"
          aria-label="Menu do usuário"
          className={juntarClasses(
            noTopo ? 'absolute top-full right-0 mt-2' : 'absolute bottom-full left-0 mb-2',
            'fora-da-marca z-50 w-64 space-y-2.5 rounded-lg border border-borda-forte bg-superficie p-3 shadow-flutuante',
          )}
        >
          <div className="min-w-0 px-1">
            <p className="truncate text-sm font-medium text-texto">{usuarioAtual.nome}</p>
            <p className="truncate text-xs text-texto-suave">{usuarioAtual.emailLogin}</p>
          </div>
          <div className="space-y-1 border-t border-borda pt-2">
            {/* recolhida, o modo de cor vem para cá */}
            {compacto && !noTopo && (
              <Botao variante="fantasma" tamanho="sm" icone={modo === 'escuro' ? 'sun' : 'moon'} className="w-full justify-start" onClick={alternarModo}>
                {rotuloModo}
              </Botao>
            )}
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="key"
              className="w-full justify-start"
              onClick={() => {
                definirAberto(false);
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
                definirAberto(false);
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
                  definirAberto(false);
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
      {!compacto && (
        <Botao
          variante="fantasma"
          tamanho="sm"
          apenasIcone
          icone={modo === 'escuro' ? 'sun' : 'moon'}
          aria-label={rotuloModo}
          title={rotuloModo}
          onClick={alternarModo}
        />
      )}
      <ModalTrocarSenha aberto={trocarSenhaAberto} aoFechar={() => definirTrocarSenhaAberto(false)} />
    </div>
  );
}
