import { useCallback, useEffect, useState } from 'react';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { servicosNucleo } from '../../../../nucleo/servicos';
import type {
  EstadoVinculo,
  PessoaEquipe,
  TipoVinculoChave,
} from '../../../../nucleo/tipos';

export function useEquipe() {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [pessoas, definirPessoas] = useState<PessoaEquipe[]>([]);
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const lista = await servicosNucleo.equipe.listarPessoas(escritorioId);
      definirPessoas(lista);
    } catch (e) {
      definirErro(
        e instanceof Error ? e.message : 'Erro ao carregar a equipe.',
      );
    } finally {
      definirCarregando(false);
    }
  }, [escritorioId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { pessoas, carregando, erro, recarregar: carregar };
}

export function usePessoaEquipe(pessoaId?: string) {
  const { config } = useConfiguracao();
  const escritorioId = config.escritorio.id;

  const [pessoa, definirPessoa] = useState<PessoaEquipe | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [salvandoVinculo, definirSalvandoVinculo] =
    useState<TipoVinculoChave | null>(null);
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

  const alterarVinculo = useCallback(
    async (tipoVinculo: TipoVinculoChave, novoEstado: EstadoVinculo) => {
      if (!pessoaId) return null;
      definirSalvandoVinculo(tipoVinculo);
      try {
        const atualizada = await servicosNucleo.equipe.alterarEstadoVinculo(
          escritorioId,
          pessoaId,
          tipoVinculo,
          novoEstado,
        );
        definirPessoa(atualizada);
        return atualizada;
      } finally {
        definirSalvandoVinculo(null);
      }
    },
    [escritorioId, pessoaId],
  );

  return {
    pessoa,
    carregando,
    salvandoVinculo,
    erro,
    recarregar: carregar,
    alterarVinculo,
  };
}
