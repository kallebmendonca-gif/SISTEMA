import { mascararCpf } from '../../../../design-system';
import type { ItemListaRecurso, ModuloRecurso, SituacaoRecurso } from '../tipos';
import {
  ROTULO_ABA_SITUACAO_RECURSO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  ROTULO_VERTICAL_RECURSO,
  formatarNotificacoesExportacao,
  gerarCsvExcelRecursos,
  rotuloDiasAberto,
} from './codigosRecursos';

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function baixarExcelRecursos(
  itens: ItemListaRecurso[],
  modulo: ModuloRecurso,
  situacao: SituacaoRecurso,
): void {
  const incluirEncaminhado = situacao === 'encerrado' || situacao === 'quebra';
  const conteudo = gerarCsvExcelRecursos(itens, incluirEncaminhado);
  const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const data = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `recursos-e-acertos-${modulo}-${situacao}-${data}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function imprimirPdfRecursos(
  itens: ItemListaRecurso[],
  modulo: ModuloRecurso,
  situacao: SituacaoRecurso,
  rotuloVertical?: string,
): void {
  const incluirEncaminhado = situacao === 'encerrado' || situacao === 'quebra';
  const titulo = `Recursos e acertos — ${rotuloVertical || ROTULO_VERTICAL_RECURSO[modulo]} · ${ROTULO_ABA_SITUACAO_RECURSO[situacao]}`;

  const cabecalhos = [
    'Cliente',
    'CPF',
    'Região',
    'Localidade',
    'Origem',
    'Notificações',
    'Aberto há',
    ...(incluirEncaminhado ? ['Encaminhado'] : []),
  ];

  const linhasHtml = itens
    .map((item) => {
      const notificacoes = formatarNotificacoesExportacao(item.notificacoes) || '—';
      const encaminhado = item.encaminhamento
        ? `${ROTULO_DESTINO_ENCAMINHAMENTO[item.encaminhamento.destino]} · ${item.encaminhamento.recebido ? 'Recebido' : 'Aguardando'}`
        : '—';
      const celulas = [
        item.nome,
        mascararCpf(item.cpf),
        item.regiao?.nome || '—',
        item.localidade || '—',
        item.origem.titulo || '—',
        notificacoes,
        rotuloDiasAberto(item.dias),
        ...(incluirEncaminhado ? [encaminhado] : []),
      ];
      return `<tr>${celulas.map((c) => `<td>${escaparHtml(c)}</td>`).join('')}</tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${escaparHtml(titulo)}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #111827; font-size: 11px; margin: 0; }
    h1 { font-size: 15px; margin: 0 0 10px 0; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; font-weight: 600; }
  </style>
</head>
<body>
  <h1>${escaparHtml(titulo)}</h1>
  <table>
    <thead><tr>${cabecalhos.map((c) => `<th>${escaparHtml(c)}</th>`).join('')}</tr></thead>
    <tbody>${linhasHtml}</tbody>
  </table>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
  }
  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }, 250);
}
