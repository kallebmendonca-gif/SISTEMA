import { useCallback, useEffect, useState } from 'react';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { FiltrosTratamentoDefeso, ListaTratamentoDefeso } from '../tipos';
import { servicoDefesoApi } from './servicoDefesoApi';

const VAZIA: ListaTratamentoDefeso = {
  itens: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: null,
};

/** clientes do ciclo que ainda aguardam tratamento do RGP antes de seguir */
export function useTratamentoDefeso(filtros: FiltrosTratamentoDefeso, ativo = true) {
  const [lista, definirLista] = useState<ListaTratamentoDefeso>(VAZIA);
  const [carregando, definirCarregando] = useState(ativo);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState(filtros.busca ?? '');

  useEffect(() => {
    const t = window.setTimeout(() => definirBusca(filtros.busca ?? ''), 300);
    return () => window.clearTimeout(t);
  }, [filtros.busca]);

  const { ciclo, setor, rgp, regiaoId, pagina } = filtros;

  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      if (!ciclo || !ativo) return;
      definirCarregando(true);
      definirErro(null);
      try {
        const r = await servicoDefesoApi.listarTratamento({
          ciclo,
          busca,
          setor,
          rgp,
          regiaoId,
          pagina,
        });
        if (!sinal?.cancelado) definirLista(r);
      } catch (e) {
        if (!sinal?.cancelado) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [ciclo, ativo, busca, setor, rgp, regiaoId, pagina],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  useMudancaServico(() => void carregar());

  const totalAba = lista.contagem
    ? lista.contagem.sucesso_cliente + lista.contagem.judicial
    : lista.total;

  return { ...lista, totalAba, carregando, erro, recarregar: () => void carregar() };
}
