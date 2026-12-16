import { CabecalhoPagina, EstadoVazio } from '../../../../design-system';

export default function TelaAtendimento() {
  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Atendimento" trilha={['Início', 'Atendimento']} />
      <EstadoVazio icone="headset" titulo="Nenhum atendimento" />
    </div>
  );
}
