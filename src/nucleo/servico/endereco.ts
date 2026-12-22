/** `?servico=defeso.<id>`: o serviço aberto por cima da tela atual */
const PARAMETRO = 'servico';

export interface ServicoAberto {
  modulo: string;
  id: string;
}

export function lerServicoAberto(busca: string): ServicoAberto | null {
  const valor = new URLSearchParams(busca).get(PARAMETRO) ?? '';
  const ponto = valor.indexOf('.');
  if (ponto < 1 || ponto === valor.length - 1) return null;
  return { modulo: valor.slice(0, ponto), id: valor.slice(ponto + 1) };
}

/** o mesmo endereço com o serviço aberto, ou sem ele */
export function enderecoComServico(caminho: string, busca: string, servico: ServicoAberto | null): string {
  const parametros = new URLSearchParams(busca);
  if (servico) parametros.set(PARAMETRO, `${servico.modulo}.${servico.id}`);
  else parametros.delete(PARAMETRO);
  const texto = parametros.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}
