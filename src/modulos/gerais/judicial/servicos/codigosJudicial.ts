import type { TomSemantico } from '../../../../design-system';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import type {
  AbaJudicial,
  ItemListaJudicial,
  ItemPosicaoMensal,
  MeioContatoJudicial,
  OrigemJudicial,
  PoloJudicial,
  PrazoJudicial,
  SituacaoExito,
  SituacaoNotificacaoJudicial,
  SituacaoPrazoJudicial,
  SituacaoTituloJudicial,
  TipoNotificacaoJudicial,
  TipoPrazoJudicial,
} from '../tipos';

export const ORIGENS_JUDICIAL: Record<
  OrigemJudicial,
  { rotulo: string; tom: TomSemantico }
> = {
  defeso: { rotulo: 'Defeso', tom: 'info' },
  previdenciario: { rotulo: 'Previdenciário', tom: 'marca' },
  recurso: { rotulo: 'Recurso', tom: 'alerta' },
  closer: { rotulo: 'Closer', tom: 'sucesso' },
  manual: { rotulo: 'Cadastro direto', tom: 'neutro' },
};

export const POLOS_JUDICIAL: Record<PoloJudicial, string> = {
  autor: 'Autor',
  reu: 'Réu',
};

export const SITUACOES_EXITO: Record<
  SituacaoExito,
  { rotulo: string; tom: TomSemantico }
> = {
  a_contatar: { rotulo: 'A contatar', tom: 'alerta' },
  contatado: { rotulo: 'Contatado', tom: 'info' },
  recebido: { rotulo: 'Honorários recebidos', tom: 'sucesso' },
};

export const TIPOS_PRAZO: Record<TipoPrazoJudicial, string> = {
  prazo: 'Prazo',
  audiencia: 'Audiência',
  pericia: 'Perícia',
  compromisso: 'Compromisso',
};

export const SITUACOES_PRAZO: Record<
  SituacaoPrazoJudicial,
  { rotulo: string; tom: TomSemantico }
> = {
  atrasado: { rotulo: 'Atrasado', tom: 'perigo' },
  hoje: { rotulo: 'Hoje', tom: 'alerta' },
  em_7_dias: { rotulo: 'Em 7 dias', tom: 'alerta' },
  agendado: { rotulo: 'Agendado', tom: 'neutro' },
  cumprido: { rotulo: 'Cumprido', tom: 'sucesso' },
};

export const TIPOS_NOTIFICACAO: Record<TipoNotificacaoJudicial, string> = {
  publicacao: 'Publicação',
  intimacao: 'Intimação',
  movimentacao: 'Movimentação',
};

export const SITUACOES_NOTIFICACAO: Record<
  SituacaoNotificacaoJudicial,
  { rotulo: string; tom: TomSemantico }
> = {
  nova: { rotulo: 'Nova', tom: 'alerta' },
  lida: { rotulo: 'Lida', tom: 'neutro' },
  tratada: { rotulo: 'Tratada', tom: 'sucesso' },
};

export const MEIOS_CONTATO: Record<MeioContatoJudicial, string> = {
  whatsapp: 'WhatsApp',
  ligacao: 'Ligação',
  presencial: 'Presencial',
  outro: 'Outro',
};

export function hojeIsoLocal(referencia: Date = new Date()): string {
  const ano = referencia.getFullYear();
  const mes = String(referencia.getMonth() + 1).padStart(2, '0');
  const dia = String(referencia.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function mesAtualIso(referencia: Date = new Date()): string {
  const ano = referencia.getFullYear();
  const mes = String(referencia.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

/**
 * Formata dígitos no padrão CNJ: 0000000-00.0000.0.00.0000
 */
export function mascararCnj(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 20);
  if (!d) return '';
  let out = d.slice(0, 7);
  if (d.length > 7) out += `-${d.slice(7, 9)}`;
  if (d.length > 9) out += `.${d.slice(9, 13)}`;
  if (d.length > 13) out += `.${d.slice(13, 14)}`;
  if (d.length > 14) out += `.${d.slice(14, 16)}`;
  if (d.length > 16) out += `.${d.slice(16, 20)}`;
  return out;
}

export function validarCnjOpcional(valor: string): string | null {
  const limpo = valor.replace(/\D/g, '');
  if (!limpo) return null;
  if (limpo.length !== 20) {
    return 'Informe os 20 dígitos do número CNJ.';
  }
  // dígitos verificadores (módulo 97): NNNNNNN DD AAAA J TR OOOO
  const semDv = `${limpo.slice(0, 7)}${limpo.slice(9)}00`;
  const resto = [...semDv].reduce((r, d) => (r * 10 + Number(d)) % 97, 0);
  return 98 - resto === Number(limpo.slice(7, 9)) ? null : 'Número CNJ inválido.';
}

export const SITUACOES_TITULO: Record<
  SituacaoTituloJudicial,
  { rotulo: string; tom: TomSemantico }
> = {
  aguardando: { rotulo: 'Aguardando', tom: 'neutro' },
  a_vencer: { rotulo: 'A vencer', tom: 'alerta' },
  atrasada: { rotulo: 'Atrasada', tom: 'perigo' },
  paga: { rotulo: 'Paga', tom: 'sucesso' },
};

export function diferencaDiasIso(dataInicioIso: string, dataFimIso: string): number {
  const [y1, m1, d1] = dataInicioIso.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = dataFimIso.slice(0, 10).split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function diasDesde(dataIso: string, hojeIso: string = hojeIsoLocal()): number {
  return Math.max(0, diferencaDiasIso(dataIso, hojeIso));
}

export function formatarHaDias(dias: number): string {
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'há 1 dia';
  return `há ${dias} dias`;
}

export function calcularSituacaoPrazo(
  prazo: Pick<PrazoJudicial, 'data' | 'cumprido'>,
  hojeIso: string = hojeIsoLocal(),
): SituacaoPrazoJudicial {
  if (prazo.cumprido) return 'cumprido';
  const diff = diferencaDiasIso(hojeIso, prazo.data);
  if (diff < 0) return 'atrasado';
  if (diff === 0) return 'hoje';
  if (diff <= 7) return 'em_7_dias';
  return 'agendado';
}

export function ordenarListaJudicial(
  itens: ItemListaJudicial[],
  aba: AbaJudicial,
): ItemListaJudicial[] {
  const copia = [...itens];
  if (aba === 'a_receber') {
    return copia.sort((a, b) =>
      (a.encaminhadoEm ?? '9999-12-31').localeCompare(
        b.encaminhadoEm ?? '9999-12-31',
      ),
    );
  }
  if (aba === 'andamento') {
    return copia.sort((a, b) => {
      const aAtraso = a.atrasados > 0 ? 0 : 1;
      const bAtraso = b.atrasados > 0 ? 0 : 1;
      if (aAtraso !== bAtraso) return aAtraso - bAtraso;
      const dataA = a.proximoPrazo?.data ?? '9999-12-31';
      const dataB = b.proximoPrazo?.data ?? '9999-12-31';
      if (dataA !== dataB) return dataA.localeCompare(dataB);
      return a.clienteNome.localeCompare(b.clienteNome, 'pt-BR');
    });
  }
  if (aba === 'exito') {
    const peso: Record<SituacaoExito, number> = {
      a_contatar: 0,
      contatado: 1,
      recebido: 2,
    };
    return copia.sort((a, b) => {
      const pa = a.situacaoExito ? peso[a.situacaoExito] : 9;
      const pb = b.situacaoExito ? peso[b.situacaoExito] : 9;
      if (pa !== pb) return pa - pb;
      return a.clienteNome.localeCompare(b.clienteNome, 'pt-BR');
    });
  }
  return copia.sort((a, b) =>
    (b.encerradoEm ?? '').localeCompare(a.encerradoEm ?? ''),
  );
}

export function formatarMoedaBr(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function converterMoedaParaNumero(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.-]/g, '').trim();
  if (!limpo) return null;
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : null;
}

export function numeroParaCampoMoeda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '';
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatarCpfBr(cpf: string): string {
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function primeiroNome(nomeCompleto: string): string {
  const parte = nomeCompleto.trim().split(/\s+/)[0] ?? '';
  if (!parte) return '';
  return (
    parte.charAt(0).toLocaleUpperCase('pt-BR') +
    parte.slice(1).toLocaleLowerCase('pt-BR')
  );
}

export function gerarTextoPosicaoMensal(item: ItemPosicaoMensal): string {
  const saudacao = `Olá, ${primeiroNome(item.clienteNome) || 'cliente'}!`;
  const numeroLinha = item.numero
    ? `Processo nº ${item.numero}`
    : 'Processo em fase de ajuizamento';
  const linhas: string[] = [
    saudacao,
    '',
    `Segue a atualização do seu processo (${item.tipoAcaoRotulo}):`,
    numeroLinha,
    `Fase atual: ${item.faseRotulo}`,
  ];

  const recentes = item.andamentosRecentes.slice(0, 3);
  if (recentes.length > 0) {
    linhas.push('', 'Últimos andamentos:');
    for (const and of recentes) {
      linhas.push(`- ${formatarDataIsoBr(and.data)}: ${and.texto}`);
    }
  }

  if (item.proximoPasso) {
    linhas.push('', `Próximo passo: ${item.proximoPasso}`);
  }

  linhas.push('', 'Qualquer dúvida, estamos à disposição.');
  return linhas.join('\n');
}

export function caminhoOrigemJudicial(
  origem: OrigemJudicial,
  servicoId: string | null,
): string | null {
  if (!servicoId) return null;
  if (origem === 'previdenciario') return `/previdenciario/${servicoId}`;
  if (origem === 'recurso') return `/recursos/${servicoId}`;
  if (origem === 'defeso') return `/defeso/servico/${servicoId}`;
  return null;
}

function escaparCsv(celula: string): string {
  const texto = String(celula ?? '');
  if (/[;"\n\r]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

export function gerarCsvJudicial(
  aba: AbaJudicial,
  itens: ItemListaJudicial[],
  hojeIso: string = hojeIsoLocal(),
): string {
  let cabecalho: string[];
  let linhas: string[][];

  if (aba === 'a_receber') {
    cabecalho = ['Cliente', 'CPF', 'Região', 'Localidade', 'Origem', 'Encaminhado há'];
    linhas = itens.map((i) => [
      i.clienteNome,
      formatarCpfBr(i.clienteCpf),
      i.regiaoNome,
      i.localidadeNome ?? '',
      ORIGENS_JUDICIAL[i.origem].rotulo,
      i.encaminhadoEm ? formatarHaDias(diasDesde(i.encaminhadoEm, hojeIso)) : '',
    ]);
  } else if (aba === 'exito') {
    cabecalho = ['Cliente', 'CPF', 'Número', 'Fase', 'Situação do êxito', 'Previsto', 'Recebido'];
    linhas = itens.map((i) => [
      i.clienteNome,
      formatarCpfBr(i.clienteCpf),
      i.numero ?? 'A ajuizar',
      i.faseRotulo,
      i.situacaoExito ? SITUACOES_EXITO[i.situacaoExito].rotulo : '',
      formatarMoedaBr(i.valorPrevisto),
      formatarMoedaBr(i.valorRecebido),
    ]);
  } else if (aba === 'encerrado') {
    cabecalho = ['Cliente', 'CPF', 'Número', 'Fase final', 'Encerrado em'];
    linhas = itens.map((i) => [
      i.clienteNome,
      formatarCpfBr(i.clienteCpf),
      i.numero ?? 'A ajuizar',
      i.faseRotulo,
      i.encerradoEm ? formatarDataIsoBr(i.encerradoEm) : '',
    ]);
  } else {
    cabecalho = ['Cliente', 'CPF', 'Número', 'Tipo de ação', 'Fase', 'Próximo prazo', 'Origem'];
    linhas = itens.map((i) => [
      i.clienteNome,
      formatarCpfBr(i.clienteCpf),
      i.numero ?? 'A ajuizar',
      i.tipoAcaoRotulo,
      `${i.faseRotulo} (${formatarHaDias(diasDesde(i.faseDesde, hojeIso))})`,
      i.proximoPrazo
        ? `${formatarDataIsoBr(i.proximoPrazo.data)} · ${TIPOS_PRAZO[i.proximoPrazo.tipo]}`
        : '—',
      ORIGENS_JUDICIAL[i.origem].rotulo,
    ]);
  }

  const conteudo = [cabecalho, ...linhas]
    .map((linha) => linha.map(escaparCsv).join(';'))
    .join('\r\n');
  return `\uFEFF${conteudo}`;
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

/** feriado na tela (DD/MM todo ano, DD/MM/AAAA uma vez) ↔ no servidor (MM-DD, AAAA-MM-DD) */
export function feriadoParaTela(data: string): string {
  const m = data.match(/^(?:(\d{4})-)?(\d{2})-(\d{2})$/);
  if (!m) return data;
  return m[1] ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}/${m[2]}`;
}

export function feriadoDaTela(texto: string): string {
  const d = texto.replace(/\D/g, '');
  if (d.length === 4) return `${d.slice(2, 4)}-${d.slice(0, 2)}`;
  if (d.length === 8) return `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}`;
  return texto.trim();
}

/** máscara DD/MM ou DD/MM/AAAA enquanto digita */
export function mascararFeriado(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}
