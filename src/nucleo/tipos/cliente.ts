export interface ClienteResumo {
  id: string;
  escritorioId: string;
  nome: string;
  cpf: string;
  telefone: string;
  unidadeId: string;
  unidadeNome: string;
  senhaGovNivel: 'Ouro' | 'Prata' | 'Bronze' | 'Pendente';
  pastaServidor: string;
  situacaoDocumentos: 'recebido' | 'enviando' | 'pendente';
}

export interface EventoAuditoria {
  id: string;
  escritorioId: string;
  titulo: string;
  descricao: string;
  autor: string;
  data: string;
  tom: 'neutro' | 'info' | 'sucesso' | 'alerta' | 'perigo' | 'marca';
  icone: string;
}
