import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Campo, Icone, juntarClasses } from '../../../../design-system';
import { normalizarTextoBusca } from '../servicos/codigosClientes';
import { useLocalidadesRegiao } from '../servicos/useClientes';

export interface ValorSeletorLocalidade {
  localidadeId?: string;
  localidadeNova?: string;
}

export interface PropriedadesSeletorLocalidade {
  rotulo?: string;
  obrigatorio?: boolean;
  regiaoId: string;
  localidadeId?: string;
  localidadeNomeInicial?: string;
  localidadeNova?: string;
  aoMudar: (valor: ValorSeletorLocalidade) => void;
  erro?: string;
  desabilitado?: boolean;
  permitirNova?: boolean;
  placeholder?: string;
}

export function SeletorLocalidade({
  rotulo = 'Localidade',
  obrigatorio = false,
  regiaoId,
  localidadeId,
  localidadeNomeInicial,
  localidadeNova,
  aoMudar,
  erro,
  desabilitado = false,
  permitirNova = true,
  placeholder,
}: PropriedadesSeletorLocalidade) {
  const idCampo = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const { localidades, carregando } = useLocalidadesRegiao(regiaoId);
  const ativas = useMemo(
    () => localidades.filter((l) => l.ativa !== false),
    [localidades],
  );

  const [aberto, definirAberto] = useState(false);
  const [textoDigitado, definirTextoDigitado] = useState('');

  const rotuloSelecionado = useMemo(() => {
    if (localidadeNova?.trim()) return localidadeNova.trim();
    if (localidadeId) {
      const encontrada = ativas.find((l) => l.id === localidadeId);
      if (encontrada) return encontrada.nome;
      if (localidadeNomeInicial) return localidadeNomeInicial;
    }
    return '';
  }, [localidadeNova, localidadeId, ativas, localidadeNomeInicial]);

  useEffect(() => {
    if (!aberto) {
      definirTextoDigitado(rotuloSelecionado);
    }
  }, [rotuloSelecionado, aberto]);

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(ev: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(ev.target as Node)
      ) {
        definirAberto(false);
      }
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto]);

  const termoNormalizado = normalizarTextoBusca(textoDigitado);

  const filtradas = useMemo(() => {
    if (!termoNormalizado) return ativas;
    return ativas.filter((l) =>
      normalizarTextoBusca(l.nome).includes(termoNormalizado),
    );
  }, [ativas, termoNormalizado]);

  const existeExata = useMemo(() => {
    if (!termoNormalizado) return true;
    return ativas.some(
      (l) => normalizarTextoBusca(l.nome) === termoNormalizado,
    );
  }, [ativas, termoNormalizado]);

  const podeCriarNova =
    permitirNova && textoDigitado.trim().length > 0 && !existeExata;

  const semRegiao = !regiaoId;
  const bloqueado = desabilitado || semRegiao;

  function selecionarExistente(id: string, nome: string) {
    aoMudar({ localidadeId: id, localidadeNova: undefined });
    definirTextoDigitado(nome);
    definirAberto(false);
  }

  function selecionarNova(nome: string) {
    const limpo = nome.trim();
    if (!limpo) return;
    aoMudar({ localidadeId: undefined, localidadeNova: limpo });
    definirTextoDigitado(limpo);
    definirAberto(false);
  }

  function limpar() {
    aoMudar({ localidadeId: undefined, localidadeNova: undefined });
    definirTextoDigitado('');
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="relative">
        <Campo
          id={idCampo}
          rotulo={rotulo}
          obrigatorio={obrigatorio}
          tipo="texto"
          validarAoSair={false}
          role="combobox"
          aria-expanded={aberto}
          aria-autocomplete="list"
          disabled={bloqueado}
          valor={textoDigitado}
          erro={erro}
          inputClassName="pr-14"
          placeholder={
            placeholder ??
            (semRegiao
              ? 'Selecione a região primeiro'
              : carregando
                ? 'Carregando localidades...'
                : 'Buscar ou informar localidade')
          }
          onFocus={() => {
            if (!bloqueado) definirAberto(true);
          }}
          aoMudar={(v) => {
            definirTextoDigitado(v);
            definirAberto(true);
            if (!v.trim()) {
              aoMudar({ localidadeId: undefined, localidadeNova: undefined });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              definirAberto(false);
              definirTextoDigitado(rotuloSelecionado);
            } else if (e.key === 'Enter' && aberto) {
              e.preventDefault();
              if (filtradas.length === 1) {
                selecionarExistente(filtradas[0].id, filtradas[0].nome);
              } else if (podeCriarNova) {
                selecionarNova(textoDigitado);
              }
            }
          }}
        />

        <div
          className={juntarClasses(
            'absolute right-2 flex items-center gap-1',
            rotulo ? 'top-[30px]' : 'top-1.5',
          )}
        >
          {!bloqueado && (localidadeId || localidadeNova || textoDigitado) && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Limpar localidade"
              onClick={limpar}
              className="p-1 text-texto-suave hover:text-texto transition-colors cursor-pointer"
            >
              <Icone nome="x" tamanho={14} />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={bloqueado}
            aria-label="Abrir lista de localidades"
            onClick={() => definirAberto((v) => !v)}
            className="p-1 text-texto-suave hover:text-texto transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Icone
              nome={carregando ? 'loader' : aberto ? 'chevron-up' : 'chevron-down'}
              tamanho={14}
              className={carregando ? 'animate-spin' : undefined}
            />
          </button>
        </div>
      </div>

      {aberto && !bloqueado && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-padrao border border-borda bg-superficie py-1 shadow-md"
        >
          {carregando ? (
            <li className="px-3 py-2 text-xs text-texto-suave">
              Carregando localidades...
            </li>
          ) : filtradas.length === 0 && !podeCriarNova ? (
            <li className="px-3 py-2 text-xs text-texto-suave">
              Nenhuma localidade encontrada
            </li>
          ) : (
            <>
              {filtradas.map((loc) => {
                const selecionada =
                  !localidadeNova && localidadeId === loc.id;
                return (
                  <li key={loc.id} role="option" aria-selected={selecionada}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selecionarExistente(loc.id, loc.nome)}
                      className={juntarClasses(
                        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                        selecionada
                          ? 'bg-primaria-suave/60 font-medium text-primaria'
                          : 'text-texto hover:bg-superficie-elevada',
                      )}
                    >
                      <span className="truncate">{loc.nome}</span>
                      {selecionada && <Icone nome="check" tamanho={14} />}
                    </button>
                  </li>
                );
              })}
              {podeCriarNova && (
                <li role="option" aria-selected={Boolean(localidadeNova)}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selecionarNova(textoDigitado)}
                    className="flex w-full items-center gap-2 border-t border-borda px-3 py-2 text-left text-sm font-medium text-primaria hover:bg-primaria-suave/40 transition-colors cursor-pointer"
                  >
                    <Icone nome="plus" tamanho={14} />
                    <span className="truncate">
                      Nova localidade: {textoDigitado.trim()}
                    </span>
                  </button>
                </li>
              )}
            </>
          )}
        </ul>
      )}

      {localidadeNova && !aberto && (
        <p className="text-xs text-primaria">
          Nova localidade será criada: {localidadeNova}
        </p>
      )}
    </div>
  );
}
