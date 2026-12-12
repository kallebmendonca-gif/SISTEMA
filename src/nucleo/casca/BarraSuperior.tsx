import { useEffect, useMemo, useRef, useState } from 'react';
import { Botao, Campo, Icone } from '../../design-system';
import { useBuscaClientes } from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';

export interface PropriedadesBarraSuperior {
  aoAbrirMenuMobile: () => void;
}

export function BarraSuperior({ aoAbrirMenuMobile }: PropriedadesBarraSuperior) {
  const { config, modo, alternarModo } = useConfiguracao();
  const { irPara } = useNavegacao();
  const podeVerClientes = usePermissao('clientes:cliente:ver');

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
