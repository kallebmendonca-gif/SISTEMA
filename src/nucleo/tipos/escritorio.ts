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
  /** o ano em que o ciclo termina; o nome é o biênio (rotuloCiclo: 2027 → 2026-2027) */
  id: string;
  campanha: ConfiguracaoCampanhaDefeso | null;
  campos: string[];
  itemDeMenuProprio: boolean;
  /** Metade = valor por parcela (só honorários: as taxas vão à parte), cobrado em cada parcela ou o total na 1ª; Aditivo/Manutenção = valor na 1ª parcela ou dividido */
  honorarios?: HonorariosCiclo;
}

export interface HonorariosCiclo {
  metade: number | null;
  metadeParcelas: number[];
  manutencao: number | null;
  metadeCobranca: 'primeira' | 'dividir';
  manutencaoCobranca: 'primeira' | 'dividir';
}

/** atraso das parcelas: prazo depois do recebimento, multa e juros ao mês (do gestor) */
export interface ConfiguracaoCobranca {
  prazoHoras: number;
  multa: number;
  jurosMes: number;
}

export interface ConfiguracaoDefeso {
  menuUnificado: boolean;
  ciclos: CicloDefesoConfig[];
  /** o ciclo que recebe os clientes novos */
  cicloEntrada: string | null;
  /** portarias que a base escolhe ao colocar o cliente no ciclo */
  portarias: PortariaDefeso[];
}

/** início e fim do defeso em DD/MM; fim antes do início (atravessa o ano) = biênio */
export interface PortariaDefeso {
  id: string;
  numero: string;
  agua: 'doce' | 'salgada';
  inicio: string | null;
  fim: string | null;
  ativa: boolean;
  /** períodos do 1º recebimento cadastrados: "2028" ou "2028-2029" */
  periodos: string[];
  parcelas: number | null;
}

export interface OpcaoConfig {
  id: string;
  rotulo: string;
  ativo?: boolean;
}

/** listas do Previdenciário: o que a base escolhe ao abrir o serviço */
export interface ConfiguracaoPrevidenciario {
  beneficios: OpcaoConfig[];
  categorias: OpcaoConfig[];
  provas: OpcaoConfig[];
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
  previdenciario: ConfiguracaoPrevidenciario;
  closer: ConfiguracaoCloser;
  cobranca: ConfiguracaoCobranca;
  clientes: ConfiguracaoClientes;
}

/** o que o gestor abre ou fecha no botão Cadastrar cliente: o Defeso e os benefícios que se inativam
 * (os outros benefícios do Previdenciário estão sempre abertos) */
export const BENEFICIOS_INATIVAVEIS = ['bpc_loas', 'salario_maternidade'] as const;
export const OPCOES_CADASTRO = ['defeso', ...BENEFICIOS_INATIVAVEIS] as const;
export type SetorCadastro = (typeof OPCOES_CADASTRO)[number];

export interface ConfiguracaoClientes {
  cadastroManual: SetorCadastro[];
}

/** setor que o produto vendido pelo closer abre */
export type SetorProduto = 'defeso' | 'previdenciario' | 'judicial' | 'recursos';

export interface ProdutoCloser {
  id: string;
  nome: string;
  valor: number;
  setor: SetorProduto;
  ativo: boolean;
}

/** motivo de desqualificação da venda; "Motivo diverso" é fixo (o detalhe é o motivo) */
export interface MotivoDesqualificacao {
  id: string;
  rotulo: string;
  ativo: boolean;
}

export interface ConfiguracaoCloser {
  produtos: ProdutoCloser[];
  motivosDesqualificacao: MotivoDesqualificacao[];
  /** marcos da barra de meta, em % (padrão 70, 80, 90 e 100) */
  marcos: number[];
  /** dias desde a assinatura para a venda chegar ao setor (padrão 30) */
  prazoPosVenda: number;
}
