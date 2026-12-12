import { CabecalhoPagina, Icone } from '../../../../design-system';

export default function TelaGestor() {
  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo="Painel do Gestor" />
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-borda bg-superficie px-6 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-superficie-elevada text-texto-suave">
          <Icone nome="shield-check" tamanho={24} />
        </div>
        <p className="font-titulo text-base font-medium text-texto">
          Painel do Gestor
        </p>
      </div>
    </div>
  );
}
