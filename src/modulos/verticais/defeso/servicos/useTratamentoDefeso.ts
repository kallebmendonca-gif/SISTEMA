import { useCallback, useEffect, useState } from 'react';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { ItemTratamentoDefeso } from '../tipos';
import { servicoDefesoApi } from './servicoDefesoApi';

/** clientes do ciclo que ainda aguardam tratamento do RGP antes de seguir */
export function useTratamentoDefeso({ ciclo, busca: digitada, regiaoId }: { ciclo: string; busca: string; regiaoId: string }) {
  const [itens, definirItens] = useState<ItemTratamentoDefeso[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState(digitada);

  useEffect(() => {
    const t = window.setTimeout(() => definirBusca(digitada), 300);
    return () => window.clearTimeout(t);
  }, [digitada]);

  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      if (!ciclo) return;
      definirCarregando(true);
      definirErro(null);
      try {
        const r = await servicoDefesoApi.listarFilaTratamento({ ciclo, busca, regiaoId });
        if (!sinal?.cancelado) definirItens(r);
      } catch (e) {
        if (!sinal?.cancelado) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [ciclo, busca, regiaoId],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  useMudancaServico(() => void carregar());

  return { itens, carregando, erro, recarregar: () => void carregar() };
}
