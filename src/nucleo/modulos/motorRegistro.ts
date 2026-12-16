import {
  usuarioTemAlgumaPermissaoNoModulo,
  usuarioTemPermissao,
} from '../acessos/avaliarPermissao';
import type {
  ConfigEscritorio,
  DefinicaoCartaoInicio,
  DefinicaoPermissao,
  DefinicaoRota,
  ItemMenu,
  ManifestoModulo,
  MapaContribuicoes,
  PontoExtensao,
  UsuarioAtual,
} from '../tipos';

export function obterModulosAtivos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
): ManifestoModulo[] {
  // lista vazia: o escritório não escolheu, todos ligados (a mesma regra do servidor)
  if (!config.escritorio.modulosAtivos.length) return manifestos;
  const ativos = new Set(config.escritorio.modulosAtivos);
  return manifestos.filter((m) => ativos.has(m.id));
}

export function gerarMenuPorManifestos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
): ItemMenu[] {
  const itens: ItemMenu[] = [];
  for (const modulo of obterModulosAtivos(manifestos, config)) {
    if (!modulo.paraTodos && !usuarioTemAlgumaPermissaoNoModulo(usuario, modulo.id)) continue;
    for (const item of modulo.menu(config)) {
      // seções que o usuário não alcança somem; com uma só, não há o que escolher
      const subitens = item.subitens?.filter((s) => !s.permissao || usuarioTemPermissao(usuario, s.permissao));
      // sem a permissão do item, ele ainda aparece se alguma seção for alcançável, e leva à primeira delas
      const podeItem = !item.permissao || usuarioTemPermissao(usuario, item.permissao);
      if (!podeItem && !subitens?.length) continue;
      itens.push({
        ...item,
        caminho: podeItem ? item.caminho : subitens![0].caminho,
        subitens: subitens && subitens.length > 1 ? subitens : undefined,
      });
    }
  }
  return itens;
}

export function gerarRotasPorManifestos(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
): DefinicaoRota[] {
  const rotas: DefinicaoRota[] = [];
  for (const modulo of obterModulosAtivos(manifestos, config)) {
    for (const rota of modulo.rotas) {
      if (rota.permissao && !usuarioTemPermissao(usuario, rota.permissao)) {
        continue;
      }
      rotas.push(rota);
    }
  }
  return rotas;
}

export function coletarCartoesInicio(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
): DefinicaoCartaoInicio[] {
  const cartoes: DefinicaoCartaoInicio[] = [];
  for (const modulo of obterModulosAtivos(manifestos, config)) {
    for (const cartao of modulo.cartoesInicio ?? []) {
      if (cartao.permissao && !usuarioTemPermissao(usuario, cartao.permissao)) {
        continue;
      }
      cartoes.push(cartao);
    }
  }
  return cartoes;
}

export function coletarContribuicoes<K extends PontoExtensao>(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
  ponto: K,
): NonNullable<MapaContribuicoes[K]> {
  const lista: Array<NonNullable<MapaContribuicoes[K]>[number]> = [];
  for (const modulo of obterModulosAtivos(manifestos, config)) {
    const contribuicoes = modulo.contribuicoes?.[ponto];
    if (!contribuicoes) continue;
    for (const item of contribuicoes) {
      if (item.permissao && !usuarioTemPermissao(usuario, item.permissao)) {
        continue;
      }
      lista.push(item);
    }
  }
  return lista as NonNullable<MapaContribuicoes[K]>;
}

export function listarTodasPermissoes(
  manifestos: ManifestoModulo[],
): Array<{ modulo: ManifestoModulo; permissoes: DefinicaoPermissao[] }> {
  return manifestos.map((modulo) => ({
    modulo,
    permissoes: modulo.permissoes,
  }));
}
