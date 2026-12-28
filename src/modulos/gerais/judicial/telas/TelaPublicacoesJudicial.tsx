import { CabecalhoPagina } from '../../../../design-system';
import { CartaoComunicacoesDjen } from '../componentes/CartaoComunicacoesDjen';

/** publicações do Diário de Justiça que não casaram com nenhum processo */
export default function TelaPublicacoesJudicial() {
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Publicações sem processo" />
      <CartaoComunicacoesDjen />
    </div>
  );
}
