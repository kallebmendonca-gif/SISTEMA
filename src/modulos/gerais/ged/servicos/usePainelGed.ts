import { useCallback, useEffect, useRef, useState } from 'react';
import type { PainelGed, RecorteGed } from '../tipos';
import { servicoGed } from './servicoGedApi';

// o recorte escolhido acompanha a pessoa entre as funções do módulo
let ultimo: RecorteGed = 'preparacao';

/** as pastas lidas agora no servidor de arquivos */
export function usePainelGed(aceitaTodos: boolean) {
  const [recorte, definirRecorte] = useState<RecorteGed>(ultimo === 'todos' && !aceitaTodos ? 'abertos' : ultimo);
  const [dados, definirDados] = useState<PainelGed | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [lendo, definirLendo] = useState(true);
  const pedido = useRef(0);

  const recarregar = useCallback(async () => {
    const meu = ++pedido.current;
    definirLendo(true);
    definirErro(null);
    try {
      const r = await servicoGed.painel(recorte);
      if (meu === pedido.current) definirDados(r);
    } catch (e) {
      if (meu === pedido.current) definirErro(e instanceof Error ? e.message : 'Não foi possível ler as pastas');
    } finally {
      if (meu === pedido.current) definirLendo(false);
    }
  }, [recorte]);

  useEffect(() => {
    void recarregar();
    return () => {
      pedido.current++;
    };
  }, [recarregar]);

  return {
    dados, erro, lendo, recarregar, recorte,
    mudarRecorte: (r: RecorteGed) => {
      ultimo = r;
      definirDados(null);
      definirRecorte(r);
    },
  };
}
