import { useEffect, useState } from 'react';
import { urlArquivoAcervo } from './acervoRemoto';
import type { OrigemAcervo } from '../tipos';
import { servicoClientes } from './provedorClientes';

/** o documento da foto na pasta do cliente */
export const DOCUMENTO_FOTO = 'FOTO 3X4';

/**
 * Endereços da foto 3x4 do cliente. Pede o arquivo pelo nome, sem listar a pasta: a listagem
 * cria a pasta que falta, e abrir uma ficha não pode mexer no acervo.
 * A enquadrada na validação vem antes da original.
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
      .then((acesso) => vivo && definirEnderecos([...(acesso.foto ? [acesso.foto] : []), `${DOCUMENTO_FOTO}.jpg`, `${DOCUMENTO_FOTO}.png`].map((nome) => urlArquivoAcervo(acesso, nome))))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [tipo, id, versao]);
  return enderecos;
}
