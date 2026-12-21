import { useEffect, useState } from 'react';

const DEPOSITO = 'painel-videos';

/** guarda cada vídeo no aparelho: a TV baixa uma vez só e continua tocando sem internet */
export function useVideosPainel(videos: Array<{ id: string; url: string }>): string[] {
  const [prontos, definirProntos] = useState<string[]>([]);
  const chave = videos.map((v) => v.url).join('|');

  useEffect(() => {
    const urls = chave ? chave.split('|') : [];
    let ativo = true;
    const locais: string[] = [];
    definirProntos([]);
    void (async () => {
      const deposito = await caches.open(DEPOSITO).catch(() => null);
      for (const url of urls) {
        let endereco = url;
        try {
          let r = await deposito?.match(url);
          if (!r && deposito) {
            const baixado = await fetch(url);
            if (baixado.ok) {
              await deposito.put(url, baixado.clone());
              r = baixado;
            }
          }
          if (r) {
            endereco = URL.createObjectURL(await r.blob());
            locais.push(endereco);
          }
        } catch {
          // sem espaço ou sem internet: toca direto do endereço
        }
        if (!ativo) break;
        definirProntos((p) => [...p, endereco]);
      }
      if (!ativo) {
        locais.forEach((l) => URL.revokeObjectURL(l));
        return;
      }
      for (const pedido of (await deposito?.keys()) ?? []) if (!urls.includes(pedido.url)) await deposito!.delete(pedido);
    })().catch(() => undefined);
    return () => {
      ativo = false;
      locais.forEach((l) => URL.revokeObjectURL(l));
    };
  }, [chave]);

  return prontos;
}
