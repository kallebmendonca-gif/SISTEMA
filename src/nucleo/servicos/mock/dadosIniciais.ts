import type {
  ClienteResumo,
  ConfigEscritorio,
  EventoAuditoria,
  Perfil,
  PessoaEquipe,
  Unidade,
} from '../../tipos';

const MODULOS_PADRAO = [
  'regras',
  'clientes',
  'rh',
  'recursos',
  'judicial',
  'closer',
  'cobranca',
  'financeiro',
  'gestor',
  'defeso',
  'previdenciario',
];

export const UNIDADES_GKM: Unidade[] = [
  { id: 'sede', escritorioId: 'gkm', nome: 'Sede Administrativa', tipo: 'Sede' },
  ...Array.from({ length: 10 }, (_, idx) => ({
    id: `regiao-${idx + 1}`,
    escritorioId: 'gkm',
    nome: `Região ${idx + 1}`,
    tipo: 'Região',
  })),
];

export const UNIDADES_DEMO: Unidade[] = [
  { id: 'matriz', escritorioId: 'demo', nome: 'Matriz', tipo: 'Sede' },
  { id: 'filial-norte', escritorioId: 'demo', nome: 'Filial Norte', tipo: 'Filial' },
  { id: 'filial-sul', escritorioId: 'demo', nome: 'Filial Sul', tipo: 'Filial' },
];

export function criarConfiguracoesIniciais(): Record<string, ConfigEscritorio> {
  return {
    gkm: {
      escritorio: {
        id: 'gkm',
        nome: 'Grupo Kalleb Mendonça Advocacia',
        temaId: 'gkm',
        modulosAtivos: [...MODULOS_PADRAO],
        rotulos: {
          unidade: 'Região',
          unidades: 'Regiões',
          defeso: 'Defeso',
        },
      },
      modoTema: 'escuro',
      casca: { navegacao: 'lateral' },
      unidades: UNIDADES_GKM,
      defeso: {
        menuUnificado: false,
        ciclos: [
          {
            id: '2027',
            rotulo: 'Defeso 2027',
            campanha: null,
            campos: ['tipoCobranca'],
            itemDeMenuProprio: true,
          },
          {
            id: '2028',
            rotulo: 'Defeso 2028',
            campanha: {
              ativa: true,
              contaParaMeta: 'validados-no-prazo',
            },
            campos: [
              'classificacao',
              'portaria',
              'coordenador',
              'dadosComplementares',
            ],
            itemDeMenuProprio: true,
          },
        ],
      },
    },
    demo: {
      escritorio: {
        id: 'demo',
        nome: 'Escritório Demonstração',
        temaId: 'demo',
        modulosAtivos: [...MODULOS_PADRAO],
        rotulos: {
          unidade: 'Filial',
          unidades: 'Filiais',
          defeso: 'Seguro-Defeso',
        },
      },
      modoTema: 'claro',
      casca: { navegacao: 'lateral' },
      unidades: UNIDADES_DEMO,
      defeso: {
        menuUnificado: false,
        ciclos: [
          {
            id: '2027',
            rotulo: 'Seguro-Defeso 2027',
            campanha: null,
            campos: ['tipoCobranca'],
            itemDeMenuProprio: true,
          },
          {
            id: '2028',
            rotulo: 'Seguro-Defeso 2028',
            campanha: {
              ativa: true,
              contaParaMeta: 'validados-no-prazo',
            },
            campos: ['classificacao', 'portaria', 'coordenador'],
            itemDeMenuProprio: true,
          },
        ],
      },
    },
  };
}

export function criarPerfisIniciais(escritorioId: string): Perfil[] {
  return [
    {
      id: 'gestor',
      escritorioId,
      nome: 'Gestor',
      descricao: 'Acesso completo ao escritório.',
      permissoes: [{ chave: '*:*:*', escopo: 'todas' }],
    },
    {
      id: 'validador',
      escritorioId,
      nome: 'Validador (Comissões)',
      descricao: 'Validação de campanha e comissões.',
      permissoes: [
        { chave: 'defeso:cliente:ver', escopo: 'todas' },
        { chave: 'defeso:validacao:executar', escopo: 'todas' },
        { chave: 'defeso:campanha:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:ver', escopo: 'todas' },
        { chave: 'clientes:senhagov:ver', escopo: 'todas' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
        { chave: 'rh:equipe:ver', escopo: 'todas' },
        { chave: 'rh:parceiro:ver', escopo: 'todas' },
        { chave: 'closer:encaminhamento:ver', escopo: 'todas' },
      ],
    },
    {
      id: 'gerente-fin-adm',
      escritorioId,
      nome: 'Gerente Financeiro/Administrativo',
      descricao: 'Financeiro, cobrança e equipe.',
      permissoes: [
        { chave: 'financeiro:*:*', escopo: 'todas' },
        { chave: 'cobranca:*:*', escopo: 'todas' },
        { chave: 'rh:*:*', escopo: 'todas' },
        { chave: 'defeso:cliente:ver', escopo: 'todas' },
        { chave: 'defeso:pagamento:ver', escopo: 'todas' },
        { chave: 'previdenciario:beneficio:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:editar', escopo: 'todas' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
      ],
    },
    {
      id: 'financeiro-cobranca',
      escritorioId,
      nome: 'Financeiro e Cobrança',
      descricao: 'Parcelas a receber e DRE.',
      permissoes: [
        { chave: 'financeiro:dre:ver', escopo: 'todas' },
        { chave: 'financeiro:custos:ver', escopo: 'todas' },
        { chave: 'cobranca:*:*', escopo: 'todas' },
        { chave: 'defeso:pagamento:ver', escopo: 'todas' },
        { chave: 'defeso:cliente:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:ver', escopo: 'todas' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
        { chave: 'rh:equipe:ver', escopo: 'todas' },
        { chave: 'rh:folha:ver', escopo: 'todas' },
      ],
    },
    {
      id: 'recursos',
      escritorioId,
      nome: 'Recursos',
      descricao: 'Requerimentos pendentes e indeferidos.',
      permissoes: [
        { chave: 'recursos:*:*', escopo: 'todas' },
        { chave: 'judicial:processo:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:ver', escopo: 'todas' },
        { chave: 'clientes:senhagov:ver', escopo: 'todas' },
        { chave: 'defeso:cliente:ver', escopo: 'todas' },
        { chave: 'previdenciario:beneficio:ver', escopo: 'todas' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
      ],
    },
    {
      id: 'controladoria',
      escritorioId,
      nome: 'Controladoria',
      descricao: 'Validação de cadastros do APP e controladoria.',
      permissoes: [
        { chave: 'judicial:*:*', escopo: 'todas' },
        { chave: 'recursos:processo:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:ver', escopo: 'todas' },
        { chave: 'clientes:cliente:criar', escopo: 'todas' },
        { chave: 'clientes:cliente:editar', escopo: 'todas' },
        { chave: 'clientes:senhagov:ver', escopo: 'todas' },
        { chave: 'clientes:validacao-app:executar', escopo: 'todas' },
        { chave: 'clientes:configuracao:editar', escopo: 'todas' },
        { chave: 'previdenciario:beneficio:ver', escopo: 'todas' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
        { chave: 'rh:equipe:ver', escopo: 'todas' },
        { chave: 'rh:servidor:ver', escopo: 'todas' },
      ],
    },
    {
      id: 'base-regiao',
      escritorioId,
      nome: 'Base (região)',
      descricao: 'Atendimento nas regiões vinculadas.',
      permissoes: [
        { chave: 'defeso:cliente:ver', escopo: 'minhas-unidades' },
        { chave: 'defeso:cliente:criar', escopo: 'minhas-unidades' },
        { chave: 'clientes:cliente:ver', escopo: 'minhas-unidades' },
        { chave: 'clientes:cliente:criar', escopo: 'minhas-unidades' },
        { chave: 'clientes:cliente:editar', escopo: 'minhas-unidades' },
        { chave: 'clientes:senhagov:ver', escopo: 'minhas-unidades' },
        { chave: 'regras:regulamento:ver', escopo: 'todas' },
        { chave: 'rh:equipe:ver', escopo: 'minhas-unidades' },
        { chave: 'rh:servidor:ver', escopo: 'minhas-unidades' },
      ],
    },
    {
      id: 'contador-externo',
      escritorioId,
      nome: 'Contador Externo',
      descricao: 'Leitura contábil e folha.',
      permissoes: [
        { chave: 'financeiro:dre:ver', escopo: 'todas' },
        { chave: 'rh:equipe:ver', escopo: 'todas' },
        { chave: 'rh:folha:ver', escopo: 'todas' },
      ],
    },
  ];
}

export function criarPessoasIniciais(escritorioId: string): PessoaEquipe[] {
  const dominio = escritorioId === 'gkm' ? 'gkm.adv.br' : 'demo.adv.br';
  const unidadeBaseA = escritorioId === 'gkm' ? 'regiao-8' : 'filial-norte';
  const unidadeBaseB = escritorioId === 'gkm' ? 'regiao-5' : 'filial-sul';
  const unidadeSede = escritorioId === 'gkm' ? 'sede' : 'matriz';

  return [
    {
      id: 'pes-01',
      escritorioId,
      nome: 'Kalleb Mendonça',
      cpf: '112.458.902-11',
      telefone: '(91) 98110-2201',
      email: `kalleb@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `kalleb@${dominio}`,
          perfis: ['gestor'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'kmendonca',
          pastas: ['CLIENTES', 'DIRETORIA', 'FINANCEIRO', 'JURIDICO'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Sócio Diretor',
          admissao: '2019-02-01',
          salarioReferencia: 18500,
          chavePix: '112.458.902-11',
        },
      },
    },
    {
      id: 'pes-02',
      escritorioId,
      nome: 'Saulo Ferreira',
      cpf: '245.819.330-44',
      telefone: '(91) 98214-4410',
      email: `saulo@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `saulo@${dominio}`,
          perfis: ['validador'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'sferreira',
          pastas: ['CLIENTES', 'CAMPANHA_DEFESO'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Coordenador de Validação e Comissões',
          admissao: '2021-05-10',
          salarioReferencia: 6200,
          chavePix: `saulo@${dominio}`,
        },
      },
    },
    {
      id: 'pes-03',
      escritorioId,
      nome: 'Patrícia Nogueira',
      cpf: '389.102.665-90',
      telefone: '(91) 98300-7712',
      email: `patricia@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `patricia@${dominio}`,
          perfis: ['gerente-fin-adm'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'pnogueira',
          pastas: ['FINANCEIRO', 'RH', 'COBRANCA'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Gerente Financeira e Administrativa',
          admissao: '2020-08-15',
          salarioReferencia: 8400,
          chavePix: '389.102.665-90',
        },
      },
    },
    {
      id: 'pes-04',
      escritorioId,
      nome: 'Eduardo Bastos',
      cpf: '472.901.554-08',
      telefone: '(91) 98421-3309',
      email: `eduardo@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `eduardo@${dominio}`,
          perfis: ['financeiro-cobranca'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'ebastos',
          pastas: ['FINANCEIRO', 'COBRANCA'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Analista Financeiro e de Cobrança',
          admissao: '2022-03-01',
          salarioReferencia: 4300,
          chavePix: '(91) 98421-3309',
        },
      },
    },
    {
      id: 'pes-05',
      escritorioId,
      nome: 'Camila Andrade',
      cpf: '510.228.914-72',
      telefone: '(91) 98552-9014',
      email: `camila@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `camila@${dominio}`,
          perfis: ['recursos'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'candrade',
          pastas: ['CLIENTES', 'RECURSOS'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Advogada de Recursos Administrativos',
          admissao: '2021-11-08',
          salarioReferencia: 5800,
          chavePix: '510.228.914-72',
        },
      },
    },
    {
      id: 'pes-06',
      escritorioId,
      nome: 'Henrique Tavares',
      cpf: '623.774.118-35',
      telefone: '(91) 98611-2984',
      email: `henrique@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `henrique@${dominio}`,
          perfis: ['controladoria'],
          unidades: [unidadeSede],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'htavares',
          pastas: ['CLIENTES', 'JURIDICO', 'PRAZOS'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Controller Jurídico',
          admissao: '2022-09-12',
          salarioReferencia: 5400,
          chavePix: `henrique@${dominio}`,
        },
      },
    },
    {
      id: 'pes-07',
      escritorioId,
      nome: 'Renata Lopes',
      cpf: '734.512.889-61',
      telefone: '(91) 98744-6102',
      email: `renata.base@${dominio}`,
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: `renata.base@${dominio}`,
          perfis: ['base-regiao'],
          unidades: [unidadeBaseA, unidadeBaseB],
        },
        servidor: {
          estado: 'ativo',
          usuarioRede: 'rlopes',
          pastas: ['CLIENTES\\REGIAO_8', 'CLIENTES\\REGIAO_5'],
        },
        folha: {
          estado: 'ativo',
          cargo: 'Atendente de Base Regional',
          admissao: '2023-02-06',
          salarioReferencia: 2950,
          chavePix: '734.512.889-61',
        },
        parceiro: {
          estado: 'desativado',
          tipo: 'closer',
          unidade: unidadeBaseA,
          comissaoPadrao: 'Não aplicável',
        },
      },
    },
    {
      id: 'pes-08',
      escritorioId,
      nome: 'Manoel Raimundo Silva',
      cpf: '841.309.442-19',
      telefone: '(91) 99105-8834',
      vinculos: {
        parceiro: {
          estado: 'ativo',
          tipo: 'prospectador',
          unidade: unidadeBaseA,
          comissaoPadrao: 'Por cliente validado no prazo',
        },
      },
    },
    {
      id: 'pes-09',
      escritorioId,
      nome: 'Cláudio Vianna',
      cpf: '912.645.107-83',
      telefone: '(91) 99210-4150',
      email: 'claudio@viannacontabilidade.com.br',
      vinculos: {
        sistema: {
          estado: 'ativo',
          emailLogin: 'claudio@viannacontabilidade.com.br',
          perfis: ['contador-externo'],
          unidades: [unidadeSede],
        },
      },
    },
    {
      id: 'pes-10',
      escritorioId,
      nome: 'Raimunda Nonata Costa',
      cpf: '056.718.294-02',
      telefone: '(91) 99340-1277',
      vinculos: {
        folha: {
          estado: 'ativo',
          cargo: 'Auxiliar de Apoio Administrativo',
          admissao: '2024-01-15',
          salarioReferencia: 1980,
          chavePix: '(91) 99340-1277',
        },
        servidor: {
          estado: 'pendente',
          usuarioRede: 'rcosta',
          pastas: ['ARQUIVO_FISICO'],
        },
      },
    },
  ];
}

export function criarClientesIniciais(escritorioId: string): ClienteResumo[] {
  const regiaoA = escritorioId === 'gkm' ? 'Região 8' : 'Filial Norte';
  const regiaoB = escritorioId === 'gkm' ? 'Região 5' : 'Filial Sul';
  const regiaoC = escritorioId === 'gkm' ? 'Região 2' : 'Matriz';
  const idA = escritorioId === 'gkm' ? 'regiao-8' : 'filial-norte';
  const idB = escritorioId === 'gkm' ? 'regiao-5' : 'filial-sul';
  const idC = escritorioId === 'gkm' ? 'regiao-2' : 'matriz';

  return [
    {
      id: 'cli-01',
      escritorioId,
      nome: 'Antônio Carlos dos Santos',
      cpf: '104.582.931-20',
      telefone: '(91) 98412-1090',
      unidadeId: idA,
      unidadeNome: regiaoA,
      senhaGovNivel: 'Ouro',
      pastaServidor: 'CLIENTES\\ANTONIO CARLOS DOS SANTOS - 10458293120',
      situacaoDocumentos: 'recebido',
    },
    {
      id: 'cli-02',
      escritorioId,
      nome: 'Maria de Fátima Oliveira',
      cpf: '298.410.673-55',
      telefone: '(91) 98199-4532',
      unidadeId: idB,
      unidadeNome: regiaoB,
      senhaGovNivel: 'Prata',
      pastaServidor: 'CLIENTES\\MARIA DE FATIMA OLIVEIRA - 29841067355',
      situacaoDocumentos: 'enviando',
    },
    {
      id: 'cli-03',
      escritorioId,
      nome: 'José Ribamar Ferreira',
      cpf: '412.879.004-18',
      telefone: '(91) 99204-8821',
      unidadeId: idC,
      unidadeNome: regiaoC,
      senhaGovNivel: 'Ouro',
      pastaServidor: 'CLIENTES\\JOSE RIBAMAR FERREIRA - 41287900418',
      situacaoDocumentos: 'recebido',
    },
    {
      id: 'cli-04',
      escritorioId,
      nome: 'Francisca das Chagas Lima',
      cpf: '561.033.249-77',
      telefone: '(91) 98831-7640',
      unidadeId: idA,
      unidadeNome: regiaoA,
      senhaGovNivel: 'Pendente',
      pastaServidor: 'CLIENTES\\FRANCISCA DAS CHAGAS LIMA - 56103324977',
      situacaoDocumentos: 'pendente',
    },
    {
      id: 'cli-05',
      escritorioId,
      nome: 'Sebastião Gomes Pereira',
      cpf: '673.920.118-04',
      telefone: '(91) 99145-3098',
      unidadeId: idB,
      unidadeNome: regiaoB,
      senhaGovNivel: 'Prata',
      pastaServidor: 'CLIENTES\\SEBASTIAO GOMES PEREIRA - 67392011804',
      situacaoDocumentos: 'recebido',
    },
  ];
}

export function criarAuditoriaInicial(escritorioId: string): EventoAuditoria[] {
  return [
    {
      id: 'aud-01',
      escritorioId,
      titulo: 'Campanha do ciclo Defeso 2028 ativada',
      descricao: 'Abas de metas, validação e bonificações habilitadas na configuração do ciclo.',
      autor: 'Kalleb Mendonça',
      data: '11/12/2026 09:42',
      tom: 'marca',
      icone: 'award',
    },
    {
      id: 'aud-02',
      escritorioId,
      titulo: 'Vínculo de folha atualizado para Raimunda Nonata Costa',
      descricao: 'Cadastro de servidor marcado como pendente de criação no servidor-adv.',
      autor: 'Patrícia Nogueira',
      data: '10/12/2026 16:15',
      tom: 'alerta',
      icone: 'user-cog',
    },
    {
      id: 'aud-03',
      escritorioId,
      titulo: 'Perfil Contador Externo revisado',
      descricao: 'Escopo mantido em somente leitura para DRE e quadro de folha.',
      autor: 'Kalleb Mendonça',
      data: '08/12/2026 11:20',
      tom: 'info',
      icone: 'shield-check',
    },
    {
      id: 'aud-04',
      escritorioId,
      titulo: 'Unidades regionais sincronizadas',
      descricao: 'Lista de unidades do escritório validada no núcleo.',
      autor: 'Sistema',
      data: '05/12/2026 08:00',
      tom: 'sucesso',
      icone: 'building',
    },
  ];
}
