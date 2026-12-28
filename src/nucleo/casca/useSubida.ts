import { useEffect, useRef } from 'react';

/**
 * Quanto a tela já subiu, de 0 (só o mapa) a 1 (só as listas), em `--p` no próprio elemento: o desfoque
 * acompanha o dedo sem a página ser refeita a cada passo.
 */
export function useSubida<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const el = ref.current;
      if (!el) return;
      const p = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.75)));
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
  }, []);
  return ref;
}
