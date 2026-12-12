import { useId, useState } from 'react';
import type { ChangeEvent, InputHTMLAttributes, Ref } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import {
  mascararCep,
  mascararCpf,
  mascararMoedaBrl,
  mascararTelefone,
} from '../utilitarios/mascaras';
import { Icone } from './Icone';

export type TipoCampo =
  | 'texto'
  | 'cpf'
  | 'cep'
  | 'telefone'
  | 'data'
  | 'moeda'
  | 'numero'
  | 'email'
  | 'busca'
  | 'senha';

export interface PropriedadesCampo
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  rotulo?: string;
  tipo?: TipoCampo;
  valor?: string;
  aoMudar?: (valor: string) => void;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  icone?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function Campo({
  rotulo,
  tipo = 'texto',
  valor,
  aoMudar,
  erro,
  ajuda,
  obrigatorio = false,
  icone,
  inputRef,
  id,
  className,
  placeholder,
  disabled,
  ...resto
}: PropriedadesCampo) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idErro = `${idCampo}-erro`;
  const idAjuda = `${idCampo}-ajuda`;
  const [mostrarSenha, definirMostrarSenha] = useState(false);

  const tipoNativo =
    tipo === 'data'
      ? 'date'
      : tipo === 'numero'
        ? 'number'
        : tipo === 'email'
          ? 'email'
          : tipo === 'busca'
            ? 'search'
            : tipo === 'senha'
              ? mostrarSenha
                ? 'text'
                : 'password'
              : 'text';

  const iconeEfetivo = icone ?? (tipo === 'busca' ? 'search' : undefined);

  const placeholderPadrao =
    placeholder ??
    (tipo === 'cpf'
      ? '000.000.000-00'
      : tipo === 'cep'
        ? '00000-000'
        : tipo === 'telefone'
          ? '(00) 00000-0000'
          : tipo === 'moeda'
            ? 'R$ 0,00'
            : undefined);

  function lidarMudanca(evento: ChangeEvent<HTMLInputElement>) {
    let proximo = evento.target.value;
    if (tipo === 'cpf') proximo = mascararCpf(proximo);
    else if (tipo === 'cep') proximo = mascararCep(proximo);
    else if (tipo === 'telefone') proximo = mascararTelefone(proximo);
    else if (tipo === 'moeda') proximo = mascararMoedaBrl(proximo);
    aoMudar?.(proximo);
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
        {iconeEfetivo && (
          <span className="pointer-events-none absolute left-3 text-texto-suave">
            <Icone nome={iconeEfetivo} tamanho={15} />
          </span>
        )}
        <input
          ref={inputRef}
          id={idCampo}
          type={tipoNativo}
          value={valor ?? ''}
          onChange={lidarMudanca}
          disabled={disabled}
          placeholder={placeholderPadrao}
          required={obrigatorio}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? idErro : ajuda ? idAjuda : undefined}
          className={juntarClasses(
            'w-full h-campo rounded-padrao bg-superficie text-sm text-texto placeholder:text-texto-suave',
            'border transition-colors duration-150',
            erro ? 'border-perigo' : 'border-borda-forte hover:border-primaria/60',
            'focus:border-primaria focus:outline-none',
            'disabled:bg-superficie-elevada disabled:opacity-60 disabled:cursor-not-allowed',
            tipo === 'moeda' || tipo === 'cpf' || tipo === 'cep' || tipo === 'numero'
              ? 'tabular-nums'
              : '',
            iconeEfetivo ? 'pl-9' : 'pl-3',
            tipo === 'senha' ? 'pr-9' : 'pr-3',
          )}
          {...resto}
        />
        {tipo === 'senha' && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
            onClick={() => definirMostrarSenha((v) => !v)}
            className="absolute right-2.5 text-texto-suave hover:text-texto transition-colors"
          >
            <Icone nome={mostrarSenha ? 'eye-off' : 'eye'} tamanho={15} />
          </button>
        )}
      </div>
      {erro ? (
        <p id={idErro} role="alert" className="text-xs text-perigo">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={idAjuda} className="text-xs text-texto-suave">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}
