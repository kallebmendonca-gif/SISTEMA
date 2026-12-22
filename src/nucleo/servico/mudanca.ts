import { useEffect, useRef } from 'react';

const ouvintes = new Set<() => void>();

/** avisa as telas de baixo que um serviço mudou no diálogo */
export function emitirMudancaServico() {
  for (const ouvinte of [...ouvintes]) ouvinte();
}

export function useMudancaServico(aoMudar: () => void) {
  const ref = useRef(aoMudar);
  ref.current = aoMudar;
  useEffect(() => {
    const ouvinte = () => ref.current();
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  }, []);
}
