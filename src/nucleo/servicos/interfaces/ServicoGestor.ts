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
  RegiaoApi,
  RegimeApi,
  RespostaAuditoriaApi,
} from '../../tipos';

export interface ServicoGestor {
  listarPerfis(): Promise<PerfilApi[]>;
  criarPerfil(dados: PayloadCriarPerfilApi): Promise<{ perfilId: string }>;
  editarPerfil(id: string, dados: PayloadEditarPerfilApi): Promise<PerfilApi>;
  apagarPerfil(id: string): Promise<void>;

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
