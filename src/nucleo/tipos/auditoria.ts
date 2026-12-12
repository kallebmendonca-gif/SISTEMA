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
