import {
  mascararCpf,
  mascararTelefone,
  somenteDigitos,
} from '../../../../design-system/utilitarios/mascaras';
import type {
  CampoFormularioExpress,
  ErrosFormularioExpress,
  PayloadEnvioExpress,
  ValoresFormularioExpress,
} from '../tipos';

export const LIMITE_NOME_EXPRESS = 200;
export const LIMITE_OBS_EXPRESS = 500;

export const ORDEM_CAMPOS_EXPRESS: CampoFormularioExpress[] = [
  'nome',
  'cpf',
  'senha_gov',
  'telefone',
  'obs',
];

export const MENSAGENS_ERRO_EXPRESS = {
  nome: 'Informe o nome completo (nome e sobrenome).',
  cpf: 'CPF inválido. Confira os números.',
  senha_gov: 'Informe a senha do gov.br.',
  telefone: 'Telefone inválido. Use o DDD e o número.',
  obs: 'Observações deve ter no máximo 500 caracteres.',
} as const;

export function normalizarNomeMaiusculo(valor: string): string {
  return valor.toLocaleUpperCase('pt-BR').slice(0, LIMITE_NOME_EXPRESS);
}

export function validarNomeCompleto(valor: string): string | undefined {
  const limpo = valor.trim();
  if (limpo.length === 0 || limpo.length > LIMITE_NOME_EXPRESS) {
    return MENSAGENS_ERRO_EXPRESS.nome;
  }

  const partes = limpo.split(/\s+/).filter(Boolean);
  const partesValidas = partes.filter((parte) => {
    const letras = parte.match(/\p{L}/gu);
    return (letras?.length ?? 0) >= 2;
  });

  if (partesValidas.length < 2) {
    return MENSAGENS_ERRO_EXPRESS.nome;
  }

  return undefined;
}

export function validarCpfExpress(valor: string): string | undefined {
  const digitos = somenteDigitos(valor);
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) {
    return MENSAGENS_ERRO_EXPRESS.cpf;
  }

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += Number(digitos[i]) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== Number(digitos[9])) {
    return MENSAGENS_ERRO_EXPRESS.cpf;
  }

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += Number(digitos[i]) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== Number(digitos[10])) {
    return MENSAGENS_ERRO_EXPRESS.cpf;
  }

  return undefined;
}

export function validarSenhaGovExpress(valor: string): string | undefined {
  if (valor.length === 0) {
    return MENSAGENS_ERRO_EXPRESS.senha_gov;
  }
  return undefined;
}

export function validarTelefoneExpress(valor: string): string | undefined {
  const digitos = somenteDigitos(valor);
  if (digitos.length === 0) return undefined;
  if (digitos.length !== 10 && digitos.length !== 11) {
    return MENSAGENS_ERRO_EXPRESS.telefone;
  }
  return undefined;
}

export function validarObservacoesExpress(valor: string): string | undefined {
  if (valor.length > LIMITE_OBS_EXPRESS) {
    return MENSAGENS_ERRO_EXPRESS.obs;
  }
  return undefined;
}

export function validarCampoExpress(
  campo: CampoFormularioExpress,
  valor: string,
): string | undefined {
  switch (campo) {
    case 'nome':
      return validarNomeCompleto(valor);
    case 'cpf':
      return validarCpfExpress(valor);
    case 'senha_gov':
      return validarSenhaGovExpress(valor);
    case 'telefone':
      return validarTelefoneExpress(valor);
    case 'obs':
      return validarObservacoesExpress(valor);
  }
}

export function validarFormularioExpress(
  valores: ValoresFormularioExpress,
): {
  erros: ErrosFormularioExpress;
  primeiroCampoErro: CampoFormularioExpress | null;
} {
  const erros: ErrosFormularioExpress = {};
  let primeiroCampoErro: CampoFormularioExpress | null = null;

  for (const campo of ORDEM_CAMPOS_EXPRESS) {
    const mensagem = validarCampoExpress(campo, valores[campo]);
    if (mensagem) {
      erros[campo] = mensagem;
      if (!primeiroCampoErro) {
        primeiroCampoErro = campo;
      }
    }
  }

  return { erros, primeiroCampoErro };
}

export function primeiroCampoComErro(
  erros: ErrosFormularioExpress,
): CampoFormularioExpress | null {
  for (const campo of ORDEM_CAMPOS_EXPRESS) {
    if (erros[campo]) return campo;
  }
  return null;
}

export function montarPayloadExpress(
  valores: ValoresFormularioExpress,
): PayloadEnvioExpress {
  const telefoneDigitos = somenteDigitos(valores.telefone);
  const obsLimpa = valores.obs.trim();

  return {
    nome: normalizarNomeMaiusculo(valores.nome.trim()),
    cpf: mascararCpf(valores.cpf),
    senha_gov: valores.senha_gov,
    telefone: telefoneDigitos.length > 0 ? mascararTelefone(valores.telefone) : null,
    obs: obsLimpa.length > 0 ? obsLimpa.slice(0, LIMITE_OBS_EXPRESS) : null,
  };
}
