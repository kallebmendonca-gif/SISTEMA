import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type {
  ConfiguracaoRecursoModulo,
  DestinoEncaminhamentoRecurso,
  EventoRecurso,
  FiltrosListaRecursos,
  ItemListaRecurso,
  ListaRecursosResposta,
  ModuloRecurso,
  NotificacaoCasoEntrada,
  PagamentoRecursoPendente,
  RecursoDetalhe,
  RespostaDetalheRecurso,
  RespostaPagamentosRecursos,
  ServicoRecursos,
} from '../tipos';
import {
  ehDestinoEncaminhamento,
  ehFormaTratamento,
  ehGrupoNotificacaoRecurso,
  ehModuloRecurso,
  ehSituacaoNotificacao,
  ehSituacaoRecurso,
  ehTipoOrigemRecurso,
  montarPayloadConfiguracaoRecurso,
  parametrosListaRecursos,
} from './codigosRecursos';

interface ConfiguracaoRecursoDto {
  notificacoes?: Array<{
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
  regiao?: { id: string; codigo?: string | null; nome: string } | null;
  localidade?: string | null;
  origem?: { tipo?: string; titulo?: string } | null;
  situacao?: string;
  notificacoes?: Array<{
    id: string;
    grupo?: string;
    rotulo: string;
    forma?: string;
    situacao?: string;
  }>;
  encaminhamento?: { destino: string; recebido?: boolean } | null;
  aberto_em: string;
  dias?: number | null;
}

interface ListaRecursosDto {
  total?: number;
  pagina?: number;
  por_pagina?: number;
  contagem?: {
    andamento?: number;
    deferido?: number;
    encerrado?: number;
    quebra?: number;
  } | null;
  itens?: ItemListaRecursoDto[];
}

interface PagamentoRecursoDto {
  servico_id: string;
  cliente_id: string;
  nome: string;
  cpf: string;
  regiao_id?: string | null;
  regiao_codigo?: string | null;
  regiao_nome?: string | null;
  titulo?: string | null;
  aberto_em: string;
}

interface ListaPagamentosDto {
  itens?: PagamentoRecursoDto[];
  pode_confirmar?: boolean;
}

interface DetalheRecursoDto {
  recurso: {
    id: string;
    cliente_id: string;
    modulo: string;
    situacao?: string;
    origem?: {
      tipo?: string;
      servico_id?: string;
      titulo?: string;
      situacao?: string | null;
    } | null;
    notificacoes?: Array<{
      id: string;
      notificacao: string;
      grupo?: string;
      rotulo: string;
      forma?: string;
      situacao?: string;
      observacao?: string | null;
      atualizado_em?: string | null;
    }>;
    quebra?: { criterios?: string[]; observacao?: string | null; em?: string; valor?: number | null } | null;
    encerramento?: { observacao?: string | null; em?: string } | null;
    encaminhamento?: {
      id?: string;
      destino?: string;
      em?: string;
      recebido_em?: string | null;
    } | null;
    aberto_em?: string;
    concluido_em?: string | null;
    dias?: number | null;
    pode_deferir?: boolean;
    sugerir_quebra?: boolean;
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

export function mapearConfiguracaoRecurso(
  dto?: ConfiguracaoRecursoDto | null,
): ConfiguracaoRecursoModulo {
  return {
    notificacoes: Array.isArray(dto?.notificacoes)
      ? dto.notificacoes.map((n) => ({
          id: n.id,
          grupo: ehGrupoNotificacaoRecurso(n.grupo) ? n.grupo : 'cliente',
          rotulo: n.rotulo,
          ativo: n.ativo !== false,
          emUso: Boolean(n.em_uso),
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
  const situacao = ehSituacaoRecurso(dto.situacao) ? dto.situacao : 'andamento';
  const destino = dto.encaminhamento?.destino;

  return {
    id: dto.id,
    clienteId: dto.cliente_id,
    nome: dto.nome,
    cpf: dto.cpf,
    regiao: dto.regiao
      ? {
          id: dto.regiao.id,
          codigo: dto.regiao.codigo ?? '',
          nome: dto.regiao.nome,
        }
      : null,
    localidade: dto.localidade ?? '',
    origem: {
      tipo: ehTipoOrigemRecurso(dto.origem?.tipo) ? dto.origem.tipo : 'requerimento',
      titulo: dto.origem?.titulo ?? '',
    },
    situacao,
    notificacoes: Array.isArray(dto.notificacoes)
      ? dto.notificacoes.map((n) => ({
          id: n.id,
          grupo: ehGrupoNotificacaoRecurso(n.grupo) ? n.grupo : 'cliente',
          rotulo: n.rotulo,
          forma: ehFormaTratamento(n.forma) ? n.forma : 'acerto',
          situacao: ehSituacaoNotificacao(n.situacao) ? n.situacao : 'pendente',
        }))
      : [],
    encaminhamento:
      dto.encaminhamento && ehDestinoEncaminhamento(destino)
        ? { destino, recebido: Boolean(dto.encaminhamento.recebido) }
        : null,
    abertoEm: dto.aberto_em,
    dias:
      typeof dto.dias === 'number' && Number.isFinite(dto.dias)
        ? dto.dias
        : calcularDiasDesdeIso(dto.aberto_em),
  };
}

export function mapearPagamentoRecurso(dto: PagamentoRecursoDto): PagamentoRecursoPendente {
  return {
    servicoId: dto.servico_id,
    clienteId: dto.cliente_id,
    nome: dto.nome,
    cpf: dto.cpf,
    regiaoId: dto.regiao_id ?? '',
    regiaoCodigo: dto.regiao_codigo ?? '',
    regiaoNome: dto.regiao_nome ?? '',
    titulo: dto.titulo ?? '',
    abertoEm: dto.aberto_em,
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
    situacao,
    origem: {
      tipo: ehTipoOrigemRecurso(r.origem?.tipo) ? r.origem.tipo : 'requerimento',
      servicoId: r.origem?.servico_id ?? '',
      titulo: r.origem?.titulo ?? '',
      situacao: r.origem?.situacao ?? '',
    },
    notificacoes: Array.isArray(r.notificacoes)
      ? r.notificacoes.map((n) => ({
          id: n.id,
          notificacao: n.notificacao,
          grupo: ehGrupoNotificacaoRecurso(n.grupo) ? n.grupo : 'cliente',
          rotulo: n.rotulo,
          forma: ehFormaTratamento(n.forma) ? n.forma : 'acerto',
          situacao: ehSituacaoNotificacao(n.situacao) ? n.situacao : 'pendente',
          observacao: n.observacao ?? null,
          atualizadoEm: n.atualizado_em ?? '',
        }))
      : [],
    quebra: r.quebra
      ? {
          criterios: Array.isArray(r.quebra.criterios) ? r.quebra.criterios : [],
          observacao: r.quebra.observacao ?? '',
          em: r.quebra.em ?? '',
          valor: typeof r.quebra.valor === 'number' ? r.quebra.valor : null,
        }
      : null,
    encerramento: r.encerramento
      ? {
          observacao: r.encerramento.observacao ?? '',
          em: r.encerramento.em ?? '',
        }
      : null,
    encaminhamento:
      r.encaminhamento && ehDestinoEncaminhamento(destino)
        ? {
            id: r.encaminhamento.id ?? '',
            destino,
            em: r.encaminhamento.em ?? '',
            recebidoEm: r.encaminhamento.recebido_em ?? null,
          }
        : null,
    abertoEm: r.aberto_em ?? '',
    concluidoEm: r.concluido_em ?? null,
    dias:
      typeof r.dias === 'number' && Number.isFinite(r.dias)
        ? r.dias
        : r.aberto_em
          ? calcularDiasDesdeIso(r.aberto_em)
          : 0,
    podeDeferir: Boolean(r.pode_deferir),
    sugerirQuebra: Boolean(r.sugerir_quebra),
    podeEditar: r.pode_editar !== false,
  };

  return {
    recurso,
    config: mapearConfiguracaoRecurso(dto.config),
    historico: Array.isArray(dto.historico) ? dto.historico : [],
  };
}

export const servicoRecursosApi: ServicoRecursos = {
  async listar(filtros: FiltrosListaRecursos): Promise<ListaRecursosResposta> {
    const r = await requisitarApi<ListaRecursosDto>(
      `/recursos?${parametrosListaRecursos(filtros).toString()}`,
    );
    const itens = Array.isArray(r?.itens) ? r.itens.map(mapearItemListaRecurso) : [];
    return {
      total: r?.total ?? itens.length,
      pagina: r?.pagina ?? filtros.pagina ?? 1,
      porPagina: r?.por_pagina ?? filtros.porPagina ?? 50,
      contagem: {
        andamento: r?.contagem?.andamento ?? 0,
        deferido: r?.contagem?.deferido ?? 0,
        encerrado: r?.contagem?.encerrado ?? 0,
        quebra: r?.contagem?.quebra ?? 0,
      },
      itens,
    };
  },

  async listarPagamentos(): Promise<RespostaPagamentosRecursos> {
    const r = await requisitarApi<ListaPagamentosDto>('/recursos/pagamentos');
    return {
      itens: Array.isArray(r?.itens) ? r.itens.map(mapearPagamentoRecurso) : [],
      podeConfirmar: Boolean(r?.pode_confirmar),
    };
  },

  async confirmarPagamento(
    servicoId: string,
    modulo: ModuloRecurso,
  ): Promise<{ recursoId: string }> {
    const r = await requisitarApi<{ recurso_id: string }>(
      `/recursos/pagamentos/${encodeURIComponent(servicoId)}`,
      {
        metodo: 'POST',
        corpo: { modulo },
      },
    );
    return { recursoId: r.recurso_id };
  },

  async obter(id: string): Promise<RespostaDetalheRecurso> {
    const r = await requisitarApi<DetalheRecursoDto>(`/recursos/${encodeURIComponent(id)}`);
    return mapearDetalheRecurso(r);
  },

  async salvarNotificacoes(
    id: string,
    notificacoes: NotificacaoCasoEntrada[],
  ): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/notificacoes`, {
      metodo: 'PUT',
      corpo: {
        notificacoes: notificacoes.map((n) => ({
          notificacao: n.notificacao,
          forma: n.forma,
          situacao: n.situacao,
          observacao: n.observacao.trim() || null,
        })),
      },
    });
  },

  async deferir(id: string, deferidoEm: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/deferir`, {
      metodo: 'POST',
      corpo: { deferido_em: deferidoEm },
    });
  },

  async encerrar(
    id: string,
    dados: { destino: DestinoEncaminhamentoRecurso | null; observacao: string },
  ): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/encerrar`, {
      metodo: 'POST',
      corpo: {
        destino: dados.destino,
        observacao: dados.observacao.trim(),
      },
    });
  },

  async reabrir(id: string): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/reabrir`, { metodo: 'POST' });
  },

  async salvarQuebra(
    id: string,
    dados: { criterios: string[]; observacao: string; valor: number | null },
  ): Promise<void> {
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/quebra`, {
      metodo: 'PUT',
      corpo: {
        criterios: dados.criterios,
        observacao: dados.observacao.trim(),
        valor: dados.valor,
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
    await requisitarApi(`/recursos/${encodeURIComponent(id)}/encaminhamento`, {
      metodo: 'DELETE',
    });
  },

  async obterConfiguracao(modulo: ModuloRecurso): Promise<ConfiguracaoRecursoModulo> {
    const r = await requisitarApi<ConfiguracaoRecursoDto>(
      `/configuracao/recursos/${encodeURIComponent(modulo)}`,
    );
    return mapearConfiguracaoRecurso(r);
  },

  async salvarConfiguracao(
    modulo: ModuloRecurso,
    config: ConfiguracaoRecursoModulo,
  ): Promise<void> {
    await requisitarApi(`/configuracao/recursos/${encodeURIComponent(modulo)}`, {
      metodo: 'PUT',
      corpo: montarPayloadConfiguracaoRecurso(config),
    });
  },

  async abrirPorServico(
    modulo: ModuloRecurso,
    servicoId: string,
  ): Promise<{ recursoId: string }> {
    const base = modulo === 'defeso' ? '/defeso/servicos' : '/previdenciario/servicos';
    const r = await requisitarApi<{ recurso_id: string }>(
      `${base}/${encodeURIComponent(servicoId)}/recurso`,
      { metodo: 'POST' },
    );
    return { recursoId: r.recurso_id };
  },
};
