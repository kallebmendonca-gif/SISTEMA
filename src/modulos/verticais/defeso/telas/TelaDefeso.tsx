import { CabecalhoPagina, Icone } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useParametrosRota } from '../../../../nucleo/navegacao';

export default function TelaDefeso() {
  const { config } = useConfiguracao();
  const parametros = useParametrosRota<{ ciclo: string }>();

  const cicloAtual = config.defeso.ciclos.find(
    (c) => c.id === parametros.ciclo,
  );
  const titulo =
    cicloAtual?.rotulo ?? config.escritorio.rotulos.defeso ?? 'Defeso';

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo={titulo} />
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-borda bg-superficie px-6 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-superficie-elevada text-texto-suave">
          <Icone nome="waves" tamanho={24} />
        </div>
        <p className="font-titulo text-base font-medium text-texto">{titulo}</p>
      </div>
    </div>
  );
}
