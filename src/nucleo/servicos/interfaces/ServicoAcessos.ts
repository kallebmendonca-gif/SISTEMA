import type { EventoAuditoria, Perfil, UsuarioAtual } from '../../tipos';

export interface ServicoAcessos {
  listarPerfis(escritorioId: string): Promise<Perfil[]>;
  listarUsuariosDisponiveis(escritorioId: string): Promise<UsuarioAtual[]>;
  atualizarPermissoesPerfil(
    perfilId: string,
    permissoes: Perfil['permissoes'],
  ): Promise<Perfil>;
  listarAuditoria(escritorioId: string): Promise<EventoAuditoria[]>;
}
