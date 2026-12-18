import { useRef } from 'react';
import { Botao, type PropriedadesBotao } from './Botao';

export interface PropriedadesBotaoArquivos extends Omit<PropriedadesBotao, 'onClick'> {
  /** tipos aceitos, como no seletor do navegador: ".pdf,.jpg" */
  aceita?: string;
  aoEscolher: (arquivos: File[]) => void;
}

/** Botão que abre o seletor do computador e devolve vários arquivos de uma vez. */
export function BotaoArquivos({ aceita, aoEscolher, disabled, ...botao }: PropriedadesBotaoArquivos) {
  const entrada = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={entrada}
        type="file"
        multiple
        accept={aceita}
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const arquivos = [...(e.target.files ?? [])];
          e.target.value = '';
          if (arquivos.length) aoEscolher(arquivos);
        }}
      />
      <Botao {...botao} disabled={disabled} onClick={() => entrada.current?.click()} />
    </>
  );
}
