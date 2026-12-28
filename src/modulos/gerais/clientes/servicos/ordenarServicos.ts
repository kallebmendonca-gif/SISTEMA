import type { ServicoClienteApiItem, TomServico } from '../tipos';

// a lista de serviços do cliente não traz o prazo: a cor da situação diz o que pede ação
const PESO: Record<TomServico, number> = { perigo: 0, alerta: 1, info: 2, neutro: 3, sucesso: 4 };

/** abertos antes dos encerrados; entre os abertos, o que pede ação primeiro; no empate, o mais recente */
export function ordenarServicos(servicos: ServicoClienteApiItem[]): ServicoClienteApiItem[] {
  const data = (s: ServicoClienteApiItem) => s.encerradoEm ?? s.atualizadoEm ?? s.abertoEm ?? '';
  return [...servicos].sort(
    (a, b) =>
      Number(Boolean(a.encerradoEm)) - Number(Boolean(b.encerradoEm)) ||
      (a.encerradoEm ? 0 : PESO[a.tom] - PESO[b.tom]) ||
      data(b).localeCompare(data(a)),
  );
}
