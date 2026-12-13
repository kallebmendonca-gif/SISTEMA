import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Lugares da barra superior onde a página põe o título e as ações.
// Fora da casca (entrada, catálogo) não existem: o conteúdo fica onde está.
export const ID_TOPO_TITULO = 'topo-titulo';
export const ID_TOPO_ACOES = 'topo-acoes';

export interface PropriedadesNoTopo {
  lugar: 'titulo' | 'acoes';
  children: ReactNode;
  // o que mostrar quando a barra superior não existe
  semTopo?: ReactNode;
}

export function NoTopo({ lugar, children, semTopo }: PropriedadesNoTopo) {
  const id = lugar === 'titulo' ? ID_TOPO_TITULO : ID_TOPO_ACOES;
  const [alvo, definirAlvo] = useState<HTMLElement | null>(() =>
    typeof document === 'undefined' ? null : document.getElementById(id),
  );

  useEffect(() => {
    definirAlvo(document.getElementById(id));
  }, [id]);

  if (!alvo) return <>{semTopo ?? null}</>;
  return createPortal(children, alvo);
}
