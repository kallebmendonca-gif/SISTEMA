import type {
  ConfiguracaoFinanceiro,
  ItemRepasseFinanceiro,
  LancamentoFinanceiro,
  UnidadeFinanceiro,
} from '../tipos';
import { somarDias } from '../../judicial/servicos/dadosExemploJudicial';

export const UNIDADES_FINANCEIRO_SEED: UnidadeFinanceiro[] = [
  { id: 'reg-1', nome: 'Região 1 · Baixo Amazonas', ehSede: false },
  { id: 'reg-2', nome: 'Região 2 · Tocantins', ehSede: false },
  { id: 'reg-3', nome: 'Região 3 · Marajó', ehSede: false },
  { id: 'sede', nome: 'Sede', ehSede: true },
];

export function criarConfiguracaoFinanceiroSeed(): ConfiguracaoFinanceiro {
  return {
    subcategorias: [
      { chave: 'sub-1', id: 'aluguel', categoria: 'custo_fixo', rotulo: 'Aluguel', ativo: true, emUso: true },
      { chave: 'sub-2', id: 'energia', categoria: 'custo_fixo', rotulo: 'Energia', ativo: true, emUso: true },
      { chave: 'sub-3', id: 'internet', categoria: 'custo_fixo', rotulo: 'Internet', ativo: true, emUso: true },
      { chave: 'sub-4', id: 'combustivel', categoria: 'custo_variavel', rotulo: 'Combustível', ativo: true, emUso: true },
      { chave: 'sub-5', id: 'deslocamento_fluvial', categoria: 'custo_variavel', rotulo: 'Deslocamento fluvial', ativo: true, emUso: true },
      { chave: 'sub-6', id: 'certidoes_taxas', categoria: 'custo_variavel', rotulo: 'Certidões e taxas', ativo: true, emUso: false },
      { chave: 'sub-7', id: 'contabilidade', categoria: 'despesa_fixa', rotulo: 'Contabilidade', ativo: true, emUso: true },
      { chave: 'sub-8', id: 'sistemas_licencas', categoria: 'despesa_fixa', rotulo: 'Sistemas e licenças', ativo: true, emUso: true },
      { chave: 'sub-9', id: 'material_escritorio', categoria: 'despesa_variavel', rotulo: 'Material de escritório', ativo: true, emUso: true },
      { chave: 'sub-10', id: 'marketing', categoria: 'despesa_variavel', rotulo: 'Marketing', ativo: true, emUso: true },
      { chave: 'sub-11', id: 'impostos', categoria: 'despesa_variavel', rotulo: 'Impostos', ativo: true, emUso: true },
    ],
  };
}

/**
 * Receitas, folha e comissões mensais vindas da Cobrança/RH (seed determinístico por mês e unidade).
 * Garante 1 mês negativo na evolução de 12 meses (2 meses antes do mês atual).
 */
export interface BaseMensalUnidade {
  defeso: number;
  closer: number;
  exito: number;
  folha: number;
  comissoes: number;
}

export function obterBaseMensalUnidade(
  mesIso: string,
  unidadeId: string,
  mesAtual: string,
): BaseMensalUnidade {
  const [ano, mes] = mesIso.split('-').map(Number);
  const [anoAtual, mesAt] = mesAtual.split('-').map(Number);
  const diffMeses = (anoAtual - ano) * 12 + (mesAt - mes);

  // Mês 2 meses atrás propositalmente com queda de safra/defeso para gerar resultado negativo
  const fatorMes =
    diffMeses === 2
      ? 0.42
      : 0.92 + ((mes * 7) % 5) * 0.05;

  if (unidadeId === 'sede') {
    return {
      defeso: 0,
      closer: Math.round(9200 * fatorMes),
      exito: Math.round(14500 * fatorMes),
      folha: 14800,
      comissoes: Math.round(2400 * fatorMes),
    };
  }
  if (unidadeId === 'reg-1') {
    return {
      defeso: Math.round(29500 * fatorMes),
      closer: Math.round(6800 * fatorMes),
      exito: Math.round(8400 * fatorMes),
      folha: 10500,
      comissoes: Math.round(5100 * fatorMes),
    };
  }
  if (unidadeId === 'reg-2') {
    return {
      defeso: Math.round(22800 * fatorMes),
      closer: Math.round(5100 * fatorMes),
      exito: Math.round(4900 * fatorMes),
      folha: 8900,
      comissoes: Math.round(3900 * fatorMes),
    };
  }
  // reg-3
  return {
    defeso: Math.round(17400 * fatorMes),
    closer: Math.round(4200 * fatorMes),
    exito: Math.round(3200 * fatorMes),
    folha: 7600,
    comissoes: Math.round(3100 * fatorMes),
  };
}

export function criarLancamentosSeed(mesAtual: string): LancamentoFinanceiro[] {
  const [ano, mes] = mesAtual.split('-').map(Number);
  const mesMenos = (k: number) => {
    const dt = new Date(Date.UTC(ano, mes - 1 - k, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const m0 = mesMenos(0);
  const m1 = mesMenos(1);
  const m2 = mesMenos(2);

  const modeloMes = (
    comp: string,
    sufixo: string,
    extra: number,
  ): LancamentoFinanceiro[] => [
    {
      id: `lan-${sufixo}-1`,
      competencia: comp,
      unidadeId: 'sede',
      unidadeNome: 'Sede',
      categoria: 'custo_fixo',
      subcategoriaId: 'aluguel',
      subcategoriaRotulo: 'Aluguel',
      descricao: 'Aluguel sede administrativa',
      valor: 4200,
      recorrente: true,
      observacao: 'Vencimento dia 05',
    },
    {
      id: `lan-${sufixo}-2`,
      competencia: comp,
      unidadeId: 'sede',
      unidadeNome: 'Sede',
      categoria: 'custo_fixo',
      subcategoriaId: 'energia',
      subcategoriaRotulo: 'Energia',
      descricao: 'Energia elétrica sede',
      valor: 1180 + extra,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-3`,
      competencia: comp,
      unidadeId: 'sede',
      unidadeNome: 'Sede',
      categoria: 'despesa_fixa',
      subcategoriaId: 'contabilidade',
      subcategoriaRotulo: 'Contabilidade',
      descricao: 'Honorários contabilidade mensal',
      valor: 2600,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-4`,
      competencia: comp,
      unidadeId: 'sede',
      unidadeNome: 'Sede',
      categoria: 'despesa_fixa',
      subcategoriaId: 'sistemas_licencas',
      subcategoriaRotulo: 'Sistemas e licenças',
      descricao: 'Assinaturas jurídicas e nuvem',
      valor: 1850,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-5`,
      competencia: comp,
      unidadeId: 'sede',
      unidadeNome: 'Sede',
      categoria: 'despesa_variavel',
      subcategoriaId: 'impostos',
      subcategoriaRotulo: 'Impostos',
      descricao: 'Simples Nacional / ISS mensal',
      valor: 4950 + extra * 2,
      recorrente: false,
      observacao: 'Guia DAS',
    },
    {
      id: `lan-${sufixo}-6`,
      competencia: comp,
      unidadeId: 'reg-1',
      unidadeNome: 'Região 1 · Baixo Amazonas',
      categoria: 'custo_fixo',
      subcategoriaId: 'aluguel',
      subcategoriaRotulo: 'Aluguel',
      descricao: 'Aluguel ponto de atendimento Santarém',
      valor: 2300,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-7`,
      competencia: comp,
      unidadeId: 'reg-1',
      unidadeNome: 'Região 1 · Baixo Amazonas',
      categoria: 'custo_fixo',
      subcategoriaId: 'internet',
      subcategoriaRotulo: 'Internet',
      descricao: 'Internet fibra ponto Santarém',
      valor: 240,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-8`,
      competencia: comp,
      unidadeId: 'reg-1',
      unidadeNome: 'Região 1 · Baixo Amazonas',
      categoria: 'custo_variavel',
      subcategoriaId: 'combustivel',
      subcategoriaRotulo: 'Combustível',
      descricao: 'Combustível visitas às colônias',
      valor: 1450 + extra,
      recorrente: false,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-9`,
      competencia: comp,
      unidadeId: 'reg-2',
      unidadeNome: 'Região 2 · Tocantins',
      categoria: 'custo_fixo',
      subcategoriaId: 'aluguel',
      subcategoriaRotulo: 'Aluguel',
      descricao: 'Aluguel sala Cametá',
      valor: 1800,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-10`,
      competencia: comp,
      unidadeId: 'reg-2',
      unidadeNome: 'Região 2 · Tocantins',
      categoria: 'custo_variavel',
      subcategoriaId: 'deslocamento_fluvial',
      subcategoriaRotulo: 'Deslocamento fluvial',
      descricao: 'Transporte fluvial ribeirinho',
      valor: 1620,
      recorrente: false,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-11`,
      competencia: comp,
      unidadeId: 'reg-3',
      unidadeNome: 'Região 3 · Marajó',
      categoria: 'custo_fixo',
      subcategoriaId: 'aluguel',
      subcategoriaRotulo: 'Aluguel',
      descricao: 'Aluguel base Breves',
      valor: 1650,
      recorrente: true,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-12`,
      competencia: comp,
      unidadeId: 'reg-3',
      unidadeNome: 'Região 3 · Marajó',
      categoria: 'despesa_variavel',
      subcategoriaId: 'marketing',
      subcategoriaRotulo: 'Marketing',
      descricao: 'Divulgação rádio comunitária Marajó',
      valor: 1290,
      recorrente: false,
      observacao: '',
    },
    {
      id: `lan-${sufixo}-13`,
      competencia: comp,
      unidadeId: 'reg-1',
      unidadeNome: 'Região 1 · Baixo Amazonas',
      categoria: 'despesa_variavel',
      subcategoriaId: 'material_escritorio',
      subcategoriaRotulo: 'Material de escritório',
      descricao: 'Impressão de procurações e pastas',
      valor: 680,
      recorrente: false,
      observacao: '',
    },
  ];

  // 3 meses x 13 lançamentos = 39 lançamentos realistas (~30+ como pedido)
  return [
    ...modeloMes(m0, 'm0', 0),
    ...modeloMes(m1, 'm1', 120),
    ...modeloMes(m2, 'm2', 450),
  ];
}

export function criarRepassesSeed(hojeIso: string): ItemRepasseFinanceiro[] {
  return [
    {
      id: 'rep-01',
      clienteId: 'cli-jud-01',
      clienteNome: 'MARIA DA CONCEIÇÃO SILVA',
      clienteCpf: '12345678901',
      regiaoId: 'reg-1',
      regiaoNome: 'Região 1 · Baixo Amazonas',
      origem: 'defeso',
      criterios: ['Parcelas em atraso > 60d', 'Saldo remanescente'],
      encaminhadoEm: somarDias(hojeIso, -6),
      observacaoOrigem: 'Cliente recebeu 3ª parcela no banco e não compareceu para quitação.',
      recebido: false,
      recebidoEm: null,
      observacaoFinanceiro: null,
    },
    {
      id: 'rep-02',
      clienteId: 'cli-jud-02',
      clienteNome: 'JOSÉ RIBAMAR DOS SANTOS',
      clienteCpf: '23456789012',
      regiaoId: 'reg-2',
      regiaoNome: 'Região 2 · Tocantins',
      origem: 'closer',
      criterios: ['Boleto vencido', 'Acordo rompido'],
      encaminhadoEm: somarDias(hojeIso, -3),
      observacaoOrigem: 'Segunda tentativa de acordo vencida sem retorno no WhatsApp.',
      recebido: false,
      recebidoEm: null,
      observacaoFinanceiro: null,
    },
    {
      id: 'rep-03',
      clienteId: 'cli-jud-04',
      clienteNome: 'RAIMUNDA NONATA OLIVEIRA',
      clienteCpf: '45678901234',
      regiaoId: 'reg-3',
      regiaoNome: 'Região 3 · Marajó',
      origem: 'previdenciario',
      criterios: ['Honorários de êxito pendentes'],
      encaminhadoEm: somarDias(hojeIso, -1),
      observacaoOrigem: 'Benefício implantado no INSS com primeiro saque confirmado.',
      recebido: false,
      recebidoEm: null,
      observacaoFinanceiro: null,
    },
    {
      id: 'rep-04',
      clienteId: 'cli-jud-09',
      clienteNome: 'MANOEL MESSIAS CORRÊA',
      clienteCpf: '90123456789',
      regiaoId: 'reg-1',
      regiaoNome: 'Região 1 · Baixo Amazonas',
      origem: 'judicial',
      criterios: ['RPV liberada', 'Prestação de contas'],
      encaminhadoEm: somarDias(hojeIso, -14),
      observacaoOrigem: 'Encaminhado pela Cobrança para conciliação de honorários.',
      recebido: true,
      recebidoEm: somarDias(hojeIso, -11),
      observacaoFinanceiro: 'Recebido e agendada conferência com jurídico.',
    },
  ];
}
