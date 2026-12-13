import { ErroApi, requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  ConfiguracaoRecursoModulo,
  ContagemRecursos,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  FiltrosListaRecursos,
  GrupoMotivoRecurso,
  ItemListaRecurso,
  ListaRecursosResposta,
  ModuloRecurso,
  RecursoDetalhe,
  RespostaDetalheRecurso,
  ServicoRecursos,
} from '../tipos';
import {
  ehDestinoEncaminhamento,
  ehGrupoMotivoRecurso,
  ehModuloRecurso,
  ehSituacaoRecurso,
  montarPayloadConfiguracaoRecurso,
  ordenarRecursosMaisAntigo,
  parametrosListaRecursos,
  validarConfiguracaoRecurso,
  validarEncaminhamentoRecurso,
  validarPendenciasRecurso,
  validarQuebraRecurso,
} from './codigosRecursos';
import {
  CONFIGURACAO_INICIAL_RECURSOS,
  criarRegistrosExemploRecursos,
  type RegistroRecursoExemplo,
} from './dadosExemploRecursos';

// ============================================================================
// Mapeadores HTTP (espelham exatamente os contratos da API)
// ============================================================================

interface ConfiguracaoRecursoDto {
  motivos?: Array<{
    id: string;
    grupo: string;
    rotulo: string;
    ativo?: boolean;
    em_uso?: boolean;
  }>;
  criterios?: Array<{
    id: string;
    rotulo: string;
    ativo?: boolean;
    em_uso?: boolean;
  }>;
}

interface ItemListaRecursoDto {
  id: string;
  cliente_id: string;
  nome: string;
  cpf: string;
  regiao?: { id: string; nome: string } | null;
  localidade?: string | null;
  origem?: { modulo?: string; titulo?: string } | null;
  situacao?: string;
  motivos?: Array<{ id: string; grupo: string; rotulo: string }>;
  encaminhado?: { destino: string; recebido?: boolean } | null;
  aberto_em: string;
  dias?: number | null;
}

interface ListaRecursosDto {
  total?: number;
  pagina?: number;
  por_pagina?: number;
  contagem?: { andamento?: number; finalizado?: number; quebra?: number } | null;
  itens?: ItemListaRecursoDto[];
}

interface DetalheRecursoDto {
  recurso: {
    id: string;
    cliente_id: string;
    modulo: string;
    origem?: { servico_id?: string; titulo?: string } | null;
    situacao?: string;
    motivos?: string[];
    observacao?: string | null;
    finalizado_em?: string | null;
    quebra?: { criterios?: string[]; observacao?: string | null; em?: string } | null;
    encaminhamento?: { destino?: string; em?: string; recebido_em?: string | null } | null;
    pode_editar?: boolean;
  };
  config?: ConfiguracaoRecursoDto;
  historico?: EventoRecurso[];
}

function calcularDiasDesdeIso(iso: string): number {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

export function mapearConfiguracaoRecurso(dto?: ConfiguracaoRecursoDto | null): ConfiguracaoRecursoModulo {
  return {
    motivos: Array.isArray(dto?.motivos)
      ? dto.motivos.map((m) => ({
          id: m.id,
          grupo: ehGrupoMotivoRecurso(m.grupo) ? m.grupo : 'cliente',
          rotulo: m.rotulo,
          ativo: m.ativo !== false,
          emUso: Boolean(m.em_uso),
        }))
      : [],
    criterios: Array.isArray(dto?.criterios)
      ? dto.criterios.map((c) => ({
          id: c.id,
          rotulo: c.rotulo,
          ativo: c.ativo !== false,
          emUso: Boolean(c.em_uso),
        }))
      : [],
  };
}

export function mapearItemListaRecurso(dto: ItemListaRecursoDto): ItemListaRecurso {
  const modulo = ehModuloRecurso(dto.origem?.modulo) ? dto.origem.modulo : 'defeso';
  const situacao = ehSituacaoRecurso(dto.situacao) ? dto.situacao : 'andamento';
  const destino = dto.encaminhado?.destino;

  return {
    id: dto.id,
    clienteId: dto.cliente_id,
    nome: dto.nome,
    cpf: dto.cpf,
    regiao: dto.regiao ? { id: dto.regiao.id, nome: dto.regiao.nome } : null,
    localidade: dto.localidade ?? '',
    origem: {
      modulo,
      titulo: dto.origem?.titulo ?? '',
    },
    situacao,
    motivos: Array.isArray(dto.motivos)
      ? dto.motivos.map((m) => ({
          id: m.id,
          grupo: ehGrupoMotivoRecurso(m.grupo) ? m.grupo : 'cliente',
          rotulo: m.rotulo,
        }))
      : [],
    encaminhado:
      dto.encaminhado && ehDestinoEncaminhamento(destino)
        ? { destino, recebido: Boolean(dto.encaminhado.recebido) }
        : null,
    abertoEm: dto.aberto_em,
    dias:
      typeof dto.dias === 'number' && Number.isFinite(dto.dias)
        ? dto.dias
        : calcularDiasDesdeIso(dto.aberto_em),
  };
}

export function mapearDetalheRecurso(dto: DetalheRecursoDto): RespostaDetalheRecurso {
  const r = dto.recurso;
  const modulo = ehModuloRecurso(r.modulo) ? r.modulo : 'defeso';
  const situacao = ehSituacaoRecurso(r.situacao) ? r.situacao : 'andamento';
  const destino = r.encaminhamento?.destino;

  const recurso: RecursoDetalhe = {
    id: r.id,
    clienteId: r.cliente_id,
    modulo,
    origem: {
      servicoId: r.origem?.servico_id ?? '',
      titulo: r.origem?.titulo ?? '',
    },
    situacao,
    motivos: Array.isArray(r.motivos) ? r.motivos : [],
    observacao: r.observacao ?? '',
    finalizadoEm: r.finalizado_em ?? null,
    quebra: r.quebra
      ? {
          criterios: Array.isArray(r.quebra.criterios) ? r.quebra.criterios : [],
          observacao: r.quebra.observacao ?? '',
          em: r.quebra.em ?? '',
        }
      : null,
    encaminhamento:
      r.encaminhamento && ehDestinoEncaminhamento(destino)
        ? {
            destino,
            em: r.encaminhamento.em ?? '',
            recebidoEm: r.encaminhamento.recebido_em ?? null,
          }
        : null,
    podeEditar: r.pode_editar !== false,
  };

  return {
    recurso,
    config: mapearConfiguracaoRecurso(dto.config),
    historico: Array.isArray(dto.historico) ? dto.historico : [],
  };
}

// ============================================================================
// Implementação HTTP real (pronta para troca em uma linha quando o backend subir)
// ============================================================================

export const servicoRecursosHttp: ServicoRecursos = {
  async listar(filtros: FiltrosListaRecursos): Promise<ListaRecursosResposta> {
    const r = await requisitarApi<ListaRecursosDto>(
      `/recursos?${parametrosListaRecursos(filtros).toString()}`,
    );
    const itens = Array.isArray(r?.itens)
      ? ordenarRecursosMaisAntigo(r.itens.map(mapearItemListaRecurso))
      : [];
    return {
      total: r?.total ?? itens.length,
      pagina: r?.pagina ?? filtros.pagina ?? 1,
      porPagina: r?.por_pagina ?? 50,
      contagem: {
        andamento: r?.contagem?.andamento ?? 0,
        finalizado: r?.contagem?.finalizado ?? 0,
        quebra: r?.contagem?.quebra ?? 0,
      },
      itens,
    };
  },

  async obter(id: string): Promise<RespostaDetalheRecurso> {
    const r = await requisitarApi<DetalheRecursoDto>(`/recursos/${encodeURIComponent(id)}`);
    return mapearDetalheRecurso(r);
  },

  async salvarPendencias(id: string, dados: { motivos: string[]; observacao: string }): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}`, {
      metodo: 'PATCH',
      corpo: {
        motivos: dados.motivos,
        observacao: dados.observacao.trim() || null,
      },
    });
  },

  async finalizar(id: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/finalizar`, { metodo: 'POST' });
  },

  async reabrir(id: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/reabrir`, { metodo: 'POST' });
  },

  async salvarQuebra(id: string, dados: { criterios: string[]; observacao: string }): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/quebra`, {
      metodo: 'PUT',
      corpo: {
        criterios: dados.criterios,
        observacao: dados.observacao.trim(),
      },
    });
  },

  async desfazerQuebra(id: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/quebra`, { metodo: 'DELETE' });
  },

  async encaminhar(id: string, destino: DestinoEncaminhamentoRecurso): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/encaminhar`, {
      metodo: 'POST',
      corpo: { destino },
    });
  },

  async cancelarEncaminhamento(id: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/encaminhamento`, { metodo: 'DELETE' });
  },

  async obterConfiguracao(modulo: ModuloRecurso): Promise<ConfiguracaoRecursoModulo> {
    const r = await requisitarApi<ConfiguracaoRecursoDto>(
      `/configuracao/recursos/${encodeURIComponent(modulo)}`,
    );
    return mapearConfiguracaoRecurso(r);
  },

  async salvarConfiguracao(modulo: ModuloRecurso, config: ConfiguracaoRecursoModulo): Promise<void> {
    await requisitarApi(`/configuracao/recursos/${encodeURIComponent(modulo)}`, {
      metodo: 'PUT',
      corpo: montarPayloadConfiguracaoRecurso(config),
    });
  },

  async abrirPorServico(modulo: ModuloRecurso, servicoId: string): Promise<{ recursoId: string }> {
    const base = modulo === 'defeso' ? '/defeso/servicos' : '/previdenciario/servicos';
    const r = await requisitarApi<{ recurso_id: string }>(
      `${base}/${encodeURIComponent(servicoId)}/recurso`,
      { metodo: 'POST' },
    );
    return { recursoId: r.recurso_id };
  },
};

// ============================================================================
// Implementação com dados de exemplo (trocável por servicoRecursosHttp)
// ============================================================================

function clonarConfiguracao(cfg: ConfiguracaoRecursoModulo): ConfiguracaoRecursoModulo {
  return {
    motivos: cfg.motivos.map((m) => ({ ...m })),
    criterios: cfg.criterios.map((c) => ({ ...c })),
  };
}

function normalizarBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function criarServicoRecursosMock(): ServicoRecursos {
  const configuracoes: Record<ModuloRecurso, ConfiguracaoRecursoModulo> = {
    defeso: clonarConfiguracao(CONFIGURACAO_INICIAL_RECURSOS.defeso),
    previdenciario: clonarConfiguracao(CONFIGURACAO_INICIAL_RECURSOS.previdenciario),
  };
  const registros: RegistroRecursoExemplo[] = criarRegistrosExemploRecursos();
  let seq = 100;

  function obterRegistro(id: string): RegistroRecursoExemplo {
    const item = registros.find((r) => r.recurso.id === id);
    if (!item) {
      throw new ErroApi(404, 'nao_encontrado', 'Recurso não encontrado');
    }
    return item;
  }

  function registrarEvento(
    reg: RegistroRecursoExemplo,
    acao: string,
    dados: Record<string, unknown> | null = null,
  ) {
    seq += 1;
    reg.historico.unshift({
      id: `ev-mock-${seq}`,
      acao,
      dados,
      em: new Date().toISOString(),
      autor: 'Equipe Recurso',
    });
  }

  function recalcularEmUso(modulo: ModuloRecurso): ConfiguracaoRecursoModulo {
    const cfg = configuracoes[modulo];
    const doModulo = registros.filter((r) => r.recurso.modulo === modulo);
    const motivosUsados = new Set<string>();
    const criteriosUsados = new Set<string>();
    for (const r of doModulo) {
      r.recurso.motivos.forEach((id) => motivosUsados.add(id));
      r.recurso.quebra?.criterios.forEach((id) => criteriosUsados.add(id));
    }
    return {
      motivos: cfg.motivos.map((m) => ({ ...m, emUso: m.emUso || motivosUsados.has(m.id) })),
      criterios: cfg.criterios.map((c) => ({ ...c, emUso: c.emUso || criteriosUsados.has(c.id) })),
    };
  }

  function paraItemLista(reg: RegistroRecursoExemplo): ItemListaRecurso {
    const cfg = configuracoes[reg.recurso.modulo];
    const mapaMotivos = new Map(cfg.motivos.map((m) => [m.id, m]));
    const motivos = reg.recurso.motivos
      .map((id) => mapaMotivos.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({ id: m.id, grupo: m.grupo, rotulo: m.rotulo }));

    return {
      id: reg.recurso.id,
      clienteId: reg.recurso.clienteId,
      nome: reg.recurso.clienteResumo?.nome ?? 'CLIENTE',
      cpf: reg.recurso.clienteResumo?.cpf ?? '',
      regiao: reg.regiao ? { ...reg.regiao } : null,
      localidade: reg.localidade,
      origem: { ...reg.recurso.origem, modulo: reg.recurso.modulo },
      situacao: reg.recurso.situacao,
      motivos,
      encaminhado: reg.recurso.encaminhamento
        ? {
            destino: reg.recurso.encaminhamento.destino,
            recebido: reg.recurso.encaminhamento.recebidoEm !== null,
          }
        : null,
      abertoEm: reg.abertoEm,
      dias: calcularDiasDesdeIso(reg.abertoEm),
    };
  }

  function correspondeAosFiltrosSemSituacao(
    reg: RegistroRecursoExemplo,
    filtros: FiltrosListaRecursos,
  ): boolean {
    if (reg.recurso.modulo !== filtros.modulo) return false;
    if (filtros.regiao && reg.regiao?.id !== filtros.regiao) return false;
    if (filtros.modulo === 'defeso' && filtros.ciclo && reg.ciclo !== filtros.ciclo) return false;

    const cfg = configuracoes[reg.recurso.modulo];
    if (filtros.grupo) {
      const idsDoGrupo = new Set(cfg.motivos.filter((m) => m.grupo === filtros.grupo).map((m) => m.id));
      if (!reg.recurso.motivos.some((id) => idsDoGrupo.has(id))) return false;
    }
    if (filtros.motivo && !reg.recurso.motivos.includes(filtros.motivo)) {
      return false;
    }
    if (filtros.busca?.trim()) {
      const termo = normalizarBusca(filtros.busca);
      const digitos = filtros.busca.replace(/\D/g, '');
      const nome = normalizarBusca(reg.recurso.clienteResumo?.nome ?? '');
      const cpf = (reg.recurso.clienteResumo?.cpf ?? '').replace(/\D/g, '');
      const bateNome = nome.includes(termo);
      const bateCpf = digitos.length > 0 && cpf.includes(digitos);
      if (!bateNome && !bateCpf) return false;
    }
    return true;
  }

  return {
    async listar(filtros: FiltrosListaRecursos): Promise<ListaRecursosResposta> {
      const filtradosBase = registros.filter((r) => correspondeAosFiltrosSemSituacao(r, filtros));
      const contagem: ContagemRecursos = { andamento: 0, finalizado: 0, quebra: 0 };
      for (const r of filtradosBase) {
        contagem[r.recurso.situacao] += 1;
      }

      const daAba = ordenarRecursosMaisAntigo(
        filtradosBase
          .filter((r) => r.recurso.situacao === filtros.situacao)
          .map(paraItemLista),
      );

      const porPagina = 50;
      const pagina = filtros.pagina && filtros.pagina > 0 ? filtros.pagina : 1;
      const inicio = (pagina - 1) * porPagina;

      return {
        total: daAba.length,
        pagina,
        porPagina,
        contagem,
        itens: daAba.slice(inicio, inicio + porPagina),
      };
    },

    async obter(id: string): Promise<RespostaDetalheRecurso> {
      const reg = obterRegistro(id);
      const cfg = configuracoes[reg.recurso.modulo];
      return {
        recurso: {
          ...reg.recurso,
          origem: { ...reg.recurso.origem },
          motivos: [...reg.recurso.motivos],
          quebra: reg.recurso.quebra
            ? { ...reg.recurso.quebra, criterios: [...reg.recurso.quebra.criterios] }
            : null,
          encaminhamento: reg.recurso.encaminhamento ? { ...reg.recurso.encaminhamento } : null,
          clienteResumo: reg.recurso.clienteResumo ? { ...reg.recurso.clienteResumo } : undefined,
        },
        config: clonarConfiguracao(cfg),
        historico: reg.historico.map((e) => ({ ...e })),
      };
    },

    async salvarPendencias(id: string, dados: { motivos: string[]; observacao: string }): Promise<void> {
      const erros = validarPendenciasRecurso(dados);
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'validacao', 'Verifique os campos', { erro: { campos: erros } });
      }
      const reg = obterRegistro(id);
      reg.recurso.motivos = [...dados.motivos];
      reg.recurso.observacao = dados.observacao.trim();
      registrarEvento(reg, 'editar_pendencias', { motivos: [...dados.motivos] });
    },

    async finalizar(id: string): Promise<void> {
      const reg = obterRegistro(id);
      if (reg.recurso.situacao !== 'andamento') {
        throw new ErroApi(409, 'situacao_invalida', 'Recurso não está em andamento');
      }
      reg.recurso.situacao = 'finalizado';
      reg.recurso.finalizadoEm = new Date().toISOString();
      registrarEvento(reg, 'finalizar');
    },

    async reabrir(id: string): Promise<void> {
      const reg = obterRegistro(id);
      if (reg.recurso.situacao !== 'finalizado') {
        throw new ErroApi(409, 'situacao_invalida', 'Recurso não está finalizado');
      }
      reg.recurso.situacao = 'andamento';
      reg.recurso.finalizadoEm = null;
      registrarEvento(reg, 'reabrir');
    },

    async salvarQuebra(id: string, dados: { criterios: string[]; observacao: string }): Promise<void> {
      const erros = validarQuebraRecurso(dados);
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'validacao', 'Verifique os campos', { erro: { campos: erros } });
      }
      const reg = obterRegistro(id);
      if (reg.recurso.situacao === 'finalizado') {
        throw new ErroApi(409, 'situacao_invalida', 'Recurso finalizado não aceita quebra');
      }
      const editando = reg.recurso.quebra !== null;
      reg.recurso.quebra = {
        criterios: [...dados.criterios],
        observacao: dados.observacao.trim(),
        em: reg.recurso.quebra?.em ?? new Date().toISOString(),
      };
      reg.recurso.situacao = 'quebra';
      registrarEvento(reg, editando ? 'editar_quebra' : 'registrar_quebra', {
        criterios: [...dados.criterios],
      });
    },

    async desfazerQuebra(id: string): Promise<void> {
      const reg = obterRegistro(id);
      if (!reg.recurso.quebra) return;
      if (reg.recurso.encaminhamento) {
        throw new ErroApi(409, 'encaminhado', 'Cancele o encaminhamento antes de desfazer a quebra');
      }
      reg.recurso.quebra = null;
      reg.recurso.situacao = 'andamento';
      registrarEvento(reg, 'desfazer_quebra');
    },

    async encaminhar(id: string, destino: DestinoEncaminhamentoRecurso): Promise<void> {
      const erros = validarEncaminhamentoRecurso(destino);
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'validacao', 'Selecione o destino', { erro: { campos: erros } });
      }
      const reg = obterRegistro(id);
      if (!reg.recurso.quebra) {
        throw new ErroApi(409, 'sem_quebra', 'Registre a quebra antes de encaminhar');
      }
      reg.recurso.encaminhamento = {
        destino,
        em: new Date().toISOString(),
        recebidoEm: null,
      };
      registrarEvento(reg, 'encaminhar', { destino });
    },

    async cancelarEncaminhamento(id: string): Promise<void> {
      const reg = obterRegistro(id);
      if (!reg.recurso.encaminhamento) return;
      if (reg.recurso.encaminhamento.recebidoEm) {
        throw new ErroApi(409, 'recebido', 'Encaminhamento já recebido');
      }
      const destino = reg.recurso.encaminhamento.destino;
      reg.recurso.encaminhamento = null;
      registrarEvento(reg, 'cancelar_encaminhamento', { destino });
    },

    async obterConfiguracao(modulo: ModuloRecurso): Promise<ConfiguracaoRecursoModulo> {
      return recalcularEmUso(modulo);
    },

    async salvarConfiguracao(
      modulo: ModuloRecurso,
      config: ConfiguracaoRecursoModulo,
    ): Promise<void> {
      const erros = validarConfiguracaoRecurso(config);
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'validacao', 'Verifique os campos', { erro: { campos: erros } });
      }
      const atual = recalcularEmUso(modulo);
      const emUsoMotivos = new Set(atual.motivos.filter((m) => m.emUso).map((m) => m.id));
      const emUsoCriterios = new Set(atual.criterios.filter((c) => c.emUso).map((c) => c.id));

      configuracoes[modulo] = {
        motivos: config.motivos.map((m) => {
          seq += 1;
          const id = m.id && !m.id.startsWith('novo_') ? m.id : `${modulo}_mot_${seq}`;
          return {
            id,
            grupo: m.grupo as GrupoMotivoRecurso,
            rotulo: m.rotulo.trim(),
            ativo: m.ativo,
            emUso: emUsoMotivos.has(id),
          };
        }),
        criterios: config.criterios.map((c) => {
          seq += 1;
          const id = c.id && !c.id.startsWith('novo_') ? c.id : `${modulo}_crit_${seq}`;
          return {
            id,
            rotulo: c.rotulo.trim(),
            ativo: c.ativo,
            emUso: emUsoCriterios.has(id),
          };
        }),
      };
    },

    async abrirPorServico(modulo, servicoId, contexto) {
      const existente = registros.find(
        (r) => r.recurso.modulo === modulo && r.recurso.origem.servicoId === servicoId,
      );
      if (existente) {
        return { recursoId: existente.recurso.id };
      }

      seq += 1;
      const id = `rec-${modulo}-${seq}`;
      const agora = new Date().toISOString();
      const titulo =
        contexto?.tituloOrigem ?? (modulo === 'defeso' ? 'Defeso 2025/2026' : 'Benefício previdenciário');

      registros.push({
        recurso: {
          id,
          clienteId: contexto?.clienteId ?? `cli-${seq}`,
          modulo,
          origem: { servicoId, titulo },
          situacao: 'andamento',
          motivos: [],
          observacao: '',
          finalizadoEm: null,
          quebra: null,
          encaminhamento: null,
          podeEditar: true,
          clienteResumo: {
            nome: contexto?.nome ?? 'CLIENTE',
            cpf: contexto?.cpf ?? '',
            regiaoNome: contexto?.regiao?.nome ?? '',
            localidadeNome: contexto?.localidade ?? '',
          },
        },
        regiao: contexto?.regiao ?? null,
        localidade: contexto?.localidade ?? '',
        ciclo: modulo === 'defeso' ? titulo.replace(/^Defeso\s+/i, '').trim() : undefined,
        abertoEm: agora,
        historico: [
          {
            id: `ev-mock-${seq}`,
            acao: 'abrir',
            dados: { origem: titulo },
            em: agora,
            autor: 'Equipe Recurso',
          },
        ],
      });

      return { recursoId: id };
    },
  };
}

/**
 * Serviço ativo do módulo Recurso.
 * Enquanto o backend de Recurso não está publicado, usa dados de exemplo em memória.
 * Para ligar à API real, basta trocar para `servicoRecursosHttp`.
 */
export const servicoRecursosApi: ServicoRecursos = criarServicoRecursosMock();
