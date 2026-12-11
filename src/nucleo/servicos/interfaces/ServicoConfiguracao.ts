import type { CicloDefesoConfig, ConfigEscritorio } from '../../tipos';

export interface ServicoConfiguracao {
  obterConfiguracao(temaId: string): Promise<ConfigEscritorio>;
  alternarModulo(
    temaId: string,
    moduloId: string,
    ativo: boolean,
  ): Promise<ConfigEscritorio>;
  atualizarCicloDefeso(
    temaId: string,
    cicloId: string,
    parcial: Partial<CicloDefesoConfig>,
  ): Promise<ConfigEscritorio>;
  criarCicloDefeso(
    temaId: string,
    ciclo: CicloDefesoConfig,
  ): Promise<ConfigEscritorio>;
  alternarMenuUnificadoDefeso(
    temaId: string,
    unificado: boolean,
  ): Promise<ConfigEscritorio>;
}
