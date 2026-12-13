import type { TomSemantico } from '../../../../design-system';
import { mascararCpf } from '../../../../design-system/utilitarios/mascaras';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import type {
  ConfiguracaoRecursoModulo,
  CriterioQuebraConfig,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  FiltrosListaRecursos,
  GrupoMotivoRecurso,
  ItemListaRecurso,
  ModuloRecurso,
  MotivoRecursoConfig,
  MotivoRecursoResumo,
  SituacaoRecurso,
} from '../tipos';

export const ID_ABA_RECURSO = 'recurso';
export const ROTULO_ABA_RECURSO = 'Recurso';
export const LIMITE_OBSERVACAO_RECURSO = 3000;
export const DIAS_ALERTA_RECURSO = 30;
export const VERTICAIS_RECURSO: ModuloRecurso[] = ['defeso', 'previdenciario'];

export const ORDEM_SITUACOES_RECURSO: SituacaoRecurso[] = ['andamento', 'finalizado', 'quebra'];

export const ROTULO_ABA_SITUACAO_RECURSO: Record<SituacaoRecurso, string> = {
  andamento: 'Em andamento',
  finalizado: 'Finalizados',
  quebra: 'Quebra de contrato',
};

export const SITUACAO_RECURSO_META: Record<SituacaoRecurso, { rotulo: string; tom: TomSemantico }> = {
  andamento: { rotulo: 'Em andamento', tom: 'alerta' },
  finalizado: { rotulo: 'Finalizado', tom: 'sucesso' },
  quebra: { rotulo: 'Quebra de contrato', tom: 'perigo' },
};

export const GRUPO_MOTIVO_META: Record<GrupoMotivoRecurso, { rotulo: string; tom: TomSemantico }> = {
  cliente: { rotulo: 'Pendência do cliente', tom: 'alerta' },
  sistema: { rotulo: 'Pendência do sistema', tom: 'info' },
};

export const ORDEM_DESTINOS_ENCAMINHAMENTO: DestinoEncaminhamentoRecurso[] = [
  'closer',
  'judicial',
  'financeiro',
];

export const ROTULO_DESTINO_ENCAMINHAMENTO: Record<DestinoEncaminhamentoRecurso, string> = {
  closer: 'Closer',
  judicial: 'Judicial',
  financeiro: 'Financeiro e Cobrança',
};

export const ROTULO_VERTICAL_RECURSO: Record<ModuloRecurso, string> = {
  defeso: 'Defeso',
  previdenciario: 'Previdenciário',
};

export function ehModuloRecurso(valor: unknown): valor is ModuloRecurso {
  return valor === 'defeso' || valor === 'previdenciario';
}

export function ehSituacaoRecurso(valor: unknown): valor is SituacaoRecurso {
  return valor === 'andamento' || valor === 'finalizado' || valor === 'quebra';
}

export function ehGrupoMotivoRecurso(valor: unknown): valor is GrupoMotivoRecurso {
  return valor === 'cliente' || valor === 'sistema';
}

export function ehDestinoEncaminhamento(valor: unknown): valor is DestinoEncaminhamentoRecurso {
  return valor === 'closer' || valor === 'judicial' || valor === 'financeiro';
}

/** Verticais com suporte a Recurso que estão ativos para o escritório. */
export function resolverVerticaisRecursosAtivos(modulosAtivos: string[]): ModuloRecurso[] {
  const ativos = VERTICAIS_RECURSO.filter((v) => modulosAtivos.includes(v));
  return ativos.length > 0 ? ativos : ['defeso'];
}

export function rotuloDiasAberto(dias: number): string {
  const inteiro = Math.max(0, Math.floor(dias));
  return inteiro === 1 ? '1 dia' : `${inteiro} dias`;
}

/** Ordena do mais antigo para o mais novo (aberto_em ascendente). */
export function ordenarRecursosMaisAntigo<T extends { abertoEm: string; id: string }>(itens: T[]): T[] {
  return [...itens].sort((a, b) => {
    const da = Date.parse(a.abertoEm);
    const db = Date.parse(b.abertoEm);
    if (!Number.isNaN(da) && !Number.isNaN(db) && da !== db) return da - db;
    if (a.abertoEm !== b.abertoEm) return a.abertoEm.localeCompare(b.abertoEm);
    return a.id.localeCompare(b.id);
  });
}

/** Separa os primeiros motivos exibidos na tabela e o restante para o selo +n. */
export function particionarMotivosVisiveis(
  motivos: MotivoRecursoResumo[],
  limite = 2,
): { visiveis: MotivoRecursoResumo[]; restantes: MotivoRecursoResumo[] } {
  return {
    visiveis: motivos.slice(0, limite),
    restantes: motivos.slice(limite),
  };
}

/** Mostra motivos ativos e inclui inativos apenas se já estiverem marcados no recurso. */
export function filtrarMotivosExibicao(
  motivosConfig: MotivoRecursoConfig[],
  selecionados: string[],
): Record<GrupoMotivoRecurso, MotivoRecursoConfig[]> {
  const marcados = new Set(selecionados);
  const visiveis = motivosConfig.filter((m) => m.ativo || marcados.has(m.id));
  return {
    cliente: visiveis.filter((m) => m.grupo === 'cliente'),
    sistema: visiveis.filter((m) => m.grupo === 'sistema'),
  };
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
  if (filtros.motivo) p.set('motivo', filtros.motivo);
  if (filtros.regiao) p.set('regiao', filtros.regiao);
  if (filtros.modulo === 'defeso' && filtros.ciclo) p.set('ciclo', filtros.ciclo);
  p.set('pagina', String(filtros.pagina && filtros.pagina > 0 ? filtros.pagina : 1));
  return p;
}

export function validarPendenciasRecurso(dados: { observacao: string }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (dados.observacao.trim().length > LIMITE_OBSERVACAO_RECURSO) {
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
    erros['quebra.observacao'] = 'Informe a observação';
  } else if (obs.length > LIMITE_OBSERVACAO_RECURSO) {
    erros['quebra.observacao'] = `Máximo de ${LIMITE_OBSERVACAO_RECURSO} caracteres`;
  }
  return erros;
}

export function validarEncaminhamentoRecurso(destino: string): Record<string, string> {
  if (!ehDestinoEncaminhamento(destino)) {
    return { destino: 'Selecione o destino' };
  }
  return {};
}

export function validarConfiguracaoRecurso(config: ConfiguracaoRecursoModulo): Record<string, string> {
  const erros: Record<string, string> = {};
  const rotulosMotivos = new Set<string>();
  config.motivos.forEach((m, i) => {
    const r = m.rotulo.trim();
    if (!r) {
      erros[`motivos.${i}.rotulo`] = 'Informe o rótulo';
      return;
    }
    const chave = `${m.grupo}:${r.toLocaleLowerCase('pt-BR')}`;
    if (rotulosMotivos.has(chave)) {
      erros[`motivos.${i}.rotulo`] = 'Motivo duplicado';
    } else {
      rotulosMotivos.add(chave);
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

/** Monta corpo de PUT /configuracao/recursos/:modulo sem enviar em_uso. */
export function montarPayloadConfiguracaoRecurso(config: ConfiguracaoRecursoModulo): {
  motivos: Array<{ id?: string; grupo: GrupoMotivoRecurso; rotulo: string; ativo: boolean }>;
  criterios: Array<{ id?: string; rotulo: string; ativo: boolean }>;
} {
  return {
    motivos: config.motivos.map((m) => ({
      ...(m.id && !m.id.startsWith('novo_') ? { id: m.id } : {}),
      grupo: m.grupo,
      rotulo: m.rotulo.trim(),
      ativo: m.ativo,
    })),
    criterios: config.criterios.map((c) => ({
      ...(c.id && !c.id.startsWith('novo_') ? { id: c.id } : {}),
      rotulo: c.rotulo.trim(),
      ativo: c.ativo,
    })),
  };
}

const TITULO_EVENTO_RECURSO: Record<string, { titulo: string; tom: TomSemantico; icone: string }> = {
  abrir: { titulo: 'Recurso aberto', tom: 'info', icone: 'file-plus' },
  editar_pendencias: { titulo: 'Pendências atualizadas', tom: 'neutro', icone: 'pencil' },
  finalizar: { titulo: 'Recurso finalizado', tom: 'sucesso', icone: 'check-circle-2' },
  reabrir: { titulo: 'Recurso reaberto', tom: 'alerta', icone: 'rotate-ccw' },
  registrar_quebra: { titulo: 'Quebra de contrato registrada', tom: 'perigo', icone: 'alert-triangle' },
  editar_quebra: { titulo: 'Quebra de contrato atualizada', tom: 'perigo', icone: 'pencil' },
  desfazer_quebra: { titulo: 'Quebra de contrato desfeita', tom: 'alerta', icone: 'undo-2' },
  encaminhar: { titulo: 'Encaminhado', tom: 'info', icone: 'send' },
  cancelar_encaminhamento: { titulo: 'Encaminhamento cancelado', tom: 'alerta', icone: 'x-circle' },
  confirmar_recebimento: { titulo: 'Recebimento confirmado', tom: 'sucesso', icone: 'check' },
};

export function descreverEventoRecurso(
  ev: EventoRecurso,
  config?: ConfiguracaoRecursoModulo,
): { titulo: string; descricao?: string; tom: TomSemantico; icone: string } {
  const meta = TITULO_EVENTO_RECURSO[ev.acao] ?? {
    titulo: ev.acao,
    tom: 'neutro' as TomSemantico,
    icone: 'clock',
  };
  const linhas: string[] = [];
  const dados = ev.dados ?? {};

  if (ehDestinoEncaminhamento(dados.destino)) {
    linhas.push(`Destino: ${ROTULO_DESTINO_ENCAMINHAMENTO[dados.destino]}`);
  }
  if (Array.isArray(dados.motivos) && config) {
    const mapa = new Map(config.motivos.map((m) => [m.id, m.rotulo]));
    const nomes = dados.motivos
      .map((id) => mapa.get(String(id)) ?? String(id))
      .filter(Boolean);
    linhas.push(nomes.length > 0 ? `Motivos: ${nomes.join(', ')}` : 'Motivos: nenhum');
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

  return {
    titulo: meta.titulo,
    descricao: linhas.length > 0 ? linhas.join('\n') : undefined,
    tom: meta.tom,
    icone: meta.icone,
  };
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
    'Motivos',
    'Aberto em',
    'Aberto há',
    ...(incluirEncaminhado ? ['Encaminhado', 'Recebimento'] : []),
  ];

  const linhas = itens.map((item) => {
    const base = [
      item.nome,
      mascararCpf(item.cpf),
      item.regiao?.nome ?? '',
      item.localidade,
      item.origem.titulo,
      item.motivos.map((m) => m.rotulo).join(', '),
      formatarDataIsoBr(item.abertoEm),
      rotuloDiasAberto(item.dias),
    ];
    if (incluirEncaminhado) {
      base.push(
        item.encaminhado ? ROTULO_DESTINO_ENCAMINHAMENTO[item.encaminhado.destino] : '',
        item.encaminhado ? (item.encaminhado.recebido ? 'Recebido' : 'Aguardando') : '',
      );
    }
    return base.map(escaparCelulaCsv).join(';');
  });

  return `\uFEFF${cabecalho.map(escaparCelulaCsv).join(';')}\r\n${linhas.join('\r\n')}`;
}
