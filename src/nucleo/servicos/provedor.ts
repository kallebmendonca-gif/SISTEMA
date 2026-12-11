import type {
  ServicoAcessos,
  ServicoClientes,
  ServicoConfiguracao,
  ServicoEquipe,
} from './interfaces';
import {
  servicoAcessosMock,
  servicoClientesMock,
  servicoConfiguracaoMock,
  servicoEquipeMock,
} from './mock/servicosMock';

export interface RegistroServicos {
  acessos: ServicoAcessos;
  configuracao: ServicoConfiguracao;
  equipe: ServicoEquipe;
  clientes: ServicoClientes;
}

// Ponto unico de injecao: na Fase 2, basta trocar as implementacoes mock por API real aqui.
export const servicosNucleo: RegistroServicos = {
  acessos: servicoAcessosMock,
  configuracao: servicoConfiguracaoMock,
  equipe: servicoEquipeMock,
  clientes: servicoClientesMock,
};
