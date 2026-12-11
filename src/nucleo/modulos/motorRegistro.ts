import { usuarioTemPermissao } from '../acessos/avaliarPermissao';
import type {
  ConfigEscritorio,
  DefinicaoCartaoInicio,
  DefinicaoPermissao,
  DefinicaoRota,
  ItemMenu,
  ManifestoModulo,
  MapaContribuicoes,
  Perfil,
  PontoExtensao,
  UsuarioAtual,
} from '../tipos';

export function filtrarModulosAtivos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
): ManifestoModulo[] {
  const ativos = new Set(config.escritorio.modulosAtivos);
  return manifestos.filter((m) => ativos.has(m.id));
}

export function gerarMenuPorManifestos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
  perfis: Perfil[],
): ItemMenu[] {
  const ativos = filtrarModulosAtivos(manifestos, config);
  const itens: ItemMenu[] = [];

  for (const manifesto of ativos) {
    const itensModulo = manifesto.menu(config);
    for (const item of itensModulo) {
      if (!usuarioTemPermissao(usuario, perfis, item.permissao)) {
        continue;
      }
      if (item.subitens) {
        const subitensFiltrados = item.subitens.filter((sub) =>
          usuarioTemPermissao(usuario, perfis, sub.permissao),
        );
        itens.push({ ...item, subitens: subitensFiltrados });
      } else {
        itens.push(item);
      }
    }
  }

  return itens;
}

export function gerarRotasPorManifestos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
  perfis: Perfil[],
): DefinicaoRota[] {
  const ativos = filtrarModulosAtivos(manifestos, config);
  const rotas: DefinicaoRota[] = [];

  for (const manifesto of ativos) {
    for (const rota of manifesto.rotas) {
      if (usuarioTemPermissao(usuario, perfis, rota.permissao)) {
        rotas.push(rota);
      }
    }
  }

  return rotas;
}

export function gerarCartoesInicioPorManifestos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
  perfis: Perfil[],
): DefinicaoCartaoInicio[] {
  const ativos = filtrarModulosAtivos(manifestos, config);
  const cartoes: DefinicaoCartaoInicio[] = [];

  for (const manifesto of ativos) {
    for (const cartao of manifesto.cartoesInicio ?? []) {
      if (usuarioTemPermissao(usuario, perfis, cartao.permissao)) {
        cartoes.push(cartao);
      }
    }
  }

  return cartoes;
}

export function coletarContribuicoes<K extends PontoExtensao>(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
  perfis: Perfil[],
  ponto: K,
): NonNullable<MapaContribuicoes[K]> {
  const ativos = filtrarModulosAtivos(manifestos, config);
  const lista: Array<{ permissao?: string }> = [];

  for (const manifesto of ativos) {
    const itens = manifesto.contribuicoes?.[ponto] as
      | Array<{ permissao?: string }>
      | undefined;
    if (!itens) continue;
    for (const item of itens) {
      if (usuarioTemPermissao(usuario, perfis, item.permissao)) {
        lista.push(item);
      }
    }
  }

  return lista as NonNullable<MapaContribuicoes[K]>;
}

export function coletarPermissoesDeclaradas(
  manifestos: ManifestoModulo[],
): Array<{
  moduloId: string;
  moduloNome: string;
  moduloTipo: ManifestoModulo['tipo'];
  permissoes: DefinicaoPermissao[];
}> {
  return manifestos.map((manifesto) => ({
    moduloId: manifesto.id,
    moduloNome: manifesto.nome,
    moduloTipo: manifesto.tipo,
    permissoes: manifesto.permissoes,
  }));
}
