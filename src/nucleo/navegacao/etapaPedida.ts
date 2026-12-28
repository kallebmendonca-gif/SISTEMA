import { useEffect } from 'react';
import { useNavegacao } from './index';

/** quem chega pelo Início pede uma etapa da fila (?etapa=); a tela a escolhe e o endereço volta ao normal */
export function useEtapaPedida(aoPedir: (etapa: string) => void) {
  const { caminhoAtual, buscaAtual, irPara } = useNavegacao();
  useEffect(() => {
    const busca = new URLSearchParams(buscaAtual);
    const etapa = busca.get('etapa');
    if (etapa === null) return;
    aoPedir(etapa);
    busca.delete('etapa');
    const resto = busca.toString();
    irPara(`${caminhoAtual}${resto ? `?${resto}` : ''}`, { substituir: true });
    // só quando o endereço muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaAtual]);
}
