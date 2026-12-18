import type { AcessoAcervo, ListaAcervo, TipoDocumento } from '../tipos';

/** o servidor de arquivos não respondeu, ou respondeu com uma mensagem para mostrar */
export type FalhaAcervo = { tipo: 'indisponivel' } | { tipo: 'mensagem'; texto: string };

/** a autorização venceu: pedir outra e tentar de novo */
export class TokenVencido extends Error {}

/** nome do documento no acervo ("RG 2.pdf" → "RG 2") para casar com os documentos da lista de validação */
export function nomeSemExtensao(nome: string) {
  const i = nome.lastIndexOf('.');
  return (i > 0 ? nome.slice(0, i) : nome).toUpperCase();
}

/** "Foto.JPEG" → "jpg" */
export const extensaoArquivo = (nome: string) => {
  const i = nome.lastIndexOf('.');
  return i < 0 ? '' : nome.slice(i + 1).toLowerCase().replace(/^jpeg$/, 'jpg');
};

const semAcento = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

/** o tipo que o nome do arquivo já diz ("Procuração Maria.pdf" → PROCURAÇÃO); o nome mais longo vence */
export function sugerirTipoDocumento(nomeArquivo: string, tipos: TipoDocumento[]): string {
  const nome = ` ${semAcento(nomeSemExtensao(nomeArquivo))} `;
  return (
    tipos
      .filter((t) => t.ativo && t.id && nome.includes(` ${semAcento(t.rotulo)} `))
      .sort((a, b) => b.rotulo.length - a.rotulo.length)[0]?.id ?? ''
  );
}

/** endereço de um arquivo da pasta, com a autorização */
export const urlArquivoAcervo = (acesso: AcessoAcervo, caminho: string) =>
  `${acesso.arquivoUrl}?caminho=${encodeURIComponent(caminho)}&t=${encodeURIComponent(acesso.token)}`;

/** lista da pasta direto no servidor de arquivos */
export async function lerListaAcervo(acesso: AcessoAcervo): Promise<ListaAcervo> {
  let resposta: Response;
  try {
    resposta = await fetch(acesso.listaUrl, {
      headers: { authorization: `Bearer ${acesso.token}` },
    });
  } catch {
    throw { tipo: 'indisponivel' } satisfies FalhaAcervo;
  }
  if (resposta.ok) return (await resposta.json()) as ListaAcervo;
  const corpo = (await resposta.json().catch(() => null)) as
    | { erro?: { codigo?: string; mensagem?: string } }
    | null;
  if (resposta.status === 401 && corpo?.erro?.codigo === 'token_vencido') throw new TokenVencido();
  if (corpo?.erro?.mensagem && resposta.status < 500) {
    throw { tipo: 'mensagem', texto: corpo.erro.mensagem } satisfies FalhaAcervo;
  }
  throw { tipo: 'indisponivel' } satisfies FalhaAcervo;
}
