import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  ChangeEvent,
  FocusEvent,
  InputHTMLAttributes,
  KeyboardEvent,
  MutableRefObject,
  Ref,
} from 'react';
import { juntarClasses } from '../utilitarios/classes';
import {
  mascararCep,
  mascararCpf,
  mascararMoedaBrl,
  mascararTelefone,
} from '../utilitarios/mascaras';
import {
  normalizarEmail,
  normalizarPix,
  normalizarRg,
  normalizarTexto,
  normalizarTextoDigitando,
  normalizarTextoLivre,
  validarCep,
  validarCpfCampo,
  validarData,
  validarEmail,
  validarNomeCompleto,
  validarRg,
  validarTamanhoTexto,
  validarTelefone,
} from '../utilitarios/regrasCampo';
import { Icone } from './Icone';

export type TipoCampo =
  | 'texto'
  | 'nome'
  | 'cpf'
  | 'cep'
  | 'telefone'
  | 'data'
  | 'moeda'
  | 'numero'
  | 'email'
  | 'rg'
  | 'pix'
  | 'busca'
  | 'senha';

export type CaixaCampo = 'maiusculas' | 'livre';

export interface PropriedadesCampo
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  rotulo?: string;
  tipo?: TipoCampo;
  caixa?: CaixaCampo;
  removerEspacos?: boolean;
  maxCaracteres?: number;
  validarAoSair?: boolean;
  valor?: string;
  aoMudar?: (valor: string) => void;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  icone?: string;
  inputRef?: Ref<HTMLInputElement>;
  inputClassName?: string;
  senhaVisivel?: boolean;
  ocultarBotaoSenha?: boolean;
}

function validarCampoInterno(
  tipo: TipoCampo,
  valor: string,
  rotulo?: string,
  maxCaracteres?: number,
): string | null {
  let erroTipo: string | null = null;
  if (tipo === 'nome') erroTipo = validarNomeCompleto(valor);
  else if (tipo === 'cpf') erroTipo = validarCpfCampo(valor);
  else if (tipo === 'telefone') erroTipo = validarTelefone(valor);
  else if (tipo === 'cep') erroTipo = validarCep(valor);
  else if (tipo === 'rg') erroTipo = validarRg(valor);
  else if (tipo === 'email') erroTipo = validarEmail(valor);
  else if (tipo === 'data') erroTipo = validarData(valor, rotulo ?? 'Data');

  if (erroTipo) return erroTipo;

  if (typeof maxCaracteres === 'number' && maxCaracteres > 0) {
    return validarTamanhoTexto(valor, maxCaracteres, rotulo ?? 'Campo');
  }

  return null;
}

export function Campo({
  rotulo,
  tipo = 'texto',
  caixa = 'maiusculas',
  removerEspacos = false,
  maxCaracteres,
  validarAoSair = true,
  valor,
  aoMudar,
  erro,
  ajuda,
  obrigatorio = false,
  icone,
  inputRef,
  inputClassName,
  senhaVisivel,
  ocultarBotaoSenha = false,
  id,
  className,
  placeholder,
  disabled,
  onBlur,
  onKeyDown,
  inputMode,
  autoCapitalize,
  autoCorrect,
  spellCheck,
  ...resto
}: PropriedadesCampo) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idErro = `${idCampo}-erro`;
  const idAjuda = `${idCampo}-ajuda`;
  const [mostrarSenha, definirMostrarSenha] = useState(false);
  const [erroInterno, definirErroInterno] = useState<string | null>(null);
  const refInterno = useRef<HTMLInputElement | null>(null);

  const atribuirRef = useCallback(
    (no: HTMLInputElement | null) => {
      refInterno.current = no;
      if (typeof inputRef === 'function') {
        inputRef(no);
      } else if (inputRef && 'current' in inputRef) {
        (inputRef as MutableRefObject<HTMLInputElement | null>).current = no;
      }
    },
    [inputRef],
  );

  useEffect(() => {
    if (!valor) {
      definirErroInterno(null);
    }
  }, [valor]);

  const usarMaiusculasTexto =
    tipo === 'nome' || (tipo === 'texto' && caixa !== 'livre');

  const senhaAberta =
    senhaVisivel !== undefined ? senhaVisivel : mostrarSenha;

  const bloquearEspaco =
    tipo === 'email' || (tipo === 'texto' && removerEspacos);

  // <input type="email"> faz o navegador esconder espaços nas pontas em target.value
  // mantendo-os visíveis na caixa; usar type="text" + inputMode="email" evita isso.
  const tipoNativo =
    tipo === 'data'
      ? 'date'
      : tipo === 'numero'
        ? 'number'
        : tipo === 'busca'
          ? 'search'
          : tipo === 'senha'
            ? senhaAberta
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

  function preservarCursor(
    elemento: HTMLInputElement,
    inicioOriginal: number | null,
    fimOriginal: number | null,
    deslocamento: number,
  ) {
    if (inicioOriginal === null || fimOriginal === null) return;
    const novoInicio = Math.max(0, inicioOriginal - deslocamento);
    const novoFim = Math.max(0, fimOriginal - deslocamento);
    requestAnimationFrame(() => {
      if (document.activeElement === elemento) {
        try {
          elemento.setSelectionRange(novoInicio, novoFim);
        } catch {
          // Alguns tipos nativos não aceitam setSelectionRange.
        }
      }
    });
  }

  function lidarTecla(evento: KeyboardEvent<HTMLInputElement>) {
    if (bloquearEspaco && (evento.key === ' ' || evento.code === 'Space')) {
      evento.preventDefault();
    }
    onKeyDown?.(evento);
  }

  function lidarMudanca(evento: ChangeEvent<HTMLInputElement>) {
    const elemento = evento.target;
    const bruto = elemento.value;
    const inicioOriginal = elemento.selectionStart;
    const fimOriginal = elemento.selectionEnd;

    let proximo = bruto;

    if (tipo === 'cpf') {
      proximo = mascararCpf(bruto);
    } else if (tipo === 'cep') {
      proximo = mascararCep(bruto);
    } else if (tipo === 'telefone') {
      proximo = mascararTelefone(bruto);
    } else if (tipo === 'moeda') {
      proximo = mascararMoedaBrl(bruto);
    } else if (tipo === 'email') {
      proximo = normalizarEmail(bruto);
      if (proximo !== bruto && inicioOriginal !== null) {
        const removidosAntes =
          bruto.slice(0, inicioOriginal).length -
          bruto.slice(0, inicioOriginal).replace(/\s+/g, '').length;
        preservarCursor(elemento, inicioOriginal, fimOriginal, removidosAntes);
      }
    } else if (tipo === 'rg') {
      proximo = normalizarRg(bruto);
    } else if (usarMaiusculasTexto) {
      const semEspacoInicio = bruto.replace(/^\s+/, '');
      const espacosRemovidos = bruto.length - semEspacoInicio.length;
      proximo = normalizarTextoDigitando(bruto);
      if (proximo !== bruto) {
        preservarCursor(elemento, inicioOriginal, fimOriginal, espacosRemovidos);
      }
    } else if (tipo === 'texto' && removerEspacos) {
      proximo = bruto.replace(/\s+/g, '');
      if (proximo !== bruto && inicioOriginal !== null) {
        const removidosAntes =
          bruto.slice(0, inicioOriginal).length -
          bruto.slice(0, inicioOriginal).replace(/\s+/g, '').length;
        preservarCursor(elemento, inicioOriginal, fimOriginal, removidosAntes);
      }
    }

    if (proximo !== bruto && proximo === (valor ?? '')) {
      elemento.value = proximo;
    }

    if (erroInterno) {
      const novoErro = validarAoSair
        ? validarCampoInterno(tipo, proximo, rotulo, maxCaracteres)
        : null;
      if (!novoErro) definirErroInterno(null);
    }

    aoMudar?.(proximo);
  }

  function lidarSaida(evento: FocusEvent<HTMLInputElement>) {
    const atual = evento.target.value;
    let normalizado = atual;

    if (usarMaiusculasTexto) {
      normalizado = normalizarTexto(atual);
    } else if (tipo === 'texto' && caixa === 'livre') {
      normalizado = removerEspacos
        ? atual.replace(/\s+/g, '')
        : normalizarTextoLivre(atual);
    } else if (tipo === 'email') {
      normalizado = normalizarEmail(atual);
    } else if (tipo === 'rg') {
      normalizado = normalizarRg(atual);
    } else if (tipo === 'pix') {
      normalizado = normalizarPix(atual);
    }

    if (normalizado !== atual) {
      aoMudar?.(normalizado);
    }

    if (validarAoSair) {
      definirErroInterno(
        validarCampoInterno(tipo, normalizado, rotulo, maxCaracteres),
      );
    }

    onBlur?.(evento);
  }

  const erroEfetivo = erro ?? erroInterno ?? undefined;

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
          ref={atribuirRef}
          id={idCampo}
          type={tipoNativo}
          inputMode={inputMode ?? (tipo === 'email' ? 'email' : undefined)}
          autoCapitalize={
            autoCapitalize ?? (tipo === 'email' ? 'none' : undefined)
          }
          autoCorrect={autoCorrect ?? (tipo === 'email' ? 'off' : undefined)}
          spellCheck={spellCheck ?? (tipo === 'email' ? false : undefined)}
          value={valor ?? ''}
          onChange={lidarMudanca}
          onKeyDown={lidarTecla}
          onBlur={lidarSaida}
          disabled={disabled}
          placeholder={placeholderPadrao}
          required={obrigatorio}
          aria-invalid={erroEfetivo ? true : undefined}
          aria-describedby={
            erroEfetivo ? idErro : ajuda ? idAjuda : undefined
          }
          className={juntarClasses(
            'controle w-full h-campo rounded-padrao bg-superficie text-sm text-texto placeholder:text-texto-suave',
            'border transition-colors duration-150',
            erroEfetivo
              ? 'border-perigo'
              : 'border-borda-forte hover:border-primaria/60',
            'focus:border-primaria focus:outline-none',
            'disabled:bg-superficie-elevada disabled:opacity-60 disabled:cursor-not-allowed',
            tipo === 'moeda' ||
              tipo === 'cpf' ||
              tipo === 'cep' ||
              tipo === 'numero' ||
              tipo === 'rg'
              ? 'tabular-nums'
              : '',
            iconeEfetivo ? 'pl-9' : 'pl-3',
            tipo === 'senha' && !ocultarBotaoSenha ? 'pr-9' : 'pr-3',
            inputClassName,
          )}
          {...resto}
        />
        {tipo === 'senha' && !ocultarBotaoSenha && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={senhaAberta ? 'Ocultar senha' : 'Mostrar senha'}
            onClick={() => definirMostrarSenha((v) => !v)}
            className="absolute right-2.5 text-texto-suave hover:text-texto transition-colors cursor-pointer"
          >
            <Icone nome={senhaAberta ? 'eye-off' : 'eye'} tamanho={15} />
          </button>
        )}
      </div>
      {erroEfetivo ? (
        <p id={idErro} role="alert" className="text-xs text-perigo">
          {erroEfetivo}
        </p>
      ) : ajuda ? (
        <p id={idAjuda} className="text-xs text-texto-suave">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}
