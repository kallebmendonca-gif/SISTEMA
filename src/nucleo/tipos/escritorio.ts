import type { ModoTema } from '../../design-system/temas';

export interface Unidade {
  id: string;
  escritorioId: string;
  nome: string;
  tipo: string; // Ex.: 'Região', 'Sede', 'Filial' — sempre vindo da configuracao
}

export interface ConfiguracaoCampanhaDefeso {
  ativa: boolean;
  contaParaMeta: 'clientes' | 'validados-no-prazo';
}

export interface CicloDefesoConfig {
  id: string;
  rotulo: string;
  campanha: ConfiguracaoCampanhaDefeso | null;
  campos: string[];
  itemDeMenuProprio: boolean;
}

export interface ConfiguracaoDefeso {
  menuUnificado: boolean;
  ciclos: CicloDefesoConfig[];
}

export interface SecaoMenuConfig {
  id: string;
  rotulo: string;
  ordem: number;
}

export interface ConfiguracaoCasca {
  navegacao: 'lateral' | 'topo';
  secoes: SecaoMenuConfig[];
}

export interface Escritorio {
  id: string;
  nome: string;
  temaId: string;
  modulosAtivos: string[];
  rotulos: Record<string, string>;
}

export interface ConfigEscritorio {
  escritorio: Escritorio;
  modoTema: ModoTema;
  casca: ConfiguracaoCasca;
  unidades: Unidade[];
  defeso: ConfiguracaoDefeso;
}
