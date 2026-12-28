import { useEffect, useState } from 'react';
import { urlArquivoAcervo } from './acervoRemoto';
import type { OrigemAcervo } from '../tipos';
import { servicoClientes } from './provedorClientes';

/** o documento da foto na pasta do cliente */
export const DOCUMENTO_FOTO = 'FOTO 3X4';

/**
 * Endereços da foto 3x4 do cliente. Pede o arquivo pelo nome, sem listar a pasta: a listagem
 * cria a pasta que falta, e abrir uma ficha não pode mexer no acervo.
 * `versao` muda depois de um envio, para buscar a foto nova.
 */
export function useFotoCliente(origem: OrigemAcervo | undefined, versao: number): string[] {
  const { tipo, id } = origem ?? {};
  const [enderecos, definirEnderecos] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    definirEnderecos([]);
    if (!tipo || !id) return;
    servicoClientes
      .obterAcessoAcervo({ tipo, id })
      .then((acesso) => vivo && definirEnderecos(['jpg', 'png'].map((e) => urlArquivoAcervo(acesso, `${DOCUMENTO_FOTO}.${e}`))))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [tipo, id, versao]);
  return enderecos;
}
