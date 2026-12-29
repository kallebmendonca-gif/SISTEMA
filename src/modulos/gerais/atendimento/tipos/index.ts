import type { ConexaoAoVivo } from '../../../../nucleo/servicos/aoVivo';

export type SituacaoSenha = 'fila' | 'chamando' | 'atendendo' | 'concluido' | 'ausente' | 'cancelado';
export type SituacaoAgendamento = 'marcado' | 'chegou' | 'faltou' | 'cancelado';

export interface ItemConfiguracao {
  id: string;
  rotulo: string;
  ativo: boolean;
}
export interface GuicheAtendimento extends ItemConfiguracao {
  simultaneos: number;
}
export interface PrioridadeAtendimento extends ItemConfiguracao {
  letra: string;
}

export interface SenhaAtendimento {
  id: string;
  codigo: string;
  prioridade: string;
  nome: string;
  cpf: string | null;
  observacao: string;
  clienteId: string | null;
  situacao: SituacaoSenha;
  setor: string;
  guiche: string | null;
  atendente: string | null;
  horaMarcada: string | null;
  chegouEm: string;
  chamadoEm: string | null;
  iniciadoEm: string | null;
  encerradoEm: string | null;
}

export interface Agendamento {
  id: string;
  dia: string;
  hora: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  setor: string;
  observacao: string;
  mostrarNome: boolean;
  situacao: SituacaoAgendamento;
  clienteId: string | null;
  /** a senha emitida na chegada */
  codigo: string | null;
}

/** a região, ou 'sede' */
export interface BaseAtendimento {
  id: string;
  rotulo: string;
}

export interface FilaDoDia {
  base: string;
  /** as que a pessoa pode ver como recepção */
  bases: BaseAtendimento[];
  agora: string;
  hoje: string;
  hora: string;
  alertaMin: number;
  setores: ItemConfiguracao[];
  prioridades: PrioridadeAtendimento[];
  guiches: GuicheAtendimento[];
  eu: { setores: string[]; guiche: string | null; atual: SenhaAtendimento | null } | null;
  fila: SenhaAtendimento[];
  emAtendimento: SenhaAtendimento[];
  ausentes: SenhaAtendimento[];
  agenda: Agendamento[];
  aoVivo: ConexaoAoVivo | null;
}

export interface AgendaPeriodo {
  base: string;
  bases: BaseAtendimento[];
  hoje: string;
  hora: string;
  setores: ItemConfiguracao[];
  itens: Agendamento[];
  horarios: Array<{ dia: string; hora: string; livres: number }>;
  aoVivo: ConexaoAoVivo | null;
}

export interface PessoaPeloCpf {
  nome: string | null;
  telefone: string | null;
  clienteId: string | null;
  agendamento: Agendamento | null;
}

export interface SenhaEmitida {
  id: string;
  codigo: string;
  nome: string;
  setor: string;
  prioridade: string;
}

export interface DadosSenha {
  base: string;
  cpf: string;
  nome: string;
  setor: string;
  prioridade: string;
  observacao: string;
  mostrarNome: boolean;
}
export interface DadosAgendamento extends Omit<DadosSenha, 'prioridade'> {
  dia: string;
  hora: string;
  telefone: string;
}

export interface GrupoRelatorio {
  id: string;
  rotulo: string;
  passagens: number;
  atendidos: number;
  encaminhados: number;
  ausentes: number;
  esperaMedia: number | null;
  duracaoMedia: number | null;
}
export interface PassagemRelatorio {
  codigo: string;
  dia: string;
  base: string;
  setor: string;
  prioridade: string;
  atendente: string;
  guiche: string;
  entrouEm: string;
  espera: number | null;
  duracao: number | null;
  resultado: string | null;
}
export interface RelatorioAtendimento {
  /** sem ela, são todas as alcançadas */
  base: string | null;
  bases: BaseAtendimento[];
  porBase: GrupoRelatorio[];
  de: string;
  ate: string;
  total: number;
  concluidos: number;
  ausentes: number;
  abertos: number;
  esperaMedia: number | null;
  esperaMaior: number | null;
  duracaoMedia: number | null;
  porSetor: GrupoRelatorio[];
  porPessoa: GrupoRelatorio[];
  porHora: Array<{ hora: number; total: number }>;
  passagens: PassagemRelatorio[];
}

export interface FaixaHorario {
  de: string;
  ate: string;
}
type EmUso<T> = T & { emUso: boolean };
export interface PessoaEquipe {
  pessoaId: string;
  nome: string;
  cargo: string;
  setores: string[];
  guiche: string | null;
  /** quem atende em outra base não tem lugar nesta */
  outraBase: string | null;
}
/** a configuração vista de uma base: guichês, agenda, espera, equipe e link da TV são dela */
export interface ConfiguracaoAtendimento {
  base: string;
  bases: Array<BaseAtendimento & { ativa: boolean }>;
  basesDisponiveis: BaseAtendimento[];
  setores: EmUso<ItemConfiguracao>[];
  guiches: EmUso<GuicheAtendimento>[];
  prioridades: EmUso<PrioridadeAtendimento>[];
  agenda: { duracao: number; porHorario: number; dias: Record<string, FaixaHorario[]> };
  alertaMin: number;
  painel: { token: string; frase: string; ultimas: number; videos: Array<{ id: string; rotulo: string; url: string }> };
  equipe: PessoaEquipe[];
  limiteVideoBytes: number;
}

/** o que se salva: o item novo vai sem id e a equipe pode citá-lo pelo nome */
export interface PayloadConfiguracaoAtendimento {
  base: string;
  setores: Array<{ id?: string; rotulo: string; ativo: boolean }>;
  guiches: Array<{ id?: string; rotulo: string; ativo: boolean; simultaneos: number }>;
  prioridades: Array<{ id?: string; rotulo: string; ativo: boolean; letra: string }>;
  agenda: ConfiguracaoAtendimento['agenda'];
  alertaMin: number;
  painel: { frase: string; ultimas: number };
  equipe: Array<{ pessoaId: string; setores: string[]; guiche: string | null }>;
}
