import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

// vale enquanto a página está aberta: recarregar começa do zero
const guardados = new Map<string, unknown>();

/** deixa pronto o valor com que uma tela ainda fechada vai abrir */
export const guardarEstado = (chave: string, valor: unknown) => void guardados.set(chave, valor);

/** useState que continua com o último valor quando a tela é aberta de novo */
export function useEstadoGuardado<T>(chave: string, inicial: T): [T, Dispatch<SetStateAction<T>>] {
  const [valor, definir] = useState<T>(() => (guardados.has(chave) ? (guardados.get(chave) as T) : inicial));
  useEffect(() => {
    guardados.set(chave, valor);
  }, [chave, valor]);
  return [valor, definir];
}

/** devolve a função que guarda a altura da página ao sair; na volta, com a lista carregada, retorna a ela uma vez */
export function useRolagemGuardada(tela: string, pronta: boolean): () => void {
  const chave = `rolagem.${tela}`;
  const alvo = useRef(guardados.get(chave) as number | undefined);
  useEffect(() => {
    if (!pronta || alvo.current === undefined) return;
    const altura = alvo.current;
    alvo.current = undefined;
    guardados.delete(chave);
    window.scrollTo(0, altura);
    // no Voltar, o navegador ainda aplica a posição que ele mesmo guardou: a nossa vale por último
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, altura)));
  }, [chave, pronta]);
  return useCallback(() => void guardados.set(chave, window.scrollY), [chave]);
}
