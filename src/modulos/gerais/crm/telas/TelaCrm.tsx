import { CabecalhoPagina, EstadoVazio } from '../../../../design-system';

export default function TelaCrm() {
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Hub de Relacionamento" />
      <EstadoVazio icone="kanban" titulo="Nenhuma oportunidade" />
    </div>
  );
}
