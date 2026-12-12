import { useCallback, useEffect, useState } from 'react';
import { somenteDigitos } from '../../../../design-system/utilitarios/mascaras';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { servicosNucleo } from '../../../../nucleo/servicos';
import type {
  CargoApi,
  FiltrosEquipe,
  PayloadCriarPessoaEquipe,
  PayloadEditarPessoaEquipe,
  PayloadRegistrarPromocaoEquipe,
  PayloadSalvarAcessoEquipe,
  PayloadSalvarFolhaEquipe,
  PayloadSalvarParceiroEquipe,
  PerfilApi,
  PessoaEquipe,
  RegimeApi,
} from '../../../../nucleo/tipos';

function deveEnviarBusca(busca?: string): string | undefined {
  const limpa = busca?.trim() ?? '';
  if (!limpa) return undefined;
  if (limpa.includes('@')) return limpa.length >= 3 ? limpa : undefined;
  if (/^[\d.\-\s/]+$/.test(limpa)) {
    const digitos = somenteDigitos(limpa);
    return digitos.length >= 3 ? digitos : undefined;
  }
  return limpa.length >= 3 ? limpa : undefined;
}

export function useEquipe(filtros: FiltrosEquipe = {}) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const buscaEfetiva = deveEnviarBusca(filtros.busca);
  const acesso = filtros.acesso ?? 'todos';

  const [pessoas, definirPessoas] = useState<PessoaEquipe[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.equipe.listarPessoas(escritorioId, {
        busca: buscaEfetiva,
        acesso,
      });
      definirPessoas(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar a equipe.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, buscaEfetiva, acesso]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { pessoas, carregando, erro, recarregar: carregar };
}

export function usePerfisEquipe(ativo = true) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [perfis, definirPerfis] = useState<PerfilApi[]>([]);
  const [carregando, definirCarregando] = useState(ativo);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!ativo) {
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.equipe.listarPerfis(escritorioId);
      definirPerfis(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar os perfis.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, ativo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { perfis, carregando, erro, recarregar: carregar };
}

export function useRegimesEquipe(ativo = true) {
  const [regimes, definirRegimes] = useState<RegimeApi[]>([]);
  const [carregando, definirCarregando] = useState(ativo);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!ativo) {
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.equipe.listarRegimes();
      definirRegimes(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar os regimes.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [ativo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { regimes, carregando, erro, recarregar: carregar };
}

export function useCargosEquipe(ativo = true) {
  const [cargos, definirCargos] = useState<CargoApi[]>([]);
  const [carregando, definirCarregando] = useState(ativo);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!ativo) {
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.equipe.listarCargos();
      definirCargos(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar os cargos.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [ativo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { cargos, carregando, erro, recarregar: carregar };
}

export function useCriarPessoaEquipe() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const criarPessoa = useCallback(
    (dados: PayloadCriarPessoaEquipe) =>
      servicosNucleo.equipe.criarPessoa(escritorioId, dados),
    [escritorioId],
  );

  return { criarPessoa };
}

export function usePessoaEquipe(pessoaId?: string) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [pessoa, definirPessoa] = useState<PessoaEquipe | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!pessoaId) {
      definirPessoa(null);
      definirCarregando(false);
      return;
    }
    definirCarregando(true);
    definirErro(null);
    try {
      const encontrada = await servicosNucleo.equipe.obterPessoa(
        escritorioId,
        pessoaId,
      );
      definirPessoa(encontrada);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar a ficha da pessoa.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId, pessoaId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const atualizarSilenciosamente = useCallback(async () => {
    if (!pessoaId) return;
    try {
      const atualizada = await servicosNucleo.equipe.obterPessoa(
        escritorioId,
        pessoaId,
      );
      if (atualizada) definirPessoa(atualizada);
    } catch {
      // Mantem estado mais recente ja recebido na mutacao
    }
  }, [escritorioId, pessoaId]);

  const editarPessoa = useCallback(
    async (dados: PayloadEditarPessoaEquipe) => {
      if (!pessoaId) return null;
      const atualizada = await servicosNucleo.equipe.editarPessoa(
        escritorioId,
        pessoaId,
        dados,
      );
      definirPessoa((anterior) => ({
        ...atualizada,
        folha:
          atualizada.folha !== undefined ? atualizada.folha : anterior?.folha,
        parceiro:
          atualizada.parceiro !== undefined
            ? atualizada.parceiro
            : anterior?.parceiro,
        historico: atualizada.historico ?? anterior?.historico,
      }));
      void atualizarSilenciosamente();
      return atualizada;
    },
    [escritorioId, pessoaId, atualizarSilenciosamente],
  );

  const salvarAcesso = useCallback(
    async (dados: PayloadSalvarAcessoEquipe) => {
      if (!pessoaId) return null;
      const resposta = await servicosNucleo.equipe.salvarAcesso(
        escritorioId,
        pessoaId,
        dados,
      );
      definirPessoa((anterior) => ({
        ...resposta.pessoa,
        folha:
          resposta.pessoa.folha !== undefined
            ? resposta.pessoa.folha
            : anterior?.folha,
        parceiro:
          resposta.pessoa.parceiro !== undefined
            ? resposta.pessoa.parceiro
            : anterior?.parceiro,
        historico: resposta.pessoa.historico ?? anterior?.historico,
      }));
      void atualizarSilenciosamente();
      return resposta;
    },
    [escritorioId, pessoaId, atualizarSilenciosamente],
  );

  const gerarSenhaProvisoria = useCallback(async () => {
    if (!pessoaId) return null;
    const resposta = await servicosNucleo.equipe.gerarSenhaProvisoria(
      escritorioId,
      pessoaId,
    );
    if (resposta.pessoa) {
      definirPessoa((anterior) => ({
        ...resposta.pessoa!,
        folha:
          resposta.pessoa!.folha !== undefined
            ? resposta.pessoa!.folha
            : anterior?.folha,
        parceiro:
          resposta.pessoa!.parceiro !== undefined
            ? resposta.pessoa!.parceiro
            : anterior?.parceiro,
        historico: resposta.pessoa!.historico ?? anterior?.historico,
      }));
    }
    void atualizarSilenciosamente();
    return resposta;
  }, [escritorioId, pessoaId, atualizarSilenciosamente]);

  const desativarAcesso = useCallback(async () => {
    if (!pessoaId) return null;
    const atualizada = await servicosNucleo.equipe.desativarAcesso(
      escritorioId,
      pessoaId,
    );
    definirPessoa((anterior) => ({
      ...atualizada,
      folha:
        atualizada.folha !== undefined ? atualizada.folha : anterior?.folha,
      parceiro:
        atualizada.parceiro !== undefined
          ? atualizada.parceiro
          : anterior?.parceiro,
      historico: atualizada.historico ?? anterior?.historico,
    }));
    void atualizarSilenciosamente();
    return atualizada;
  }, [escritorioId, pessoaId, atualizarSilenciosamente]);

  const reativarAcesso = useCallback(async () => {
    if (!pessoaId) return null;
    const atualizada = await servicosNucleo.equipe.reativarAcesso(
      escritorioId,
      pessoaId,
    );
    definirPessoa((anterior) => ({
      ...atualizada,
      folha:
        atualizada.folha !== undefined ? atualizada.folha : anterior?.folha,
      parceiro:
        atualizada.parceiro !== undefined
          ? atualizada.parceiro
          : anterior?.parceiro,
      historico: atualizada.historico ?? anterior?.historico,
    }));
    void atualizarSilenciosamente();
    return atualizada;
  }, [escritorioId, pessoaId, atualizarSilenciosamente]);

  const salvarFolha = useCallback(
    async (dados: PayloadSalvarFolhaEquipe) => {
      if (!pessoaId) return null;
      const folha = await servicosNucleo.equipe.salvarFolha(pessoaId, dados);
      definirPessoa((anterior) =>
        anterior
          ? {
              ...anterior,
              folha,
              cargo: folha.cargo,
              naFolha: !folha.desligamento,
            }
          : anterior,
      );
      void atualizarSilenciosamente();
      return folha;
    },
    [pessoaId, atualizarSilenciosamente],
  );

  const registrarPromocao = useCallback(
    async (dados: PayloadRegistrarPromocaoEquipe) => {
      if (!pessoaId) return null;
      const folha = await servicosNucleo.equipe.registrarPromocao(
        pessoaId,
        dados,
      );
      if (folha) {
        definirPessoa((anterior) =>
          anterior
            ? {
                ...anterior,
                folha,
                cargo: folha.cargo,
                naFolha: !folha.desligamento,
              }
            : anterior,
        );
      }
      await atualizarSilenciosamente();
      return folha;
    },
    [pessoaId, atualizarSilenciosamente],
  );

  const salvarParceiro = useCallback(
    async (dados: PayloadSalvarParceiroEquipe) => {
      if (!pessoaId) return null;
      const parceiro = await servicosNucleo.equipe.salvarParceiro(
        pessoaId,
        dados,
      );
      definirPessoa((anterior) =>
        anterior
          ? {
              ...anterior,
              parceiro,
              parceiroTipo: parceiro.tipo,
              parceiroAtivo: parceiro.ativo,
            }
          : anterior,
      );
      void atualizarSilenciosamente();
      return parceiro;
    },
    [pessoaId, atualizarSilenciosamente],
  );

  return {
    pessoa,
    carregando,
    erro,
    recarregar: carregar,
    editarPessoa,
    salvarAcesso,
    gerarSenhaProvisoria,
    desativarAcesso,
    reativarAcesso,
    salvarFolha,
    registrarPromocao,
    salvarParceiro,
  };
}
