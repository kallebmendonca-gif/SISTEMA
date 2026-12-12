import type { EventoLinhaDoTempo, TomSemantico } from '../../../../design-system';
import {
  formatarDataBr,
  formatarMoedaBrl,
  mascararCep,
  mascararCpf,
  mascararTelefone,
  somenteDigitos,
} from '../../../../design-system/utilitarios/mascaras';
import type {
  CargoApi,
  EstadoCivilEquipe,
  EventoHistoricoEquipe,
  FiltroAcessoEquipe,
  PayloadEditarPessoaEquipe,
  PerfilApi,
  PerfilResumoEquipe,
  PessoaEquipe,
  RegiaoApi,
  RegimeApi,
  SituacaoAcessoEquipe,
  TipoParceiroEquipe,
} from '../../../../nucleo/tipos';

export const ESTILO_SITUACAO_ACESSO: Record<
  SituacaoAcessoEquipe,
  { rotulo: string; tom: TomSemantico }
> = {
  sem_acesso: { rotulo: 'Sem acesso', tom: 'neutro' },
  aguardando_primeiro_acesso: { rotulo: 'Aguardando 1º acesso', tom: 'info' },
  provisoria_vencida: { rotulo: 'Senha provisória vencida', tom: 'alerta' },
  ativo: { rotulo: 'Ativo', tom: 'sucesso' },
  desativado: { rotulo: 'Desativado', tom: 'perigo' },
};

export const OPCOES_FILTRO_ACESSO: ReadonlyArray<{
  valor: FiltroAcessoEquipe;
  rotulo: string;
}> = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'com_acesso', rotulo: 'Com acesso' },
  { valor: 'sem_acesso', rotulo: 'Sem acesso' },
  { valor: 'desativado', rotulo: 'Desativado' },
];

export const OPCOES_ESTADO_CIVIL: ReadonlyArray<{
  valor: EstadoCivilEquipe;
  rotulo: string;
}> = [
  { valor: 'solteiro', rotulo: 'Solteiro(a)' },
  { valor: 'casado', rotulo: 'Casado(a)' },
  { valor: 'uniao_estavel', rotulo: 'União estável' },
  { valor: 'divorciado', rotulo: 'Divorciado(a)' },
  { valor: 'viuvo', rotulo: 'Viúvo(a)' },
];

export const ROTULO_ESTADO_CIVIL: Record<EstadoCivilEquipe, string> = {
  solteiro: 'Solteiro(a)',
  casado: 'Casado(a)',
  uniao_estavel: 'União estável',
  divorciado: 'Divorciado(a)',
  viuvo: 'Viúvo(a)',
};

export const OPCOES_TIPO_PARCEIRO: ReadonlyArray<{
  valor: TipoParceiroEquipe;
  rotulo: string;
}> = [
  { valor: 'prospectador', rotulo: 'Prospectador' },
  { valor: 'closer', rotulo: 'Closer' },
];

export const ROTULO_TIPO_PARCEIRO: Record<TipoParceiroEquipe, string> = {
  prospectador: 'Prospectador',
  closer: 'Closer',
};

export const ROTULO_MOTIVO_FOLHA: Record<string, string> = {
  admissao: 'Admissão',
  promocao: 'Promoção',
};

export function formatarRotuloMotivoFolha(motivo: string): string {
  return ROTULO_MOTIVO_FOLHA[(motivo ?? '').toLowerCase()] ?? motivo;
}

export function formatarDataHoraCompletaBr(valor?: string | null): string {
  if (!valor) return '—';
  const dt = new Date(valor);
  if (Number.isNaN(dt.getTime())) return valor;
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const ano = dt.getFullYear();
  const hora = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dia}/${mes}/${ano} ${hora}:${min}`;
}

export function formatarDataHoraCurtaBr(valor?: string | null): string {
  if (!valor) return '—';
  const dt = new Date(valor);
  if (Number.isNaN(dt.getTime())) return valor;
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const hora = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dia}/${mes} ${hora}:${min}`;
}

export function parsearMoedaBrl(valor: string): number {
  const digitos = somenteDigitos(valor);
  if (!digitos) return 0;
  return Number(digitos) / 100;
}

export function formatarNumeroParaCampoMoeda(valor?: number | null): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return formatarMoedaBrl(0);
  }
  return formatarMoedaBrl(valor);
}

export function hojeIsoLocal(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function validarVigenciaPromocao(
  vigencia: string,
  admissao: string,
  hojeIso = hojeIsoLocal(),
): string | null {
  const limpa = vigencia.trim();
  if (!limpa) return 'Informe a data de vigência.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpa)) return 'Informe uma data válida.';
  if (limpa > hojeIso) return 'A vigência não pode ser futura.';
  if (admissao && limpa < admissao.slice(0, 10)) {
    return 'A vigência não pode ser anterior à admissão.';
  }
  return null;
}

export function filtrarRegioesParaSelecao(
  todas: RegiaoApi[],
  idsJaUsados: string[],
): RegiaoApi[] {
  const usados = new Set(idsJaUsados);
  return todas.filter((r) => r.ativa !== false || usados.has(r.id));
}

export function filtrarRegimesParaSelecao(
  todos: RegimeApi[],
  idJaUsado?: string | null,
): RegimeApi[] {
  return todos.filter(
    (r) => r.ativo !== false || (Boolean(idJaUsado) && r.id === idJaUsado),
  );
}

export function filtrarCargosParaSelecao(
  todos: CargoApi[],
  idJaUsado?: string | null,
): CargoApi[] {
  return todos.filter(
    (c) => c.ativo !== false || (Boolean(idJaUsado) && c.id === idJaUsado),
  );
}

export function conjuntosIdsIguais(a: string[], b: string[]): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const id of setA) {
    if (!setB.has(id)) return false;
  }
  return true;
}

export function calcularPerfisSugeridosDoCargo(
  perfisDoCargo: PerfilResumoEquipe[] | undefined,
  perfisDisponiveis: PerfilApi[],
): string[] {
  if (!Array.isArray(perfisDoCargo) || perfisDoCargo.length === 0) return [];
  const mapaDisponiveis = new Map(perfisDisponiveis.map((p) => [p.id, p]));
  const sugeridos: string[] = [];
  const vistos = new Set<string>();
  for (const perfilCargo of perfisDoCargo) {
    if (vistos.has(perfilCargo.id)) continue;
    const catalogo = mapaDisponiveis.get(perfilCargo.id);
    if (!catalogo || catalogo.pode_dar === false) continue;
    vistos.add(perfilCargo.id);
    sugeridos.push(perfilCargo.id);
  }
  return sugeridos;
}

export function perfisDiferemDoCargo(
  perfisAtuaisIds: string[],
  perfisDoCargo: PerfilResumoEquipe[] | undefined,
): boolean {
  if (!Array.isArray(perfisDoCargo) || perfisDoCargo.length === 0) return false;
  return !conjuntosIdsIguais(
    perfisAtuaisIds,
    perfisDoCargo.map((p) => p.id),
  );
}

export function pessoaTemPerfilSuperior(
  pessoa: PessoaEquipe,
  perfisCatalogo: PerfilApi[],
): boolean {
  if (pessoa.perfis.some((p) => p.podeDar === false)) {
    return true;
  }
  if (perfisCatalogo.length === 0) return false;
  const mapaPodeDar = new Map(perfisCatalogo.map((p) => [p.id, p.pode_dar]));
  return pessoa.perfis.some((p) => mapaPodeDar.get(p.id) === false);
}

export function montarUrlWhatsAppAcesso(opcoes: {
  telefone?: string | null;
  cpf?: string | null;
  email?: string | null;
  senhaProvisoria: string;
  validaAte: string;
}): string | null {
  const digitosTelefone = somenteDigitos(opcoes.telefone ?? '');
  if (digitosTelefone.length < 10) return null;

  const numeroComDdi =
    digitosTelefone.startsWith('55') && digitosTelefone.length >= 12
      ? digitosTelefone
      : `55${digitosTelefone}`;

  const digitosCpf = somenteDigitos(opcoes.cpf ?? '');
  const loginExibicao =
    digitosCpf.length === 11
      ? mascararCpf(digitosCpf)
      : opcoes.email?.trim() || '';

  const validadeCurta = formatarDataHoraCurtaBr(opcoes.validaAte);
  const texto = `Seu acesso: login ${loginExibicao} · senha provisória ${opcoes.senhaProvisoria} · válida até ${validadeCurta}`;

  return `https://wa.me/${numeroComDdi}?text=${encodeURIComponent(texto)}`;
}

export interface FormularioDadosPessoais {
  nome: string;
  telefone: string;
  email: string;
  rg?: string;
  nascimento?: string;
  estado_civil?: EstadoCivilEquipe | '';
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  chave_pix?: string;
  observacoes?: string;
}

export function calcularAlteracoesPessoa(
  atual: FormularioDadosPessoais,
  anterior: PessoaEquipe,
): PayloadEditarPessoaEquipe {
  const diff: PayloadEditarPessoaEquipe = {};

  const nomeNovo = atual.nome.trim();
  if (nomeNovo !== (anterior.nome ?? '').trim()) {
    diff.nome = nomeNovo;
  }

  const telNovo = somenteDigitos(atual.telefone);
  const telAnterior = somenteDigitos(anterior.telefone ?? '');
  if (telNovo !== telAnterior) {
    diff.telefone = telNovo || null;
  }

  const emailNovo = atual.email.trim();
  const emailAnterior = (anterior.email ?? '').trim();
  if (emailNovo !== emailAnterior) {
    diff.email = emailNovo || null;
  }

  if (atual.rg !== undefined) {
    const rgNovo = atual.rg.trim();
    const rgAnterior = (anterior.rg ?? '').trim();
    if (rgNovo !== rgAnterior) {
      diff.rg = rgNovo || null;
    }
  }

  if (atual.nascimento !== undefined) {
    const nascNovo = atual.nascimento.trim();
    const nascAnterior = (anterior.nascimento ?? '').slice(0, 10).trim();
    if (nascNovo !== nascAnterior) {
      diff.nascimento = nascNovo || null;
    }
  }

  if (atual.estado_civil !== undefined) {
    const ecNovo = atual.estado_civil || '';
    const ecAnterior = anterior.estadoCivil ?? '';
    if (ecNovo !== ecAnterior) {
      diff.estado_civil = ecNovo ? (ecNovo as EstadoCivilEquipe) : null;
    }
  }

  if (atual.cep !== undefined) {
    const cepNovo = somenteDigitos(atual.cep);
    const cepAnterior = somenteDigitos(anterior.cep ?? '');
    if (cepNovo !== cepAnterior) {
      diff.cep = cepNovo || null;
    }
  }

  if (atual.logradouro !== undefined) {
    const logNovo = atual.logradouro.trim();
    const logAnterior = (anterior.logradouro ?? '').trim();
    if (logNovo !== logAnterior) {
      diff.logradouro = logNovo || null;
    }
  }

  if (atual.numero !== undefined) {
    const numNovo = atual.numero.trim();
    const numAnterior = (anterior.numero ?? '').trim();
    if (numNovo !== numAnterior) {
      diff.numero = numNovo || null;
    }
  }

  if (atual.complemento !== undefined) {
    const compNovo = atual.complemento.trim();
    const compAnterior = (anterior.complemento ?? '').trim();
    if (compNovo !== compAnterior) {
      diff.complemento = compNovo || null;
    }
  }

  if (atual.bairro !== undefined) {
    const bairroNovo = atual.bairro.trim();
    const bairroAnterior = (anterior.bairro ?? '').trim();
    if (bairroNovo !== bairroAnterior) {
      diff.bairro = bairroNovo || null;
    }
  }

  if (atual.cidade !== undefined) {
    const cidNovo = atual.cidade.trim();
    const cidAnterior = (anterior.cidade ?? '').trim();
    if (cidNovo !== cidAnterior) {
      diff.cidade = cidNovo || null;
    }
  }

  if (atual.uf !== undefined) {
    const ufNovo = atual.uf.trim().toUpperCase();
    const ufAnterior = (anterior.uf ?? '').trim().toUpperCase();
    if (ufNovo !== ufAnterior) {
      diff.uf = ufNovo || null;
    }
  }

  if (atual.chave_pix !== undefined) {
    const pixNovo = atual.chave_pix.trim();
    const pixAnterior = (anterior.chavePix ?? '').trim();
    if (pixNovo !== pixAnterior) {
      diff.chave_pix = pixNovo || null;
    }
  }

  if (atual.observacoes !== undefined) {
    const obsNovo = atual.observacoes.trim();
    const obsAnterior = (anterior.observacoes ?? '').trim();
    if (obsNovo !== obsAnterior) {
      diff.observacoes = obsNovo || null;
    }
  }

  return diff;
}

const CHAVES_SENHA_BLOQUEADAS = new Set([
  'senha',
  'senha_provisoria',
  'nova',
  'atual',
  'password',
  'hash',
]);

const CAMPOS_MOEDA_HISTORICO = new Set([
  'salario',
  'bonificacao',
  'gratificacao',
]);

const CAMPOS_DATA_HISTORICO = new Set(['admissao', 'desligamento', 'vigencia']);

const ROTULO_CAMPO_HISTORICO: Record<string, string> = {
  nome: 'Nome',
  telefone: 'Telefone',
  email: 'E-mail',
  rg: 'RG',
  nascimento: 'Data de nascimento',
  estado_civil: 'Estado civil',
  cep: 'CEP',
  logradouro: 'Logradouro',
  numero: 'Número',
  complemento: 'Complemento',
  bairro: 'Bairro',
  cidade: 'Cidade',
  uf: 'UF',
  endereco: 'Endereço',
  chave_pix: 'Chave Pix',
  observacoes: 'Observações',
  perfis: 'Perfis',
  regioes: 'Regiões',
  ativo: 'Situação',
  acesso: 'Acesso',
  cargo: 'Cargo',
  cargo_id: 'Cargo',
  lotacao: 'Lotação',
  lotacao_id: 'Lotação',
  regime: 'Regime',
  regime_id: 'Regime',
  admissao: 'Admissão',
  desligamento: 'Desligamento',
  vigencia: 'Vigência',
  salario: 'Salário',
  bonificacao: 'Bonificação',
  gratificacao: 'Gratificação',
  tipo: 'Tipo',
  regiao: 'Região',
  regiao_id: 'Região',
};

function formatarValorHistorico(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (Array.isArray(valor)) {
    if (valor.length === 0) return '—';
    return (
      valor
        .map((item) => {
          if (item && typeof item === 'object' && 'nome' in item) {
            return String((item as { nome?: unknown }).nome ?? '');
          }
          return String(item);
        })
        .filter(Boolean)
        .join(', ') || '—'
    );
  }
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (CAMPOS_MOEDA_HISTORICO.has(campo)) {
    const n = Number(valor);
    if (Number.isFinite(n)) return formatarMoedaBrl(n);
  }
  const texto = String(valor).trim();
  if (!texto) return '—';
  if (campo === 'estado_civil' && texto in ROTULO_ESTADO_CIVIL) {
    return ROTULO_ESTADO_CIVIL[texto as EstadoCivilEquipe];
  }
  if (campo === 'tipo' && texto in ROTULO_TIPO_PARCEIRO) {
    return ROTULO_TIPO_PARCEIRO[texto as TipoParceiroEquipe];
  }
  if (CAMPOS_DATA_HISTORICO.has(campo) && /^\d{4}-\d{2}-\d{2}/.test(texto)) {
    return formatarDataBr(texto);
  }
  if (campo === 'telefone') return mascararTelefone(texto) || texto;
  if (campo === 'cpf') return mascararCpf(texto) || texto;
  if (campo === 'cep') return mascararCep(texto) || texto;
  return texto;
}

function extrairDiffHistoricoEquipe(
  dados?: Record<string, unknown> | null,
): string | undefined {
  if (!dados || typeof dados !== 'object') return undefined;

  const mapa =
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

  for (const [chave, valor] of Object.entries(mapa)) {
    const chaveNormalizada = chave.toLowerCase();
    if (
      CHAVES_SENHA_BLOQUEADAS.has(chaveNormalizada) ||
      chaveNormalizada.includes('senha') ||
      chaveNormalizada.includes('password')
    ) {
      continue;
    }

    const rotulo = ROTULO_CAMPO_HISTORICO[chave] ?? chave.replace(/_/g, ' ');

    if (valor === 'alterado') {
      linhas.push(`${rotulo} alterado`);
      continue;
    }

    if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      const reg = valor as Record<string, unknown>;
      if ('de' in reg || 'para' in reg) {
        const de = formatarValorHistorico(chave, reg.de);
        const para = formatarValorHistorico(chave, reg.para);
        linhas.push(`${rotulo}: ${de} → ${para}`);
        continue;
      }
      if ('antes' in reg || 'depois' in reg) {
        const de = formatarValorHistorico(chave, reg.antes);
        const para = formatarValorHistorico(chave, reg.depois);
        linhas.push(`${rotulo}: ${de} → ${para}`);
        continue;
      }
    }

    if (
      Array.isArray(valor) &&
      valor.length === 2 &&
      !Array.isArray(valor[0]) &&
      typeof valor[0] !== 'object'
    ) {
      const de = formatarValorHistorico(chave, valor[0]);
      const para = formatarValorHistorico(chave, valor[1]);
      linhas.push(`${rotulo}: ${de} → ${para}`);
    }
  }

  return linhas.length > 0 ? linhas.join('\n') : undefined;
}

const META_ACAO_HISTORICO: Record<
  string,
  { titulo: string; icone: string; tom: TomSemantico }
> = {
  criar: { titulo: 'Cadastrado', icone: 'user-check', tom: 'sucesso' },
  editar: { titulo: 'Dados alterados', icone: 'edit', tom: 'info' },
  editar_acesso: {
    titulo: 'Perfis ou regiões alterados',
    icone: 'shield',
    tom: 'info',
  },
  dar_acesso: { titulo: 'Acesso criado', icone: 'key', tom: 'sucesso' },
  gerar_senha_provisoria: {
    titulo: 'Nova senha provisória',
    icone: 'refresh',
    tom: 'alerta',
  },
  trocar_senha: {
    titulo: 'Senha criada pela pessoa',
    icone: 'shield-check',
    tom: 'sucesso',
  },
  desativar_acesso: {
    titulo: 'Acesso desativado',
    icone: 'x-circle',
    tom: 'perigo',
  },
  reativar_acesso: {
    titulo: 'Acesso reativado',
    icone: 'check-circle',
    tom: 'sucesso',
  },
  incluir_folha: {
    titulo: 'Incluído na folha',
    icone: 'briefcase',
    tom: 'sucesso',
  },
  editar_folha: {
    titulo: 'Folha corrigida',
    icone: 'briefcase',
    tom: 'info',
  },
  promocao: {
    titulo: 'Promoção',
    icone: 'trending-up',
    tom: 'sucesso',
  },
  incluir_parceiro: {
    titulo: 'Incluído como parceiro',
    icone: 'handshake',
    tom: 'sucesso',
  },
  editar_parceiro: {
    titulo: 'Parceiro alterado',
    icone: 'handshake',
    tom: 'info',
  },
};

const ACOES_COM_DIFF = new Set([
  'editar',
  'editar_acesso',
  'editar_folha',
  'promocao',
  'editar_parceiro',
]);

export function formatarEventoHistoricoEquipe(
  evento: EventoHistoricoEquipe,
): EventoLinhaDoTempo {
  const acao = (evento.acao ?? '').toLowerCase();
  const meta = META_ACAO_HISTORICO[acao] ?? {
    titulo: evento.acao.replace(/_/g, ' '),
    icone: 'clock',
    tom: 'neutro' as TomSemantico,
  };

  const descricao = ACOES_COM_DIFF.has(acao)
    ? extrairDiffHistoricoEquipe(evento.dados)
    : undefined;

  return {
    id: evento.id,
    titulo: meta.titulo,
    descricao,
    data: formatarDataHoraCompletaBr(evento.em),
    autor: evento.autor?.trim() || 'Sistema',
    icone: meta.icone,
    tom: meta.tom,
  };
}
