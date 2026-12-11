import { mascararCep, mascararCpf } from '../../../../design-system/utilitarios/mascaras';
import type {
  Cliente,
  DadosFormularioCliente,
  ItemChecklistApp,
  RespostaCep,
  TipoPendenciaCliente,
} from '../tipos';

export function limparCpf(cpf: string): string {
  return cpf.replace(/\D/g, '');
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

export function gerarCpfValido(semente: number): string {
  const baseNumero = 102450100 + semente * 7919;
  const nove = String(baseNumero).padStart(9, '0').slice(-9);
  const arr = nove.split('').map(Number);

  let soma1 = 0;
  for (let i = 0; i < 9; i++) {
    soma1 += arr[i] * (10 - i);
  }
  let d1 = (soma1 * 10) % 11;
  if (d1 === 10) d1 = 0;

  let soma2 = 0;
  for (let i = 0; i < 9; i++) {
    soma2 += arr[i] * (11 - i);
  }
  soma2 += d1 * 2;
  let d2 = (soma2 * 10) % 11;
  if (d2 === 10) d2 = 0;

  return mascararCpf(`${nove}${d1}${d2}`);
}

export function formatarPastaCliente(nome: string, cpf: string): string {
  const nomeLimpo = nome
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase();
  const cpfLimpo = limparCpf(cpf);
  return `CLIENTES\\${nomeLimpo || 'SEM NOME'} - ${cpfLimpo}`;
}

export function calcularIdade(
  nascimento?: string,
  referencia: Date = new Date('2026-12-11T12:00:00'),
): number | null {
  if (!nascimento) return null;
  const partes = nascimento.split('-').map(Number);
  if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
  const [ano, mes, dia] = partes;
  let idade = referencia.getFullYear() - ano;
  const mesAtual = referencia.getMonth() + 1;
  const diaAtual = referencia.getDate();
  if (mesAtual < mes || (mesAtual === mes && diaAtual < dia)) {
    idade -= 1;
  }
  return idade >= 0 ? idade : null;
}

export function checklistCompleto(checklist: ItemChecklistApp[]): boolean {
  return checklist.length > 0 && checklist.every((item) => item.marcado);
}

export function obterPendenciasCliente(
  cliente: Pick<Cliente, 'senhaGov'>,
  saldoDevedor: number = 0,
): TipoPendenciaCliente[] {
  const lista: TipoPendenciaCliente[] = [];
  if (!cliente.senhaGov?.definida) {
    lista.push('sem_senha_gov');
  } else if (
    cliente.senhaGov.nivel === 'bronze' ||
    cliente.senhaGov.situacao === 'conta_bronze'
  ) {
    lista.push('conta_bronze');
  }
  if (saldoDevedor > 0) {
    lista.push('saldo_devedor');
  }
  return lista;
}

export interface ErrosFormularioCliente {
  cpf?: string;
  nome?: string;
  telefone?: string;
  regiaoId?: string;
  senhaGovNivel?: string;
}

export function validarDadosCliente(
  dados: Partial<DadosFormularioCliente>,
  opcoes?: { cpfDuplicado?: boolean },
): ErrosFormularioCliente {
  const erros: ErrosFormularioCliente = {};

  const cpfDigitos = limparCpf(dados.cpf ?? '');
  if (!cpfDigitos) {
    erros.cpf = 'CPF obrigatório';
  } else if (!validarCpf(cpfDigitos)) {
    erros.cpf = 'CPF inválido';
  } else if (opcoes?.cpfDuplicado) {
    erros.cpf = 'CPF já cadastrado';
  }

  if (!dados.nome || dados.nome.trim().length < 3) {
    erros.nome = 'Nome obrigatório';
  }

  const telDigitos = (dados.telefone ?? '').replace(/\D/g, '');
  if (telDigitos.length < 10) {
    erros.telefone = 'Telefone inválido';
  }

  if (!dados.regiaoId) {
    erros.regiaoId = 'Região obrigatória';
  }

  if (dados.senhaGovNivel === 'bronze') {
    erros.senhaGovNivel = 'Conta Bronze não aceita — elevar para Prata ou Ouro';
  }

  return erros;
}

const CEPS_CONHECIDOS: Record<string, Omit<RespostaCep, 'cep'>> = {
  '68600000': {
    logradouro: 'Avenida Nazeazeno Ferreira',
    bairro: 'Centro',
    cidade: 'Bragança',
    uf: 'PA',
  },
  '68400000': {
    logradouro: 'Rua Coronel Raimundo Leão',
    bairro: 'Centro',
    cidade: 'Cametá',
    uf: 'PA',
  },
  '68870000': {
    logradouro: 'Segunda Rua',
    bairro: 'Centro',
    cidade: 'Soure',
    uf: 'PA',
  },
  '66010000': {
    logradouro: 'Avenida Presidente Vargas',
    bairro: 'Campina',
    cidade: 'Belém',
    uf: 'PA',
  },
  '68721000': {
    logradouro: 'Avenida Barão do Rio Branco',
    bairro: 'Centro',
    cidade: 'Salinópolis',
    uf: 'PA',
  },
  '68440000': {
    logradouro: 'Avenida Magalhães Barata',
    bairro: 'Centro',
    cidade: 'Abaetetuba',
    uf: 'PA',
  },
};

export function consultarCepMock(cep: string): RespostaCep | null {
  const digitos = cep.replace(/\D/g, '');
  if (digitos.length !== 8) return null;
  const exato = CEPS_CONHECIDOS[digitos];
  if (exato) {
    return { cep: mascararCep(digitos), ...exato };
  }
  const cidades = [
    { logradouro: 'Rua Beira Rio', bairro: 'Porto', cidade: 'Bragança', uf: 'PA' },
    { logradouro: 'Travessa dos Pescadores', bairro: 'Vila Nova', cidade: 'Cametá', uf: 'PA' },
    { logradouro: 'Rua da Praia', bairro: 'São Pedro', cidade: 'Vigia', uf: 'PA' },
    { logradouro: 'Avenida da Colônia', bairro: 'Centro', cidade: 'Curuçá', uf: 'PA' },
  ];
  const indice = Number(digitos.slice(-2)) % cidades.length;
  return { cep: mascararCep(digitos), ...cidades[indice] };
}
