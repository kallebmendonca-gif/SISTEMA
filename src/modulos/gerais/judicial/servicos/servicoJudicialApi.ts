import { demonstracaoGuardada } from '../../../../demonstracao/ativacao';
import {
  ErroApi,
  requisitarApi,
} from '../../../../nucleo/servicos/api/clienteApi';
import type {
  AbaJudicial,
  ConfiguracaoJudicial,
  FiltrosListaJudicial,
  ItemListaJudicial,
  ItemPosicaoMensal,
  MeioContatoJudicial,
  OpcaoAdvogado,
  OpcaoClienteBusca,
  PayloadAtualizarExito,
  PayloadAtualizarProcesso,
  PayloadNovaNotificacao,
  PayloadNovoContatoExito,
  PayloadNovoPrazo,
  PayloadNovoProcesso,
  PayloadTratarNotificacao,
  ProcessoJudicialDetalhe,
  RespostaListaJudicial,
} from '../tipos';
import {
  calcularSituacaoPrazo,
  caminhoOrigemJudicial,
  hojeIsoLocal,
  mascararCnj,
  ordenarListaJudicial,
  TIPOS_PRAZO,
} from './codigosJudicial';
import {
  ADVOGADOS_SEED,
  CLIENTES_BUSCA_JUDICIAL_SEED,
  criarConfiguracaoJudicialSeed,
  criarEncaminhamentosSeed,
  criarProcessosSeed,
} from './dadosExemploJudicial';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';

export interface ServicoJudicial {
  listarProcessos(filtros: FiltrosListaJudicial): Promise<RespostaListaJudicial>;
  receberEncaminhamento(encaminhamentoId: string): Promise<{ processoId: string }>;
  obterProcesso(id: string): Promise<ProcessoJudicialDetalhe>;
  criarProcesso(payload: PayloadNovoProcesso): Promise<{ processoId: string }>;
  atualizarProcesso(
    id: string,
    payload: PayloadAtualizarProcesso,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarAndamento(
    processoId: string,
    dados: { data: string; texto: string },
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarPrazo(
    processoId: string,
    payload: PayloadNovoPrazo,
  ): Promise<ProcessoJudicialDetalhe>;
  alternarPrazoCumprido(
    processoId: string,
    prazoId: string,
    cumprido: boolean,
  ): Promise<ProcessoJudicialDetalhe>;
  removerPrazo(
    processoId: string,
    prazoId: string,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarNotificacao(
    processoId: string,
    payload: PayloadNovaNotificacao,
  ): Promise<ProcessoJudicialDetalhe>;
  marcarNotificacaoLida(
    processoId: string,
    notificacaoId: string,
  ): Promise<ProcessoJudicialDetalhe>;
  tratarNotificacao(
    processoId: string,
    notificacaoId: string,
    payload: PayloadTratarNotificacao,
  ): Promise<ProcessoJudicialDetalhe>;
  atualizarExito(
    processoId: string,
    payload: PayloadAtualizarExito,
  ): Promise<ProcessoJudicialDetalhe>;
  adicionarContatoExito(
    processoId: string,
    payload: PayloadNovoContatoExito,
  ): Promise<ProcessoJudicialDetalhe>;
  listarPosicaoMensal(
    mes: string,
    somentePendentes: boolean,
  ): Promise<ItemPosicaoMensal[]>;
  marcarPosicaoEnviada(
    processoId: string,
    mes: string,
    meio: MeioContatoJudicial,
  ): Promise<void>;
  desmarcarPosicaoEnviada(processoId: string, mes: string): Promise<void>;
  obterConfiguracao(): Promise<ConfiguracaoJudicial>;
  salvarConfiguracao(
    cfg: ConfiguracaoJudicial,
  ): Promise<ConfiguracaoJudicial>;
  listarAdvogados(): Promise<OpcaoAdvogado[]>;
  buscarClientes(busca: string): Promise<OpcaoClienteBusca[]>;
}

/**
 * Implementação HTTP pronta para ser ligada à API real do Judicial
 * (basta trocar a exportação `servicoJudicialApi` no fim do arquivo).
 */
export const servicoJudicialHttp: ServicoJudicial = {
  async listarProcessos(filtros) {
    const params = new URLSearchParams();
    params.set('aba', filtros.aba);
    if (filtros.busca) params.set('busca', filtros.busca);
    if (filtros.fase) params.set('fase', filtros.fase);
    if (filtros.origem) params.set('origem', filtros.origem);
    if (filtros.regiao) params.set('regiao', filtros.regiao);
    if (filtros.advogado) params.set('advogado', filtros.advogado);
    if (filtros.prazo) params.set('prazo', filtros.prazo);
    params.set('pagina', String(filtros.pagina ?? 1));
    return requisitarApi<RespostaListaJudicial>(`/judicial/processos?${params}`);
  },
  async receberEncaminhamento(encaminhamentoId) {
    const r = await requisitarApi<{ processo_id: string }>(
      `/judicial/encaminhamentos/${encaminhamentoId}/receber`,
      { metodo: 'POST' },
    );
    return { processoId: r.processo_id };
  },
  obterProcesso(id) {
    return requisitarApi<ProcessoJudicialDetalhe>(`/judicial/processos/${id}`);
  },
  async criarProcesso(payload) {
    const r = await requisitarApi<{ processo_id: string }>(
      '/judicial/processos',
      { metodo: 'POST', corpo: payload },
    );
    return { processoId: r.processo_id };
  },
  atualizarProcesso(id, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(`/judicial/processos/${id}`, {
      metodo: 'PATCH',
      corpo: payload,
    });
  },
  adicionarAndamento(processoId, dados) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/andamentos`,
      { metodo: 'POST', corpo: dados },
    );
  },
  adicionarPrazo(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos`,
      { metodo: 'POST', corpo: payload },
    );
  },
  alternarPrazoCumprido(processoId, prazoId, cumprido) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos/${prazoId}`,
      { metodo: 'PATCH', corpo: { cumprido } },
    );
  },
  removerPrazo(processoId, prazoId) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/prazos/${prazoId}`,
      { metodo: 'DELETE' },
    );
  },
  adicionarNotificacao(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes`,
      { metodo: 'POST', corpo: payload },
    );
  },
  marcarNotificacaoLida(processoId, notificacaoId) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes/${notificacaoId}`,
      { metodo: 'PATCH', corpo: { situacao: 'lida' } },
    );
  },
  tratarNotificacao(processoId, notificacaoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/notificacoes/${notificacaoId}`,
      { metodo: 'PATCH', corpo: { situacao: 'tratada', ...payload } },
    );
  },
  atualizarExito(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/exito`,
      { metodo: 'PATCH', corpo: payload },
    );
  },
  adicionarContatoExito(processoId, payload) {
    return requisitarApi<ProcessoJudicialDetalhe>(
      `/judicial/processos/${processoId}/exito/contatos`,
      { metodo: 'POST', corpo: payload },
    );
  },
  listarPosicaoMensal(mes, somentePendentes) {
    const params = new URLSearchParams({ mes });
    if (somentePendentes) params.set('pendentes', 'true');
    return requisitarApi<ItemPosicaoMensal[]>(
      `/judicial/posicao-mensal?${params}`,
    );
  },
  async marcarPosicaoEnviada(processoId, mes, meio) {
    await requisitarApi('/judicial/posicao-mensal', {
      metodo: 'POST',
      corpo: { processo_id: processoId, mes, meio },
    });
  },
  async desmarcarPosicaoEnviada(processoId, mes) {
    await requisitarApi(`/judicial/posicao-mensal/${processoId}?mes=${mes}`, {
      metodo: 'DELETE',
    });
  },
  obterConfiguracao() {
    return requisitarApi<ConfiguracaoJudicial>('/judicial/configuracao');
  },
  salvarConfiguracao(cfg) {
    return requisitarApi<ConfiguracaoJudicial>('/judicial/configuracao', {
      metodo: 'PUT',
      corpo: cfg,
    });
  },
  listarAdvogados() {
    return Promise.resolve(ADVOGADOS_SEED);
  },
  buscarClientes(busca) {
    const q = busca.trim().toLowerCase();
    return Promise.resolve(
      CLIENTES_BUSCA_JUDICIAL_SEED.filter(
        (c) =>
          !q ||
          c.nome.toLowerCase().includes(q) ||
          c.cpf.includes(q.replace(/\D/g, '')),
      ),
    );
  },
};

function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Implementação de rascunho em memória com estado completo,
 * mantendo todas as regras de negócio da especificação.
 */
export function criarServicoJudicialMock(
  hojeIso: string = hojeIsoLocal(),
): ServicoJudicial {
  let config = criarConfiguracaoJudicialSeed();
  let encaminhamentos = criarEncaminhamentosSeed(hojeIso);
  let processos = criarProcessosSeed(hojeIso);
  let seq = 200;

  const posicoesEnviadas = new Map<
    string,
    { meio: MeioContatoJudicial; enviadaEm: string }
  >();

  // Pré-marca um envio no mês atual para demonstrar o estado "Enviada"
  const mesInicial = hojeIso.slice(0, 7);
  posicoesEnviadas.set(`proc-02::${mesInicial}`, {
    meio: 'whatsapp',
    enviadaEm: hojeIso,
  });

  function fasePorId(id: string) {
    return config.fases.find((f) => f.id === id);
  }

  function primeiraFaseAtiva() {
    return (
      [...config.fases]
        .filter((f) => f.ativo)
        .sort((a, b) => a.ordem - b.ordem)[0] ?? config.fases[0]
    );
  }

  function classificarAbaProcesso(p: ProcessoJudicialDetalhe): AbaJudicial {
    const fase = fasePorId(p.faseId);
    if (fase?.encerra || p.encerradoEm) return 'encerrado';
    if (fase?.exito) return 'exito';
    return 'andamento';
  }

  function calcularResumoPrazos(p: ProcessoJudicialDetalhe) {
    const pendentes = p.prazos
      .filter((pr) => !pr.cumprido)
      .sort((a, b) => a.data.localeCompare(b.data));
    const atrasados = pendentes.filter(
      (pr) => calcularSituacaoPrazo(pr, hojeIso) === 'atrasado',
    ).length;
    const prox = pendentes[0]
      ? {
          id: pendentes[0].id,
          tipo: pendentes[0].tipo,
          data: pendentes[0].data,
          hora: pendentes[0].hora,
          descricao: pendentes[0].descricao,
        }
      : null;
    return { atrasados, proximoPrazo: prox };
  }

  function processoParaItemLista(p: ProcessoJudicialDetalhe): ItemListaJudicial {
    const { atrasados, proximoPrazo } = calcularResumoPrazos(p);
    return {
      id: p.id,
      clienteId: p.clienteId,
      clienteNome: p.clienteNome,
      clienteCpf: p.clienteCpf,
      regiaoId: p.regiaoId,
      regiaoNome: p.regiaoNome,
      localidadeNome: p.localidadeNome,
      numero: p.numero,
      tipoAcaoId: p.tipoAcaoId,
      tipoAcaoRotulo: p.tipoAcaoRotulo,
      faseId: p.faseId,
      faseRotulo: p.faseRotulo,
      faseDesde: p.faseDesde,
      origem: p.origem,
      origemServicoId: p.origemServicoId,
      observacaoOrigem: p.observacaoOrigem,
      encaminhadoEm: null,
      advogadoId: p.advogadoId,
      advogadoNome: p.advogadoNome,
      proximoPrazo,
      atrasados,
      notificacoesNovas: p.notificacoes.filter((n) => n.situacao === 'nova')
        .length,
      situacaoExito: p.exito?.situacao ?? null,
      valorPrevisto: p.exito?.previsto ?? null,
      valorRecebido: p.exito?.recebido ?? null,
      encerradoEm: p.encerradoEm,
    };
  }

  function encaminhamentoParaItemLista(
    e: (typeof encaminhamentos)[number],
  ): ItemListaJudicial {
    const inicial = primeiraFaseAtiva();
    return {
      id: e.id,
      encaminhamentoId: e.id,
      clienteId: e.clienteId,
      clienteNome: e.clienteNome,
      clienteCpf: e.clienteCpf,
      regiaoId: e.regiaoId,
      regiaoNome: e.regiaoNome,
      localidadeNome: e.localidadeNome,
      numero: null,
      tipoAcaoId: e.tipoAcaoId,
      tipoAcaoRotulo: e.tipoAcaoRotulo,
      faseId: inicial?.id ?? 'a_ajuizar',
      faseRotulo: inicial?.rotulo ?? 'A ajuizar',
      faseDesde: e.encaminhadoEm,
      origem: e.origem,
      origemServicoId: e.origemServicoId,
      observacaoOrigem: e.observacaoOrigem,
      encaminhadoEm: e.encaminhadoEm,
      advogadoId: null,
      advogadoNome: null,
      proximoPrazo: null,
      atrasados: 0,
      notificacoesNovas: 0,
      situacaoExito: null,
      valorPrevisto: null,
      valorRecebido: null,
      encerradoEm: null,
    };
  }

  function clonarComIrmaos(p: ProcessoJudicialDetalhe): ProcessoJudicialDetalhe {
    const irmaos = processos
      .filter((outro) => outro.clienteId === p.clienteId)
      .map((outro) => ({
        id: outro.id,
        numero: outro.numero,
        tipoAcaoRotulo: outro.tipoAcaoRotulo,
        faseRotulo: outro.faseRotulo,
      }));
    return structuredClone({
      ...p,
      outrosProcessosCliente: irmaos,
    });
  }

  function encontrarProcesso(id: string): ProcessoJudicialDetalhe {
    const p = processos.find((item) => item.id === id);
    if (!p) {
      throw new ErroApi(404, 'NAO_ENCONTRADO', 'Processo não encontrado.');
    }
    return p;
  }

  function garantirTipoAcao(
    tipoAcaoId: string,
    novoRotulo?: string,
  ): { id: string; rotulo: string } {
    if (novoRotulo && novoRotulo.trim()) {
      const limpo = novoRotulo.trim();
      const existente = config.tiposAcao.find(
        (t) => t.rotulo.toLocaleLowerCase('pt-BR') === limpo.toLocaleLowerCase('pt-BR'),
      );
      if (existente && existente.id) {
        existente.emUso = true;
        return { id: existente.id, rotulo: existente.rotulo };
      }
      seq += 1;
      const novoId = slugify(limpo) || `tipo_${seq}`;
      config.tiposAcao.push({
        chave: `t-${seq}`,
        id: novoId,
        rotulo: limpo,
        ativo: true,
        emUso: true,
      });
      return { id: novoId, rotulo: limpo };
    }
    const achado = config.tiposAcao.find((t) => t.id === tipoAcaoId);
    if (!achado || !achado.id) {
      throw new ErroApi(422, 'VALIDACAO', 'Escolha o tipo de ação.', {
        erro: { campos: { tipoAcaoId: 'Escolha o tipo de ação.' } },
      });
    }
    achado.emUso = true;
    return { id: achado.id, rotulo: achado.rotulo };
  }

  function sincronizarEmUso() {
    const fasesUsadas = new Set(processos.map((p) => p.faseId));
    const tiposUsados = new Set(processos.map((p) => p.tipoAcaoId));
    config.fases = config.fases.map((f) => ({
      ...f,
      emUso: Boolean(f.id && fasesUsadas.has(f.id)),
    }));
    config.tiposAcao = config.tiposAcao.map((t) => ({
      ...t,
      emUso: Boolean(t.id && tiposUsados.has(t.id)),
    }));
  }

  return {
    async listarProcessos(filtros) {
      const itensPorAba: Record<AbaJudicial, ItemListaJudicial[]> = {
        a_receber: encaminhamentos.map(encaminhamentoParaItemLista),
        andamento: [],
        exito: [],
        encerrado: [],
      };

      for (const p of processos) {
        const aba = classificarAbaProcesso(p);
        itensPorAba[aba].push(processoParaItemLista(p));
      }

      const contagem = {
        a_receber: itensPorAba.a_receber.length,
        andamento: itensPorAba.andamento.length,
        exito: itensPorAba.exito.length,
        encerrado: itensPorAba.encerrado.length,
      };

      let lista = [...itensPorAba[filtros.aba]];
      const busca = (filtros.busca ?? '').trim().toLocaleLowerCase('pt-BR');
      const buscaDigitos = busca.replace(/\D/g, '');

      if (busca) {
        lista = lista.filter((item) => {
          const nomeMatch = item.clienteNome
            .toLocaleLowerCase('pt-BR')
            .includes(busca);
          const cpfMatch =
            buscaDigitos.length >= 3 && item.clienteCpf.includes(buscaDigitos);
          const numMatch =
            Boolean(item.numero) &&
            (item.numero!.toLowerCase().includes(busca) ||
              (buscaDigitos.length >= 3 &&
                item.numero!.replace(/\D/g, '').includes(buscaDigitos)));
          return nomeMatch || cpfMatch || numMatch;
        });
      }

      if (filtros.fase) {
        lista = lista.filter((i) => i.faseId === filtros.fase);
      }
      if (filtros.origem) {
        lista = lista.filter((i) => i.origem === filtros.origem);
      }
      if (filtros.regiao) {
        lista = lista.filter((i) => i.regiaoId === filtros.regiao);
      }
      if (filtros.advogado) {
        lista = lista.filter((i) => i.advogadoId === filtros.advogado);
      }
      if (filtros.prazo === 'atrasado') {
        lista = lista.filter((i) => i.atrasados > 0);
      } else if (filtros.prazo === 'proximos_7') {
        lista = lista.filter((i) => {
          if (!i.proximoPrazo) return false;
          const sit = calcularSituacaoPrazo(
            { data: i.proximoPrazo.data, cumprido: false },
            hojeIso,
          );
          return sit === 'hoje' || sit === 'em_7_dias';
        });
      } else if (filtros.prazo === 'sem_prazo') {
        lista = lista.filter((i) => !i.proximoPrazo);
      }

      const ordenada = ordenarListaJudicial(lista, filtros.aba);
      const pagina = filtros.pagina ?? 1;
      const porPagina = filtros.porPagina ?? 15;
      const inicio = (pagina - 1) * porPagina;

      return {
        total: ordenada.length,
        pagina,
        porPagina,
        contagem,
        itens: ordenada.slice(inicio, inicio + porPagina),
      };
    },

    async receberEncaminhamento(encaminhamentoId) {
      const idx = encaminhamentos.findIndex((e) => e.id === encaminhamentoId);
      if (idx === -1) {
        throw new ErroApi(404, 'NAO_ENCONTRADO', 'Encaminhamento não encontrado.');
      }
      const enc = encaminhamentos[idx];
      encaminhamentos.splice(idx, 1);

      seq += 1;
      const inicial = primeiraFaseAtiva();
      const novoId = `proc-${seq}`;
      const novo: ProcessoJudicialDetalhe = {
        id: novoId,
        clienteId: enc.clienteId,
        clienteNome: enc.clienteNome,
        clienteCpf: enc.clienteCpf,
        regiaoId: enc.regiaoId,
        regiaoNome: enc.regiaoNome,
        localidadeNome: enc.localidadeNome,
        origem: enc.origem,
        origemServicoId: enc.origemServicoId,
        origemCaminho: caminhoOrigemJudicial(enc.origem, enc.origemServicoId),
        observacaoOrigem: enc.observacaoOrigem,
        numero: null,
        tipoAcaoId: enc.tipoAcaoId,
        tipoAcaoRotulo: enc.tipoAcaoRotulo,
        polo: 'autor',
        parteContraria: 'INSS',
        vara: '',
        comarca: enc.localidadeNome ?? '',
        tribunal: 'TRF1',
        distribuidoEm: null,
        advogadoId: ADVOGADOS_SEED[0].id,
        advogadoNome: ADVOGADOS_SEED[0].nome,
        valorCausa: null,
        faseId: inicial?.id ?? 'a_ajuizar',
        faseRotulo: inicial?.rotulo ?? 'A ajuizar',
        faseDesde: hojeIso,
        observacoes: enc.observacaoOrigem ?? '',
        monitorarSync: false,
        syncId: '',
        andamentos: [
          {
            id: `and-${seq}`,
            data: hojeIso,
            texto: 'Encaminhamento recebido no setor Judicial.',
            por: 'Equipe Judicial',
          },
        ],
        prazos: [],
        notificacoes: [],
        exito: null,
        encerradoEm: null,
        outrosProcessosCliente: [],
      };
      processos.unshift(novo);
      sincronizarEmUso();
      return { processoId: novoId };
    },

    async obterProcesso(id) {
      const p = encontrarProcesso(id);
      return clonarComIrmaos(p);
    },

    async criarProcesso(payload) {
      const cliente = CLIENTES_BUSCA_JUDICIAL_SEED.find(
        (c) => c.id === payload.clienteId,
      );
      if (!cliente) {
        throw new ErroApi(422, 'VALIDACAO', 'Selecione um cliente.', {
          erro: { campos: { clienteId: 'Selecione um cliente.' } },
        });
      }
      const tipoAcao = garantirTipoAcao(
        payload.tipoAcaoId,
        payload.tipoAcaoNovoRotulo,
      );
      const fase = fasePorId(payload.faseId) ?? primeiraFaseAtiva();
      const adv = ADVOGADOS_SEED.find((a) => a.id === payload.advogadoId) ?? null;
      const servicoOrigem = cliente.servicosOrigem.find(
        (s) => s.id === payload.origemServicoId,
      );
      const origem = servicoOrigem?.origem ?? payload.origem ?? 'manual';

      seq += 1;
      const novoId = `proc-${seq}`;
      const novo: ProcessoJudicialDetalhe = {
        id: novoId,
        clienteId: cliente.id,
        clienteNome: cliente.nome,
        clienteCpf: cliente.cpf,
        regiaoId: cliente.regiaoId,
        regiaoNome: cliente.regiaoNome,
        localidadeNome: cliente.localidadeNome,
        origem,
        origemServicoId: servicoOrigem?.id ?? null,
        origemCaminho: caminhoOrigemJudicial(origem, servicoOrigem?.id ?? null),
        observacaoOrigem: null,
        numero: payload.numero ? mascararCnj(payload.numero) : null,
        tipoAcaoId: tipoAcao.id,
        tipoAcaoRotulo: tipoAcao.rotulo,
        polo: payload.polo,
        parteContraria: payload.parteContraria.trim() || 'INSS',
        vara: payload.vara?.trim() ?? '',
        comarca: payload.comarca?.trim() ?? '',
        tribunal: payload.tribunal?.trim() ?? '',
        distribuidoEm: payload.distribuidoEm || null,
        advogadoId: adv?.id ?? null,
        advogadoNome: adv?.nome ?? null,
        valorCausa: payload.valorCausa ?? null,
        faseId: fase?.id ?? 'a_ajuizar',
        faseRotulo: fase?.rotulo ?? 'A ajuizar',
        faseDesde: payload.faseDesde || hojeIso,
        observacoes: payload.observacoes?.trim() ?? '',
        monitorarSync: false,
        syncId: '',
        andamentos: [
          {
            id: `and-${seq}`,
            data: hojeIso,
            texto: `Processo cadastrado na fase "${fase?.rotulo ?? 'A ajuizar'}".`,
            por: adv?.nome ?? 'Equipe Judicial',
          },
        ],
        prazos: [],
        notificacoes: [],
        exito: fase?.exito
          ? {
              situacao: 'a_contatar',
              previsto: null,
              recebido: null,
              recebidoEm: null,
              observacao: '',
              contatos: [],
            }
          : null,
        encerradoEm: fase?.encerra ? hojeIso : null,
        outrosProcessosCliente: [],
      };
      processos.unshift(novo);
      sincronizarEmUso();
      return { processoId: novoId };
    },

    async atualizarProcesso(id, payload) {
      const p = encontrarProcesso(id);
      if (payload.numero !== undefined) {
        p.numero = payload.numero ? mascararCnj(payload.numero) : null;
      }
      if (payload.tipoAcaoId !== undefined || payload.tipoAcaoNovoRotulo) {
        const tipo = garantirTipoAcao(
          payload.tipoAcaoId ?? p.tipoAcaoId,
          payload.tipoAcaoNovoRotulo,
        );
        p.tipoAcaoId = tipo.id;
        p.tipoAcaoRotulo = tipo.rotulo;
      }
      if (payload.polo !== undefined) p.polo = payload.polo;
      if (payload.parteContraria !== undefined) {
        p.parteContraria = payload.parteContraria.trim();
      }
      if (payload.vara !== undefined) p.vara = payload.vara.trim();
      if (payload.comarca !== undefined) p.comarca = payload.comarca.trim();
      if (payload.tribunal !== undefined) p.tribunal = payload.tribunal.trim();
      if (payload.distribuidoEm !== undefined) {
        p.distribuidoEm = payload.distribuidoEm || null;
      }
      if (payload.advogadoId !== undefined) {
        const adv =
          ADVOGADOS_SEED.find((a) => a.id === payload.advogadoId) ?? null;
        p.advogadoId = adv?.id ?? null;
        p.advogadoNome = adv?.nome ?? null;
      }
      if (payload.valorCausa !== undefined) p.valorCausa = payload.valorCausa;
      if (payload.observacoes !== undefined) {
        p.observacoes = payload.observacoes;
      }
      if (payload.monitorarSync !== undefined) {
        p.monitorarSync = payload.monitorarSync;
      }
      if (payload.syncId !== undefined) {
        p.syncId = payload.syncId.trim();
      }

      if (payload.faseId && payload.faseId !== p.faseId) {
        const novaFase = fasePorId(payload.faseId);
        if (novaFase && novaFase.id) {
          p.faseId = novaFase.id;
          p.faseRotulo = novaFase.rotulo;
          p.faseDesde = payload.faseDesde || hojeIso;
          if (novaFase.exito && !p.exito) {
            p.exito = {
              situacao: 'a_contatar',
              previsto: null,
              recebido: null,
              recebidoEm: null,
              observacao: '',
              contatos: [],
            };
          }
          if (novaFase.encerra) {
            p.encerradoEm = payload.faseDesde || hojeIso;
          } else {
            p.encerradoEm = null;
          }
        }
      } else if (payload.faseDesde) {
        p.faseDesde = payload.faseDesde;
      }

      sincronizarEmUso();
      return clonarComIrmaos(p);
    },

    async adicionarAndamento(processoId, dados) {
      const p = encontrarProcesso(processoId);
      seq += 1;
      p.andamentos.unshift({
        id: `and-${seq}`,
        data: dados.data || hojeIso,
        texto: dados.texto.trim(),
        por: p.advogadoNome ?? 'Equipe Judicial',
      });
      p.andamentos.sort((a, b) => b.data.localeCompare(a.data));
      return clonarComIrmaos(p);
    },

    async adicionarPrazo(processoId, payload) {
      const p = encontrarProcesso(processoId);
      seq += 1;
      p.prazos.push({
        id: `prz-${seq}`,
        tipo: payload.tipo,
        data: payload.data,
        hora: payload.hora || null,
        descricao: payload.descricao.trim(),
        cumprido: false,
        cumpridoEm: null,
      });
      p.prazos.sort((a, b) => a.data.localeCompare(b.data));
      return clonarComIrmaos(p);
    },

    async alternarPrazoCumprido(processoId, prazoId, cumprido) {
      const p = encontrarProcesso(processoId);
      const prazo = p.prazos.find((x) => x.id === prazoId);
      if (prazo) {
        prazo.cumprido = cumprido;
        prazo.cumpridoEm = cumprido ? hojeIso : null;
      }
      return clonarComIrmaos(p);
    },

    async removerPrazo(processoId, prazoId) {
      const p = encontrarProcesso(processoId);
      p.prazos = p.prazos.filter((x) => x.id !== prazoId);
      return clonarComIrmaos(p);
    },

    async adicionarNotificacao(processoId, payload) {
      const p = encontrarProcesso(processoId);
      seq += 1;
      p.notificacoes.unshift({
        id: `not-${seq}`,
        tipo: payload.tipo,
        data: payload.data || hojeIso,
        titulo: payload.titulo.trim(),
        texto: payload.texto.trim(),
        link: payload.link?.trim() || null,
        situacao: 'nova',
        tratamentoResumo: null,
      });
      return clonarComIrmaos(p);
    },

    async marcarNotificacaoLida(processoId, notificacaoId) {
      const p = encontrarProcesso(processoId);
      const notif = p.notificacoes.find((n) => n.id === notificacaoId);
      if (notif && notif.situacao === 'nova') {
        notif.situacao = 'lida';
      }
      return clonarComIrmaos(p);
    },

    async tratarNotificacao(processoId, notificacaoId, payload) {
      const p = encontrarProcesso(processoId);
      const notif = p.notificacoes.find((n) => n.id === notificacaoId);
      if (notif) {
        notif.situacao = 'tratada';
        notif.tratamentoResumo = payload.resumo.trim();
      }
      if (payload.registrarAndamento && payload.resumo.trim()) {
        seq += 1;
        p.andamentos.unshift({
          id: `and-${seq}`,
          data: hojeIso,
          texto: payload.resumo.trim(),
          por: p.advogadoNome ?? 'Equipe Judicial',
        });
      }
      if (payload.criarPrazo) {
        seq += 1;
        p.prazos.push({
          id: `prz-${seq}`,
          tipo: payload.criarPrazo.tipo,
          data: payload.criarPrazo.data,
          hora: payload.criarPrazo.hora || null,
          descricao: payload.criarPrazo.descricao.trim(),
          cumprido: false,
          cumpridoEm: null,
        });
        p.prazos.sort((a, b) => a.data.localeCompare(b.data));
      }
      return clonarComIrmaos(p);
    },

    async atualizarExito(processoId, payload) {
      const p = encontrarProcesso(processoId);
      if (!p.exito) {
        p.exito = {
          situacao: 'a_contatar',
          previsto: null,
          recebido: null,
          recebidoEm: null,
          observacao: '',
          contatos: [],
        };
      }
      if (payload.previsto !== undefined) p.exito.previsto = payload.previsto;
      if (payload.recebido !== undefined) p.exito.recebido = payload.recebido;
      if (payload.recebidoEm !== undefined) {
        p.exito.recebidoEm = payload.recebidoEm || null;
      }
      if (payload.observacao !== undefined) {
        p.exito.observacao = payload.observacao;
      }
      if (p.exito.recebido !== null && p.exito.recebido > 0) {
        p.exito.situacao = 'recebido';
        if (!p.exito.recebidoEm) p.exito.recebidoEm = hojeIso;
      } else if (p.exito.contatos.length > 0) {
        p.exito.situacao = 'contatado';
      } else {
        p.exito.situacao = 'a_contatar';
      }
      return clonarComIrmaos(p);
    },

    async adicionarContatoExito(processoId, payload) {
      const p = encontrarProcesso(processoId);
      if (!p.exito) {
        p.exito = {
          situacao: 'a_contatar',
          previsto: null,
          recebido: null,
          recebidoEm: null,
          observacao: '',
          contatos: [],
        };
      }
      seq += 1;
      p.exito.contatos.unshift({
        id: `cnt-${seq}`,
        data: payload.data || hojeIso,
        meio: payload.meio,
        resumo: payload.resumo.trim(),
        por: p.advogadoNome ?? 'Equipe Judicial',
      });
      if (p.exito.situacao === 'a_contatar') {
        p.exito.situacao = 'contatado';
      }
      return clonarComIrmaos(p);
    },

    async listarPosicaoMensal(mes, somentePendentes) {
      const ativos = processos.filter(
        (p) => classificarAbaProcesso(p) !== 'encerrado',
      );
      const itens: ItemPosicaoMensal[] = ativos.map((p) => {
        const reg = posicoesEnviadas.get(`${p.id}::${mes}`);
        const { proximoPrazo } = calcularResumoPrazos(p);
        return {
          processoId: p.id,
          clienteId: p.clienteId,
          clienteNome: p.clienteNome,
          clienteCpf: p.clienteCpf,
          numero: p.numero,
          tipoAcaoRotulo: p.tipoAcaoRotulo,
          faseRotulo: p.faseRotulo,
          andamentosRecentes: p.andamentos
            .slice(0, 3)
            .map((a) => ({ data: a.data, texto: a.texto })),
          proximoPasso: proximoPrazo
            ? `${TIPOS_PRAZO[proximoPrazo.tipo]} em ${formatarDataIsoBr(proximoPrazo.data)} — ${proximoPrazo.descricao}`
            : null,
          enviada: Boolean(reg),
          meio: reg?.meio ?? null,
          enviadaEm: reg?.enviadaEm ?? null,
        };
      });

      return somentePendentes ? itens.filter((i) => !i.enviada) : itens;
    },

    async marcarPosicaoEnviada(processoId, mes, meio) {
      posicoesEnviadas.set(`${processoId}::${mes}`, {
        meio,
        enviadaEm: hojeIso,
      });
    },

    async desmarcarPosicaoEnviada(processoId, mes) {
      posicoesEnviadas.delete(`${processoId}::${mes}`);
    },

    async obterConfiguracao() {
      sincronizarEmUso();
      return structuredClone(config);
    },

    async salvarConfiguracao(novaCfg) {
      const erros: Record<string, string> = {};
      novaCfg.fases.forEach((f, i) => {
        if (!f.rotulo.trim()) erros[`fases.${i}.rotulo`] = 'Informe o nome.';
      });
      novaCfg.tiposAcao.forEach((t, i) => {
        if (!t.rotulo.trim()) erros[`tiposAcao.${i}.rotulo`] = 'Informe o nome.';
      });
      if (!novaCfg.fases.some((f) => f.ativo)) {
        erros.fases = 'Mantenha ao menos uma fase ativa.';
      }
      if (Object.keys(erros).length > 0) {
        throw new ErroApi(422, 'VALIDACAO', 'Verifique os campos destacados.', {
          erro: { campos: erros },
        });
      }

      config = {
        fases: novaCfg.fases.map((f, i) => {
          seq += 1;
          return {
            ...f,
            id: f.id || slugify(f.rotulo) || `fase_${seq}`,
            rotulo: f.rotulo.trim(),
            ordem: i + 1,
          };
        }),
        tiposAcao: novaCfg.tiposAcao.map((t) => {
          seq += 1;
          return {
            ...t,
            id: t.id || slugify(t.rotulo) || `tipo_${seq}`,
            rotulo: t.rotulo.trim(),
          };
        }),
      };

      // Atualiza rótulos das fases/tipos nos processos existentes
      const mapaFases = new Map(config.fases.map((f) => [f.id, f.rotulo]));
      const mapaTipos = new Map(config.tiposAcao.map((t) => [t.id, t.rotulo]));
      processos = processos.map((p) => ({
        ...p,
        faseRotulo: mapaFases.get(p.faseId) ?? p.faseRotulo,
        tipoAcaoRotulo: mapaTipos.get(p.tipoAcaoId) ?? p.tipoAcaoRotulo,
      }));
      sincronizarEmUso();
      return structuredClone(config);
    },

    async listarAdvogados() {
      return [...ADVOGADOS_SEED];
    },

    async buscarClientes(busca) {
      const q = busca.trim().toLocaleLowerCase('pt-BR');
      const dig = q.replace(/\D/g, '');
      return CLIENTES_BUSCA_JUDICIAL_SEED.filter(
        (c) =>
          !q ||
          c.nome.toLocaleLowerCase('pt-BR').includes(q) ||
          (dig.length >= 2 && c.cpf.includes(dig)),
      );
    },
  };
}

/**
 * Troque para `servicoJudicialHttp` quando os endpoints do Judicial forem publicados.
 * No modo demonstração já usa a API (respondida pelo servidor de demonstração).
 */
export const servicoJudicialApi: ServicoJudicial = demonstracaoGuardada()
  ? servicoJudicialHttp
  : criarServicoJudicialMock();
