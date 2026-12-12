import type {
  RegiaoApi,
  RespostaEuApi,
  RespostaLoginApi,
} from '../../tipos';
import type { ServicoEquipe } from '../interfaces';
import {
  limparSessaoArmazenada,
  requisitarApi,
  salvarSessaoArmazenada,
} from './clienteApi';

export const servicoSessaoApi = {
  async entrar(email: string, senha: string): Promise<RespostaLoginApi> {
    const resposta = await requisitarApi<RespostaLoginApi>('/sessao', {
      metodo: 'POST',
      corpo: { email, senha },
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
  async listarPessoas() {
    return [];
  },

  async obterPessoa() {
    return null;
  },

  async alterarEstadoVinculo() {
    throw new Error('Operação indisponível no momento.');
  },
};
