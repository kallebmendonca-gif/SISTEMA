import { servicoEquipeApi, servicoSessaoApi } from './api/servicosNucleoApi';
import type { ServicoEquipe } from './interfaces';

export interface RegistroServicos {
  sessao: typeof servicoSessaoApi;
  equipe: ServicoEquipe;
}

export const servicosNucleo: RegistroServicos = {
  sessao: servicoSessaoApi,
  equipe: servicoEquipeApi,
};
