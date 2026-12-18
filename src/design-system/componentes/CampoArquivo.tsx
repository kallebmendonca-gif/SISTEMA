import { useId, useRef } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { Icone } from './Icone';

export interface PropriedadesCampoArquivo {
  rotulo?: string;
  /** tipos aceitos, como no seletor do navegador: ".pdf", "video/mp4" */
  aceita?: string;
  valor: File | null;
  aoMudar: (arquivo: File | null) => void;
  /** tamanho máximo em bytes */
  maxBytes?: number;
  erro?: string;
  obrigatorio?: boolean;
  desabilitado?: boolean;
  className?: string;
}

export const tamanhoLegivel = (b: number) =>
  b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

/** Um arquivo do computador: escolher, ver nome e tamanho, trocar ou tirar. */
export function CampoArquivo({
  rotulo,
  aceita,
  valor,
  aoMudar,
  maxBytes,
  erro,
  obrigatorio = false,
  desabilitado = false,
  className,
}: PropriedadesCampoArquivo) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const grande = valor && maxBytes ? valor.size > maxBytes : false;
  const mensagem = erro ?? (grande ? `Passa de ${tamanhoLegivel(maxBytes!)}.` : undefined);

  return (
    <div className={juntarClasses('flex flex-col gap-1.5', className)}>
      {rotulo && (
        <label htmlFor={id} className="text-sm font-medium text-texto flex items-center gap-1">
          <span>{rotulo}</span>
          {obrigatorio && (
            <span className="text-perigo" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <input
        ref={entrada}
        id={id}
        type="file"
        accept={aceita}
        className="sr-only"
        disabled={desabilitado}
        onChange={(e) => {
          aoMudar(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <div
        className={juntarClasses(
          'flex min-h-campo items-center gap-2 rounded-padrao border bg-superficie px-3 py-1.5 text-sm',
          mensagem ? 'border-perigo' : 'border-borda-forte',
        )}
      >
        <Icone nome={valor ? 'file-check' : 'file'} tamanho={16} className={valor ? 'text-sucesso' : 'text-texto-suave'} />
        {valor ? (
          <span className="min-w-0 flex-1 truncate text-texto" title={valor.name}>
            {valor.name} <span className="text-texto-suave tabular-nums">· {tamanhoLegivel(valor.size)}</span>
          </span>
        ) : (
          <span className="flex-1 text-texto-suave">—</span>
        )}
        <Botao
          variante="secundaria"
          tamanho="sm"
          disabled={desabilitado}
          onClick={() => entrada.current?.click()}
        >
          {valor ? 'Trocar' : 'Escolher'}
        </Botao>
        {valor && (
          <Botao
            variante="fantasma"
            tamanho="sm"
            icone="x"
            apenasIcone
            aria-label="Tirar arquivo"
            disabled={desabilitado}
            onClick={() => aoMudar(null)}
          />
        )}
      </div>
      {mensagem && <p className="text-xs text-perigo">{mensagem}</p>}
    </div>
  );
}
