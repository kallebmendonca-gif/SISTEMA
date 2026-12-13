import type { LogoTema } from '../temas';

export interface PropriedadesLogoEscritorio {
  logo: LogoTema;
  className?: string;
  completo?: boolean;
}

export function LogoEscritorio({ logo, className, completo = false }: PropriedadesLogoEscritorio) {
  const urlMascara = completo ? logo.urlCompleto ?? logo.url : logo.url;
  if (logo.tipo === 'mascara' && urlMascara) {
    const mascara = `url("${urlMascara}") center / contain no-repeat`;
    return (
      <span
        role="img"
        aria-label={logo.alt}
        className={className ?? 'h-8 w-8 shrink-0'}
        style={{ display: 'inline-block', background: 'var(--cor-logo)', mask: mascara, WebkitMask: mascara }}
      />
    );
  }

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
