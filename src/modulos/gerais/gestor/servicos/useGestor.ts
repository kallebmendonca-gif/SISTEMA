import { useCallback, useEffect, useState } from 'react';
import { useAcessos } from '../../../../nucleo/acessos';
import { servicosNucleo } from '../../../../nucleo/servicos';
import type {
  CargoApi,
  FiltrosAuditoriaApi,
  PayloadCriarCargoApi,
  PayloadCriarPerfilApi,
  PayloadCriarRegiaoApi,
  PayloadCriarRegimeApi,
  PayloadEditarCargoApi,
  PayloadEditarPerfilApi,
  PayloadEditarRegiaoApi,
  PayloadEditarRegimeApi,
  PerfilApi,
  PessoaEquipe,
  RegiaoApi,
  RegimeApi,
  RegistroAuditoriaApi,
} from '../../../../nucleo/tipos';

export function usePerfisGestor(habilitado = true) {
  const [perfis, definirPerfis] = useState<PerfilApi[]>([]);
  const [carregando, definirCarregando] = useState(habilitado);
  const [erro, definirErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!habilitado) {
      definirPerfis([]);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.gestor.listarPerfis();
      definirPerfis(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Não foi possível carregar os perfis.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [habilitado]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const criarPerfil = useCallback(
    async (dados: PayloadCriarPerfilApi) => {
      const res = await servicosNucleo.gestor.criarPerfil(dados);
      await recarregar();
      return res;
    },
    [recarregar],
  );

  const editarPerfil = useCallback(
    async (id: string, dados: PayloadEditarPerfilApi) => {
      const atualizado = await servicosNucleo.gestor.editarPerfil(id, dados);
      await recarregar();
      return atualizado;
    },
    [recarregar],
  );

  const apagarPerfil = useCallback(
    async (id: string) => {
      await servicosNucleo.gestor.apagarPerfil(id);
      await recarregar();
    },
    [recarregar],
  );

  return {
    perfis,
    carregando,
    erro,
    recarregar,
    criarPerfil,
    editarPerfil,
    apagarPerfil,
  };
}

export function useCargosGestor(habilitado = true) {
  const [cargos, definirCargos] = useState<CargoApi[]>([]);
  const [carregando, definirCarregando] = useState(habilitado);
  const [erro, definirErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!habilitado) {
      definirCargos([]);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.gestor.listarCargos();
      definirCargos(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Não foi possível carregar os cargos.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [habilitado]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const criarCargo = useCallback(
    async (dados: PayloadCriarCargoApi) => {
      const criado = await servicosNucleo.gestor.criarCargo(dados);
      await recarregar();
      return criado;
    },
    [recarregar],
  );

  const editarCargo = useCallback(
    async (id: string, dados: PayloadEditarCargoApi) => {
      const atualizado = await servicosNucleo.gestor.editarCargo(id, dados);
      await recarregar();
      return atualizado;
    },
    [recarregar],
  );

  return {
    cargos,
    carregando,
    erro,
    recarregar,
    criarCargo,
    editarCargo,
  };
}

export function useRegioesGestor(habilitado = true) {
  const { recarregarRegioes } = useAcessos();
  const [regioes, definirRegioes] = useState<RegiaoApi[]>([]);
  const [carregando, definirCarregando] = useState(habilitado);
  const [erro, definirErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!habilitado) {
      definirRegioes([]);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.gestor.listarRegioes();
      definirRegioes(lista);
    } catch (e) {
      definirErro(
        e instanceof Error
          ? e.message
          : 'Não foi possível carregar as regiões.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [habilitado]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const criarRegiao = useCallback(
    async (dados: PayloadCriarRegiaoApi) => {
      const criada = await servicosNucleo.gestor.criarRegiao(dados);
      await Promise.all([recarregar(), recarregarRegioes()]);
      return criada;
    },
    [recarregar, recarregarRegioes],
  );

  const editarRegiao = useCallback(
    async (id: string, dados: PayloadEditarRegiaoApi) => {
      const atualizada = await servicosNucleo.gestor.editarRegiao(id, dados);
      await Promise.all([recarregar(), recarregarRegioes()]);
      return atualizada;
    },
    [recarregar, recarregarRegioes],
  );

  return {
    regioes,
    carregando,
    erro,
    recarregar,
    criarRegiao,
    editarRegiao,
  };
}

export function useRegimesGestor(habilitado = true) {
  const [regimes, definirRegimes] = useState<RegimeApi[]>([]);
  const [carregando, definirCarregando] = useState(habilitado);
  const [erro, definirErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    if (!habilitado) {
      definirRegimes([]);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.gestor.listarRegimes();
      definirRegimes(lista);
    } catch (e) {
      definirErro(
        e instanceof Error
          ? e.message
          : 'Não foi possível carregar os regimes.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [habilitado]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const criarRegime = useCallback(
    async (dados: PayloadCriarRegimeApi) => {
      const criado = await servicosNucleo.gestor.criarRegime(dados);
      await recarregar();
      return criado;
    },
    [recarregar],
  );

  const editarRegime = useCallback(
    async (id: string, dados: PayloadEditarRegimeApi) => {
      const atualizado = await servicosNucleo.gestor.editarRegime(id, dados);
      await recarregar();
      return atualizado;
    },
    [recarregar],
  );

  return {
    regimes,
    carregando,
    erro,
    recarregar,
    criarRegime,
    editarRegime,
  };
}

export function useAuditoriaGestor(
  filtros: Omit<FiltrosAuditoriaApi, 'antes'>,
  habilitado = true,
) {
  const [registros, definirRegistros] = useState<RegistroAuditoriaApi[]>([]);
  const [mais, definirMais] = useState(false);
  const [carregando, definirCarregando] = useState(habilitado);
  const [carregandoMais, definirCarregandoMais] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);

  const entidade = filtros.entidade ?? '';
  const acao = filtros.acao ?? '';
  const autor = filtros.autor ?? '';
  const entidadeId = filtros.entidade_id ?? '';
  const de = filtros.de ?? '';
  const ate = filtros.ate ?? '';

  const recarregar = useCallback(async () => {
    if (!habilitado) {
      definirRegistros([]);
      definirMais(false);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicosNucleo.gestor.listarAuditoria({
        entidade: entidade || undefined,
        acao: acao || undefined,
        autor: autor || undefined,
        entidade_id: entidadeId || undefined,
        de: de || undefined,
        ate: ate || undefined,
      });
      definirRegistros(res.registros);
      definirMais(res.mais);
    } catch (e) {
      definirErro(
        e instanceof Error
          ? e.message
          : 'Não foi possível carregar a auditoria.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [habilitado, entidade, acao, autor, entidadeId, de, ate]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const carregarMais = useCallback(async () => {
    if (!habilitado || !mais || registros.length === 0 || carregandoMais) return;
    const ultimo = registros[registros.length - 1];
    definirCarregandoMais(true);
    definirErro(null);
    try {
      const res = await servicosNucleo.gestor.listarAuditoria({
        entidade: entidade || undefined,
        acao: acao || undefined,
        autor: autor || undefined,
        entidade_id: entidadeId || undefined,
        de: de || undefined,
        ate: ate || undefined,
        antes: ultimo.id,
      });
      definirRegistros((anteriores) => {
        const existentes = new Set(anteriores.map((r) => r.id));
        const novos = res.registros.filter((r) => !existentes.has(r.id));
        return [...anteriores, ...novos];
      });
      definirMais(res.mais);
    } catch (e) {
      definirErro(
        e instanceof Error
          ? e.message
          : 'Não foi possível carregar mais registros.',
      );
    } finally {
      definirCarregandoMais(false);
    }
  }, [
    habilitado,
    mais,
    registros,
    carregandoMais,
    entidade,
    acao,
    autor,
    entidadeId,
    de,
    ate,
  ]);

  return {
    registros,
    mais,
    carregando,
    carregandoMais,
    erro,
    recarregar,
    carregarMais,
  };
}

export function useAutoresAuditoria(
  escritorioId: string,
  habilitado = true,
) {
  const [pessoas, definirPessoas] = useState<PessoaEquipe[]>([]);

  useEffect(() => {
    if (!habilitado) return;
    let cancelado = false;
    servicosNucleo.equipe
      .listarPessoas(escritorioId, { acesso: 'todos' })
      .then((lista) => {
        if (!cancelado) definirPessoas(lista);
      })
      .catch(() => {
        if (!cancelado) definirPessoas([]);
      });
    return () => {
      cancelado = true;
    };
  }, [escritorioId, habilitado]);

  return pessoas;
}
