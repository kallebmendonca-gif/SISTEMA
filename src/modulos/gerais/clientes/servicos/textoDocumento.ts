/**
 * Texto de um documento do acervo, para conferir os campos do cadastro.
 * O APP manda PDFs pesquisáveis (o texto do OCR fica numa camada invisível): basta lê-lo, sem OCR aqui.
 * SVG também é texto e é lido direto.
 */
export async function textoDoArquivo(url: string): Promise<string | null> {
  let resposta: Response;
  try {
    resposta = await fetch(url);
  } catch {
    return null;
  }
  if (!resposta.ok) return null;
  const bytes = new Uint8Array(await resposta.arrayBuffer());
  const inicio = new TextDecoder().decode(bytes.slice(0, 512)).trimStart();
  if (inicio.startsWith('%PDF')) return textoDoPdf(bytes);
  if (inicio.startsWith('<svg') || inicio.startsWith('<?xml')) return textoDoSvg(new TextDecoder().decode(bytes));
  return null;
}

async function textoDoPdf(bytes: Uint8Array): Promise<string | null> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  }
  try {
    const tarefa = pdfjs.getDocument({ data: bytes });
    const doc = await tarefa.promise;
    const paginas: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const conteudo = await (await doc.getPage(n)).getTextContent();
      paginas.push(conteudo.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : ' ') : '')).join(''));
    }
    await tarefa.destroy();
    return paginas.join('\n');
  } catch {
    return null;
  }
}

function textoDoSvg(svg: string): string | null {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  return [...doc.querySelectorAll('text')].map((t) => t.textContent ?? '').join('\n');
}
