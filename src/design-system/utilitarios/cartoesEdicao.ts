/** Um cartão da página que edita a sua parte de um rascunho único. */
export interface CartaoDaPagina {
  titulo: string;
  /** as chaves de erro que aparecem dentro deste cartão */
  erros: RegExp;
}

/**
 * O que mostrar no rodapé do cartão aberto. A página inteira é salva junto: um erro que caiu
 * em outro cartão não teria onde aparecer, então vem com o nome dele.
 */
export function erroDoCartao(
  erros: Record<string, string>,
  erroGeral: string | null,
  cartoes: Record<string, CartaoDaPagina>,
  ativo: string,
): string | null {
  const fora = Object.keys(erros).find((k) => erros[k] && !cartoes[ativo]?.erros.test(k));
  if (!fora) return erroGeral;
  const dono = Object.values(cartoes).find((c) => c.erros.test(fora));
  return dono ? `${dono.titulo}: ${erros[fora]}` : erros[fora];
}
