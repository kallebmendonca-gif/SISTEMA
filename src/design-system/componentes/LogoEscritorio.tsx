import type { LogoTema } from '../temas';

export interface PropriedadesLogoEscritorio {
  logo: LogoTema;
  className?: string;
}

export function LogoEscritorio({ logo, className }: PropriedadesLogoEscritorio) {
  if (logo.tipo === 'url' && logo.url) {
    return (
      <img
        src={logo.url}
        alt={logo.alt}
        referrerPolicy="no-referrer"
        className={className ?? 'h-8 w-8 shrink-0 rounded-sm object-contain'}
      />
    );
  }

  return (
    <svg
      viewBox={logo.viewBox ?? '0 0 36 36'}
      role="img"
      aria-label={logo.alt}
      className={className ?? 'h-8 w-8 shrink-0'}
    >
      {(logo.elementos ?? []).map((el, indice) => {
        if (el.tag === 'rect') {
          return <rect key={indice} {...el.atributos} />;
        }
        if (el.tag === 'circle') {
          return <circle key={indice} {...el.atributos} />;
        }
        if (el.tag === 'path') {
          return <path key={indice} {...el.atributos} />;
        }
        if (el.tag === 'polygon') {
          return <polygon key={indice} {...el.atributos} />;
        }
        return <line key={indice} {...el.atributos} />;
      })}
    </svg>
  );
}
