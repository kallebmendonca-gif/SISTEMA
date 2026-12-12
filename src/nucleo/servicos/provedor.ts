import {
  servicoEquipeApi,
  servicoGestorApi,
  servicoSessaoApi,
} from './api/servicosNucleoApi';
import type { ServicoEquipe, ServicoGestor } from './interfaces';

export interface RegistroServicos {
  sessao: typeof servicoSessaoApi;
  equipe: ServicoEquipe;
  gestor: ServicoGestor;
}

export const servicosNucleo: RegistroServicos = {
  sessao: servicoSessaoApi,
  equipe: servicoEquipeApi,
  gestor: servicoGestorApi,
};
