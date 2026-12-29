import { useId, useState } from 'react';
import { Campo } from './Campo';
import type { PropriedadesCampo } from './Campo';
import { ListaFlutuante, OpcaoFlutuante } from './ListaFlutuante';

export interface PropriedadesCampoSugestoes extends PropriedadesCampo {
  sugestoes: string[];
  /** por padrão, o texto escolhido vai para o campo */
  aoEscolher?: (valor: string) => void;
}

/** um campo de texto livre com sugestões embaixo: vale o que a pessoa escrever */
export function CampoSugestoes({ sugestoes, aoEscolher, className, aoMudar, onFocus, onBlur, onKeyDown, ...campo }: PropriedadesCampoSugestoes) {
  const id = useId();
  const [aberto, definirAberto] = useState(false);
  const [marcada, definirMarcada] = useState(-1);
  const visivel = aberto && sugestoes.length > 0 && !campo.disabled;
  const escolher = (s: string) => {
    (aoEscolher ?? aoMudar)?.(s);
    definirAberto(false);
    definirMarcada(-1);
  };
  return (
    <div id={id} className={`relative ${className ?? ''}`}>
      <Campo
        {...campo}
        autoComplete="off"
        role="combobox"
        aria-expanded={visivel}
        aria-autocomplete="list"
        aoMudar={(v) => {
          definirAberto(true);
          definirMarcada(-1);
          aoMudar?.(v);
        }}
        onFocus={(e) => {
          definirAberto(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          definirAberto(false);
          definirMarcada(-1);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (visivel && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            const passo = e.key === 'ArrowDown' ? 1 : -1;
            definirMarcada((m) => (m + passo + sugestoes.length + (m < 0 && passo < 0 ? 1 : 0)) % sugestoes.length);
          } else if (visivel && e.key === 'Enter' && sugestoes[marcada]) {
            e.preventDefault();
            escolher(sugestoes[marcada]);
          } else if (visivel && e.key === 'Escape') {
            e.stopPropagation();
            definirAberto(false);
          }
          onKeyDown?.(e);
        }}
      />
      {visivel && (
        <ListaFlutuante rotulo={campo.rotulo}>
          {sugestoes.map((s, i) => (
            <OpcaoFlutuante key={s} selecionada={i === marcada} depois={null} aoEscolher={() => escolher(s)}>
              {s}
            </OpcaoFlutuante>
          ))}
        </ListaFlutuante>
      )}
    </div>
  );
}
