import {
  usuarioTemAlgumaPermissaoNoModulo,
  usuarioTemPermissao,
} from '../acessos/avaliarPermissao';
import type {
  ConfigEscritorio,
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
      // seções que o usuário não alcança somem
      const subitens = item.subitens
        ?.filter((s) => !s.permissao || usuarioTemPermissao(usuario, s.permissao))
        // a mesma seção com mais de uma permissão: basta uma
        .filter((s, i, todas) => todas.findIndex((x) => x.id === s.id) === i)
        .map((s) => ({ ...s, origem: item.id }));
      // sem a permissão do item, ele ainda aparece se alguma seção for alcançável, e leva à primeira delas
      const podeItem = !item.permissao || usuarioTemPermissao(usuario, item.permissao);
      if (!podeItem && !subitens?.length) continue;
      itens.push({ ...item, caminho: podeItem ? item.caminho : subitens![0].caminho, subitens });
    }
  }
  // o item que vai dentro de outro vira as seções dele
  const soltos = itens.filter((item) => {
    const pai = item.dentroDe && itens.find((x) => x.id === item.dentroDe!.item && !x.dentroDe);
    if (!pai) return true;
    const secoes = item.subitens?.length
      ? item.subitens
      : [{ id: item.id, rotulo: item.rotulo, caminho: item.caminho, permissao: item.permissao, origem: item.id }];
    const lista = pai.subitens?.length
      ? [...pai.subitens]
      : [{ id: pai.id, rotulo: pai.rotulo, caminho: pai.caminho, permissao: pai.permissao, origem: pai.id }];
    const novas = secoes.filter((s) => {
      const igual = lista.findIndex((x) => x.id === s.id);
      if (igual < 0) return true;
      if (s.substitui) {
        if (lista[igual].caminho === pai.caminho) pai.caminho = s.caminho;
        lista[igual] = s;
      }
      return false;
    });
    const depois = lista.findIndex((s) => s.id === item.dentroDe!.depois);
    lista.splice(depois < 0 ? lista.length : depois + 1, 0, ...novas);
    pai.subitens = lista;
    return false;
  });
  // a mesma entrada com mais de uma permissão: fica a primeira que a pessoa alcança
  const unicos = soltos.filter((item, i) => soltos.findIndex((x) => x.id === item.id) === i);
  // com uma seção só, não há o que escolher
  return unicos.map((item) => ({ ...item, subitens: item.subitens && item.subitens.length > 1 ? item.subitens : undefined }));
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

export function coletarInicio(
  manifestos: ManifestoModulo[],
  config: ConfigEscritorio,
  usuario: UsuarioAtual | null,
): ManifestoModulo[] {
  return obterModulosAtivos(manifestos, config).filter(
    (m) => m.inicio && usuarioTemPermissao(usuario, m.inicio.permissao),
  );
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
