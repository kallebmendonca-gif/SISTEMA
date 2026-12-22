import { Suspense } from 'react';
import { useServicoAberto } from '../servico';

/** O serviço do endereço (`?servico=`), aberto por cima da tela atual. */
export function ServicoSobreposto() {
  const { aberto, podeAbrir, moduloDe, fechar } = useServicoAberto();
  if (!aberto || !podeAbrir(aberto.modulo)) return null;
  const Dialogo = moduloDe(aberto.modulo)?.Dialogo;
  if (!Dialogo) return null;
  return (
    <Suspense fallback={null}>
      <Dialogo key={aberto.id} servicoId={aberto.id} aoFechar={fechar} />
    </Suspense>
  );
}
