import type {
  ConfiguracaoRecursoModulo,
  EventoRecurso,
  ModuloRecurso,
  RecursoDetalhe,
} from '../tipos';

export interface RegistroRecursoExemplo {
  recurso: RecursoDetalhe;
  regiao: { id: string; nome: string } | null;
  localidade: string;
  ciclo?: string;
  abertoEm: string;
  historico: EventoRecurso[];
}

export const CONFIGURACAO_INICIAL_RECURSOS: Record<ModuloRecurso, ConfiguracaoRecursoModulo> = {
  defeso: {
    motivos: [
      { id: 'def_cli_1', grupo: 'cliente', rotulo: 'Sem CadÚnico', ativo: true, emUso: true },
      { id: 'def_cli_2', grupo: 'cliente', rotulo: 'Divergência no nome da mãe', ativo: true, emUso: true },
      { id: 'def_cli_3', grupo: 'cliente', rotulo: 'Data de nascimento', ativo: true, emUso: false },
      { id: 'def_cli_4', grupo: 'cliente', rotulo: 'Dados desatualizados na Receita Federal', ativo: true, emUso: true },
      { id: 'def_cli_5', grupo: 'cliente', rotulo: 'Sem biometria', ativo: true, emUso: false },
      { id: 'def_cli_6', grupo: 'cliente', rotulo: 'Divergência no nome do cliente', ativo: true, emUso: false },
      { id: 'def_cli_7', grupo: 'cliente', rotulo: 'Vínculo em aberto', ativo: true, emUso: true },
      { id: 'def_sis_1', grupo: 'sistema', rotulo: 'Menos de 1 ano de RGP', ativo: true, emUso: true },
      { id: 'def_sis_2', grupo: 'sistema', rotulo: 'GPS não paga', ativo: true, emUso: true },
      { id: 'def_sis_3', grupo: 'sistema', rotulo: 'Sem REAP', ativo: true, emUso: true },
      { id: 'def_sis_4', grupo: 'sistema', rotulo: 'RGP cancelado', ativo: true, emUso: false },
      { id: 'def_sis_5', grupo: 'sistema', rotulo: 'Explorando produto não previsto', ativo: true, emUso: false },
      { id: 'def_sis_6', grupo: 'sistema', rotulo: 'Portaria divergente do pescador', ativo: true, emUso: true },
      { id: 'def_sis_7', grupo: 'sistema', rotulo: 'Recebendo benefício', ativo: true, emUso: false },
    ],
    criterios: [
      { id: 'def_crit_1', rotulo: 'Cliente com vínculo em aberto', ativo: true, emUso: true },
      { id: 'def_crit_2', rotulo: 'CNPJ ativo', ativo: true, emUso: true },
      { id: 'def_crit_3', rotulo: 'Sem CadÚnico', ativo: true, emUso: true },
      { id: 'def_crit_4', rotulo: 'Renda própria', ativo: true, emUso: false },
      { id: 'def_crit_5', rotulo: 'Inadimplente com o escritório', ativo: true, emUso: false },
      { id: 'def_crit_6', rotulo: 'Sem retorno do cliente', ativo: true, emUso: true },
      { id: 'def_crit_7', rotulo: 'Outros', ativo: true, emUso: false },
    ],
  },
  previdenciario: {
    motivos: [
      { id: 'prev_cli_1', grupo: 'cliente', rotulo: 'Documentação rural incompleta', ativo: true, emUso: true },
      { id: 'prev_cli_2', grupo: 'cliente', rotulo: 'Sem assinatura na procuração', ativo: true, emUso: false },
      { id: 'prev_cli_3', grupo: 'cliente', rotulo: 'Divergência cadastral no CNIS', ativo: true, emUso: true },
      { id: 'prev_sis_1', grupo: 'sistema', rotulo: 'Exigência de autodeclaração rural', ativo: true, emUso: true },
      { id: 'prev_sis_2', grupo: 'sistema', rotulo: 'Perícia médica pendente', ativo: true, emUso: true },
      { id: 'prev_sis_3', grupo: 'sistema', rotulo: 'Falta de carência computada', ativo: true, emUso: false },
    ],
    criterios: [
      { id: 'prev_crit_1', rotulo: 'Vínculo urbano no período de carência', ativo: true, emUso: true },
      { id: 'prev_crit_2', rotulo: 'Sem retorno do cliente', ativo: true, emUso: false },
      { id: 'prev_crit_3', rotulo: 'Desistência do segurado', ativo: true, emUso: false },
      { id: 'prev_crit_4', rotulo: 'Outros', ativo: true, emUso: false },
    ],
  },
};

function diasAtrasIso(dias: number): string {
  const d = new Date(Date.now() - dias * 86_400_000);
  return d.toISOString();
}

export function criarRegistrosExemploRecursos(): RegistroRecursoExemplo[] {
  return [
    {
      recurso: {
        id: 'rec-def-1',
        clienteId: 'cli-101',
        modulo: 'defeso',
        origem: { servicoId: 'srv-def-101', titulo: 'Defeso 2025/2026' },
        situacao: 'andamento',
        motivos: ['def_cli_1', 'def_cli_2', 'def_sis_2', 'def_sis_3'],
        observacao: 'Notificação exige atualização do CadÚnico e comprovação das guias GPS de outubro e novembro.',
        finalizadoEm: null,
        quebra: null,
        encaminhamento: null,
        podeEditar: true,
        clienteResumo: {
          nome: 'MARIA CONCEIÇÃO SILVA',
          cpf: '12345678901',
          regiaoNome: 'Baixo Tocantins',
          localidadeNome: 'Cametá',
        },
      },
      regiao: { id: 'reg-1', nome: 'Baixo Tocantins' },
      localidade: 'Cametá',
      ciclo: '2025/2026',
      abertoEm: diasAtrasIso(38),
      historico: [
        {
          id: 'ev-rec-1',
          acao: 'abrir',
          dados: { origem: 'Defeso 2025/2026' },
          em: diasAtrasIso(38),
          autor: 'Ana Paula Costa',
        },
        {
          id: 'ev-rec-2',
          acao: 'editar_pendencias',
          dados: { motivos: ['def_cli_1', 'def_cli_2', 'def_sis_2', 'def_sis_3'] },
          em: diasAtrasIso(20),
          autor: 'Carlos Eduardo',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-def-2',
        clienteId: 'cli-102',
        modulo: 'defeso',
        origem: { servicoId: 'srv-def-102', titulo: 'Defeso 2025/2026' },
        situacao: 'andamento',
        motivos: ['def_sis_1', 'def_sis_6'],
        observacao: 'Portaria cadastrada divergente da área de pesca informada no RGP.',
        finalizadoEm: null,
        quebra: null,
        encaminhamento: null,
        podeEditar: true,
        clienteResumo: {
          nome: 'JOÃO BATISTA FERREIRA',
          cpf: '23456789012',
          regiaoNome: 'Marajó',
          localidadeNome: 'Breves',
        },
      },
      regiao: { id: 'reg-2', nome: 'Marajó' },
      localidade: 'Breves',
      ciclo: '2025/2026',
      abertoEm: diasAtrasIso(14),
      historico: [
        {
          id: 'ev-rec-3',
          acao: 'abrir',
          dados: { origem: 'Defeso 2025/2026' },
          em: diasAtrasIso(14),
          autor: 'Ana Paula Costa',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-def-3',
        clienteId: 'cli-103',
        modulo: 'defeso',
        origem: { servicoId: 'srv-def-103', titulo: 'Defeso 2025/2026' },
        situacao: 'finalizado',
        motivos: ['def_cli_4'],
        observacao: 'Receita Federal regularizada e comprovante anexado ao protocolo.',
        finalizadoEm: diasAtrasIso(3),
        quebra: null,
        encaminhamento: null,
        podeEditar: true,
        clienteResumo: {
          nome: 'ANTÔNIO CARLOS MENDES',
          cpf: '34567890123',
          regiaoNome: 'Baixo Tocantins',
          localidadeNome: 'Mocajuba',
        },
      },
      regiao: { id: 'reg-1', nome: 'Baixo Tocantins' },
      localidade: 'Mocajuba',
      ciclo: '2025/2026',
      abertoEm: diasAtrasIso(26),
      historico: [
        {
          id: 'ev-rec-4',
          acao: 'abrir',
          dados: { origem: 'Defeso 2025/2026' },
          em: diasAtrasIso(26),
          autor: 'Ana Paula Costa',
        },
        {
          id: 'ev-rec-5',
          acao: 'finalizar',
          dados: null,
          em: diasAtrasIso(3),
          autor: 'Carlos Eduardo',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-def-4',
        clienteId: 'cli-104',
        modulo: 'defeso',
        origem: { servicoId: 'srv-def-104', titulo: 'Defeso 2025/2026' },
        situacao: 'quebra',
        motivos: ['def_cli_7'],
        observacao: 'CNIS acusou vínculo ativo com comércio local durante o período do defeso.',
        finalizadoEm: null,
        quebra: {
          criterios: ['def_crit_1', 'def_crit_6'],
          observacao: 'Vínculo CLT ativo confirmado no CNIS e sem retorno após três contatos.',
          em: diasAtrasIso(6),
        },
        encaminhamento: {
          destino: 'closer',
          em: diasAtrasIso(5),
          recebidoEm: null,
        },
        podeEditar: true,
        clienteResumo: {
          nome: 'RAIMUNDO NONATO PEREIRA',
          cpf: '45678901234',
          regiaoNome: 'Marajó',
          localidadeNome: 'Soure',
        },
      },
      regiao: { id: 'reg-2', nome: 'Marajó' },
      localidade: 'Soure',
      ciclo: '2025/2026',
      abertoEm: diasAtrasIso(42),
      historico: [
        {
          id: 'ev-rec-6',
          acao: 'abrir',
          dados: { origem: 'Defeso 2025/2026' },
          em: diasAtrasIso(42),
          autor: 'Ana Paula Costa',
        },
        {
          id: 'ev-rec-7',
          acao: 'registrar_quebra',
          dados: { criterios: ['def_crit_1', 'def_crit_6'] },
          em: diasAtrasIso(6),
          autor: 'Carlos Eduardo',
        },
        {
          id: 'ev-rec-8',
          acao: 'encaminhar',
          dados: { destino: 'closer' },
          em: diasAtrasIso(5),
          autor: 'Carlos Eduardo',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-def-5',
        clienteId: 'cli-105',
        modulo: 'defeso',
        origem: { servicoId: 'srv-def-105', titulo: 'Defeso 2024/2025' },
        situacao: 'quebra',
        motivos: ['def_cli_1'],
        observacao: 'MEI ativo identificado na conferência da Receita Federal.',
        finalizadoEm: null,
        quebra: {
          criterios: ['def_crit_2', 'def_crit_3'],
          observacao: 'CNPJ MEI ativo desde 2023 e CadÚnico inexistente.',
          em: diasAtrasIso(11),
        },
        encaminhamento: {
          destino: 'financeiro',
          em: diasAtrasIso(10),
          recebidoEm: diasAtrasIso(8),
        },
        podeEditar: true,
        clienteResumo: {
          nome: 'FRANCISCA DAS CHAGAS LIMA',
          cpf: '56789012345',
          regiaoNome: 'Baixo Tocantins',
          localidadeNome: 'Baião',
        },
      },
      regiao: { id: 'reg-1', nome: 'Baixo Tocantins' },
      localidade: 'Baião',
      ciclo: '2024/2025',
      abertoEm: diasAtrasIso(51),
      historico: [
        {
          id: 'ev-rec-9',
          acao: 'abrir',
          dados: { origem: 'Defeso 2024/2025' },
          em: diasAtrasIso(51),
          autor: 'Ana Paula Costa',
        },
        {
          id: 'ev-rec-10',
          acao: 'registrar_quebra',
          dados: { criterios: ['def_crit_2', 'def_crit_3'] },
          em: diasAtrasIso(11),
          autor: 'Carlos Eduardo',
        },
        {
          id: 'ev-rec-11',
          acao: 'encaminhar',
          dados: { destino: 'financeiro' },
          em: diasAtrasIso(10),
          autor: 'Carlos Eduardo',
        },
        {
          id: 'ev-rec-12',
          acao: 'confirmar_recebimento',
          dados: { destino: 'financeiro' },
          em: diasAtrasIso(8),
          autor: 'Fernanda Alves',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-prev-1',
        clienteId: 'cli-201',
        modulo: 'previdenciario',
        origem: { servicoId: 'srv-prev-201', titulo: 'Aposentadoria por idade rural' },
        situacao: 'andamento',
        motivos: ['prev_cli_1', 'prev_sis_1'],
        observacao: 'INSS solicitou retificação da autodeclaração rural e declarações de sindicato.',
        finalizadoEm: null,
        quebra: null,
        encaminhamento: null,
        podeEditar: true,
        clienteResumo: {
          nome: 'JOSÉ RIBAMAR NOGUEIRA',
          cpf: '67890123456',
          regiaoNome: 'Baixo Tocantins',
          localidadeNome: 'Igarapé-Miri',
        },
      },
      regiao: { id: 'reg-1', nome: 'Baixo Tocantins' },
      localidade: 'Igarapé-Miri',
      abertoEm: diasAtrasIso(33),
      historico: [
        {
          id: 'ev-rec-13',
          acao: 'abrir',
          dados: { origem: 'Aposentadoria por idade rural' },
          em: diasAtrasIso(33),
          autor: 'Mariana Souza',
        },
      ],
    },
    {
      recurso: {
        id: 'rec-prev-2',
        clienteId: 'cli-202',
        modulo: 'previdenciario',
        origem: { servicoId: 'srv-prev-202', titulo: 'Salário-maternidade rural' },
        situacao: 'quebra',
        motivos: ['prev_cli_3', 'prev_sis_2'],
        observacao: 'Identificado vínculo urbano superior ao limite legal no período de carência.',
        finalizadoEm: null,
        quebra: {
          criterios: ['prev_crit_1'],
          observacao: 'Vínculo urbano de 14 meses inviabiliza enquadramento como segurada especial.',
          em: diasAtrasIso(4),
        },
        encaminhamento: null,
        podeEditar: true,
        clienteResumo: {
          nome: 'LUCILENE OLIVEIRA SANTOS',
          cpf: '78901234567',
          regiaoNome: 'Marajó',
          localidadeNome: 'Salvaterra',
        },
      },
      regiao: { id: 'reg-2', nome: 'Marajó' },
      localidade: 'Salvaterra',
      abertoEm: diasAtrasIso(19),
      historico: [
        {
          id: 'ev-rec-14',
          acao: 'abrir',
          dados: { origem: 'Salário-maternidade rural' },
          em: diasAtrasIso(19),
          autor: 'Mariana Souza',
        },
        {
          id: 'ev-rec-15',
          acao: 'registrar_quebra',
          dados: { criterios: ['prev_crit_1'] },
          em: diasAtrasIso(4),
          autor: 'Mariana Souza',
        },
      ],
    },
  ];
}
