import { useEffect } from 'react';
import type { ModoTema, TemaEscritorio } from '../../design-system/temas';

export interface PropriedadesAplicadorTema {
  tema: TemaEscritorio;
  modo: ModoTema;
}

export function aplicarVariaveisTemaNoDocumento(
  tema: TemaEscritorio,
  modo: ModoTema,
): void {
  const raiz = document.documentElement;

  raiz.classList.toggle('escuro', modo === 'escuro');
  raiz.setAttribute('data-tema', tema.id);
  raiz.setAttribute('data-densidade', tema.densidade);

  // Aplica primitivos do tema
  for (const [chave, valor] of Object.entries(tema.primitivos)) {
    raiz.style.setProperty(chave, valor);
  }

  // Tira o que só o outro modo define (senão a troca de modo deixa cores velhas para trás)
  for (const chave of [...Object.keys(tema.semanticos.claro), ...Object.keys(tema.semanticos.escuro)]) {
    raiz.style.removeProperty(chave);
  }

  // Aplica semanticos do modo ativo (claro ou escuro)
  const mapaSemantico =
    modo === 'escuro' ? tema.semanticos.escuro : tema.semanticos.claro;
  for (const [chave, valor] of Object.entries(mapaSemantico)) {
    raiz.style.setProperty(chave, valor);
  }

  // Forma e tipografia
  raiz.style.setProperty('--raio', tema.raio);
  raiz.style.setProperty('--raio-sm', tema.raioSm);
  raiz.style.setProperty('--raio-lg', tema.raioLg);
  raiz.style.setProperty('--fonte-base', tema.fonteBase);
  raiz.style.setProperty('--fonte-titulo', tema.fonteTitulo);

  document.title = `${tema.nomeEscritorio} — Gestão Previdenciária`;
}

export function AplicadorTema({ tema, modo }: PropriedadesAplicadorTema) {
  useEffect(() => {
    aplicarVariaveisTemaNoDocumento(tema, modo);
  }, [tema, modo]);

  return null;
}
