import { useId } from 'react';
import type { CSSProperties } from 'react';
import type { TracadoLogo } from '../temas';

export interface PropriedadesLogoTracado {
  tracado: TracadoLogo;
  alt: string;
  className?: string;
}

// Emblema desenhado a traço na entrada: cada caneta corre dentro da sua forma,
// o emblema se completa, pulsa uma vez e fica. Sem animação (preferência do sistema), já aparece pronto.
export function LogoTracado({ tracado, alt, className }: PropriedadesLogoTracado) {
  const id = useId().replace(/:/g, '');
  const fim = Math.max(...tracado.tempos.map(([inicio, duracao]) => inicio + duracao));

  return (
    <svg
      viewBox={tracado.viewBox}
      role="img"
      aria-label={alt}
      className={className}
      style={{ '--tracado-fim': `${fim}s`, color: 'var(--cor-logo)' } as CSSProperties}
    >
      <defs>
        {tracado.formas.map((forma, i) => (
          <clipPath key={i} id={`${id}-f${i}`}>
            <path d={forma} />
          </clipPath>
        ))}
      </defs>
      <g className="logo-tracado-pulso">
        <g className="logo-tracado-canetas">
          {tracado.canetas.map((caneta, i) => (
            <path
              key={i}
              d={caneta}
              pathLength={1}
              clipPath={`url(#${id}-f${i})`}
              fill="none"
              stroke="currentColor"
              strokeWidth={tracado.espessura}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="logo-tracado-caneta"
              style={{
                animationDelay: `${tracado.tempos[i]?.[0] ?? 0}s`,
                animationDuration: `${tracado.tempos[i]?.[1] ?? 1}s`,
              }}
            />
          ))}
        </g>
        <g className="logo-tracado-cheio" fill="currentColor">
          {tracado.formas.map((forma, i) => (
            <path key={i} d={forma} />
          ))}
        </g>
      </g>
    </svg>
  );
}
