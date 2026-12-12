import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  ChangeEvent,
  FocusEvent,
  MutableRefObject,
  Ref,
  TextareaHTMLAttributes,
} from 'react';
import { juntarClasses } from '../utilitarios/classes';
import {
  normalizarTexto,
  normalizarTextoDigitando,
  normalizarTextoLivre,
  validarTamanhoTexto,
} from '../utilitarios/regrasCampo';
import type { CaixaCampo } from './Campo';

export interface PropriedadesAreaTexto
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  rotulo?: string;
  valor?: string;
  aoMudar?: (valor: string) => void;
  caixa?: CaixaCampo;
  linhas?: number;
  maxCaracteres?: number;
  erro?: string;
  ajuda?: string;
  obrigatorio?: boolean;
  textareaRef?: Ref<HTMLTextAreaElement>;
}

export function AreaTexto({
  rotulo,
  valor,
  aoMudar,
  caixa = 'maiusculas',
  linhas = 3,
  maxCaracteres,
  erro,
  ajuda,
  obrigatorio = false,
  textareaRef,
  id,
  className,
  disabled,
  onBlur,
  rows,
  ...resto
}: PropriedadesAreaTexto) {
  const idGerado = useId();
  const idCampo = id ?? idGerado;
  const idErro = `${idCampo}-erro`;
  const idAjuda = `${idCampo}-ajuda`;
  const [erroInterno, definirErroInterno] = useState<string | null>(null);
  const refInterno = useRef<HTMLTextAreaElement | null>(null);

  const atribuirRef = useCallback(
    (no: HTMLTextAreaElement | null) => {
      refInterno.current = no;
      if (typeof textareaRef === 'function') {
        textareaRef(no);
      } else if (textareaRef && 'current' in textareaRef) {
        (textareaRef as MutableRefObject<HTMLTextAreaElement | null>).current =
          no;
      }
    },
    [textareaRef],
  );

  useEffect(() => {
    if (!valor) {
      definirErroInterno(null);
    }
  }, [valor]);

  const usarMaiusculas = caixa !== 'livre';

  function lidarMudanca(evento: ChangeEvent<HTMLTextAreaElement>) {
    const elemento = evento.target;
    const bruto = elemento.value;
    const inicioOriginal = elemento.selectionStart;
    const fimOriginal = elemento.selectionEnd;

    let proximo = bruto;
    if (usarMaiusculas) {
      const semEspacoInicio = bruto.replace(/^\s+/, '');
      const espacosRemovidos = bruto.length - semEspacoInicio.length;
      proximo = normalizarTextoDigitando(bruto);
      if (
        proximo !== bruto &&
        inicioOriginal !== null &&
        fimOriginal !== null
      ) {
        const novoInicio = Math.max(0, inicioOriginal - espacosRemovidos);
        const novoFim = Math.max(0, fimOriginal - espacosRemovidos);
        requestAnimationFrame(() => {
          if (document.activeElement === elemento) {
            elemento.setSelectionRange(novoInicio, novoFim);
          }
        });
      }
    }

    if (erroInterno && typeof maxCaracteres === 'number') {
      if (!validarTamanhoTexto(proximo, maxCaracteres, rotulo ?? 'Campo')) {
        definirErroInterno(null);
      }
    }

    aoMudar?.(proximo);
  }

  function lidarSaida(evento: FocusEvent<HTMLTextAreaElement>) {
    const atual = evento.target.value;
    const normalizado = usarMaiusculas
      ? normalizarTexto(atual)
      : normalizarTextoLivre(atual);

    if (normalizado !== atual) {
      aoMudar?.(normalizado);
    }

    if (typeof maxCaracteres === 'number' && maxCaracteres > 0) {
      definirErroInterno(
        validarTamanhoTexto(normalizado, maxCaracteres, rotulo ?? 'Campo'),
      );
    } else {
      definirErroInterno(null);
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
      <textarea
        ref={atribuirRef}
        id={idCampo}
        rows={rows ?? linhas}
        value={valor ?? ''}
        onChange={lidarMudanca}
        onBlur={lidarSaida}
        disabled={disabled}
        required={obrigatorio}
        aria-invalid={erroEfetivo ? true : undefined}
        aria-describedby={erroEfetivo ? idErro : ajuda ? idAjuda : undefined}
        className={juntarClasses(
          'w-full rounded-padrao bg-superficie px-3 py-2 text-sm text-texto placeholder:text-texto-suave',
          'border transition-colors duration-150',
          erroEfetivo
            ? 'border-perigo'
            : 'border-borda-forte hover:border-primaria/60',
          'focus:border-primaria focus:outline-none',
          'disabled:bg-superficie-elevada disabled:opacity-60 disabled:cursor-not-allowed',
        )}
        {...resto}
      />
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
