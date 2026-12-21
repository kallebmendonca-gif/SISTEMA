export function escaparCsv(celula: string): string {
  const texto = String(celula ?? '');
  if (/[;"\n\r]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

/** planilha que o Excel abre direto: ponto e vírgula e acentos certos */
export function gerarCsv(cabecalho: string[], linhas: Array<Array<string | number | null>>): string {
  return `\uFEFF${[cabecalho, ...linhas].map((l) => l.map((c) => escaparCsv(String(c ?? ''))).join(';')).join('\r\n')}`;
}

export function baixarArquivoTexto(
  conteudo: string,
  nomeArquivo: string,
  tipoMime = 'text/csv;charset=utf-8',
): void {
  const blob = new Blob([conteudo], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function imprimirTabelaHtml(
  titulo: string,
  cabecalho: string[],
  linhas: string[][],
): void {
  const escaparHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${escaparHtml(titulo)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #111827; padding: 24px; }
  h1 { font-size: 18px; margin: 0 0 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
</style>
</head>
<body>
<h1>${escaparHtml(titulo)}</h1>
<table>
<thead><tr>${cabecalho.map((c) => `<th>${escaparHtml(c)}</th>`).join('')}</tr></thead>
<tbody>${linhas
    .map(
      (l) =>
        `<tr>${l.map((c) => `<td>${escaparHtml(c)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody>
</table>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  }
  window.setTimeout(() => {
    if (iframe.parentNode) document.body.removeChild(iframe);
  }, 1500);
}
