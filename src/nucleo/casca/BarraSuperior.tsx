import { useEffect, useRef, useState } from 'react';
import { Botao, Campo, Icone } from '../../design-system';
import {
  useEscopoPermissao,
  usePermissao,
  useUsuarioAtual,
} from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { servicosNucleo } from '../servicos';
import type { ClienteResumo } from '../tipos';

export interface PropriedadesBarraSuperior {
  aoAbrirMenuMobile: () => void;
}

export function BarraSuperior({ aoAbrirMenuMobile }: PropriedadesBarraSuperior) {
  const { config, modo, alternarModo } = useConfiguracao();
  const { irPara } = useNavegacao();
  const usuario = useUsuarioAtual();
  const podeVerClientes = usePermissao('clientes:cliente:ver');
  const escopoClientes = useEscopoPermissao('clientes:cliente:ver');

  const [termoBusca, definirTermoBusca] = useState('');
  const [resultados, definirResultados] = useState<ClienteResumo[]>([]);
  const [buscando, definirBuscando] = useState(false);
  const [mostrarResultados, definirMostrarResultados] = useState(false);
  const containerBuscaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!podeVerClientes) {
      definirResultados([]);
      definirBuscando(false);
      return;
    }

    const limpo = termoBusca.trim();
    if (limpo.length < 2) {
      definirResultados([]);
      definirBuscando(false);
      return;
    }

    let ativo = true;
    definirBuscando(true);
    const temporizador = window.setTimeout(() => {
      servicosNucleo.clientes
        .buscarClientes(config.escritorio.id, limpo)
        .then((lista) => {
          if (!ativo) return;
          const filtrada =
            escopoClientes === 'minhas-unidades' && usuario
              ? lista.filter((c) => usuario.unidades.includes(c.unidadeId))
              : lista;
          definirResultados(filtrada);
          definirBuscando(false);
          definirMostrarResultados(true);
        })
        .catch(() => {
          if (!ativo) return;
          definirBuscando(false);
        });
    }, 180);

    return () => {
      ativo = false;
      window.clearTimeout(temporizador);
    };
  }, [termoBusca, config.escritorio.id, podeVerClientes, escopoClientes, usuario]);

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (
        containerBuscaRef.current &&
        !containerBuscaRef.current.contains(evento.target as Node)
      ) {
        definirMostrarResultados(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-borda bg-superficie">
      <div className="flex h-topo items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone="menu"
            aria-label="Abrir menu"
            onClick={aoAbrirMenuMobile}
            className="md:hidden"
          />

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
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-lg border border-borda-forte bg-superficie py-1.5 max-h-80 overflow-y-auto"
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
                            {cli.cpf} · {cli.unidadeNome}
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
      </div>
    </header>
  );
}
