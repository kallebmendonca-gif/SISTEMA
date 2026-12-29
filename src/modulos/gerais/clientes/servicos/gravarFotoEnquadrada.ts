import { recortar3x4 } from '../../../../design-system';
import { urlArquivoAcervo } from './acervoRemoto';
import { servicoClientes } from './provedorClientes';
import type { FotoEnquadrada } from './rascunhoConferencia';

/** recorta a foto original pelo último enquadre e grava ao lado dela, na pasta do cliente */
export async function gravarFotoEnquadrada(cadastroId: string, { caminho, passos }: FotoEnquadrada): Promise<void> {
  const enquadre = passos.at(-1);
  if (!enquadre) return;
  const acesso = await servicoClientes.obterAcessoAcervo({ tipo: 'cadastro', id: cadastroId });
  const resposta = await fetch(urlArquivoAcervo(acesso, caminho));
  if (!resposta.ok) throw new Error('Não foi possível ler a foto original.');
  const endereco = URL.createObjectURL(await resposta.blob());
  try {
    const imagem = new Image();
    imagem.src = endereco;
    await imagem.decode();
    const jpeg = await recortar3x4(imagem, { largura: imagem.naturalWidth, altura: imagem.naturalHeight }, enquadre);
    await servicoClientes.enviarFotoEnquadrada(cadastroId, new File([jpeg], 'foto.jpg', { type: 'image/jpeg' }));
  } finally {
    URL.revokeObjectURL(endereco);
  }
}
