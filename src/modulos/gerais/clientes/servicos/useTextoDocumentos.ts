import { useEffect, useRef, useState } from 'react';
import type { AcessoAcervo, ListaAcervo, OrigemAcervo } from '../tipos';
import { TokenVencido, lerListaAcervo, nomeSemExtensao, urlArquivoAcervo } from './acervoRemoto';
import { servicoClientes } from './provedorClientes';
import { textoDoArquivo } from './textoDocumento';

/**
 * Texto dos documentos de um item da conferência (RG, CIN, CNH…), lido da pasta do acervo.
 * null: sem documento com texto (ou o acervo não respondeu). A pasta e cada arquivo são lidos uma vez.
 */
export function useTextoDocumentos(origem: OrigemAcervo, documentos: string[]): { texto: string | null; lendo: boolean } {
  const pasta = useRef<{ chave: string; acesso: AcessoAcervo; lista: ListaAcervo } | null>(null);
  const textos = useRef(new Map<string, Promise<string | null>>());
  const [estado, definirEstado] = useState<{ chave: string; texto: string | null } | null>(null);
  const chaveOrigem = `${origem.tipo}:${origem.id}`;
  const chave = `${chaveOrigem}|${documentos.join('|')}`;

  useEffect(() => {
    if (!documentos.length) return;
    let vivo = true;
    (async () => {
      try {
        if (pasta.current?.chave !== chaveOrigem || new Date(pasta.current.acesso.expiraEm).getTime() < Date.now() + 60_000) {
          let acesso = await servicoClientes.obterAcessoAcervo(origem);
          let lista: ListaAcervo;
          try {
            lista = await lerListaAcervo(acesso);
          } catch (e) {
            if (!(e instanceof TokenVencido)) throw e;
            acesso = await servicoClientes.obterAcessoAcervo(origem);
            lista = await lerListaAcervo(acesso);
          }
          pasta.current = { chave: chaveOrigem, acesso, lista };
          textos.current.clear();
        }
        const { acesso, lista } = pasta.current;
        const alvos = lista.arquivos.filter((a) => documentos.some((d) => nomeSemExtensao(a.nome).startsWith(d.toUpperCase())));
        const lidos = await Promise.all(
          alvos.map((a) => {
            let p = textos.current.get(a.caminho);
            if (!p) {
              p = textoDoArquivo(urlArquivoAcervo(acesso, a.caminho));
              textos.current.set(a.caminho, p);
            }
            return p;
          }),
        );
        const texto = lidos.filter(Boolean).join('\n') || null;
        if (vivo) definirEstado({ chave, texto });
      } catch {
        if (vivo) definirEstado({ chave, texto: null });
      }
    })();
    return () => {
      vivo = false;
    };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!documentos.length) return { texto: null, lendo: false };
  return estado?.chave === chave ? { texto: estado.texto, lendo: false } : { texto: null, lendo: true };
}
