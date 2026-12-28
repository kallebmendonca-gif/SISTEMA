import { useCallback, useEffect, useState } from 'react';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import type { FiltrosCicloDefeso, ListaCicloDefeso } from '../tipos';
import { servicoDefesoApi } from './servicoDefesoApi';

const VAZIA: ListaCicloDefeso = {
  servicos: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  contagem: {},
  avisos: { notificados: 0, vencidos: 0 },
};

/** a fila inteira de um ciclo, em ordem de trabalho, com contagem por situação e avisos; a busca espera o usuário parar de digitar */
export function useCicloDefeso(filtros: FiltrosCicloDefeso) {
  const [lista, definirLista] = useState<ListaCicloDefeso>(VAZIA);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [busca, definirBusca] = useState(filtros.busca ?? '');

  useEffect(() => {
    const t = window.setTimeout(() => definirBusca(filtros.busca ?? ''), 300);
    return () => window.clearTimeout(t);
  }, [filtros.busca]);

  const { ciclo, situacao, regiaoId, tipo, pendencia, vencidos } = filtros;

  const carregar = useCallback(
    async (sinal?: { cancelado: boolean }) => {
      if (!ciclo) return;
      definirCarregando(true);
      definirErro(null);
      try {
        const r = await servicoDefesoApi.listarFila({ ciclo, situacao, regiaoId, tipo, pendencia, vencidos, busca });
        if (!sinal?.cancelado) definirLista(r);
      } catch (e) {
        if (!sinal?.cancelado) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!sinal?.cancelado) definirCarregando(false);
      }
    },
    [ciclo, situacao, regiaoId, tipo, pendencia, vencidos, busca],
  );

  useEffect(() => {
    const sinal = { cancelado: false };
    void carregar(sinal);
    return () => {
      sinal.cancelado = true;
    };
  }, [carregar]);

  useMudancaServico(() => void carregar());

  return { ...lista, carregando, erro, recarregar: () => void carregar() };
}
