import type {
  CargoApi,
  FiltrosAuditoriaApi,
  PayloadCriarCargoApi,
  PayloadCriarRegiaoApi,
  PayloadCriarRegimeApi,
  PayloadEditarCargoApi,
  PayloadEditarRegiaoApi,
  PayloadEditarRegimeApi,
  RegiaoApi,
  RegimeApi,
  RespostaAuditoriaApi,
} from '../../tipos';

export interface ServicoGestor {
  listarCargos(): Promise<CargoApi[]>;
  criarCargo(dados: PayloadCriarCargoApi): Promise<CargoApi | { cargoId: string }>;
  editarCargo(id: string, dados: PayloadEditarCargoApi): Promise<CargoApi | null>;

  listarRegioes(): Promise<RegiaoApi[]>;
  criarRegiao(dados: PayloadCriarRegiaoApi): Promise<RegiaoApi>;
  editarRegiao(id: string, dados: PayloadEditarRegiaoApi): Promise<RegiaoApi>;

  listarRegimes(): Promise<RegimeApi[]>;
  criarRegime(dados: PayloadCriarRegimeApi): Promise<RegimeApi>;
  editarRegime(id: string, dados: PayloadEditarRegimeApi): Promise<RegimeApi>;

  listarAuditoria(filtros?: FiltrosAuditoriaApi): Promise<RespostaAuditoriaApi>;
}
