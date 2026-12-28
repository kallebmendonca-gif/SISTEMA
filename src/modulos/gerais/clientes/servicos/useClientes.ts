import { useCallback, useEffect, useState } from 'react';
import { useMudancaServico } from '../../../../nucleo/servico/mudanca';
import { usePermissao } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { servicosNucleo } from '../../../../nucleo/servicos';
import type {
  FiltroPendenciaCliente,
  MarcacaoChecklist,
  CadastroApp,
  Cliente,
  ContagemCadastrosApp,
  DadosFormularioCliente,
  EventoHistoricoCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
  FiltrosExpressRespostas,
  Localidade,
  NivelGov,
  RespostaExpress,
  SituacaoGov,
  RgpServico,
  NovoServicoCliente,
  TipoDocumento,
} from '../tipos';
import { servicoClientes } from './provedorClientes';

type OuvinteMudanca = () => void;
const ouvintesMudanca = new Set<OuvinteMudanca>();

export function emitirMudancaClientes() {
  ouvintesMudanca.forEach((fn) => fn());
}

/** quem pode ter indicado clientes (para o filtro "Indicado por"); só com `rh:equipe:ver` */
export function useIndicadores() {
  const { config } = useConfiguracao();
  const podeVer = usePermissao('rh:equipe:ver');
  const [pessoas, definirPessoas] = useState<Array<{ id: string; nome: string }>>([]);
  useEffect(() => {
    if (!podeVer) return;
    let ativo = true;
    servicosNucleo.equipe
      .listarPessoas(config.escritorio.id, {})
      .then((lista) => {
        if (ativo) definirPessoas(lista.map((p) => ({ id: p.id, nome: p.nome })));
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [config.escritorio.id, podeVer]);
  return { podeVer, pessoas };
}

/** quantos clientes há em cada recorte de pendência, na região escolhida; nulo enquanto não se sabe */
export function useContagemClientes(
  recortes: readonly FiltroPendenciaCliente[],
  regiaoId: string,
  localidadeId: string,
): Partial<Record<FiltroPendenciaCliente, number>> {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;
  const [numeros, definirNumeros] = useState<Partial<Record<FiltroPendenciaCliente, number>>>({});
  const [versao, definirVersao] = useState(0);
  const chave = recortes.join('|');

  useEffect(() => {
    const atualizar = () => definirVersao((v) => v + 1);
    ouvintesMudanca.add(atualizar);
    return () => {
      ouvintesMudanca.delete(atualizar);
    };
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    const { signal } = controlador;
    definirNumeros({});
    for (const pendencia of chave.split('|') as FiltroPendenciaCliente[]) {
      servicoClientes
        .listar(escritorioId, {
          regiaoId: regiaoId || undefined,
          localidadeId: localidadeId || undefined,
          situacao: 'ativo',
          pendencia,
          pagina: 1,
          porPagina: 1,
          signal,
        })
        .then((r) => !signal.aborted && definirNumeros((n) => ({ ...n, [pendencia]: r.total })))
        .catch(() => undefined); // sem o número, fica o traço
    }
    return () => controlador.abort();
  }, [escritorioId, chave, regiaoId, localidadeId, versao]);

  return numeros;
}

export function useListaClientes(filtros: FiltrosClientes) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [clientes, definirClientes] = useState<Cliente[]>([]);
  const [total, definirTotal] = useState(0);
  const [paginaAtual, definirPaginaAtual] = useState(filtros.pagina ?? 1);
  const [porPaginaAtual, definirPorPaginaAtual] = useState(
    filtros.porPagina ?? 50,
  );
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [versao, definirVersao] = useState(0);

  const busca = filtros.busca ?? '';
  const [buscaDebounced, definirBuscaDebounced] = useState(busca);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      definirBuscaDebounced(busca);
    }, 300);
    return () => window.clearTimeout(temporizador);
  }, [busca]);

  useEffect(() => {
    const atualizar = () => definirVersao((v) => v + 1);
    ouvintesMudanca.add(atualizar);
    return () => {
      ouvintesMudanca.delete(atualizar);
    };
  }, []);

  const regiaoId = filtros.regiaoId ?? '';
  const localidadeId = filtros.localidadeId ?? '';
  const situacao = filtros.situacao ?? 'ativo';
  const nivelGov = filtros.nivelGov ?? '';
  const situacaoGov = filtros.situacaoGov ?? '';
  const pendencia = filtros.pendencia ?? '';
  const origem = filtros.origem ?? '';
  const indicadoPor = filtros.indicadoPor ?? '';
  const pagina = filtros.pagina ?? 1;
  const porPagina = filtros.porPagina ?? 50;

  const carregar = useCallback(
    async (signal?: AbortSignal) => {
      definirCarregando(true);
      definirErro(null);
      try {
        const resposta = await servicoClientes.listar(escritorioId, {
          busca: buscaDebounced,
          regiaoId: regiaoId || undefined,
          localidadeId: localidadeId || undefined,
          situacao,
          nivelGov,
          situacaoGov,
          pendencia,
          origem,
          indicadoPor: indicadoPor || undefined,
          pagina,
          porPagina,
          signal,
        });
        if (signal?.aborted) return;
        definirClientes(resposta.clientes);
        definirTotal(resposta.total);
        definirPaginaAtual(resposta.pagina);
        definirPorPaginaAtual(resposta.porPagina);
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
        definirErro(
          e instanceof Error ? e.message : 'Erro ao carregar clientes',
        );
      } finally {
        if (!signal?.aborted) {
          definirCarregando(false);
        }
      }
    },
    [
      escritorioId,
      buscaDebounced,
      regiaoId,
      localidadeId,
      situacao,
      nivelGov,
      situacaoGov,
      pendencia,
      origem,
      indicadoPor,
      pagina,
      porPagina,
      versao,
    ],
  );

  useEffect(() => {
    const controlador = new AbortController();
    void carregar(controlador.signal);
    return () => controlador.abort();
  }, [carregar]);

  const exportarTodos = useCallback(
    () =>
      servicoClientes.listarTodosParaExportacao(escritorioId, {
        busca: buscaDebounced,
        regiaoId: regiaoId || undefined,
        localidadeId: localidadeId || undefined,
        situacao,
        nivelGov,
        situacaoGov,
        pendencia,
        origem,
        indicadoPor: indicadoPor || undefined,
      }),
    [
      escritorioId,
      buscaDebounced,
      regiaoId,
      localidadeId,
      situacao,
      nivelGov,
      situacaoGov,
      pendencia,
      origem,
      indicadoPor,
    ],
  );

  return {
    clientes,
    total,
    pagina: paginaAtual,
    porPagina: porPaginaAtual,
    carregando,
    erro,
    recarregar: () => void carregar(),
    exportarTodos,
  };
}

export function useLocalidadesRegiao(
  regiaoId: string | undefined,
  opcoes?: { todas?: boolean },
) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;
  const todas = Boolean(opcoes?.todas);

  const [localidades, definirLocalidades] = useState<Localidade[]>([]);
  const [carregando, definirCarregando] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);
  const [versao, definirVersao] = useState(0);

  const carregar = useCallback(
    async (signal?: AbortSignal) => {
      if (!regiaoId) {
        definirLocalidades([]);
        definirCarregando(false);
        definirErro(null);
        return;
      }
      definirCarregando(true);
      definirErro(null);
      try {
        const lista = await servicoClientes.listarLocalidades(
          escritorioId,
          regiaoId,
          { todas, signal },
        );
        if (signal?.aborted) return;
        definirLocalidades(lista);
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
        definirErro(
          e instanceof Error ? e.message : 'Erro ao carregar localidades',
        );
      } finally {
        if (!signal?.aborted) {
          definirCarregando(false);
        }
      }
    },
    [escritorioId, regiaoId, todas, versao],
  );

  useEffect(() => {
    const controlador = new AbortController();
    void carregar(controlador.signal);
    return () => controlador.abort();
  }, [carregar]);

  return {
    localidades,
    carregando,
    erro,
    recarregar: () => definirVersao((v) => v + 1),
  };
}

export function useFichaCliente(clienteId: string | undefined) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [cliente, definirCliente] = useState<Cliente | null>(null);
  const [historico, definirHistorico] = useState<EventoHistoricoCliente[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async (silencioso = false) => {
    if (!clienteId) {
      definirCliente(null);
      definirHistorico([]);
      definirCarregando(false);
      return;
    }
    if (!silencioso) definirCarregando(true);
    definirErro(null);
    try {
      const cli = await servicoClientes.obter(escritorioId, clienteId);
      definirCliente(cli);
      definirHistorico(cli?.historico ?? []);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar cliente');
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, clienteId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useMudancaServico(() => void carregar(true));

  const revelarSenhaGov = useCallback(async () => {
    if (!clienteId) throw new Error('Cliente inválido');
    const resultado = await servicoClientes.revelarSenhaGov(
      escritorioId,
      clienteId,
    );
    return resultado.senha;
  }, [escritorioId, clienteId]);

  const atualizarSenhaGov = useCallback(
    async (payload: {
      senha?: string;
      nivel?: NivelGov;
      situacao?: SituacaoGov;
    }) => {
      if (!clienteId) throw new Error('Cliente inválido');
      await servicoClientes.atualizarSenhaGov(escritorioId, clienteId, payload);
      emitirMudancaClientes();
      await carregar();
    },
    [escritorioId, clienteId, carregar],
  );

  return {
    cliente,
    historico,
    carregando,
    erro,
    recarregar: () => void carregar(),
    revelarSenhaGov,
    atualizarSenhaGov,
  };
}

export function useAcoesCliente() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const criarCliente = useCallback(
    async (dados: DadosFormularioCliente) => {
      const criado = await servicoClientes.criar(escritorioId, dados);
      emitirMudancaClientes();
      return criado;
    },
    [escritorioId],
  );

  const atualizarCliente = useCallback(
    async (
      clienteId: string,
      dados: DadosFormularioCliente,
      anterior?: Cliente | null,
    ) => {
      const atualizado = await servicoClientes.atualizar(
        escritorioId,
        clienteId,
        dados,
        anterior,
      );
      emitirMudancaClientes();
      return atualizado;
    },
    [escritorioId],
  );

  const verificarCpf = useCallback(
    (cpf: string) => servicoClientes.verificarCpf(escritorioId, cpf),
    [escritorioId],
  );

  const consultarCep = useCallback(
    (cep: string) => servicoClientes.consultarCep(cep),
    [],
  );

  const obterExpressResposta = useCallback(
    (expressId: string) =>
      servicoClientes.obterExpressResposta(escritorioId, expressId),
    [escritorioId],
  );

  const revelarSenhaExpress = useCallback(
    async (expressId: string) => {
      const res = await servicoClientes.revelarSenhaExpress(
        escritorioId,
        expressId,
      );
      return res.senhaGov;
    },
    [escritorioId],
  );

  return {
    criarCliente,
    atualizarCliente,
    verificarCpf,
    consultarCep,
    obterExpressResposta,
    revelarSenhaExpress,
  };
}

export function useContadoresValidacao(habilitado = true) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;
  const [emAnalise, definirEmAnalise] = useState(0);
  const [reservado, definirReservado] = useState(0);

  const atualizar = useCallback(async () => {
    if (!habilitado) {
      definirEmAnalise(0);
      definirReservado(0);
      return;
    }
    const [resApp, resExpress] = await Promise.allSettled([
      servicoClientes.contarCadastrosApp(escritorioId),
      servicoClientes.contarExpressRespostas(escritorioId),
    ]);
    if (resApp.status === 'fulfilled') {
      definirEmAnalise(resApp.value.emAnalise);
    }
    if (resExpress.status === 'fulfilled') {
      definirReservado(resExpress.value.reservado);
    }
  }, [escritorioId, habilitado]);

  useEffect(() => {
    if (!habilitado) {
      definirEmAnalise(0);
      definirReservado(0);
      return;
    }
    void atualizar();
    const escutar = () => {
      void atualizar();
    };
    ouvintesMudanca.add(escutar);
    return () => {
      ouvintesMudanca.delete(escutar);
    };
  }, [atualizar, habilitado]);

  return {
    emAnalise,
    reservado,
    total: emAnalise + reservado,
  };
}

export function useContadorPendentesApp(habilitado = true) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;
  const [contagem, definirContagem] = useState<ContagemCadastrosApp>({
    emAnalise: 0,
    devolvido: 0,
  });

  const atualizar = useCallback(async () => {
    if (!habilitado) {
      definirContagem({ emAnalise: 0, devolvido: 0 });
      return;
    }
    try {
      const res = await servicoClientes.contarCadastrosApp(escritorioId);
      definirContagem(res);
    } catch {
      // mantém contagem atual em erro transitório
    }
  }, [escritorioId, habilitado]);

  useEffect(() => {
    if (!habilitado) {
      definirContagem({ emAnalise: 0, devolvido: 0 });
      return;
    }
    void atualizar();
    const escutar = () => {
      void atualizar();
    };
    ouvintesMudanca.add(escutar);
    return () => {
      ouvintesMudanca.delete(escutar);
    };
  }, [atualizar, habilitado]);

  return contagem.emAnalise;
}

export function useFilaExpressRespostas(filtros: FiltrosExpressRespostas) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [respostas, definirRespostas] = useState<RespostaExpress[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [versao, definirVersao] = useState(0);

  const situacao = filtros.situacao ?? 'reservado';
  const busca = filtros.busca ?? '';
  const [buscaEfetiva, definirBuscaEfetiva] = useState('');

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      const limpa = busca.trim();
      const digitos = limpa.replace(/\D/g, '');
      const pareceCpf = /^[\d.\-\s]+$/.test(limpa);
      if (!limpa) {
        definirBuscaEfetiva('');
      } else if (pareceCpf) {
        if (digitos.length >= 3) definirBuscaEfetiva(limpa);
      } else if (limpa.length >= 3) {
        definirBuscaEfetiva(limpa);
      }
    }, 300);
    return () => window.clearTimeout(temporizador);
  }, [busca]);

  useEffect(() => {
    const atualizar = () => definirVersao((v) => v + 1);
    ouvintesMudanca.add(atualizar);
    return () => {
      ouvintesMudanca.delete(atualizar);
    };
  }, []);

  const carregar = useCallback(
    async (signal?: AbortSignal) => {
      definirCarregando(true);
      definirErro(null);
      try {
        const lista = await servicoClientes.listarExpressRespostas(
          escritorioId,
          {
            situacao,
            busca: buscaEfetiva || undefined,
            signal,
          },
        );
        if (signal?.aborted) return;
        definirRespostas(lista);
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
        definirErro(
          e instanceof Error ? e.message : 'Erro ao carregar respostas',
        );
      } finally {
        if (!signal?.aborted) {
          definirCarregando(false);
        }
      }
    },
    [escritorioId, situacao, buscaEfetiva, versao],
  );

  useEffect(() => {
    const controlador = new AbortController();
    void carregar(controlador.signal);
    return () => controlador.abort();
  }, [carregar]);

  return {
    respostas,
    carregando,
    erro,
    recarregar: () => void carregar(),
  };
}

export function useDetalheExpressResposta(respostaId: string | null) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [resposta, definirResposta] = useState<RespostaExpress | null>(null);
  const [carregando, definirCarregando] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!respostaId) {
      definirResposta(null);
      definirCarregando(false);
      definirErro(null);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const detalhe = await servicoClientes.obterExpressResposta(
        escritorioId,
        respostaId,
      );
      definirResposta(detalhe);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar resposta do Express',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, respostaId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const atualizarRegiao = useCallback(
    async (regiaoId: string) => {
      if (!respostaId) throw new Error('Resposta inválida');
      const atualizada = await servicoClientes.atualizarRegiaoExpressResposta(
        escritorioId,
        respostaId,
        regiaoId,
      );
      definirResposta(atualizada);
      emitirMudancaClientes();
      return atualizada;
    },
    [escritorioId, respostaId],
  );

  return {
    resposta,
    carregando,
    erro,
    recarregar: carregar,
    atualizarRegiao,
  };
}

export function useFilaValidacaoApp(filtros: FiltrosCadastroApp) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [cadastros, definirCadastros] = useState<CadastroApp[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [processandoId, definirProcessandoId] = useState<string | null>(null);

  const situacao = filtros.situacao ?? 'em_analise';
  const regiaoId = filtros.regiaoId ?? '';
  const enviadoPor = filtros.enviadoPor ?? '';

  const carregar = useCallback(
    async (signal?: AbortSignal) => {
      definirCarregando(true);
      definirErro(null);
      try {
        const lista = await servicoClientes.listarCadastrosApp(escritorioId, {
          situacao,
          regiaoId: regiaoId || undefined,
          enviadoPor: enviadoPor || undefined,
          signal,
        });
        if (signal?.aborted) return;
        definirCadastros(lista);
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
        definirErro(e instanceof Error ? e.message : 'Erro ao carregar fila');
      } finally {
        if (!signal?.aborted) {
          definirCarregando(false);
        }
      }
    },
    [escritorioId, situacao, regiaoId, enviadoPor],
  );

  useEffect(() => {
    const controlador = new AbortController();
    void carregar(controlador.signal);
    return () => controlador.abort();
  }, [carregar]);

  const salvarChecklist = useCallback(
    async (
      cadastroId: string,
      checklist: MarcacaoChecklist[],
    ) => {
      return servicoClientes.salvarChecklistApp(
        escritorioId,
        cadastroId,
        checklist,
      );
    },
    [escritorioId],
  );

  const aprovar = useCallback(
    async (
      cadastroId: string,
      opcoes?: { checklist?: MarcacaoChecklist[]; localidadeId?: string; localidadeNova?: string; rgp?: RgpServico; servico?: NovoServicoCliente },
    ) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientes.aprovar(
          escritorioId,
          cadastroId,
          opcoes,
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, carregar],
  );

  const devolver = useCallback(
    async (cadastroId: string, texto: string, checklist?: MarcacaoChecklist[]) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientes.devolver(
          escritorioId,
          cadastroId,
          texto,
          checklist,
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, carregar],
  );

  const encerrar = useCallback(
    async (cadastroId: string, texto: string) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientes.encerrar(
          escritorioId,
          cadastroId,
          texto,
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, carregar],
  );

  return {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar: () => void carregar(),
    salvarChecklist,
    aprovar,
    devolver,
    encerrar,
  };
}

export function useDetalheCadastroApp(cadastroId: string | null) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [cadastro, definirCadastro] = useState<CadastroApp | null>(null);
  const [carregando, definirCarregando] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(
    async (opcoes?: { silencioso?: boolean }) => {
      if (!cadastroId) {
        definirCadastro(null);
        definirCarregando(false);
        definirErro(null);
        return;
      }
      if (!opcoes?.silencioso) {
        definirCarregando(true);
      }
      definirErro(null);
      try {
        const detalhe = await servicoClientes.obterCadastroApp(
          escritorioId,
          cadastroId,
        );
        definirCadastro(detalhe);
      } catch (e) {
        definirErro(
          e instanceof Error ? e.message : 'Erro ao carregar cadastro do APP',
        );
      } finally {
        if (!opcoes?.silencioso) {
          definirCarregando(false);
        }
      }
    },
    [escritorioId, cadastroId],
  );

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return {
    cadastro,
    carregando,
    erro,
    recarregar: () => carregar(),
    recarregarSilencioso: () => carregar({ silencioso: true }),
  };
}

export function useConfiguracaoClientes() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [reservaExpressDias, definirReservaExpressDias] = useState<number>(30);
  const [tiposDocumento, definirTiposDocumento] = useState<TipoDocumento[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicoClientes.obterConfiguracao(escritorioId);
      definirReservaExpressDias(res.reservaExpressDias);
      definirTiposDocumento(res.tiposDocumento);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar configurações',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvarReservaExpressDias = useCallback(
    async (dias: number) => {
      const res = await servicoClientes.salvarConfiguracao(escritorioId, {
        reservaExpressDias: dias,
      });
      definirReservaExpressDias(res.reservaExpressDias);
      return res;
    },
    [escritorioId],
  );

  const salvarTiposDocumento = useCallback(
    async (tipos: TipoDocumento[]) => {
      const res = await servicoClientes.salvarConfiguracao(escritorioId, { tiposDocumento: tipos });
      definirTiposDocumento(res.tiposDocumento);
      return res.tiposDocumento;
    },
    [escritorioId],
  );

  const criarLocalidade = useCallback(
    (regiaoId: string, nome: string) =>
      servicoClientes.criarLocalidade(escritorioId, regiaoId, nome),
    [escritorioId],
  );

  const atualizarLocalidade = useCallback(
    (localidadeId: string, payload: { nome?: string; ativa?: boolean }) =>
      servicoClientes.atualizarLocalidade(escritorioId, localidadeId, payload),
    [escritorioId],
  );

  return {
    reservaExpressDias,
    carregando,
    erro,
    recarregar: carregar,
    salvarReservaExpressDias,
    tiposDocumento,
    salvarTiposDocumento,
    criarLocalidade,
    atualizarLocalidade,
  };
}

export function useBuscaClientes(termo: string, habilitado = true) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [resultados, definirResultados] = useState<Cliente[]>([]);
  const [buscando, definirBuscando] = useState(false);

  useEffect(() => {
    if (!habilitado) {
      definirResultados([]);
      definirBuscando(false);
      return;
    }

    const limpo = termo.trim();
    if (limpo.length < 2) {
      definirResultados([]);
      definirBuscando(false);
      return;
    }

    const controlador = new AbortController();
    definirBuscando(true);
    const temporizador = window.setTimeout(() => {
      servicoClientes
        .listar(escritorioId, {
          busca: limpo,
          situacao: 'todos',
          pagina: 1,
          porPagina: 12,
          signal: controlador.signal,
        })
        .then((resposta) => {
          if (controlador.signal.aborted) return;
          definirResultados(resposta.clientes.slice(0, 12));
          definirBuscando(false);
        })
        .catch(() => {
          if (controlador.signal.aborted) return;
          definirBuscando(false);
        });
    }, 300);

    return () => {
      controlador.abort();
      window.clearTimeout(temporizador);
    };
  }, [termo, habilitado, escritorioId]);

  return { resultados, buscando };
}
