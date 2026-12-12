import type { CadastroApp, Cliente } from '../tipos';

export function limparCpf(cpf: string): string {
  return cpf.replace(/\D/g, '').slice(0, 11);
}

export function formatarCpf(valor: string): string {
  const digitos = limparCpf(valor);
  if (digitos.length <= 3) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  if (digitos.length <= 9) {
    return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  }
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9, 11)}`;
}

export function validarCpf(cpf: string): boolean {
  const digitos = limparCpf(cpf);
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += Number(digitos[i]) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  if (resto !== Number(digitos[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += Number(digitos[i]) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10) resto = 0;
  return resto === Number(digitos[10]);
}

export function formatarTelefone(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 11);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7, 11)}`;
}

export function formatarCep(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 5) return digitos;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

export function formatarTamanhoArquivo(bytes?: number | null): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '';
  }
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1).replace('.', ',')} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 1).replace('.', ',')} MB`;
}

export function diferencasCadastroParaAtualizacao(
  atual: Pick<Cliente, 'nome' | 'telefone' | 'regiaoId' | 'rg'>,
  recebido: Pick<CadastroApp, 'nome' | 'telefone' | 'regiaoId' | 'rg'>,
): Array<{ campo: string; atual: string; novo: string }> {
  const mudancas: Array<{ campo: string; atual: string; novo: string }> = [];
  if (atual.nome !== recebido.nome) {
    mudancas.push({ campo: 'Nome', atual: atual.nome, novo: recebido.nome });
  }
  if (atual.telefone !== recebido.telefone && recebido.telefone) {
    mudancas.push({
      campo: 'Telefone',
      atual: atual.telefone || '—',
      novo: recebido.telefone,
    });
  }
  if ((atual.rg ?? '') !== (recebido.rg ?? '') && recebido.rg) {
    mudancas.push({
      campo: 'RG',
      atual: atual.rg ?? '—',
      novo: recebido.rg,
    });
  }
  if (atual.regiaoId !== recebido.regiaoId) {
    mudancas.push({
      campo: 'Região',
      atual: atual.regiaoId,
      novo: recebido.regiaoId,
    });
  }
  return mudancas;
}
