import type { TomSemantico } from '../../../../design-system';
import type {
  EscolaridadeCliente,
  EstadoCivilCliente,
  EventoHistoricoCliente,
  NivelGov,
  CanalCliente,
  OrigemCliente,
  SexoCliente,
  SituacaoCadastroApp,
  SituacaoExpressResposta,
  SituacaoGov,
  TipoPendenciaCliente,
} from '../tipos';
import {
  formatarCep,
  formatarCpf,
  formatarTelefone,
} from './regrasClientes';

export const OPCOES_SEXO: ReadonlyArray<{ valor: SexoCliente; rotulo: string }> =
  [
    { valor: 'feminino', rotulo: 'Feminino' },
    { valor: 'masculino', rotulo: 'Masculino' },
  ];

export const ROTULO_SEXO: Record<SexoCliente, string> = {
  feminino: 'Feminino',
  masculino: 'Masculino',
};

export const OPCOES_ESTADO_CIVIL: ReadonlyArray<{
  valor: EstadoCivilCliente;
  rotulo: string;
}> = [
  { valor: 'solteiro', rotulo: 'Solteiro(a)' },
  { valor: 'casado', rotulo: 'Casado(a)' },
  { valor: 'uniao_estavel', rotulo: 'União estável' },
  { valor: 'divorciado', rotulo: 'Divorciado(a)' },
  { valor: 'viuvo', rotulo: 'Viúvo(a)' },
];

export const ROTULO_ESTADO_CIVIL: Record<EstadoCivilCliente, string> = {
  solteiro: 'Solteiro(a)',
  casado: 'Casado(a)',
  uniao_estavel: 'União estável',
  divorciado: 'Divorciado(a)',
  viuvo: 'Viúvo(a)',
};

export const OPCOES_ESCOLARIDADE: ReadonlyArray<{
  valor: EscolaridadeCliente;
  rotulo: string;
}> = [
  { valor: 'nao_alfabetizado', rotulo: 'Não alfabetizado' },
  {
    valor: 'fund1_incompleto',
    rotulo: 'Fundamental I incompleto (1º ao 5º ano)',
  },
  { valor: 'fund1_completo', rotulo: 'Fundamental I completo' },
  {
    valor: 'fund2_incompleto',
    rotulo: 'Fundamental II incompleto (6º ao 9º ano)',
  },
  { valor: 'fund2_completo', rotulo: 'Fundamental II completo' },
  { valor: 'medio_incompleto', rotulo: 'Médio incompleto' },
  { valor: 'medio_completo', rotulo: 'Médio completo' },
  { valor: 'superior_incompleto', rotulo: 'Superior incompleto' },
  { valor: 'superior_completo', rotulo: 'Superior completo' },
  { valor: 'outros', rotulo: 'Outros' },
];

export const ROTULO_ESCOLARIDADE: Record<EscolaridadeCliente, string> = {
  nao_alfabetizado: 'Não alfabetizado',
  fund1_incompleto: 'Fundamental I incompleto (1º ao 5º ano)',
  fund1_completo: 'Fundamental I completo',
  fund2_incompleto: 'Fundamental II incompleto (6º ao 9º ano)',
  fund2_completo: 'Fundamental II completo',
  medio_incompleto: 'Médio incompleto',
  medio_completo: 'Médio completo',
  superior_incompleto: 'Superior incompleto',
  superior_completo: 'Superior completo',
  outros: 'Outros',
};

export const ESTILO_ORIGEM: Record<OrigemCliente, { rotulo: string; tom: TomSemantico }> = {
  organico_base: { rotulo: 'Orgânico · Base', tom: 'neutro' },
  organico_prospectador: { rotulo: 'Orgânico · Prospectador', tom: 'info' },
  digital_closer: { rotulo: 'Digital · Closer', tom: 'info' },
};

export const OPCOES_ORIGEM: ReadonlyArray<{ valor: OrigemCliente; rotulo: string }> = (
  Object.keys(ESTILO_ORIGEM) as OrigemCliente[]
).map((valor) => ({ valor, rotulo: ESTILO_ORIGEM[valor].rotulo }));

export const ROTULO_CANAL: Record<CanalCliente, string> = {
  app: 'Aplicativo',
  express: 'Express',
  sistema: 'Sistema',
};

export function normalizarOrigem(valor?: string | null): OrigemCliente {
  return valor && valor in ESTILO_ORIGEM ? (valor as OrigemCliente) : 'organico_base';
}

export function normalizarCanal(valor?: string | null): CanalCliente {
  return valor && valor in ROTULO_CANAL ? (valor as CanalCliente) : 'sistema';
}

export const OPCOES_NIVEL_GOV: ReadonlyArray<{
  valor: NivelGov;
  rotulo: string;
}> = [
  { valor: 'ouro', rotulo: 'Ouro' },
  { valor: 'prata', rotulo: 'Prata' },
  { valor: 'bronze', rotulo: 'Bronze' },
  { valor: 'nao_identificado', rotulo: 'Não identificado' },
];

export const ESTILO_NIVEL_GOV: Record<
  NivelGov,
  { rotulo: string; tom: TomSemantico }
> = {
  ouro: { rotulo: 'Ouro', tom: 'sucesso' },
  prata: { rotulo: 'Prata', tom: 'info' },
  bronze: { rotulo: 'Bronze', tom: 'perigo' },
  nao_identificado: { rotulo: 'Não identificado', tom: 'neutro' },
};

export const OPCOES_SITUACAO_GOV: ReadonlyArray<{
  valor: SituacaoGov;
  rotulo: string;
}> = [
  { valor: 'aguardando', rotulo: 'Aguardando validação' },
  { valor: 'aprovado', rotulo: 'Aprovada' },
  { valor: 'senha_incorreta', rotulo: 'Senha incorreta' },
  { valor: '2fa_ativo', rotulo: 'Verificação em 2 etapas ativa' },
  { valor: 'conta_bronze', rotulo: 'Conta Bronze' },
];

export const ESTILO_SITUACAO_GOV: Record<
  SituacaoGov,
  { rotulo: string; tom: TomSemantico }
> = {
  aguardando: { rotulo: 'Aguardando validação', tom: 'alerta' },
  aprovado: { rotulo: 'Aprovada', tom: 'sucesso' },
  senha_incorreta: { rotulo: 'Senha incorreta', tom: 'perigo' },
  '2fa_ativo': { rotulo: 'Verificação em 2 etapas ativa', tom: 'alerta' },
  conta_bronze: { rotulo: 'Conta Bronze', tom: 'perigo' },
};

export const OPCOES_PENDENCIA: ReadonlyArray<{
  valor: TipoPendenciaCliente;
  rotulo: string;
}> = [
  { valor: 'gov_pendente', rotulo: 'Gov não aprovada' },
  { valor: 'gov_nivel_baixo', rotulo: 'Gov Bronze/não identificada' },
  { valor: 'saldo_devedor', rotulo: 'Saldo devedor' },
];

export const ESTILO_PENDENCIA: Record<
  TipoPendenciaCliente,
  { rotulo: string; tom: 'alerta' | 'perigo'; icone: string }
> = {
  gov_pendente: {
    rotulo: 'Gov não aprovada',
    tom: 'alerta',
    icone: 'key',
  },
  gov_nivel_baixo: {
    rotulo: 'Gov Bronze/não identificada',
    tom: 'perigo',
    icone: 'alert',
  },
  saldo_devedor: {
    rotulo: 'Saldo devedor',
    tom: 'alerta',
    icone: 'wallet',
  },
};

/** os selos de pendência de um cliente: a conta gov.br vira um selo só, com o motivo real (o nível ou a situação) */
export function selosPendencia(
  pendencias: TipoPendenciaCliente[],
  gov?: { nivel?: NivelGov; situacao?: SituacaoGov },
): { chave: string; rotulo: string; tom: 'alerta' | 'perigo'; icone: string }[] {
  const selos: { chave: string; rotulo: string; tom: 'alerta' | 'perigo'; icone: string }[] = [];
  if (pendencias.includes('gov_nivel_baixo')) {
    const nivel = gov?.nivel && gov.nivel !== 'ouro' && gov.nivel !== 'prata' ? ESTILO_NIVEL_GOV[gov.nivel].rotulo : 'Bronze';
    selos.push({ chave: 'gov', rotulo: `Gov.br ${nivel}`, tom: 'perigo', icone: ESTILO_PENDENCIA.gov_nivel_baixo.icone });
  } else if (pendencias.includes('gov_pendente')) {
    const situacao = gov?.situacao && gov.situacao !== 'aprovado' ? ESTILO_SITUACAO_GOV[gov.situacao].rotulo : 'não aprovada';
    selos.push({ chave: 'gov', rotulo: `Gov.br ${situacao}`, tom: 'alerta', icone: ESTILO_PENDENCIA.gov_pendente.icone });
  }
  for (const p of pendencias) {
    if (p === 'gov_nivel_baixo' || p === 'gov_pendente') continue;
    selos.push({ chave: p, ...ESTILO_PENDENCIA[p] });
  }
  return selos;
}

export const ESTILO_SITUACAO_EXPRESS: Record<
  SituacaoExpressResposta,
  { rotulo: string; tom: TomSemantico }
> = {
  reservado: { rotulo: 'Reservado', tom: 'info' },
  reserva_vencida: { rotulo: 'Reserva vencida', tom: 'neutro' },
  sem_reserva: { rotulo: 'Não reservado', tom: 'alerta' },
  concluido: { rotulo: 'Cadastrado', tom: 'sucesso' },
};

/** o setor do serviço pedido; o que chega sem serviço é do Defeso */
export function rotuloSetorPedido(modulo?: string | null): string {
  const setores: Record<string, string> = { defeso: 'Defeso', previdenciario: 'Previdenciário', judicial: 'Judicial', recursos: 'Recursos' };
  return setores[modulo ?? 'defeso'] ?? modulo ?? '';
}

/** a pasta no padrão "NOME - CPF" só repete o que o alto da tela já mostra */
export function pastaRepeteCliente(pasta: string, nome: string, cpf: string): boolean {
  const limpar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '');
  return limpar(pasta) === limpar(`${nome}${cpf}`);
}

export const ESTILO_SITUACAO_CADASTRO_APP: Record<
  SituacaoCadastroApp,
  { rotulo: string; tom: TomSemantico }
> = {
  em_analise: { rotulo: 'Em análise', tom: 'info' },
  devolvido: { rotulo: 'Devolvido', tom: 'alerta' },
  aprovado: { rotulo: 'Aprovado', tom: 'sucesso' },
  encerrado: { rotulo: 'Encerrado', tom: 'neutro' },
};

/**
 * a situação de uma resposta do Express na fila: em edição no APP (travada até o reenvio),
 * disponível (o cadastro chegou e pode ser validado) ou a da própria reserva / do cadastro
 */
export function situacaoNaFilaExpress(r: {
  situacao: SituacaoExpressResposta;
  emCadastroNoApp: boolean;
  cadastro?: { situacao: SituacaoCadastroApp } | null;
}): { rotulo: string; tom: TomSemantico } {
  if (r.situacao === 'concluido') return ESTILO_SITUACAO_EXPRESS.concluido;
  if (r.emCadastroNoApp) return { rotulo: 'Em edição', tom: 'alerta' };
  if (r.cadastro?.situacao === 'em_analise') return { rotulo: 'Disponível', tom: 'info' };
  if (r.cadastro) return ESTILO_SITUACAO_CADASTRO_APP[r.cadastro.situacao] ?? ESTILO_SITUACAO_EXPRESS[r.situacao];
  return ESTILO_SITUACAO_EXPRESS[r.situacao];
}

export const OPCOES_SITUACAO_EXPRESS: ReadonlyArray<{
  valor: SituacaoExpressResposta | 'todas';
  rotulo: string;
}> = [
  { valor: 'reservado', rotulo: 'Reservado' },
  { valor: 'reserva_vencida', rotulo: 'Reserva vencida' },
  { valor: 'sem_reserva', rotulo: 'Não reservado' },
  { valor: 'concluido', rotulo: 'Cadastrado' },
  { valor: 'todas', rotulo: 'Todas' },
];

export function diasRestantesReserva(
  reservaAte?: string | null,
  agora: Date = new Date(),
): number | null {
  if (!reservaAte) return null;
  const limpa = reservaAte.trim();
  if (!limpa) return null;

  let alvoMs: number;
  const somenteData = limpa.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (somenteData) {
    alvoMs = new Date(
      Number(somenteData[1]),
      Number(somenteData[2]) - 1,
      Number(somenteData[3]),
      23,
      59,
      59,
      999,
    ).getTime();
  } else {
    alvoMs = Date.parse(limpa);
  }

  if (!Number.isFinite(alvoMs)) return null;
  const diffMs = alvoMs - agora.getTime();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function reservaPrestesAVencer(
  reservaAte?: string | null,
  agora: Date = new Date(),
): boolean {
  const dias = diasRestantesReserva(reservaAte, agora);
  if (dias === null) return false;
  return dias <= 5;
}

export { UFS_BRASIL } from '../../../../design-system';

export function rotuloSexo(codigo?: string | null): string | undefined {
  if (!codigo) return undefined;
  return ROTULO_SEXO[codigo as SexoCliente] ?? codigo;
}

export function rotuloEstadoCivil(codigo?: string | null): string | undefined {
  if (!codigo) return undefined;
  return ROTULO_ESTADO_CIVIL[codigo as EstadoCivilCliente] ?? codigo;
}

export function rotuloEscolaridade(codigo?: string | null): string | undefined {
  if (!codigo) return undefined;
  return ROTULO_ESCOLARIDADE[codigo as EscolaridadeCliente] ?? codigo;
}

export function rotuloNivelGov(codigo?: string | null): string {
  if (!codigo) return 'Não identificado';
  return ESTILO_NIVEL_GOV[codigo as NivelGov]?.rotulo ?? codigo;
}

export function rotuloSituacaoGov(codigo?: string | null): string {
  if (!codigo) return 'Aguardando validação';
  return ESTILO_SITUACAO_GOV[codigo as SituacaoGov]?.rotulo ?? codigo;
}

export function formatarDataIsoBr(valor?: string | null): string {
  if (!valor) return '—';
  const limpa = valor.trim();
  const matchData = limpa.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matchData) {
    return `${matchData[3]}/${matchData[2]}/${matchData[1]}`;
  }
  const dt = new Date(limpa);
  if (Number.isNaN(dt.getTime())) return limpa;
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const ano = dt.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

export function formatarDataHoraBr(valor?: string | null): string {
  if (!valor) return '—';
  const limpa = valor.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpa)) {
    return formatarDataIsoBr(limpa);
  }
  const dt = new Date(limpa);
  if (Number.isNaN(dt.getTime())) return formatarDataIsoBr(limpa);
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const ano = dt.getFullYear();
  const hora = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${ano} ${hora}:${min}`;
}

export function formatarMoedaSimples(valor?: number | null): string {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function normalizarTextoBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const ROTULO_CAMPO_HISTORICO: Record<string, string> = {
  servico: 'Serviço',
  titulo: 'Título',
  parcelas: 'Parcelas',
  pagas: 'Pagas',
  valor: 'Valor',
  vencimento: 'Vencimento',
  pago_em: 'Pago em',
  forma: 'Forma',
  nome: 'Nome',
  cpf: 'CPF',
  rg: 'RG',
  sexo: 'Sexo',
  nascimento: 'Data de nascimento',
  estado_civil: 'Estado civil',
  naturalidade: 'Naturalidade',
  nome_mae: 'Nome da mãe',
  nome_pai: 'Nome do pai',
  escolaridade: 'Escolaridade',
  telefone: 'Telefone',
  telefone2: 'Telefone secundário',
  email: 'E-mail',
  cep: 'CEP',
  logradouro: 'Logradouro',
  numero: 'Número',
  complemento: 'Complemento',
  bairro: 'Bairro',
  cidade: 'Cidade',
  uf: 'UF',
  ativo: 'Situação',
  regiao_id: 'Região',
  localidade_id: 'Localidade',
  localidade_nova: 'Localidade',
  gov_nivel: 'Nível gov.br',
  gov_situacao: 'Situação gov.br',
  nivel: 'Nível gov.br',
  situacao: 'Situação gov.br',
  senha_gov: 'Senha Gov',
  senha: 'Senha Gov',
};

function formatarValorCampoHistorico(campo: string, valor: unknown): string {
  if (campo === 'valor' && typeof valor === 'number') return formatarMoedaSimples(valor);
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') {
    if (campo === 'ativo') return valor ? 'Ativo' : 'Inativo';
    return valor ? 'Sim' : 'Não';
  }
  const texto = String(valor).trim();
  if (!texto) return '—';

  switch (campo) {
    case 'cpf':
      return formatarCpf(texto);
    case 'telefone':
    case 'telefone2':
      return formatarTelefone(texto);
    case 'cep':
      return formatarCep(texto);
    case 'nascimento':
      return formatarDataIsoBr(texto);
    case 'sexo':
      return rotuloSexo(texto) ?? texto;
    case 'estado_civil':
      return rotuloEstadoCivil(texto) ?? texto;
    case 'escolaridade':
      return rotuloEscolaridade(texto) ?? texto;
    case 'gov_nivel':
    case 'nivel':
      return rotuloNivelGov(texto);
    case 'gov_situacao':
    case 'situacao':
      return rotuloSituacaoGov(texto);
    default:
      return texto;
  }
}

function extrairLinhasDiff(dados?: Record<string, unknown> | null): string[] {
  if (!dados || typeof dados !== 'object') return [];

  const mapaOrigem =
    dados.alteracoes &&
    typeof dados.alteracoes === 'object' &&
    !Array.isArray(dados.alteracoes)
      ? (dados.alteracoes as Record<string, unknown>)
      : dados.campos &&
          typeof dados.campos === 'object' &&
          !Array.isArray(dados.campos)
        ? (dados.campos as Record<string, unknown>)
        : dados;

  const linhas: string[] = [];

  for (const [chave, bruto] of Object.entries(mapaOrigem)) {
    if (
      chave === 'origem' ||
      chave === 'texto' ||
      chave === 'motivo' ||
      chave === 'cadastro_app_id' ||
      chave === 'cliente_id'
    ) {
      continue;
    }

    if (chave === 'senha_gov' || chave === 'senha') {
      linhas.push('Senha Gov: trocada');
      continue;
    }
    if (chave === 'regiao_id') {
      linhas.push('Região: alterada');
      continue;
    }
    if (chave === 'localidade_id' || chave === 'localidade_nova') {
      linhas.push('Localidade: alterada');
      continue;
    }

    const rotulo = ROTULO_CAMPO_HISTORICO[chave] ?? chave.replace(/_/g, ' ');

    if (bruto && typeof bruto === 'object' && !Array.isArray(bruto)) {
      const reg = bruto as Record<string, unknown>;
      if ('de' in reg || 'para' in reg) {
        const de = formatarValorCampoHistorico(chave, reg.de);
        const para = formatarValorCampoHistorico(chave, reg.para);
        linhas.push(`${rotulo}: ${de} → ${para}`);
        continue;
      }
      if ('antes' in reg || 'depois' in reg) {
        const de = formatarValorCampoHistorico(chave, reg.antes);
        const para = formatarValorCampoHistorico(chave, reg.depois);
        linhas.push(`${rotulo}: ${de} → ${para}`);
        continue;
      }
    }

    if (Array.isArray(bruto) && bruto.length === 2) {
      const de = formatarValorCampoHistorico(chave, bruto[0]);
      const para = formatarValorCampoHistorico(chave, bruto[1]);
      linhas.push(`${rotulo}: ${de} → ${para}`);
      continue;
    }

    if (bruto !== undefined && typeof bruto !== 'object') {
      linhas.push(`${rotulo}: ${formatarValorCampoHistorico(chave, bruto)}`);
    }
  }

  return linhas;
}

export interface EventoHistoricoBruto {
  acao: string;
  entidade?: string | null;
  dados?: Record<string, unknown> | null;
  em: string;
  autor?: string | null;
  servico_id?: string | null;
  modulo?: string | null;
  servico?: string | null;
}

export function formatarEventoHistorico(
  clienteId: string,
  evento: EventoHistoricoBruto,
  indice: number,
): EventoHistoricoCliente {
  const acao = (evento.acao ?? '').toLowerCase();
  const entidade = (evento.entidade ?? '').toLowerCase();
  const dados = evento.dados ?? undefined;
  const textoAcao =
    dados && typeof dados.texto === 'string' && dados.texto.trim()
      ? dados.texto.trim()
      : undefined;

  let titulo = tituloAcaoHistorico(evento.acao);
  let icone = 'clock';
  let tom: EventoHistoricoCliente['tom'] = 'info';
  let detalhe: string | undefined;

  if (entidade === 'cadastro_app' || acao === 'aprovar' || acao === 'devolver' || acao === 'encerrar' || acao === 'enviar') {
    if (acao === 'aprovar') {
      titulo = 'Cadastro do APP aprovado';
      icone = 'check-circle';
      tom = 'sucesso';
    } else if (acao === 'devolver') {
      titulo = 'Cadastro do APP devolvido';
      icone = 'rotate-ccw';
      tom = 'alerta';
    } else if (acao === 'encerrar') {
      titulo = 'Cadastro do APP encerrado';
      icone = 'x-circle';
      tom = 'perigo';
    } else if (acao === 'enviar') {
      titulo = 'Cadastro do APP recebido';
      icone = 'inbox';
      tom = 'info';
    }
    detalhe = textoAcao;
  } else if (acao === 'criar' || acao === 'criado' || acao === 'criacao') {
    const origem = dados && typeof dados.origem === 'string' ? dados.origem : '';
    titulo =
      origem === 'app'
        ? 'Cadastro criado pela aprovação do APP'
        : 'Cadastro criado';
    icone = 'user-check';
    tom = 'sucesso';
  } else if (acao === 'editar' || acao === 'atualizado' || acao === 'edicao') {
    titulo = 'Dados alterados';
    icone = 'edit';
    tom = 'info';
    const linhas = extrairLinhasDiff(dados);
    if (linhas.length > 0) detalhe = linhas.join('\n');
  } else if (acao === 'atualizar_pelo_app') {
    titulo = 'Dados atualizados por um cadastro do APP';
    icone = 'refresh';
    tom = 'sucesso';
    const linhas = extrairLinhasDiff(dados);
    if (linhas.length > 0) detalhe = linhas.join('\n');
  } else if (acao === 'trocar_senha_gov' || acao === 'senha_gov_atualizada') {
    titulo = 'Senha Gov alterada';
    icone = 'key';
    tom = 'info';
    const linhas = extrairLinhasDiff(dados);
    if (linhas.length > 0) detalhe = linhas.join('\n');
  } else if (acao === 'concluir' && entidade === 'express') {
    titulo = 'Reserva do Express concluída';
    icone = 'check-circle';
    tom = 'sucesso';
  } else if (acao === 'enviar_documentos') {
    titulo = 'Documentos enviados';
    icone = 'upload';
    tom = 'sucesso';
    if (Array.isArray(dados?.documentos)) detalhe = dados.documentos.join('\n');
  } else if (acao === 'enquadrar_foto') {
    titulo = 'Foto 3x4 enquadrada';
    icone = 'crop';
    tom = 'info';
    if (Array.isArray(dados?.documentos)) detalhe = dados.documentos.join('\n');
  } else if (acao === 'liberar_requerimento') {
    icone = 'key';
    tom = 'alerta';
    detalhe = detalheLiberacao(dados);
  } else if (acao === 'identificar_documento') {
    icone = 'file-check';
    tom = 'info';
    const para = dados?.tipo as { para?: string | null } | undefined;
    const data = dados?.emitido_em as { para?: string | null } | undefined;
    detalhe = [String(dados?.arquivo ?? ''), para?.para ?? 'Vale o nome do arquivo', data?.para && `Documento de ${formatarDataIsoBr(data.para)}`].filter(Boolean).join('\n');
  } else if (acao === 'conferir_gov') {
    titulo = 'Conta gov.br conferida';
    icone = 'shield-check';
    tom = 'info';
    const linhas = extrairLinhasDiff(dados);
    if (linhas.length > 0) detalhe = linhas.join('\n');
  } else if (acao === 'revelar_senha') {
    titulo = 'Senha do Express visualizada';
    icone = 'eye';
    tom = 'alerta';
  } else if (acao === 'ver_senha_gov' || acao === 'senha_gov_revelada') {
    titulo = 'Senha Gov visualizada';
    icone = 'eye';
    tom = 'alerta';
  } else {
    const linhas = extrairLinhasDiff(dados);
    detalhe = textoAcao ?? (linhas.length > 0 ? linhas.join('\n') : undefined);
  }

  return {
    id: `${clienteId}-hist-${indice}-${evento.em}`,
    clienteId,
    acao: evento.acao,
    entidade: evento.entidade ?? undefined,
    data: evento.em,
    icone,
    tom,
    titulo,
    detalhe,
    autor: evento.autor?.trim() || 'Sistema',
    servico:
      evento.servico_id && evento.modulo
        ? { id: evento.servico_id, modulo: evento.modulo, titulo: evento.servico ?? '', dados: evento.dados ?? null }
        : undefined,
  };
}

const TITULO_ACAO_COMUM: Record<string, string> = {
  abrir_servico: 'Serviço aberto',
  enviar_judicial: 'Enviado ao Judicial',
  cancelar_envio_judicial: 'Envio ao Judicial cancelado',
  registrar_servico_anterior: 'Serviço anterior cadastrado no Financeiro',
  excluir_servico_anterior: 'Serviço anterior excluído do Financeiro',
  incluir_parcelas: 'Parcelas incluídas',
  importar_titulos: 'Parcelas incluídas',
  descartar_importacao: 'Lançamentos descartados',
  gerar_boleto: 'Boleto gerado',
  vincular_boleto: 'Boleto vinculado ao título',
  alterar_vencimento_boleto: 'Vencimento do boleto alterado',
  cancelar_boleto: 'Boleto cancelado',
  pedir_restricao: 'Negativação ou protesto pedido',
  aprovar_restricao: 'Negativação ou protesto aprovado',
  recusar_restricao: 'Negativação ou protesto recusado',
  registrar_venda: 'Venda registrada',
  anotar_pendencia: 'Pendência anotada',
  fechar_pasta: 'Pasta completa',
  validar_pasta: 'Liberada pela Controladoria',
  reprovar_pasta: 'Devolvida pela Controladoria',
  devolver_pasta: 'Devolvida pelo setor',
  desqualificar: 'Venda desqualificada',
  encaminhar_setor: 'Encaminhada a outro setor',
  acionar_alternativa: 'Não foi possível: segue a alternativa do contrato',
  corrigir_venda: 'Produtos da venda corrigidos',
  retirar: 'Retirado do setor',
  registrar_restricao: 'Negativação ou protesto registrado',
  retirar_restricao: 'Negativação ou protesto retirado',
  desistir_restricao: 'Pedido de negativação ou protesto cancelado',
  // como o histórico foi gravado até dezembro de 2026
  emitir_cobranca_asaas: 'Boleto gerado',
  ligar_cobranca_asaas: 'Boleto vinculado ao título',
  alterar_vencimento_asaas: 'Vencimento do boleto alterado',
  cancelar_cobranca_asaas: 'Boleto cancelado',
  criar_titulo: 'Título criado',
  editar_titulo: 'Título alterado',
  excluir_titulo: 'Título excluído',
  revelar_senha: 'Senha Gov visualizada',
  ver_senha_gov: 'Senha Gov visualizada',
};

/** a liberação de um requerimento com a pasta incompleta: o motivo e o que faltava na hora */
export function detalheLiberacao(dados: Record<string, unknown> | null | undefined): string {
  const faltava = Array.isArray(dados?.faltava) ? dados.faltava.filter(Boolean).join('; ') : '';
  return [`Motivo: ${String(dados?.motivo ?? '—')}`, faltava && `Faltava: ${faltava}`].filter(Boolean).join('\n');
}

/** título de uma ação do histórico que a tela não conhece: nunca o código cru */
export function tituloAcaoHistorico(acao: string): string {
  if (TITULO_ACAO_COMUM[acao]) return TITULO_ACAO_COMUM[acao];
  const texto = acao.replace(/_/g, ' ').trim();
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}
