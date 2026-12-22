import { tituloAcaoHistorico } from '../../clientes/servicos/codigosClientes';
import type { TomSemantico } from '../../../../design-system';
import { mascararCpf } from '../../../../design-system/utilitarios/mascaras';
import { SITUACOES_DEFESO } from '../../../verticais/defeso/servicos/codigosDefeso';
import { SITUACOES_PREV } from '../../../verticais/previdenciario/servicos/servicoPrevidenciarioApi';
import type {
  ConfiguracaoRecursoModulo,
  CriterioQuebraConfig,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  FiltrosListaRecursos,
  FormaTratamento,
  GrupoNotificacaoRecurso,
  ItemListaRecurso,
  ModuloRecurso,
  NotificacaoCasoEntrada,
  NotificacaoConfig,
  NotificacaoListaResumo,
  SituacaoNotificacao,
  SituacaoRecurso,
  TipoOrigemRecurso,
} from '../tipos';

export const ID_ABA_RECURSO = 'recurso';
export const ROTULO_ABA_RECURSO = 'Recursos e acertos';
export const LIMITE_OBSERVACAO_RECURSO = 3000;
export const LIMITE_ROTULO_NOTIFICACAO = 120;
export const DIAS_ALERTA_RECURSO = 30;
export const VERTICAIS_RECURSO: ModuloRecurso[] = ['defeso', 'previdenciario'];

export const ORDEM_SITUACOES_RECURSO: SituacaoRecurso[] = [
  'andamento',
  'deferido',
  'encerrado',
  'quebra',
];

export const ROTULO_ABA_SITUACAO_RECURSO: Record<SituacaoRecurso, string> = {
  andamento: 'Em andamento',
  deferido: 'Deferidos',
  encerrado: 'Encerrados',
  quebra: 'Quebra de contrato',
};

export const SITUACAO_RECURSO_META: Record<
  SituacaoRecurso,
  { rotulo: string; tom: TomSemantico }
> = {
  andamento: { rotulo: 'Em andamento', tom: 'alerta' },
  deferido: { rotulo: 'Deferido', tom: 'sucesso' },
  encerrado: { rotulo: 'Encerrado', tom: 'neutro' },
  quebra: { rotulo: 'Quebra de contrato', tom: 'perigo' },
};

export const GRUPO_NOTIFICACAO_META: Record<
  GrupoNotificacaoRecurso,
  { rotulo: string; tom: TomSemantico }
> = {
  cliente: { rotulo: 'Pendência do cliente', tom: 'alerta' },
  sistema: { rotulo: 'Pendência do sistema', tom: 'info' },
};

export const ORDEM_FORMAS_TRATAMENTO: FormaTratamento[] = ['acerto', 'recurso'];

export const ROTULO_FORMA_TRATAMENTO: Record<FormaTratamento, string> = {
  acerto: 'Acerto',
  recurso: 'Recurso',
};

export const ORDEM_SITUACOES_NOTIFICACAO: SituacaoNotificacao[] = [
  'pendente',
  'em_analise',
  'liberada',
  'indeferida',
];

export const SITUACAO_NOTIFICACAO_META: Record<
  SituacaoNotificacao,
  { rotulo: string; tom: TomSemantico }
> = {
  pendente: { rotulo: 'Pendente', tom: 'neutro' },
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  liberada: { rotulo: 'Liberada', tom: 'sucesso' },
  indeferida: { rotulo: 'Indeferida', tom: 'perigo' },
};

export const ORDEM_DESTINOS_ENCAMINHAMENTO: DestinoEncaminhamentoRecurso[] = [
  'judicial',
  'closer',
];

export const ROTULO_DESTINO_ENCAMINHAMENTO: Record<DestinoEncaminhamentoRecurso, string> = {
  judicial: 'Judicial',
  closer: 'Closer',
};

export const ROTULO_VERTICAL_RECURSO: Record<ModuloRecurso, string> = {
  defeso: 'Defeso',
  previdenciario: 'Previdenciário',
};

export function ehModuloRecurso(valor: unknown): valor is ModuloRecurso {
  return valor === 'defeso' || valor === 'previdenciario';
}

export function ehSituacaoRecurso(valor: unknown): valor is SituacaoRecurso {
  return (
    valor === 'andamento' ||
    valor === 'deferido' ||
    valor === 'encerrado' ||
    valor === 'quebra'
  );
}

export function ehGrupoNotificacaoRecurso(valor: unknown): valor is GrupoNotificacaoRecurso {
  return valor === 'cliente' || valor === 'sistema';
}

export function ehFormaTratamento(valor: unknown): valor is FormaTratamento {
  return valor === 'acerto' || valor === 'recurso';
}

export function ehSituacaoNotificacao(valor: unknown): valor is SituacaoNotificacao {
  return (
    valor === 'pendente' ||
    valor === 'em_analise' ||
    valor === 'liberada' ||
    valor === 'indeferida'
  );
}

export function ehTipoOrigemRecurso(valor: unknown): valor is TipoOrigemRecurso {
  return valor === 'requerimento' || valor === 'closer';
}

export function ehDestinoEncaminhamento(valor: unknown): valor is DestinoEncaminhamentoRecurso {
  return valor === 'judicial' || valor === 'closer';
}

/** Verticais com suporte a Recursos e acertos ativos para o escritório. */
export function resolverVerticaisRecursosAtivos(modulosAtivos: string[]): ModuloRecurso[] {
  const ativos = VERTICAIS_RECURSO.filter((v) => modulosAtivos.includes(v));
  return ativos.length > 0 ? ativos : ['defeso'];
}

export function rotuloDiasAberto(dias: number): string {
  const inteiro = Math.max(0, Math.floor(dias));
  return inteiro === 1 ? '1 dia' : `${inteiro} dias`;
}

export function caminhoOrigemRecurso(
  modulo: ModuloRecurso,
  origem: { tipo: TipoOrigemRecurso; servicoId: string; titulo: string },
): string | null {
  if (origem.tipo !== 'requerimento' || !origem.servicoId) return null;
  if (modulo === 'previdenciario') {
    return `/previdenciario/${encodeURIComponent(origem.servicoId)}`;
  }
  const mCiclo = /(\d{4}(?:[-/]\d{4})?)/.exec(origem.titulo);
  const ciclo = mCiclo ? mCiclo[1].replace('/', '-') : 'ciclo';
  return `/defeso/${encodeURIComponent(ciclo)}/${encodeURIComponent(origem.servicoId)}`;
}

export function metaSituacaoOrigemRecurso(
  modulo: ModuloRecurso,
  situacao: string,
): { rotulo: string; tom: TomSemantico } | null {
  if (!situacao) return null;
  if (modulo === 'defeso' && situacao in SITUACOES_DEFESO) {
    return SITUACOES_DEFESO[situacao as keyof typeof SITUACOES_DEFESO];
  }
  if (modulo === 'previdenciario' && situacao in SITUACOES_PREV) {
    return SITUACOES_PREV[situacao as keyof typeof SITUACOES_PREV];
  }
  return { rotulo: situacao, tom: 'neutro' };
}

/** Separa as primeiras notificações exibidas na tabela e o restante para o selo +n. */
export function particionarNotificacoesVisiveis(
  notificacoes: NotificacaoListaResumo[],
  limite = 2,
): { visiveis: NotificacaoListaResumo[]; restantes: NotificacaoListaResumo[] } {
  return {
    visiveis: notificacoes.slice(0, limite),
    restantes: notificacoes.slice(limite),
  };
}

/** Mostra notificações ativas e inclui inativas apenas se já estiverem no caso. */
export function filtrarNotificacoesExibicao(
  notificacoesConfig: NotificacaoConfig[],
  idsNoCaso: string[],
): NotificacaoConfig[] {
  const presentes = new Set(idsNoCaso);
  return notificacoesConfig.filter((n) => n.ativo || presentes.has(n.id));
}

/** Mostra critérios ativos e inclui inativos apenas se já estiverem marcados na quebra. */
export function filtrarCriteriosExibicao(
  criteriosConfig: CriterioQuebraConfig[],
  selecionados: string[],
): CriterioQuebraConfig[] {
  const marcados = new Set(selecionados);
  return criteriosConfig.filter((c) => c.ativo || marcados.has(c.id));
}

export function parametrosListaRecursos(filtros: FiltrosListaRecursos): URLSearchParams {
  const p = new URLSearchParams({
    modulo: filtros.modulo,
    situacao: filtros.situacao,
  });
  if (filtros.busca?.trim()) p.set('busca', filtros.busca.trim());
  if (filtros.grupo) p.set('grupo', filtros.grupo);
  if (filtros.notificacao) p.set('notificacao', filtros.notificacao);
  if (filtros.forma) p.set('forma', filtros.forma);
  if (filtros.regiaoId) p.set('regiao_id', filtros.regiaoId);
  if (filtros.modulo === 'defeso' && filtros.ciclo) p.set('ciclo', filtros.ciclo);
  p.set('pagina', String(filtros.pagina && filtros.pagina > 0 ? filtros.pagina : 1));
  p.set('por_pagina', String(filtros.porPagina && filtros.porPagina > 0 ? filtros.porPagina : 50));
  return p;
}

export function validarNotificacoesCaso(
  notificacoes: NotificacaoCasoEntrada[],
): Record<string, string> {
  const erros: Record<string, string> = {};
  notificacoes.forEach((n, i) => {
    if (!n.notificacao) {
      erros[`notificacoes.${i}.notificacao`] = 'Selecione a notificação';
    }
    if (!ehFormaTratamento(n.forma)) {
      erros[`notificacoes.${i}.forma`] = 'Selecione a forma';
    }
    if (!ehSituacaoNotificacao(n.situacao)) {
      erros[`notificacoes.${i}.situacao`] = 'Selecione a situação';
    }
    if (n.observacao.trim().length > LIMITE_OBSERVACAO_RECURSO) {
      erros[`notificacoes.${i}.observacao`] = `Máximo de ${LIMITE_OBSERVACAO_RECURSO} caracteres`;
    }
  });
  return erros;
}

export function validarDeferimentoRecurso(deferidoEm: string): Record<string, string> {
  if (!deferidoEm.trim()) {
    return { deferido_em: 'Informe a data' };
  }
  return {};
}

export function validarEncerramentoRecurso(dados: {
  destino: string;
  observacao: string;
}): Record<string, string> {
  const erros: Record<string, string> = {};
  if (dados.destino && !ehDestinoEncaminhamento(dados.destino)) {
    erros.destino = 'Destino inválido';
  }
  const obs = dados.observacao.trim();
  if (!obs) {
    erros.observacao = 'Informe a observação';
  } else if (obs.length > LIMITE_OBSERVACAO_RECURSO) {
    erros.observacao = `Máximo de ${LIMITE_OBSERVACAO_RECURSO} caracteres`;
  }
  return erros;
}

export function validarQuebraRecurso(dados: {
  criterios: string[];
  observacao: string;
}): Record<string, string> {
  const erros: Record<string, string> = {};
  if (dados.criterios.length === 0) {
    erros.criterios = 'Selecione ao menos um critério';
  }
  const obs = dados.observacao.trim();
  if (!obs) {
    erros.observacao = 'Informe a observação';
  } else if (obs.length > LIMITE_OBSERVACAO_RECURSO) {
    erros.observacao = `Máximo de ${LIMITE_OBSERVACAO_RECURSO} caracteres`;
  }
  return erros;
}

export function validarEncaminhamentoRecurso(destino: string): Record<string, string> {
  if (!ehDestinoEncaminhamento(destino)) {
    return { destino: 'Selecione o destino' };
  }
  return {};
}

export function validarConfiguracaoRecurso(
  config: ConfiguracaoRecursoModulo,
): Record<string, string> {
  const erros: Record<string, string> = {};
  const rotulosNotificacoes = new Set<string>();
  config.notificacoes.forEach((n, i) => {
    if (!ehGrupoNotificacaoRecurso(n.grupo)) {
      erros[`notificacoes.${i}.grupo`] = 'Selecione o grupo';
    }
    const r = n.rotulo.trim();
    if (!r) {
      erros[`notificacoes.${i}.rotulo`] = 'Informe o rótulo';
      return;
    }
    if (r.length > LIMITE_ROTULO_NOTIFICACAO) {
      erros[`notificacoes.${i}.rotulo`] = `Máximo de ${LIMITE_ROTULO_NOTIFICACAO} caracteres`;
      return;
    }
    const chave = `${n.grupo}:${r.toLocaleLowerCase('pt-BR')}`;
    if (rotulosNotificacoes.has(chave)) {
      erros[`notificacoes.${i}.rotulo`] = 'Notificação duplicada';
    } else {
      rotulosNotificacoes.add(chave);
    }
  });

  const rotulosCriterios = new Set<string>();
  config.criterios.forEach((c, i) => {
    const r = c.rotulo.trim();
    if (!r) {
      erros[`criterios.${i}.rotulo`] = 'Informe o rótulo';
      return;
    }
    const chave = r.toLocaleLowerCase('pt-BR');
    if (rotulosCriterios.has(chave)) {
      erros[`criterios.${i}.rotulo`] = 'Critério duplicado';
    } else {
      rotulosCriterios.add(chave);
    }
  });

  return erros;
}

/** Monta corpo de PUT /configuracao/recursos/:modulo sem enviar em_uso nem id de itens novos. */
export function montarPayloadConfiguracaoRecurso(config: ConfiguracaoRecursoModulo): {
  notificacoes: Array<{ id?: string; grupo: GrupoNotificacaoRecurso; rotulo: string; ativo: boolean }>;
  criterios: Array<{ id?: string; rotulo: string; ativo: boolean }>;
} {
  return {
    notificacoes: config.notificacoes.map((n) => ({
      ...(n.id && !n.id.startsWith('novo_') ? { id: n.id } : {}),
      grupo: n.grupo,
      rotulo: n.rotulo.trim(),
      ativo: n.ativo,
    })),
    criterios: config.criterios.map((c) => ({
      ...(c.id && !c.id.startsWith('novo_') ? { id: c.id } : {}),
      rotulo: c.rotulo.trim(),
      ativo: c.ativo,
    })),
  };
}

const TITULO_EVENTO_RECURSO: Record<
  string,
  { titulo: string; tom: TomSemantico; icone: string }
> = {
  abrir: { titulo: 'Caso aberto', tom: 'info', icone: 'file-plus' },
  editar_notificacoes: { titulo: 'Notificações', tom: 'neutro', icone: 'pencil' },
  deferir: { titulo: 'Deferido', tom: 'sucesso', icone: 'check-circle-2' },
  encerrar: { titulo: 'Encerrado', tom: 'neutro', icone: 'archive' },
  registrar_quebra: { titulo: 'Quebra registrada', tom: 'perigo', icone: 'alert-triangle' },
  editar_quebra: { titulo: 'Quebra corrigida', tom: 'perigo', icone: 'pencil' },
  desfazer_quebra: { titulo: 'Quebra desfeita', tom: 'alerta', icone: 'undo-2' },
  encaminhar: { titulo: 'Encaminhado', tom: 'info', icone: 'send' },
  cancelar_encaminhamento: { titulo: 'Encaminhamento cancelado', tom: 'alerta', icone: 'x-circle' },
  reabrir: { titulo: 'Reaberto', tom: 'alerta', icone: 'rotate-ccw' },
};

export function descreverEventoRecurso(
  ev: EventoRecurso,
  config?: ConfiguracaoRecursoModulo,
): { titulo: string; descricao?: string; tom: TomSemantico; icone: string } {
  const meta = TITULO_EVENTO_RECURSO[ev.acao] ?? {
    titulo: tituloAcaoHistorico(ev.acao),
    tom: 'neutro' as TomSemantico,
    icone: 'clock',
  };
  const linhas: string[] = [];
  const dados = ev.dados ?? {};

  if (ev.acao === 'editar_notificacoes') {
    for (const [nome, valor] of Object.entries(dados)) {
      if (valor && typeof valor === 'object' && ('de' in valor || 'para' in valor)) {
        const diff = valor as { de?: unknown; para?: unknown };
        const de = diff.de !== null && diff.de !== undefined && String(diff.de).trim() ? String(diff.de) : '—';
        const para = diff.para !== null && diff.para !== undefined && String(diff.para).trim() ? String(diff.para) : '—';
        linhas.push(`${nome}: ${de} → ${para}`);
      } else if (valor !== null && valor !== undefined && String(valor).trim()) {
        linhas.push(`${nome}: ${String(valor)}`);
      }
    }
  } else {
    if (ehDestinoEncaminhamento(dados.destino)) {
      linhas.push(`Destino: ${ROTULO_DESTINO_ENCAMINHAMENTO[dados.destino]}`);
    }
    if (Array.isArray(dados.criterios) && config) {
      const mapa = new Map(config.criterios.map((c) => [c.id, c.rotulo]));
      const nomes = dados.criterios
        .map((id) => mapa.get(String(id)) ?? String(id))
        .filter(Boolean);
      if (nomes.length > 0) linhas.push(`Critérios: ${nomes.join(', ')}`);
    }
    if (typeof dados.origem === 'string' && dados.origem.trim()) {
      linhas.push(`Origem: ${dados.origem}`);
    }
  }

  return {
    titulo: meta.titulo,
    descricao: linhas.length > 0 ? linhas.join('\n') : undefined,
    tom: meta.tom,
    icone: meta.icone,
  };
}

export function formatarNotificacoesExportacao(notificacoes: NotificacaoListaResumo[]): string {
  return notificacoes
    .map(
      (n) =>
        `${n.rotulo} · ${ROTULO_FORMA_TRATAMENTO[n.forma]} · ${SITUACAO_NOTIFICACAO_META[n.situacao].rotulo}`,
    )
    .join('; ');
}

function escaparCelulaCsv(valor: string): string {
  const limpo = valor.replace(/\r?\n/g, ' ').trim();
  return /[;"]/.test(limpo) ? `"${limpo.replace(/"/g, '""')}"` : limpo;
}

/** Gera CSV UTF-8 BOM com separador ";" para abrir corretamente no Excel PT-BR. */
export function gerarCsvExcelRecursos(
  itens: ItemListaRecurso[],
  incluirEncaminhado: boolean,
): string {
  const cabecalho = [
    'Cliente',
    'CPF',
    'Região',
    'Localidade',
    'Origem',
    'Notificações',
    'Aberto há',
    ...(incluirEncaminhado ? ['Encaminhado'] : []),
  ];

  const linhas = itens.map((item) => {
    const encaminhado = item.encaminhamento
      ? `${ROTULO_DESTINO_ENCAMINHAMENTO[item.encaminhamento.destino]} · ${item.encaminhamento.recebido ? 'Recebido' : 'Aguardando'}`
      : '';
    const base = [
      item.nome,
      mascararCpf(item.cpf),
      item.regiao?.nome ?? '',
      item.localidade,
      item.origem.titulo,
      formatarNotificacoesExportacao(item.notificacoes),
      rotuloDiasAberto(item.dias),
      ...(incluirEncaminhado ? [encaminhado] : []),
    ];
    return base.map(escaparCelulaCsv).join(';');
  });

  return `\uFEFF${cabecalho.map(escaparCelulaCsv).join(';')}\r\n${linhas.join('\r\n')}`;
}
