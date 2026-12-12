import { somenteDigitos } from '../../design-system/utilitarios/mascaras';

export const TAMANHO_MINIMO_SENHA = 8;
export const TAMANHO_MAXIMO_SENHA = 72;

export interface ResultadoValidacaoSenha {
  erroNova?: string;
  erroConfirmacao?: string;
}

export function normalizarLoginParaApi(entrada: string): string {
  const limpo = entrada.trim();
  if (!limpo) return '';
  if (limpo.includes('@')) return limpo;
  if (/^[\d.\-\s/]+$/.test(limpo)) {
    return somenteDigitos(limpo);
  }
  return limpo;
}

export function validarNovaSenha(
  nova: string,
  confirmacao?: string,
): ResultadoValidacaoSenha {
  const resultado: ResultadoValidacaoSenha = {};

  if (!nova) {
    resultado.erroNova = 'Informe a nova senha.';
  } else if (
    nova.length < TAMANHO_MINIMO_SENHA ||
    nova.length > TAMANHO_MAXIMO_SENHA
  ) {
    resultado.erroNova = 'A senha deve ter entre 8 e 72 caracteres.';
  } else if (!/[A-Za-zÀ-ÿ]/.test(nova) || !/\d/.test(nova)) {
    resultado.erroNova = 'A senha deve conter letras e números.';
  }

  if (confirmacao !== undefined) {
    if (!confirmacao) {
      resultado.erroConfirmacao = 'Confirme a nova senha.';
    } else if (confirmacao !== nova) {
      resultado.erroConfirmacao = 'As senhas não conferem.';
    }
  }

  return resultado;
}
