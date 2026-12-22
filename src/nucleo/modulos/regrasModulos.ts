import type { ManifestoModulo } from '../tipos';

/** os ids ligados: lista vazia quer dizer que o escritório não escolheu, e todos estão ligados */
export function idsModulosLigados(modulosAtivos: string[], manifestos: ManifestoModulo[]): string[] {
  return modulosAtivos.length ? modulosAtivos : manifestos.map((m) => m.id);
}

/** o que fazer com um módulo, dado o que está ligado: só a ação que vale (null = nenhuma) */
export function acaoDoModulo(
  modulo: ManifestoModulo,
  ativos: string[],
  manifestos: ManifestoModulo[],
): 'ligar' | 'desligar' | null {
  if (modulo.essencial) return null;
  if (!ativos.includes(modulo.id)) {
    return modulo.dependeDe.every((d) => ativos.includes(d)) ? 'ligar' : null;
  }
  const precisam = manifestos.some((m) => ativos.includes(m.id) && m.dependeDe.includes(modulo.id));
  return precisam ? null : 'desligar';
}

/** a lista nova, na ordem dos manifestos */
export function alternarModulo(id: string, ativos: string[], manifestos: ManifestoModulo[]): string[] {
  const ligado = ativos.includes(id);
  return manifestos
    .map((m) => m.id)
    .filter((x) => (x === id ? !ligado : ativos.includes(x)));
}

/** os nomes dos módulos de que este depende */
export function nomesDependencias(modulo: ManifestoModulo, manifestos: ManifestoModulo[]): string {
  return modulo.dependeDe
    .map((d) => manifestos.find((m) => m.id === d)?.nome ?? d)
    .join(', ');
}
