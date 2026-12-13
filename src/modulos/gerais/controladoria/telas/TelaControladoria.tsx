import { EstadoVazio, ModeloLista } from '../../../../design-system';

// a etapa própria da Controladoria ainda vai ser desenhada
export default function TelaControladoria() {
  return (
    <ModeloLista titulo="Controladoria" trilha={['Início', 'Controladoria']}>
      <EstadoVazio icone="shield-check" titulo="Controladoria" />
    </ModeloLista>
  );
}
