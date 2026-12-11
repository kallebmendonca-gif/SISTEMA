import { useCallback, useEffect, useState } from 'react';
import {
  useEscopoPermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import type {
  ArquivoAcervoCliente,
  CadastroApp,
  Cliente,
  ConfiguracaoClientes,
  DadosFormularioCliente,
  EventoHistoricoCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
  ResumoFinanceiroCliente,
} from '../tipos';
import { servicoClientesModulo } from './provedorClientes';

type OuvinteMudanca = () => void;
const ouvintesMudanca = new Set<OuvinteMudanca>();

function emitirMudancaClientes() {
  ouvintesMudanca.forEach((fn) => fn());
}

export function useListaClientes(filtros: Omit<FiltrosClientes, 'unidadesPermitidas'>) {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escopo = useEscopoPermissao('clientes:cliente:ver');
  const escritorioId = config.escritorio.id;

  const [clientes, definirClientes] = useState<Cliente[]>([]);
  const [resumosFinanceiros, definirResumosFinanceiros] = useState<
    Record<string, ResumoFinanceiroCliente>
  >({});
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [versao, definirVersao] = useState(0);

  useEffect(() => {
    const atualizar = () => definirVersao((v) => v + 1);
    ouvintesMudanca.add(atualizar);
    return () => {
      ouvintesMudanca.delete(atualizar);
    };
  }, []);

  const busca = filtros.busca ?? '';
  const regiaoId = filtros.regiaoId ?? '';
  const situacao = filtros.situacao ?? '';
  const nivelGov = filtros.nivelGov ?? '';
  const comPendencia = Boolean(filtros.comPendencia);
  const unidadesChave =
    escopo === 'minhas-unidades' && usuario ? usuario.unidades.join(',') : '*';

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const unidadesPermitidas =
        unidadesChave === '*' ? undefined : unidadesChave.split(',').filter(Boolean);
      const [lista, resumos] = await Promise.all([
        servicoClientesModulo.listar(escritorioId, {
          busca,
          regiaoId,
          situacao,
          nivelGov,
          comPendencia,
          unidadesPermitidas,
        }),
        servicoClientesModulo.obterResumosFinanceiros(escritorioId),
      ]);
      definirClientes(lista);
      definirResumosFinanceiros(resumos);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar clientes');
    } finally {
      definirCarregando(false);
    }
  }, [
    escritorioId,
    busca,
    regiaoId,
    situacao,
    nivelGov,
    comPendencia,
    unidadesChave,
    versao,
  ]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return {
    clientes,
    resumosFinanceiros,
    carregando,
    erro,
    recarregar: carregar,
  };
}

export function useFichaCliente(clienteId: string | undefined) {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escritorioId = config.escritorio.id;

  const [cliente, definirCliente] = useState<Cliente | null>(null);
  const [acervo, definirAcervo] = useState<ArquivoAcervoCliente[]>([]);
  const [historico, definirHistorico] = useState<EventoHistoricoCliente[]>([]);
  const [resumoFinanceiro, definirResumoFinanceiro] =
    useState<ResumoFinanceiroCliente>({
      saldoRemanescente: 0,
      servicosAtivos: [],
    });
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!clienteId) {
      definirCliente(null);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const [cli, arqs, hist, resumos] = await Promise.all([
        servicoClientesModulo.obter(escritorioId, clienteId),
        servicoClientesModulo.listarAcervo(escritorioId, clienteId),
        servicoClientesModulo.listarHistorico(escritorioId, clienteId),
        servicoClientesModulo.obterResumosFinanceiros(escritorioId),
      ]);
      definirCliente(cli);
      definirAcervo(arqs);
      definirHistorico(hist);
      definirResumoFinanceiro(
        resumos[clienteId] ?? { saldoRemanescente: 0, servicosAtivos: [] },
      );
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar cliente');
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, clienteId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const revelarSenhaGov = useCallback(async () => {
    if (!clienteId) throw new Error('Cliente inválido');
    const resultado = await servicoClientesModulo.revelarSenhaGov(
      escritorioId,
      clienteId,
      usuario?.nome ?? 'Usuário',
    );
    definirHistorico((atual) => [resultado.evento, ...atual]);
    return resultado.senha;
  }, [escritorioId, clienteId, usuario?.nome]);

  return {
    cliente,
    acervo,
    historico,
    resumoFinanceiro,
    carregando,
    erro,
    recarregar: carregar,
    revelarSenhaGov,
  };
}

export function useAcoesCliente() {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escritorioId = config.escritorio.id;

  const buscarPorCpf = useCallback(
    (cpf: string) => servicoClientesModulo.buscarPorCpf(escritorioId, cpf),
    [escritorioId],
  );

  const criarCliente = useCallback(
    async (dados: DadosFormularioCliente) => {
      const criado = await servicoClientesModulo.criar(
        escritorioId,
        dados,
        usuario?.nome ?? 'Usuário',
      );
      emitirMudancaClientes();
      return criado;
    },
    [escritorioId, usuario?.nome],
  );

  const atualizarCliente = useCallback(
    async (clienteId: string, dados: DadosFormularioCliente) => {
      const atualizado = await servicoClientesModulo.atualizar(
        escritorioId,
        clienteId,
        dados,
        usuario?.nome ?? 'Usuário',
      );
      emitirMudancaClientes();
      return atualizado;
    },
    [escritorioId, usuario?.nome],
  );

  const consultarCep = useCallback(
    (cep: string) => servicoClientesModulo.consultarCep(cep),
    [],
  );

  return { buscarPorCpf, criarCliente, atualizarCliente, consultarCep };
}

export function useContadorPendentesApp() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;
  const [total, definirTotal] = useState(0);

  const atualizar = useCallback(async () => {
    const qtd = await servicoClientesModulo.contarPendentesApp(escritorioId);
    definirTotal(qtd);
  }, [escritorioId]);

  useEffect(() => {
    void atualizar();
    const escutar = () => {
      void atualizar();
    };
    ouvintesMudanca.add(escutar);
    return () => {
      ouvintesMudanca.delete(escutar);
    };
  }, [atualizar]);

  return total;
}

export function useFilaValidacaoApp(filtros: FiltrosCadastroApp) {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const escritorioId = config.escritorio.id;

  const [cadastros, definirCadastros] = useState<CadastroApp[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);
  const [processandoId, definirProcessandoId] = useState<string | null>(null);

  const situacao = filtros.situacao ?? '';
  const regiaoId = filtros.regiaoId ?? '';
  const funcionarioId = filtros.funcionarioId ?? '';

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicoClientesModulo.listarCadastrosApp(
        escritorioId,
        { situacao, regiaoId, funcionarioId },
      );
      definirCadastros(lista);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar fila');
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, situacao, regiaoId, funcionarioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const atualizarChecklist = useCallback(
    async (cadastroId: string, checklist: CadastroApp['checklist']) => {
      const atualizado = await servicoClientesModulo.atualizarChecklistApp(
        escritorioId,
        cadastroId,
        checklist,
      );
      definirCadastros((lista) =>
        lista.map((c) => (c.id === cadastroId ? atualizado : c)),
      );
      return atualizado;
    },
    [escritorioId],
  );

  const aprovar = useCallback(
    async (cadastroId: string) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientesModulo.aprovar(
          escritorioId,
          cadastroId,
          usuario?.nome ?? 'Usuário',
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, usuario?.nome, carregar],
  );

  const aprovarEmLote = useCallback(
    async (ids: string[]) => {
      definirProcessandoId('lote');
      try {
        const res = await servicoClientesModulo.aprovarEmLote(
          escritorioId,
          ids,
          usuario?.nome ?? 'Usuário',
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, usuario?.nome, carregar],
  );

  const devolver = useCallback(
    async (cadastroId: string, observacao: string) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientesModulo.devolver(
          escritorioId,
          cadastroId,
          observacao,
          usuario?.nome ?? 'Usuário',
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, usuario?.nome, carregar],
  );

  const encerrar = useCallback(
    async (cadastroId: string, motivo: string) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientesModulo.encerrar(
          escritorioId,
          cadastroId,
          motivo,
          usuario?.nome ?? 'Usuário',
        );
        emitirMudancaClientes();
        await carregar();
        return res;
      } finally {
        definirProcessandoId(null);
      }
    },
    [escritorioId, usuario?.nome, carregar],
  );

  const reenviar = useCallback(
    async (cadastroId: string) => {
      definirProcessandoId(cadastroId);
      try {
        const res = await servicoClientesModulo.reenviarApp(
          escritorioId,
          cadastroId,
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

  const obterClienteExistente = useCallback(
    (clienteId: string) =>
      servicoClientesModulo.obter(escritorioId, clienteId),
    [escritorioId],
  );

  return {
    cadastros,
    carregando,
    erro,
    processandoId,
    recarregar: carregar,
    atualizarChecklist,
    aprovar,
    aprovarEmLote,
    devolver,
    encerrar,
    reenviar,
    obterClienteExistente,
  };
}

export function useConfiguracaoClientes() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [configClientes, definirConfigClientes] =
    useState<ConfiguracaoClientes | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    try {
      const c = await servicoClientesModulo.obterConfiguracao(escritorioId);
      definirConfigClientes(c);
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvar = useCallback(
    async (nova: ConfiguracaoClientes) => {
      definirSalvando(true);
      try {
        const atualizada = await servicoClientesModulo.atualizarConfiguracao(
          escritorioId,
          nova,
        );
        definirConfigClientes(atualizada);
        return atualizada;
      } finally {
        definirSalvando(false);
      }
    },
    [escritorioId],
  );

  return { configClientes, carregando, salvando, salvar, recarregar: carregar };
}
