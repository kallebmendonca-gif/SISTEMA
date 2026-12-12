import {
  Botao,
  CabecalhoPagina,
  EstadoVazio,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';

export default function TelaFichaPessoa() {
  const { irPara } = useNavegacao();

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo="RH" />
      <EstadoVazio
        icone="user"
        titulo="Pessoa não encontrada"
        acao={
          <Botao variante="secundaria" onClick={() => irPara('/rh')}>
            Voltar
          </Botao>
        }
      />
    </div>
  );
}
