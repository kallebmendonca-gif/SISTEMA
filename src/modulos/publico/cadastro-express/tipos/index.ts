export type SituacaoLinkExpress = 'aguardando' | 'respondido' | 'vencido';

export interface RespostaConsultaExpress {
  escritorio: {
    nome: string;
  };
  situacao: SituacaoLinkExpress;
  expira_em?: string;
}

export type CampoFormularioExpress =
  | 'nome'
  | 'cpf'
  | 'senha_gov'
  | 'telefone'
  | 'obs';

export interface ValoresFormularioExpress {
  nome: string;
  cpf: string;
  senha_gov: string;
  telefone: string;
  obs: string;
}

export type ErrosFormularioExpress = Partial<
  Record<CampoFormularioExpress, string>
>;

export interface PayloadEnvioExpress {
  nome: string;
  cpf: string;
  senha_gov: string;
  telefone: string | null;
  obs: string | null;
}

export type ResultadoConsultaExpress =
  | { tipo: 'sucesso'; dados: RespostaConsultaExpress }
  | { tipo: 'invalido' }
  | { tipo: 'erro_temporario' };

export type ResultadoEnvioExpress =
  | { tipo: 'sucesso' }
  | { tipo: 'erro_campos'; campos: ErrosFormularioExpress; mensagem?: string }
  | { tipo: 'invalido' }
  | { tipo: 'respondido' }
  | { tipo: 'vencido' }
  | { tipo: 'erro_temporario' };
