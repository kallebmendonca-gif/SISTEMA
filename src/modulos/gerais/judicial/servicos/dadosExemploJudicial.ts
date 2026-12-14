import type {
  ConfiguracaoJudicial,
  OpcaoAdvogado,
  OpcaoClienteBusca,
} from '../tipos';

export function criarConfiguracaoJudicialSeed(): ConfiguracaoJudicial {
  return {
    fases: [
      { chave: 'f-1', id: 'a_ajuizar', rotulo: 'A ajuizar', ordem: 1, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-2', id: 'distribuido', rotulo: 'Distribuído', ordem: 2, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-3', id: 'aguardando_citacao', rotulo: 'Aguardando citação / contestação', ordem: 3, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-4', id: 'em_instrucao', rotulo: 'Em instrução / perícia', ordem: 4, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-5', id: 'audiencia_agendada', rotulo: 'Audiência agendada', ordem: 5, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-6', id: 'concluso_sentenca', rotulo: 'Concluso para sentença', ordem: 6, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-7', id: 'sentenca_procedente', rotulo: 'Sentença procedente', ordem: 7, exito: true, encerra: false, ativo: true, emUso: true },
      { chave: 'f-8', id: 'sentenca_improcedente', rotulo: 'Sentença improcedente', ordem: 8, exito: false, encerra: false, ativo: true, emUso: false },
      { chave: 'f-9', id: 'em_recurso', rotulo: 'Em recurso (Turma Recursal / TRF)', ordem: 9, exito: false, encerra: false, ativo: true, emUso: true },
      { chave: 'f-10', id: 'transito_julgado', rotulo: 'Trânsito em julgado', ordem: 10, exito: true, encerra: false, ativo: true, emUso: false },
      { chave: 'f-11', id: 'cumprimento_rpv', rotulo: 'Em cumprimento / RPV / Precatório', ordem: 11, exito: true, encerra: false, ativo: true, emUso: true },
      { chave: 'f-12', id: 'encerrado', rotulo: 'Encerrado', ordem: 12, exito: false, encerra: true, ativo: true, emUso: true },
    ],
    tiposAcao: [
      { chave: 't-1', id: 'aposentadoria_idade_rural', rotulo: 'Aposentadoria por idade rural', ativo: true, emUso: true },
      { chave: 't-2', id: 'auxilio_incapacidade', rotulo: 'Auxílio por incapacidade', ativo: true, emUso: true },
      { chave: 't-3', id: 'salario_maternidade', rotulo: 'Salário-maternidade', ativo: true, emUso: true },
      { chave: 't-4', id: 'pensao_morte', rotulo: 'Pensão por morte', ativo: true, emUso: true },
      { chave: 't-5', id: 'bpc_loas', rotulo: 'Benefício de Prestação Continuada', ativo: true, emUso: true },
      { chave: 't-6', id: 'seguro_defeso_judicial', rotulo: 'Seguro-defeso judicial', ativo: true, emUso: true },
      { chave: 't-7', id: 'revisao_beneficio', rotulo: 'Revisão de benefício', ativo: true, emUso: true },
    ],
  };
}

export const ADVOGADOS_SEED: OpcaoAdvogado[] = [
  { id: 'adv-1', nome: 'DR. CARLOS HENRIQUE LIMA' },
  { id: 'adv-2', nome: 'DRA. FERNANDA ALMEIDA COSTA' },
  { id: 'adv-3', nome: 'DR. RAFAEL MENDES ROCHA' },
];

export const CLIENTES_BUSCA_JUDICIAL_SEED: OpcaoClienteBusca[] = [
  {
    id: 'cli-jud-01',
    nome: 'MARIA DA CONCEIÇÃO SILVA',
    cpf: '12345678901',
    regiaoId: 'reg-1',
    regiaoNome: 'Região 1 · Baixo Amazonas',
    localidadeNome: 'Santarém',
    servicosOrigem: [
      { id: 'srv-prev-101', origem: 'previdenciario', rotulo: 'Previdenciário · Aposentadoria rural' },
      { id: 'srv-def-202', origem: 'defeso', rotulo: 'Defeso · Ciclo 2025' },
    ],
  },
  {
    id: 'cli-jud-02',
    nome: 'JOSÉ RIBAMAR DOS SANTOS',
    cpf: '23456789012',
    regiaoId: 'reg-2',
    regiaoNome: 'Região 2 · Tocantins',
    localidadeNome: 'Cametá',
    servicosOrigem: [
      { id: 'srv-rec-301', origem: 'recurso', rotulo: 'Recurso · Indeferimento INSS' },
    ],
  },
  {
    id: 'cli-jud-03',
    nome: 'ANTÔNIO CARLOS FERREIRA',
    cpf: '34567890123',
    regiaoId: 'reg-1',
    regiaoNome: 'Região 1 · Baixo Amazonas',
    localidadeNome: 'Óbidos',
    servicosOrigem: [
      { id: 'srv-def-209', origem: 'defeso', rotulo: 'Defeso · Ciclo 2025' },
    ],
  },
  {
    id: 'cli-jud-04',
    nome: 'RAIMUNDA NONATA OLIVEIRA',
    cpf: '45678901234',
    regiaoId: 'reg-3',
    regiaoNome: 'Região 3 · Marajó',
    localidadeNome: 'Breves',
    servicosOrigem: [],
  },
  {
    id: 'cli-jud-05',
    nome: 'FRANCISCO DAS CHAGAS PEREIRA',
    cpf: '56789012345',
    regiaoId: 'reg-2',
    regiaoNome: 'Região 2 · Tocantins',
    localidadeNome: 'Abaetetuba',
    servicosOrigem: [
      { id: 'srv-closer-401', origem: 'closer', rotulo: 'Closer · Ação judicial previdenciária' },
    ],
  },
];


export function somarDias(baseIso: string, delta: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

