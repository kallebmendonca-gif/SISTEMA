import { useEffect, useRef } from 'react';

/**
 * Quanto a tela já subiu, de 0 (só o que está em cima) a 1 (só o que está embaixo), em `--p` no próprio
 * elemento: o desfoque acompanha o dedo sem a página ser refeita a cada passo.
 * `ate`: a parte de baixo, quando ela já começa à vista; chega a 1 quando ela encosta no alto da tela.
 */
export function useSubida<T extends HTMLElement>(ate?: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const el = ref.current;
      if (!el) return;
      const baixo = ate ? el.querySelector(ate) : null;
      const percurso = baixo ? Math.max(1, baixo.getBoundingClientRect().top + window.scrollY - 16) : window.innerHeight * 0.75;
      const p = Math.min(1, Math.max(0, window.scrollY / percurso));
      el.style.setProperty('--p', p.toFixed(3));
      el.toggleAttribute('data-subindo', p > 0.02);
      el.toggleAttribute('data-no-alto', p > 0.6);
    };
    const pedir = () => {
      quadro ||= requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
    };
  }, [ate]);
  return ref;
}
