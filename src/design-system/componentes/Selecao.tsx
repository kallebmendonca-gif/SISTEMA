import { useId } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Icone } from './Icone';

export interface OpcaoSelecao {
  valor: string;
  rotulo: string;
  grupo?: string;
  desabilitada?: boolean;
}

export interface PropriedadesSelecao
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  rotulo?: string;
  opcoes: OpcaoSelecao[];
  valor?: string;
  aoMudar?: (valor: string) => void;
  placeholder?: string;
  erro?: string;
  obrigatorio?: boolean;
}

export function Selecao({
  rotulo,
  opcoes,
  valor,
  aoMudar,
  placeholder,
  erro,
  obrigatorio = false,
  id,
  className,
  disabled,
  ...resto
}: PropriedadesSelecao) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const temGrupos = opcoes.some((o) => Boolean(o.grupo));

  const gruposOrdenados: Array<{ nome: string; itens: OpcaoSelecao[] }> = [];
  if (temGrupos) {
    const mapa = new Map<string, OpcaoSelecao[]>();
    for (const opcao of opcoes) {
      const chave = opcao.grupo ?? '';
      const lista = mapa.get(chave);
      if (lista) lista.push(opcao);
      else {
        const nova = [opcao];
        mapa.set(chave, nova);
        gruposOrdenados.push({ nome: chave, itens: nova });
      }
    }
  }

  return (
    <div className={juntarClasses('flex flex-col gap-1.5', className)}>
      {rotulo && (
        <label
          htmlFor={idCampo}
          className="text-sm font-medium text-texto flex items-center gap-1"
        >
          <span>{rotulo}</span>
          {obrigatorio && (
            <span className="text-perigo" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative flex items-center">
        <select
          id={idCampo}
          value={valor ?? ''}
          onChange={(e) => aoMudar?.(e.target.value)}
          disabled={disabled}
          required={obrigatorio}
          aria-invalid={erro ? true : undefined}
          className={juntarClasses(
            'controle w-full h-campo appearance-none rounded-padrao bg-superficie pl-3 pr-8 text-sm text-texto',
            'border transition-colors duration-150',
            erro ? 'border-perigo' : 'border-borda-forte hover:border-primaria/60',
            'focus:border-primaria focus:outline-none',
            'disabled:bg-superficie-elevada disabled:opacity-60 disabled:cursor-not-allowed',
          )}
          {...resto}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {temGrupos
            ? gruposOrdenados.map((g) =>
                g.nome ? (
                  <optgroup key={g.nome} label={g.nome}>
                    {g.itens.map((opcao) => (
                      <option
                        key={opcao.valor}
                        value={opcao.valor}
                        disabled={opcao.desabilitada}
                      >
                        {opcao.rotulo}
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  g.itens.map((opcao) => (
                    <option
                      key={opcao.valor}
                      value={opcao.valor}
                      disabled={opcao.desabilitada}
                    >
                      {opcao.rotulo}
                    </option>
                  ))
                ),
              )
            : opcoes.map((opcao) => (
                <option
                  key={opcao.valor}
                  value={opcao.valor}
                  disabled={opcao.desabilitada}
                >
                  {opcao.rotulo}
                </option>
              ))}
        </select>
        <span className="pointer-events-none absolute right-2.5 text-texto-suave">
          <Icone nome="chevron-down" tamanho={15} />
        </span>
      </div>
      {erro && (
        <p role="alert" className="text-xs text-perigo">
          {erro}
        </p>
      )}
    </div>
  );
}
