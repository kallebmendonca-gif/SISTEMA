import { useCallback, useEffect, useRef, useState } from 'react';
import { useAviso } from '../../../../design-system';
import { useAoVivo } from '../../../../nucleo/servicos/aoVivo';
import type { FilaDoDia } from '../tipos';
import { servicoAtendimentoApi } from './servicoAtendimentoApi';

/** a hora do servidor, andando de `intervalo` em `intervalo` (o relógio do computador pode estar errado) */
export function useRelogio(referencia: string | undefined, intervalo = 10_000): number {
  const [diferenca, definirDiferenca] = useState(0);
  const [agora, definirAgora] = useState(() => Date.now());
  useEffect(() => {
    if (referencia) definirDiferenca(new Date(referencia).getTime() - Date.now());
  }, [referencia]);
  useEffect(() => {
    const id = window.setInterval(() => definirAgora(Date.now()), intervalo);
    return () => window.clearInterval(id);
  }, [intervalo]);
  return agora + diferenca;
}

/** a fila de hoje de uma base (sem ela, a de onde a pessoa atende), atualizada ao vivo; `agir` faz a ação, avisa o erro e recarrega */
export function useFila(base?: string) {
  const { notificar } = useAviso();
  const [dados, definirDados] = useState<FilaDoDia | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [ocupado, definirOcupado] = useState(false);
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const n = (pedido.current += 1);
    try {
      const d = await servicoAtendimentoApi.obterFila(base);
      // resposta velha não passa por cima da nova
      if (n !== pedido.current) return;
      definirDados(d);
      definirErro(null);
    } catch (e) {
      if (n === pedido.current) definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [base]);

  useEffect(() => {
    void carregar();
  }, [carregar]);
  useAoVivo(dados?.aoVivo, () => void carregar());

  const agir = useCallback(
    async <T,>(acao: () => Promise<T>, sucesso?: string | ((r: T) => string)): Promise<boolean> => {
      definirOcupado(true);
      try {
        const r = await acao();
        if (sucesso) notificar({ tom: 'sucesso', titulo: typeof sucesso === 'string' ? sucesso : sucesso(r) });
        return true;
      } catch (e) {
        notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Não foi possível concluir' });
        return false;
      } finally {
        await carregar();
        definirOcupado(false);
      }
    },
    [carregar, notificar],
  );

  // com a fila na tela, uma falha passageira não a derruba
  return { dados, erro: dados ? null : erro, ocupado, carregar, agir };
}
