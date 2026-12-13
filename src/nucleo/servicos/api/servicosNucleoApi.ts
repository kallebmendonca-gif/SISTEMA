import {
  mascararCep,
  mascararCpf,
  mascararTelefone,
  somenteDigitos,
} from '../../../design-system/utilitarios/mascaras';
import { normalizarTexto } from '../../../design-system/utilitarios/regrasCampo';
import { normalizarLoginParaApi } from '../../acessos/regrasSenha';
import type {
  CargoApi,
  EstadoCivilEquipe,
  EstadoVinculo,
  EventoFolhaEquipe,
  EventoHistoricoEquipe,
  FolhaEquipe,
  ParceiroEquipe,
  PerfilApi,
  PerfilResumoEquipe,
  PessoaEquipe,
  RegiaoApi,
  RegiaoResumoEquipe,
  RegimeApi,
  RegistroAuditoriaApi,
  RespostaAuditoriaApi,
  RespostaEuApi,
  RespostaLoginApi,
  SituacaoAcessoEquipe,
  TipoParceiroEquipe,
} from '../../tipos';
import type { ServicoEquipe, ServicoGestor } from '../interfaces';
import {
  ErroApi,
  limparSessaoArmazenada,
  requisitarApi,
  salvarSessaoArmazenada,
} from './clienteApi';

type RelacaoNomeApiDto =
  | string
  | { id?: string | null; nome?: string | null }
  | null
  | undefined;

interface EventoFolhaApiDto {
  id: string;
  vigencia: string;
  motivo: string;
  cargo_id?: string | null;
  cargo: RelacaoNomeApiDto;
  salario: number | string;
  regime_id?: string | null;
  regime?: RelacaoNomeApiDto;
  observacao?: string | null;
  em?: string | null;
  autor?: string | null;
}

interface FolhaApiDto {
  cargo_id?: string | null;
  cargo: RelacaoNomeApiDto;
  perfis_do_cargo?: Array<{ id: string; nome: string }> | null;
  lotacao_id?: string | null;
  lotacao?: RelacaoNomeApiDto;
  regime_id?: string | null;
  regime?: RelacaoNomeApiDto;
  admissao: string;
  desligamento?: string | null;
  salario: number | string;
  bonificacao?: number | string | null;
  gratificacao?: number | string | null;
  historico?: EventoFolhaApiDto[] | null;
}

interface CargoApiDto {
  id: string;
  nome: string;
  origem?: string | null;
  ativo?: boolean;
  perfis?: Array<{ id: string; nome: string }> | null;
  pessoas?: number | string | null;
}

interface ParceiroApiDto {
  tipo: TipoParceiroEquipe;
  ativo: boolean;
}

interface PessoaEquipeApiDto {
  id: string;
  nome: string;
  cpf?: string | null;
  telefone?: string | null;
  email?: string | null;
  rg?: string | null;
  nascimento?: string | null;
  estado_civil?: EstadoCivilEquipe | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  chave_pix?: string | null;
  observacoes?: string | null;
  cargo?: string | null;
  na_folha?: boolean | null;
  parceiro_tipo?: TipoParceiroEquipe | null;
  parceiro_ativo?: boolean | null;
  ativo?: boolean;
  acesso?: boolean;
  tem_conta?: boolean;
  senha_provisoria_ate?: string | null;
  criado_em?: string | null;
  perfis?: Array<{ id: string; nome: string; pode_dar?: boolean }> | null;
  regioes?: Array<{
    id: string;
    codigo?: string | null;
    nome: string;
    ativa?: boolean;
  }> | null;
  situacao_acesso?: SituacaoAcessoEquipe | null;
  folha?: FolhaApiDto | null;
  parceiro?: ParceiroApiDto | null;
  historico?: Array<{
    id?: string;
    acao: string;
    dados?: Record<string, unknown> | null;
    em: string;
    autor?: string | null;
  }> | null;
}

function paraNumeroSeguro(valor: number | string | null | undefined): number {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (typeof valor === 'string') {
    const n = Number(valor);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function extrairRelacaoApi(
  idExplicito: string | null | undefined,
  relacao: RelacaoNomeApiDto,
): { id: string | null; nome: string | null } {
  if (typeof relacao === 'string') {
    return { id: idExplicito ?? null, nome: relacao.trim() || null };
  }
  if (relacao && typeof relacao === 'object') {
    return {
      id: idExplicito ?? relacao.id ?? null,
      nome: relacao.nome?.trim() || null,
    };
  }
  return { id: idExplicito ?? null, nome: null };
}

function mapearCargoApi(dto: CargoApiDto): CargoApi {
  return {
    id: dto.id,
    nome: dto.nome,
    origem:
      dto.origem === 'organico_base' ||
      dto.origem === 'organico_prospectador' ||
      dto.origem === 'digital_closer'
        ? dto.origem
        : null,
    ativo: dto.ativo !== false,
    perfis: Array.isArray(dto.perfis)
      ? dto.perfis.map((p) => ({ id: p.id, nome: p.nome }))
      : [],
    pessoas: paraNumeroSeguro(dto.pessoas),
  };
}

function mapearFolhaApi(dto: FolhaApiDto): FolhaEquipe {
  const cargo = extrairRelacaoApi(dto.cargo_id, dto.cargo);
  const lotacao = extrairRelacaoApi(dto.lotacao_id, dto.lotacao);
  const regime = extrairRelacaoApi(dto.regime_id, dto.regime);
  const perfisDoCargo: PerfilResumoEquipe[] = Array.isArray(dto.perfis_do_cargo)
    ? dto.perfis_do_cargo.map((p) => ({ id: p.id, nome: p.nome }))
    : [];
  const historico: EventoFolhaEquipe[] = Array.isArray(dto.historico)
    ? dto.historico.map((ev, idx) => {
        const cargoEv = extrairRelacaoApi(ev.cargo_id, ev.cargo);
        const regEv = extrairRelacaoApi(ev.regime_id, ev.regime);
        return {
          id: ev.id ?? `folha-hist-${idx}-${ev.vigencia}`,
          vigencia: ev.vigencia,
          motivo: ev.motivo,
          cargoId: cargoEv.id,
          cargo: cargoEv.nome ?? '',
          salario: paraNumeroSeguro(ev.salario),
          regimeId: regEv.id,
          regime: regEv.nome,
          observacao: ev.observacao ?? null,
          em: ev.em ?? null,
          autor: ev.autor ?? null,
        };
      })
    : [];

  return {
    cargoId: cargo.id,
    cargo: cargo.nome ?? '',
    perfisDoCargo,
    lotacaoId: lotacao.id,
    lotacao: lotacao.nome,
    regimeId: regime.id,
    regime: regime.nome,
    admissao: dto.admissao,
    desligamento: dto.desligamento ?? null,
    salario: paraNumeroSeguro(dto.salario),
    bonificacao: paraNumeroSeguro(dto.bonificacao),
    gratificacao: paraNumeroSeguro(dto.gratificacao),
    historico,
  };
}

function mapearParceiroApi(dto: ParceiroApiDto): ParceiroEquipe {
  return { tipo: dto.tipo, ativo: Boolean(dto.ativo) };
}

function derivarSituacaoAcesso(dto: PessoaEquipeApiDto): SituacaoAcessoEquipe {
  if (dto.situacao_acesso) return dto.situacao_acesso;
  if (!dto.tem_conta) return 'sem_acesso';
  if (dto.acesso === false) return 'desativado';
  return 'ativo';
}

function derivarEstadoVinculoSistema(
  situacao: SituacaoAcessoEquipe,
): EstadoVinculo {
  if (situacao === 'ativo') return 'ativo';
  if (
    situacao === 'aguardando_primeiro_acesso' ||
    situacao === 'provisoria_vencida'
  ) {
    return 'pendente';
  }
  return 'desativado';
}

export function mapearPessoaEquipeApi(
  escritorioId: string,
  dto: PessoaEquipeApiDto,
): PessoaEquipe {
  const perfis: PerfilResumoEquipe[] = Array.isArray(dto.perfis)
    ? dto.perfis.map((p) => ({
        id: p.id,
        nome: p.nome,
        podeDar: p.pode_dar,
      }))
    : [];
  const regioes: RegiaoResumoEquipe[] = Array.isArray(dto.regioes)
    ? dto.regioes.map((r) => ({
        id: r.id,
        codigo: r.codigo ?? '',
        nome: r.nome,
        ativa: r.ativa,
      }))
    : [];

  const situacaoAcesso = derivarSituacaoAcesso(dto);
  const cpfFormatado = dto.cpf ? mascararCpf(dto.cpf) : '';
  const telefoneFormatado = dto.telefone ? mascararTelefone(dto.telefone) : '';
  const emailTexto = dto.email?.trim() || undefined;

  const folha =
    dto.folha === undefined
      ? undefined
      : dto.folha === null
        ? null
        : mapearFolhaApi(dto.folha);

  const parceiro =
    dto.parceiro === undefined
      ? undefined
      : dto.parceiro === null
        ? null
        : mapearParceiroApi(dto.parceiro);

  const historico: EventoHistoricoEquipe[] | undefined = Array.isArray(
    dto.historico,
  )
    ? dto.historico.map((ev, idx) => ({
        id: ev.id ?? `${dto.id}-hist-${idx}-${ev.em}`,
        acao: ev.acao,
        dados: ev.dados ?? null,
        em: ev.em,
        autor: ev.autor ?? null,
      }))
    : undefined;

  return {
    id: dto.id,
    escritorioId,
    nome: dto.nome,
    cpf: cpfFormatado,
    telefone: telefoneFormatado || undefined,
    email: emailTexto,
    rg: dto.rg?.trim() || undefined,
    nascimento: dto.nascimento?.trim() || undefined,
    estadoCivil: dto.estado_civil ?? undefined,
    cep: dto.cep ? mascararCep(dto.cep) : undefined,
    logradouro: dto.logradouro?.trim() || undefined,
    numero: dto.numero?.trim() || undefined,
    complemento: dto.complemento?.trim() || undefined,
    bairro: dto.bairro?.trim() || undefined,
    cidade: dto.cidade?.trim() || undefined,
    uf: dto.uf?.trim().toUpperCase() || undefined,
    chavePix: dto.chave_pix?.trim() || undefined,
    observacoes: dto.observacoes?.trim() || undefined,
    cargo: dto.cargo?.trim() || folha?.cargo || undefined,
    naFolha:
      dto.na_folha !== undefined && dto.na_folha !== null
        ? Boolean(dto.na_folha)
        : folha
          ? !folha.desligamento
          : undefined,
    parceiroTipo:
      dto.parceiro_tipo !== undefined
        ? dto.parceiro_tipo
        : parceiro?.tipo ?? undefined,
    parceiroAtivo:
      dto.parceiro_ativo !== undefined && dto.parceiro_ativo !== null
        ? Boolean(dto.parceiro_ativo)
        : parceiro?.ativo,
    ativo: dto.ativo ?? true,
    acesso: dto.acesso ?? false,
    temConta: dto.tem_conta ?? false,
    senhaProvisoriaAte: dto.senha_provisoria_ate ?? null,
    criadoEm: dto.criado_em ?? undefined,
    perfis,
    regioes,
    situacaoAcesso,
    folha,
    parceiro,
    historico,
    vinculos: {
      sistema: {
        estado: derivarEstadoVinculoSistema(situacaoAcesso),
        emailLogin: emailTexto ?? cpfFormatado,
        perfis: perfis.map((p) => p.id),
        unidades: regioes.map((r) => r.id),
      },
    },
  };
}

export const servicoSessaoApi = {
  async entrar(login: string, senha: string): Promise<RespostaLoginApi> {
    const resposta = await requisitarApi<RespostaLoginApi>('/sessao', {
      metodo: 'POST',
      corpo: {
        login: normalizarLoginParaApi(login),
        senha,
      },
      requerAuth: false,
      semRenovacao: true,
    });
    salvarSessaoArmazenada({
      access_token: resposta.access_token,
      refresh_token: resposta.refresh_token,
      expira_em: resposta.expira_em,
    });
    return resposta;
  },

  async alterarSenha(payload: {
    atual?: string;
    nova: string;
  }): Promise<void> {
    const corpo: { atual?: string; nova: string } = { nova: payload.nova };
    if (payload.atual !== undefined) {
      corpo.atual = payload.atual;
    }
    await requisitarApi<void>('/sessao/senha', {
      metodo: 'POST',
      corpo,
    });
  },

  async sair(): Promise<void> {
    try {
      await requisitarApi('/sessao/sair', {
        metodo: 'POST',
        semRenovacao: true,
      });
    } finally {
      limparSessaoArmazenada();
    }
  },

  async obterEu(): Promise<RespostaEuApi> {
    return requisitarApi<RespostaEuApi>('/eu');
  },

  async listarRegioes(): Promise<RegiaoApi[]> {
    const resposta = await requisitarApi<{ regioes: RegiaoApi[] }>('/regioes');
    return Array.isArray(resposta?.regioes) ? resposta.regioes : [];
  },
};

export const servicoEquipeApi: ServicoEquipe = {
  async listarPessoas(escritorioId, filtros) {
    const params = new URLSearchParams();
    const buscaBruta = filtros?.busca?.trim() ?? '';
    if (buscaBruta) {
      const buscaLimpa = normalizarLoginParaApi(buscaBruta);
      params.set('busca', buscaLimpa);
    }
    if (filtros?.acesso) {
      params.set('acesso', filtros.acesso);
    }
    const qs = params.toString();
    const caminho = qs ? `/equipe?${qs}` : '/equipe';
    const resposta = await requisitarApi<{ pessoas: PessoaEquipeApiDto[] }>(
      caminho,
    );
    const lista = Array.isArray(resposta?.pessoas) ? resposta.pessoas : [];
    return lista.map((dto) => mapearPessoaEquipeApi(escritorioId, dto));
  },

  async obterPessoa(escritorioId, pessoaId) {
    try {
      const resposta = await requisitarApi<{ pessoa: PessoaEquipeApiDto }>(
        `/equipe/${encodeURIComponent(pessoaId)}`,
      );
      if (!resposta?.pessoa) return null;
      return mapearPessoaEquipeApi(escritorioId, resposta.pessoa);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 404) {
        return null;
      }
      throw erro;
    }
  },

  async criarPessoa(_escritorioId, dados) {
    const corpo: Record<string, unknown> = {
      nome: dados.nome.trim(),
      cpf: somenteDigitos(dados.cpf),
    };
    const telDigitos = dados.telefone ? somenteDigitos(dados.telefone) : '';
    if (telDigitos) corpo.telefone = telDigitos;
    if (dados.email?.trim()) corpo.email = dados.email.trim();
    if (dados.rg?.trim()) corpo.rg = dados.rg.trim();
    if (dados.nascimento?.trim()) corpo.nascimento = dados.nascimento.trim();
    if (dados.estado_civil) corpo.estado_civil = dados.estado_civil;
    const cepDigitos = dados.cep ? somenteDigitos(dados.cep) : '';
    if (cepDigitos) corpo.cep = cepDigitos;
    if (dados.logradouro?.trim()) corpo.logradouro = dados.logradouro.trim();
    if (dados.numero?.trim()) corpo.numero = dados.numero.trim();
    if (dados.complemento?.trim()) corpo.complemento = dados.complemento.trim();
    if (dados.bairro?.trim()) corpo.bairro = dados.bairro.trim();
    if (dados.cidade?.trim()) corpo.cidade = dados.cidade.trim();
    if (dados.uf?.trim()) corpo.uf = dados.uf.trim().toUpperCase();
    if (dados.chave_pix?.trim()) corpo.chave_pix = dados.chave_pix.trim();
    if (dados.observacoes?.trim()) corpo.observacoes = dados.observacoes.trim();

    const resposta = await requisitarApi<{ pessoa_id: string }>('/equipe', {
      metodo: 'POST',
      corpo,
    });
    return { pessoaId: resposta.pessoa_id };
  },

  async editarPessoa(escritorioId, pessoaId, dados) {
    const corpo: Record<string, unknown> = {};
    if (dados.nome !== undefined) {
      corpo.nome = dados.nome.trim();
    }
    if (dados.telefone !== undefined) {
      const tel = dados.telefone ? somenteDigitos(dados.telefone) : '';
      corpo.telefone = tel || null;
    }
    if (dados.email !== undefined) {
      corpo.email = dados.email ? dados.email.trim() : null;
    }
    if (dados.rg !== undefined) {
      corpo.rg = dados.rg ? dados.rg.trim() : null;
    }
    if (dados.nascimento !== undefined) {
      corpo.nascimento = dados.nascimento ? dados.nascimento.trim() : null;
    }
    if (dados.estado_civil !== undefined) {
      corpo.estado_civil = dados.estado_civil || null;
    }
    if (dados.cep !== undefined) {
      const cep = dados.cep ? somenteDigitos(dados.cep) : '';
      corpo.cep = cep || null;
    }
    if (dados.logradouro !== undefined) {
      corpo.logradouro = dados.logradouro ? dados.logradouro.trim() : null;
    }
    if (dados.numero !== undefined) {
      corpo.numero = dados.numero ? dados.numero.trim() : null;
    }
    if (dados.complemento !== undefined) {
      corpo.complemento = dados.complemento ? dados.complemento.trim() : null;
    }
    if (dados.bairro !== undefined) {
      corpo.bairro = dados.bairro ? dados.bairro.trim() : null;
    }
    if (dados.cidade !== undefined) {
      corpo.cidade = dados.cidade ? dados.cidade.trim() : null;
    }
    if (dados.uf !== undefined) {
      corpo.uf = dados.uf ? dados.uf.trim().toUpperCase() : null;
    }
    if (dados.chave_pix !== undefined) {
      corpo.chave_pix = dados.chave_pix ? dados.chave_pix.trim() : null;
    }
    if (dados.observacoes !== undefined) {
      corpo.observacoes = dados.observacoes ? dados.observacoes.trim() : null;
    }

    const resposta = await requisitarApi<{ pessoa: PessoaEquipeApiDto }>(
      `/equipe/${encodeURIComponent(pessoaId)}`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
    return mapearPessoaEquipeApi(escritorioId, resposta.pessoa);
  },

  async listarPerfis() {
    const resposta = await requisitarApi<{ perfis: PerfilApi[] }>('/perfis');
    return Array.isArray(resposta?.perfis) ? resposta.perfis : [];
  },

  async listarRegimes() {
    const resposta = await requisitarApi<{ regimes: RegimeApi[] }>('/regimes');
    return Array.isArray(resposta?.regimes) ? resposta.regimes : [];
  },

  async listarCargos() {
    const resposta = await requisitarApi<{ cargos: CargoApiDto[] }>('/cargos');
    return Array.isArray(resposta?.cargos)
      ? resposta.cargos.map(mapearCargoApi)
      : [];
  },

  async salvarAcesso(escritorioId, pessoaId, dados) {
    const resposta = await requisitarApi<{
      pessoa: PessoaEquipeApiDto;
      senha_provisoria?: string;
      valida_ate?: string;
    }>(`/equipe/${encodeURIComponent(pessoaId)}/acesso`, {
      metodo: 'PUT',
      corpo: {
        perfis: dados.perfis,
        regioes: dados.regioes,
      },
    });
    return {
      pessoa: mapearPessoaEquipeApi(escritorioId, resposta.pessoa),
      senhaProvisoria: resposta.senha_provisoria,
      validaAte: resposta.valida_ate,
    };
  },

  async gerarSenhaProvisoria(escritorioId, pessoaId) {
    const resposta = await requisitarApi<{
      pessoa?: PessoaEquipeApiDto;
      senha_provisoria: string;
      valida_ate: string;
    }>(`/equipe/${encodeURIComponent(pessoaId)}/senha-provisoria`, {
      metodo: 'POST',
    });
    return {
      pessoa: resposta.pessoa
        ? mapearPessoaEquipeApi(escritorioId, resposta.pessoa)
        : undefined,
      senhaProvisoria: resposta.senha_provisoria,
      validaAte: resposta.valida_ate,
    };
  },

  async desativarAcesso(escritorioId, pessoaId) {
    const resposta = await requisitarApi<{ pessoa: PessoaEquipeApiDto }>(
      `/equipe/${encodeURIComponent(pessoaId)}/acesso/desativar`,
      {
        metodo: 'POST',
      },
    );
    return mapearPessoaEquipeApi(escritorioId, resposta.pessoa);
  },

  async reativarAcesso(escritorioId, pessoaId) {
    const resposta = await requisitarApi<{ pessoa: PessoaEquipeApiDto }>(
      `/equipe/${encodeURIComponent(pessoaId)}/acesso/reativar`,
      {
        metodo: 'POST',
      },
    );
    return mapearPessoaEquipeApi(escritorioId, resposta.pessoa);
  },

  async salvarFolha(pessoaId, dados) {
    const corpo: Record<string, unknown> = {
      cargo_id: dados.cargo_id,
      lotacao_id: dados.lotacao_id,
      regime_id: dados.regime_id,
      admissao: dados.admissao,
      salario: dados.salario,
      bonificacao: dados.bonificacao,
      gratificacao: dados.gratificacao,
    };
    if (dados.desligamento !== undefined) {
      corpo.desligamento = dados.desligamento || null;
    }
    const resposta = await requisitarApi<{ folha: FolhaApiDto }>(
      `/equipe/${encodeURIComponent(pessoaId)}/folha`,
      {
        metodo: 'PUT',
        corpo,
      },
    );
    return mapearFolhaApi(resposta.folha);
  },

  async registrarPromocao(pessoaId, dados) {
    const corpo: Record<string, unknown> = {
      vigencia: dados.vigencia,
      cargo_id: dados.cargo_id,
      salario: dados.salario,
    };
    if (dados.regime_id !== undefined) {
      corpo.regime_id = dados.regime_id;
    }
    if (dados.observacao?.trim()) {
      corpo.observacao = dados.observacao.trim();
    }
    const resposta = await requisitarApi<{ folha?: FolhaApiDto } | undefined>(
      `/equipe/${encodeURIComponent(pessoaId)}/folha/promocao`,
      {
        metodo: 'POST',
        corpo,
      },
    );
    return resposta?.folha ? mapearFolhaApi(resposta.folha) : null;
  },

  async salvarParceiro(pessoaId, dados) {
    const resposta = await requisitarApi<{ parceiro: ParceiroApiDto }>(
      `/equipe/${encodeURIComponent(pessoaId)}/parceiro`,
      {
        metodo: 'PUT',
        corpo: {
          tipo: dados.tipo,
          ativo: dados.ativo,
        },
      },
    );
    return mapearParceiroApi(resposta.parceiro);
  },
};

export const servicoGestorApi: ServicoGestor = {
  async listarPerfis() {
    const resposta = await requisitarApi<{ perfis: PerfilApi[] }>('/perfis');
    return Array.isArray(resposta?.perfis) ? resposta.perfis : [];
  },

  async criarPerfil(dados) {
    const resposta = await requisitarApi<{ perfil_id: string }>('/perfis', {
      metodo: 'POST',
      corpo: {
        nome: dados.nome.trim(),
        permissoes: dados.permissoes,
      },
    });
    return { perfilId: resposta.perfil_id };
  },

  async editarPerfil(id, dados) {
    const corpo: Record<string, unknown> = {};
    if (dados.nome !== undefined) corpo.nome = dados.nome.trim();
    if (dados.permissoes !== undefined) corpo.permissoes = dados.permissoes;
    const resposta = await requisitarApi<{ perfil: PerfilApi }>(
      `/perfis/${encodeURIComponent(id)}`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
    return resposta.perfil;
  },

  async apagarPerfil(id) {
    await requisitarApi<void>(`/perfis/${encodeURIComponent(id)}`, {
      metodo: 'DELETE',
    });
  },

  async listarCargos() {
    const resposta = await requisitarApi<{ cargos: CargoApiDto[] }>('/cargos');
    return Array.isArray(resposta?.cargos)
      ? resposta.cargos.map(mapearCargoApi)
      : [];
  },

  async criarCargo(dados) {
    const resposta = await requisitarApi<
      { cargo?: CargoApiDto; cargo_id?: string } | undefined
    >('/cargos', {
      metodo: 'POST',
      corpo: {
        nome: normalizarTexto(dados.nome),
        origem: dados.origem,
        perfis: dados.perfis,
      },
    });
    if (resposta?.cargo) return mapearCargoApi(resposta.cargo);
    return { cargoId: resposta?.cargo_id ?? '' };
  },

  async editarCargo(id, dados) {
    const corpo: Record<string, unknown> = {};
    if (dados.nome !== undefined) corpo.nome = normalizarTexto(dados.nome);
    if (dados.perfis !== undefined) corpo.perfis = dados.perfis;
    if (dados.origem !== undefined) corpo.origem = dados.origem;
    if (dados.ativo !== undefined) corpo.ativo = dados.ativo;
    const resposta = await requisitarApi<{ cargo?: CargoApiDto } | undefined>(
      `/cargos/${encodeURIComponent(id)}`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
    return resposta?.cargo ? mapearCargoApi(resposta.cargo) : null;
  },

  async listarRegioes() {
    const resposta = await requisitarApi<{ regioes: RegiaoApi[] }>('/regioes');
    return Array.isArray(resposta?.regioes) ? resposta.regioes : [];
  },

  async criarRegiao(dados) {
    const resposta = await requisitarApi<{ regiao: RegiaoApi }>('/regioes', {
      metodo: 'POST',
      corpo: {
        codigo: dados.codigo.trim(),
        nome: dados.nome.trim(),
      },
    });
    return resposta.regiao;
  },

  async editarRegiao(id, dados) {
    const corpo: Record<string, unknown> = {};
    if (dados.nome !== undefined) corpo.nome = dados.nome.trim();
    if (dados.ativa !== undefined) corpo.ativa = dados.ativa;
    const resposta = await requisitarApi<{ regiao: RegiaoApi }>(
      `/regioes/${encodeURIComponent(id)}`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
    return resposta.regiao;
  },

  async listarRegimes() {
    const resposta = await requisitarApi<{ regimes: RegimeApi[] }>('/regimes');
    return Array.isArray(resposta?.regimes) ? resposta.regimes : [];
  },

  async criarRegime(dados) {
    const resposta = await requisitarApi<{ regime: RegimeApi }>('/regimes', {
      metodo: 'POST',
      corpo: {
        nome: dados.nome.trim(),
      },
    });
    return resposta.regime;
  },

  async editarRegime(id, dados) {
    const corpo: Record<string, unknown> = {};
    if (dados.nome !== undefined) corpo.nome = dados.nome.trim();
    if (dados.ativo !== undefined) corpo.ativo = dados.ativo;
    const resposta = await requisitarApi<{ regime: RegimeApi }>(
      `/regimes/${encodeURIComponent(id)}`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
    return resposta.regime;
  },

  async listarAuditoria(filtros) {
    const params = new URLSearchParams();
    if (filtros?.entidade) params.set('entidade', filtros.entidade);
    if (filtros?.acao) params.set('acao', filtros.acao);
    if (filtros?.autor) params.set('autor', filtros.autor);
    if (filtros?.entidade_id) params.set('entidade_id', filtros.entidade_id);
    if (filtros?.de) params.set('de', filtros.de);
    if (filtros?.ate) params.set('ate', filtros.ate);
    if (filtros?.antes) params.set('antes', filtros.antes);

    const qs = params.toString();
    const caminho = qs ? `/auditoria?${qs}` : '/auditoria';
    const resposta = await requisitarApi<{
      registros?: RegistroAuditoriaApi[];
      mais?: boolean;
    }>(caminho);

    return {
      registros: Array.isArray(resposta?.registros) ? resposta.registros : [],
      mais: Boolean(resposta?.mais),
    } satisfies RespostaAuditoriaApi;
  },
};
