import { useEffect, useRef } from 'react';

/** aviso ao vivo do servidor (sem dado nenhum): quem ouve recarrega pela API */
export interface ConexaoAoVivo {
  url: string;
  /** chave pública do projeto */
  chave: string;
  canal: string;
}

/**
 * Recarrega quando o servidor avisa que mudou, quando a aba volta a aparecer e, por garantia, de tempos em tempos
 * (o aviso pode falhar ou a internet cair).
 */
export function useAoVivo(conexao: ConexaoAoVivo | null | undefined, recarregar: () => void, intervaloMs = 60_000) {
  const acao = useRef(recarregar);
  acao.current = recarregar;
  const { url, chave, canal } = conexao ?? {};

  useEffect(() => {
    if (!url || !chave || !canal) return;
    let encerrar: (() => void) | undefined;
    let ativo = true;
    void import('@supabase/realtime-js')
      .then(({ RealtimeClient }) => {
        if (!ativo) return;
        const cliente = new RealtimeClient(`${url.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: chave } });
        let jaConectou = false;
        cliente
          .channel(canal)
          .on('broadcast', { event: 'mudou' }, () => acao.current())
          .subscribe((situacao) => {
            if (situacao !== 'SUBSCRIBED') return;
            // ao reconectar, busca o que mudou enquanto estava fora
            if (jaConectou) acao.current();
            jaConectou = true;
          });
        encerrar = () => void cliente.disconnect();
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
      encerrar?.();
    };
  }, [url, chave, canal]);

  useEffect(() => {
    const id = window.setInterval(() => acao.current(), intervaloMs);
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') acao.current();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [intervaloMs]);
}
