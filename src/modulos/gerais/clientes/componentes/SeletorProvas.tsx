import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Campo, Icone, juntarClasses } from "../../../../design-system";
import { normalizarTextoBusca } from "../servicos/codigosClientes";

export interface PropriedadesSeletorProvas {
  rotulo?: string;
  obrigatorio?: boolean;
  /** nomes da lista do escritório */
  opcoes: string[];
  /** nomes marcados */
  valor: string[];
  aoMudar: (valor: string[]) => void;
  erro?: string;
  desabilitado?: boolean;
}

const MAXIMO = 80;
const mesma = (a: string, b: string) =>
  normalizarTextoBusca(a) === normalizarTextoBusca(b);

/** Provas: marca da lista; o que não está nela se digita e entra com Enter (a API inclui na lista ao salvar). */
export function SeletorProvas({
  rotulo = "Provas",
  obrigatorio = false,
  opcoes,
  valor,
  aoMudar,
  erro,
  desabilitado = false,
}: PropriedadesSeletorProvas) {
  const idCampo = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [aberto, definirAberto] = useState(false);
  const [texto, definirTexto] = useState("");

  useEffect(() => {
    if (!aberto) return;
    function aoClicarFora(ev: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(ev.target as Node)
      )
        definirAberto(false);
    }
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, [aberto]);

  // as novas (ainda fora da lista) aparecem junto, marcadas
  const todas = useMemo(
    () => [...opcoes, ...valor.filter((v) => !opcoes.some((o) => mesma(o, v)))],
    [opcoes, valor],
  );
  const termo = normalizarTextoBusca(texto);
  const filtradas = termo
    ? todas.filter((o) => normalizarTextoBusca(o).includes(termo))
    : todas;
  const limpo = texto.trim().replace(/\s+/g, " ");
  const podeIncluir =
    limpo.length > 0 &&
    limpo.length <= MAXIMO &&
    !todas.some((o) => mesma(o, limpo));
  const marcada = (o: string) => valor.some((v) => mesma(v, o));

  function alternar(o: string) {
    aoMudar(marcada(o) ? valor.filter((v) => !mesma(v, o)) : [...valor, o]);
  }

  function incluir() {
    if (!podeIncluir) return;
    aoMudar([...valor, limpo]);
    definirTexto("");
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5">
      <div className="relative">
        <Campo
          id={idCampo}
          rotulo={rotulo}
          obrigatorio={obrigatorio}
          tipo="texto"
          caixa="livre"
          validarAoSair={false}
          role="combobox"
          aria-expanded={aberto}
          aria-autocomplete="list"
          disabled={desabilitado}
          valor={texto}
          erro={erro}
          inputClassName="pr-9"
          placeholder={
            valor.length
              ? `${valor.length} marcada${valor.length > 1 ? "s" : ""}`
              : "Buscar ou informar prova"
          }
          onFocus={() => !desabilitado && definirAberto(true)}
          aoMudar={(v) => {
            definirTexto(v);
            definirAberto(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              definirAberto(false);
              definirTexto("");
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (podeIncluir) incluir();
              else if (filtradas.length === 1) {
                alternar(filtradas[0]);
                definirTexto("");
              }
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={desabilitado}
          aria-label="Abrir lista de provas"
          onClick={() => definirAberto((v) => !v)}
          className={juntarClasses(
            "absolute right-2 p-1 text-texto-suave hover:text-texto transition-colors cursor-pointer disabled:cursor-not-allowed",
            rotulo ? "top-[30px]" : "top-1.5",
          )}
        >
          <Icone nome={aberto ? "chevron-up" : "chevron-down"} tamanho={14} />
        </button>

        {aberto && !desabilitado && (
          <ul
            role="listbox"
            aria-multiselectable="true"
            className="absolute left-0 right-0 top-full mt-1 z-30 max-h-64 overflow-y-auto rounded-padrao border border-borda bg-superficie py-1 shadow-md"
          >
            {filtradas.length === 0 && !podeIncluir && (
              <li className="px-3 py-2 text-xs text-texto-suave">
                Nenhuma prova
              </li>
            )}
            {filtradas.map((o) => {
              const sim = marcada(o);
              return (
                <li key={o} role="option" aria-selected={sim}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => alternar(o)}
                    className={juntarClasses(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors cursor-pointer hover:bg-superficie-elevada",
                      sim ? "font-medium text-primaria" : "text-texto",
                    )}
                  >
                    <span
                      className={juntarClasses(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        sim
                          ? "border-primaria bg-primaria text-primaria-texto"
                          : "border-borda",
                      )}
                    >
                      {sim && <Icone nome="check" tamanho={12} />}
                    </span>
                    <span className="truncate">{o}</span>
                  </button>
                </li>
              );
            })}
            {podeIncluir && (
              <li role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={incluir}
                  className="flex w-full items-center gap-2 border-t border-borda px-3 py-2 text-left text-sm font-medium text-primaria hover:bg-primaria-suave/40 transition-colors cursor-pointer"
                >
                  <Icone nome="plus" tamanho={14} />
                  <span className="truncate">Outros: {limpo}</span>
                </button>
              </li>
            )}
          </ul>
        )}
      </div>

      {valor.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Provas marcadas">
          {valor.map((v) => (
            <li
              key={v}
              className="inline-flex items-center gap-1 rounded-full bg-primaria-suave px-2.5 py-1 text-xs font-medium text-primaria"
            >
              {v}
              {!opcoes.some((o) => mesma(o, v)) && (
                <span className="opacity-70">· nova</span>
              )}
              {!desabilitado && (
                <button
                  type="button"
                  aria-label={`Desmarcar ${v}`}
                  onClick={() => alternar(v)}
                  className="cursor-pointer rounded-full p-0.5 hover:bg-primaria/10"
                >
                  <Icone nome="x" tamanho={12} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
