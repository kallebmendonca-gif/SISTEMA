export const SIGLAS_UF = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

export type UfBrasil = (typeof SIGLAS_UF)[number];

export const CONJUNTO_UFS_BRASIL: ReadonlySet<string> = new Set(SIGLAS_UF);

export const UFS_BRASIL: ReadonlyArray<{ valor: UfBrasil; rotulo: UfBrasil }> =
  SIGLAS_UF.map((uf) => ({ valor: uf, rotulo: uf }));

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleUpperCase('pt-BR');
}

export function normalizarTextoDigitando(valor: string): string {
  return valor.normalize('NFC').replace(/^\s+/, '').toLocaleUpperCase('pt-BR');
}

export function normalizarTextoLivre(valor: string): string {
  return valor.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function normalizarEmail(valor: string): string {
  return valor.replace(/\s+/g, '').toLowerCase();
}

export function normalizarRg(valor: string): string {
  return valor
    .normalize('NFC')
    .toLocaleUpperCase('pt-BR')
    .replace(/[^0-9A-Z]/g, '');
}

export function normalizarPix(valor: string): string {
  return valor.replace(/\s+/g, '');
}

export function cpfValido(valor: string): boolean {
  const digitos = soDigitos(valor);
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i += 1) {
    soma += Number(digitos[i]) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== Number(digitos[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i += 1) {
    soma += Number(digitos[i]) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === Number(digitos[10]);
}

export function validarNomeCompleto(valor: string): string | null {
  const limpo = normalizarTexto(valor);
  if (!limpo) return null;
  if (limpo.length < 3 || limpo.length > 200) {
    return 'Informe o nome completo.';
  }
  const partes = limpo.split(' ').filter(Boolean);
  if (partes.length < 2) {
    return 'Informe o nome completo.';
  }
  return null;
}

export function validarCpfCampo(valor: string): string | null {
  if (!valor.trim()) return null;
  return cpfValido(valor) ? null : 'CPF inválido.';
}

export function validarTelefone(valor: string): string | null {
  if (!valor.trim()) return null;
  const digitos = soDigitos(valor);
  if (digitos.length !== 10 && digitos.length !== 11) {
    return 'Telefone: DDD + número (10 ou 11 dígitos).';
  }
  return null;
}

export function validarCep(valor: string): string | null {
  if (!valor.trim()) return null;
  const digitos = soDigitos(valor);
  if (digitos.length !== 8) {
    return 'CEP: 8 dígitos.';
  }
  return null;
}

export function validarRg(valor: string): string | null {
  if (!valor.trim()) return null;
  const limpo = normalizarRg(valor);
  if (limpo.length < 3 || limpo.length > 20) {
    return 'RG inválido.';
  }
  return null;
}

const REGEX_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function validarEmail(valor: string): string | null {
  if (!valor.trim()) return null;
  const limpo = normalizarEmail(valor);
  return REGEX_EMAIL.test(limpo) ? null : 'E-mail inválido.';
}

function formatarIsoLocal(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function validarData(
  valor: string,
  rotulo = 'Data',
  hoje: Date = new Date(),
): string | null {
  const limpo = valor.trim();
  if (!limpo) return null;

  const casamento = limpo.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!casamento) return `${rotulo} inválida.`;

  const ano = Number(casamento[1]);
  const mes = Number(casamento[2]);
  const dia = Number(casamento[3]);
  const data = new Date(ano, mes - 1, dia);

  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  ) {
    return `${rotulo} inválida.`;
  }

  const limiteHoje = formatarIsoLocal(hoje);
  if (limpo < '1900-01-01' || limpo > limiteHoje) {
    return `${rotulo} inválida.`;
  }

  return null;
}

export function validarUf(valor: string): string | null {
  const limpo = valor.trim().toUpperCase();
  if (!limpo) return null;
  return CONJUNTO_UFS_BRASIL.has(limpo) ? null : 'UF inválida.';
}

export function validarTamanhoTexto(
  valor: string,
  maxCaracteres: number,
  rotulo = 'Campo',
): string | null {
  if (!valor) return null;
  if (valor.length > maxCaracteres) {
    return `${rotulo}: até ${maxCaracteres} caracteres.`;
  }
  return null;
}
