import { formatarPastaCliente, gerarCpfValido } from '../regrasClientes';
import type {
  ArquivoAcervoCliente,
  CadastroApp,
  Cliente,
  ConfiguracaoClientes,
  EventoHistoricoCliente,
  NivelGov,
  ResumoFinanceiroCliente,
  SituacaoGov,
} from '../../tipos';

export const URL_FOTO_3X4_AMOSTRA =
  '/src/assets/images/doc_foto_cliente_1797017173671.jpg';
export const URL_VIDEO_ACEITE_AMOSTRA =
  '/src/assets/images/doc_video_aceite_1797017166980.jpg';

const NOMES_CLIENTES: Array<{
  nome: string;
  sexo: 'masculino' | 'feminino';
  nascimento: string;
  mae: string;
  pai: string;
}> = [
  { nome: 'Antônio Carlos dos Santos', sexo: 'masculino', nascimento: '1976-04-12', mae: 'Maria José dos Santos', pai: 'Raimundo dos Santos' },
  { nome: 'Maria de Fátima Oliveira', sexo: 'feminino', nascimento: '1981-09-23', mae: 'Francisca Oliveira', pai: 'Manoel Oliveira' },
  { nome: 'José Ribamar Ferreira', sexo: 'masculino', nascimento: '1969-11-03', mae: 'Raimunda Ferreira', pai: 'Joaquim Ferreira' },
  { nome: 'Francisca das Chagas Lima', sexo: 'feminino', nascimento: '1985-02-19', mae: 'Tereza de Jesus Lima', pai: 'Sebastião Lima' },
  { nome: 'Sebastião Gomes Pereira', sexo: 'masculino', nascimento: '1972-07-28', mae: 'Antônia Gomes Pereira', pai: 'João Batista Pereira' },
  { nome: 'Raimunda Nonata da Silva', sexo: 'feminino', nascimento: '1978-05-14', mae: 'Rosa Maria da Silva', pai: 'Pedro Paulo da Silva' },
  { nome: 'Manoel Messias Costa', sexo: 'masculino', nascimento: '1967-01-30', mae: 'Benedita Costa', pai: 'Francisco Costa' },
  { nome: 'Terezinha de Jesus Souza', sexo: 'feminino', nascimento: '1983-10-08', mae: 'Joana Darc Souza', pai: 'Luiz Gonzaga Souza' },
  { nome: 'Francisco das Chagas Alves', sexo: 'masculino', nascimento: '1975-03-21', mae: 'Luzia Alves', pai: 'José Maria Alves' },
  { nome: 'Rosilene da Conceição Mendes', sexo: 'feminino', nascimento: '1988-06-11', mae: 'Conceição Mendes', pai: 'Valdemar Mendes' },
  { nome: 'João Batista Rodrigues', sexo: 'masculino', nascimento: '1971-08-05', mae: 'Helena Rodrigues', pai: 'Geraldo Rodrigues' },
  { nome: 'Edilene do Socorro Nascimento', sexo: 'feminino', nascimento: '1984-12-02', mae: 'Socorro Nascimento', pai: 'Domingos Nascimento' },
  { nome: 'Raimundo Nonato Barbosa', sexo: 'masculino', nascimento: '1966-09-17', mae: 'Catarina Barbosa', pai: 'Augusto Barbosa' },
  { nome: 'Lucilene Martins Ribeiro', sexo: 'feminino', nascimento: '1990-04-25', mae: 'Iracema Martins', pai: 'Antônio Ribeiro' },
  { nome: 'Domingos Sávio Teixeira', sexo: 'masculino', nascimento: '1979-11-19', mae: 'Elza Teixeira', pai: 'Orlando Teixeira' },
  { nome: 'Marlene de Nazaré Carvalho', sexo: 'feminino', nascimento: '1974-07-04', mae: 'Nazaré Carvalho', pai: 'Elias Carvalho' },
  { nome: 'Pedro Henrique dos Reis', sexo: 'masculino', nascimento: '1987-01-13', mae: 'Ivone dos Reis', pai: 'Carlos Alberto dos Reis' },
  { nome: 'Sandra Regina Monteiro', sexo: 'feminino', nascimento: '1982-05-29', mae: 'Sônia Monteiro', pai: 'Paulo César Monteiro' },
  { nome: 'Cláudio Roberto Azevedo', sexo: 'masculino', nascimento: '1970-03-08', mae: 'Lúcia Azevedo', pai: 'Roberto Azevedo' },
  { nome: 'Valdirene dos Anjos Moura', sexo: 'feminino', nascimento: '1986-08-16', mae: 'Zuleide Moura', pai: 'Edson Moura' },
  { nome: 'Luiz Carlos da Cruz', sexo: 'masculino', nascimento: '1968-10-22', mae: 'Eunice da Cruz', pai: 'Hélio da Cruz' },
  { nome: 'Eliane Cristina Fonseca', sexo: 'feminino', nascimento: '1991-02-07', mae: 'Cristina Fonseca', pai: 'Jorge Fonseca' },
  { nome: 'Marcos Aurélio Pantoja', sexo: 'masculino', nascimento: '1977-06-30', mae: 'Odete Pantoja', pai: 'Osvaldo Pantoja' },
  { nome: 'Cleide Maria Pinheiro', sexo: 'feminino', nascimento: '1980-09-10', mae: 'Marta Pinheiro', pai: 'Arnaldo Pinheiro' },
  { nome: 'Waldir José de Moraes', sexo: 'masculino', nascimento: '1965-12-18', mae: 'Doralice de Moraes', pai: 'Wilson de Moraes' },
  { nome: 'Silvana de Lourdes Farias', sexo: 'feminino', nascimento: '1989-03-03', mae: 'Lourdes Farias', pai: 'Mário Farias' },
  { nome: 'Benedito Cláudio Corrêa', sexo: 'masculino', nascimento: '1973-04-27', mae: 'Creuza Corrêa', pai: 'Benedito Corrêa' },
  { nome: 'Adriana do Carmo Bentes', sexo: 'feminino', nascimento: '1985-11-15', mae: 'Carmo Bentes', pai: 'Sérgio Bentes' },
  { nome: 'Elias Santana Magalhães', sexo: 'masculino', nascimento: '1976-07-09', mae: 'Amélia Magalhães', pai: 'Cícero Magalhães' },
  { nome: 'Vânia Lúcia Cardoso', sexo: 'feminino', nascimento: '1983-01-24', mae: 'Alzira Cardoso', pai: 'Milton Cardoso' },
  { nome: 'Jorge Luís do Amaral', sexo: 'masculino', nascimento: '1971-05-06', mae: 'Regina do Amaral', pai: 'Vicente do Amaral' },
  { nome: 'Célia Maria Tavares', sexo: 'feminino', nascimento: '1978-08-20', mae: 'Olímpia Tavares', pai: 'Nélson Tavares' },
  { nome: 'Gerson Batista de Castro', sexo: 'masculino', nascimento: '1984-10-12', mae: 'Neide de Castro', pai: 'Evaldo de Castro' },
  { nome: 'Sueli Aparecida Rocha', sexo: 'feminino', nascimento: '1992-06-04', mae: 'Aparecida Rocha', pai: 'Gilberto Rocha' },
  { nome: 'Osvaldo Nunes de Andrade', sexo: 'masculino', nascimento: '1969-02-26', mae: 'Ester Andrade', pai: 'Lauro Andrade' },
  { nome: 'Regiane dos Santos Lobato', sexo: 'feminino', nascimento: '1987-09-14', mae: 'Lídia Lobato', pai: 'Flávio Lobato' },
  { nome: 'Hélio Maurício Siqueira', sexo: 'masculino', nascimento: '1974-12-01', mae: 'Dulce Siqueira', pai: 'Mauri Siqueira' },
  { nome: 'Mônica da Silva Braga', sexo: 'feminino', nascimento: '1981-04-17', mae: 'Eliane Braga', pai: 'Rubens Braga' },
  { nome: 'Nilton César Brito', sexo: 'masculino', nascimento: '1973-07-23', mae: 'Marli Brito', pai: 'Ademar Brito' },
  { nome: 'Ivoneide Gomes Araújo', sexo: 'feminino', nascimento: '1986-11-08', mae: 'Ivete Araújo', pai: 'Valdir Araújo' },
];

export function criarConfiguracaoInicialClientes(
  escritorioId: string,
): ConfiguracaoClientes {
  if (escritorioId === 'demo') {
    return {
      checklistApp: [
        { id: 'chk-doc-foto', rotulo: 'Documento com foto legível' },
        { id: 'chk-contrato', rotulo: 'Contrato assinado conferido' },
        { id: 'chk-video', rotulo: 'Vídeo de aceite válido' },
        { id: 'chk-foto3x4', rotulo: 'Foto 3x4 nítida' },
        { id: 'chk-gov', rotulo: 'Conta gov.br Prata ou Ouro validada' },
      ],
      localidadesPorRegiao: {
        matriz: ['Centro', 'Zona Portuária', 'Distrito Industrial'],
        'filial-norte': ['Vila Norte', 'Ilha Grande', 'Praia Alta'],
        'filial-sul': ['Barra Sul', 'Vila dos Pescadores', 'Estuário'],
      },
      origens: ['APP de Campo', 'Atendimento Presencial', 'Indicação', 'Canal Closer', 'Mutirão'],
    };
  }

  return {
    checklistApp: [
      { id: 'chk-doc-foto', rotulo: 'RG / CIN / CNH legível e dentro da validade' },
      { id: 'chk-contrato', rotulo: 'Contrato assinado pelo cliente' },
      { id: 'chk-video', rotulo: 'Vídeo de aceite com confirmação verbal' },
      { id: 'chk-foto3x4', rotulo: 'Foto 3x4 sem cortes ou baixa nitidez' },
      { id: 'chk-gov', rotulo: 'Conta gov.br conferida (Prata ou Ouro)' },
      { id: 'chk-dados', rotulo: 'Dados pessoais e endereço conferem com documentos' },
    ],
    localidadesPorRegiao: {
      sede: ['Belém — Centro', 'Icoaraci', 'Mosqueiro'],
      'regiao-1': ['Vigia', 'São Caetano de Odivelas', 'Colares'],
      'regiao-2': ['Soure', 'Salvaterra', 'Cachoeira do Arari'],
      'regiao-3': ['Curuçá', 'Marapanim', 'Maracanã'],
      'regiao-4': ['Salinópolis', 'São João de Pirabas', 'Santarém Novo'],
      'regiao-5': ['Cametá', 'Mocajuba', 'Baião', 'Limoeiro do Ajuru'],
      'regiao-6': ['Abaetetuba', 'Barcarena', 'Igarapé-Miri'],
      'regiao-7': ['Breves', 'Curralinho', 'São Sebastião da Boa Vista'],
      'regiao-8': ['Bragança', 'Tracuateua', 'Augusto Corrêa', 'Viseu'],
      'regiao-9': ['Capanema', 'Primavera', 'Quatipuru'],
      'regiao-10': ['Santarém', 'Alenquer', 'Monte Alegre'],
    },
    origens: ['APP de Campo', 'Base Regional', 'Indicação', 'Canal Closer', 'Colônia de Pescadores'],
  };
}

const ESTADOS_CIVIS = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];
const ESCOLARIDADES = [
  'Fundamental incompleto',
  'Fundamental completo',
  'Médio incompleto',
  'Médio completo',
];
const LOGRADOUROS = [
  'Rua Beira Rio',
  'Travessa dos Pescadores',
  'Avenida da Colônia',
  'Rua São Pedro',
  'Passagem Porto Alegre',
  'Rua Nossa Senhora de Nazaré',
];
const BAIRROS = ['Centro', 'Porto', 'Vila Nova', 'São Pedro', 'Aldeia', 'Alegre'];

export interface EstadoInicialClientesRepositorio {
  clientes: Cliente[];
  senhasGov: Record<string, string>;
  resumosFinanceiros: Record<string, ResumoFinanceiroCliente>;
  acervo: Record<string, ArquivoAcervoCliente[]>;
  historico: Record<string, EventoHistoricoCliente[]>;
  cadastrosApp: CadastroApp[];
  configuracao: ConfiguracaoClientes;
}

export function criarRepositorioInicialClientes(
  escritorioId: string,
): EstadoInicialClientesRepositorio {
  const configuracao = criarConfiguracaoInicialClientes(escritorioId);
  const regioesDisponiveis =
    escritorioId === 'demo'
      ? ['filial-norte', 'filial-sul', 'matriz']
      : [
          'regiao-8',
          'regiao-5',
          'regiao-2',
          'regiao-8',
          'regiao-5',
          'regiao-1',
          'regiao-3',
          'regiao-4',
          'regiao-6',
          'regiao-7',
          'regiao-8',
          'regiao-9',
          'regiao-10',
          'regiao-5',
        ];

  const autores = ['Renata Lopes', 'Henrique Tavares', 'Kalleb Mendonça', 'Saulo Ferreira'];
  const clientes: Cliente[] = [];
  const senhasGov: Record<string, string> = {};
  const resumosFinanceiros: Record<string, ResumoFinanceiroCliente> = {};
  const acervo: Record<string, ArquivoAcervoCliente[]> = {};
  const historico: Record<string, EventoHistoricoCliente[]> = {};

  NOMES_CLIENTES.forEach((item, index) => {
    const num = index + 1;
    const id = `cli-${String(num).padStart(2, '0')}`;
    const cpf = gerarCpfValido(num + (escritorioId === 'demo' ? 100 : 0));
    const regiaoId = regioesDisponiveis[index % regioesDisponiveis.length];
    const localidades = configuracao.localidadesPorRegiao[regiaoId] ?? ['Sede'];
    const localidade = localidades[index % localidades.length];
    const cidade = localidade.split('—')[0].trim();

    // Distribuir situações e níveis gov.br de forma realista (inclui sem senha e bronze legados)
    let senhaGov: Cliente['senhaGov'];
    if (num % 7 === 0) {
      senhaGov = undefined;
    } else if (num % 9 === 0) {
      senhaGov = { definida: true, nivel: 'bronze', situacao: 'conta_bronze' };
    } else if (num % 5 === 0) {
      senhaGov = { definida: true, nivel: 'nao_identificado', situacao: 'aguardando' };
    } else if (num % 2 === 0) {
      senhaGov = { definida: true, nivel: 'prata', situacao: 'aprovado' };
    } else {
      senhaGov = { definida: true, nivel: 'ouro', situacao: 'aprovado' };
    }

    if (senhaGov?.definida) {
      senhasGov[id] = `Gov#${2026 + num}Pa!`;
    }

    const mes = String(((index % 11) + 1)).padStart(2, '0');
    const dia = String(((index * 3) % 26) + 1).padStart(2, '0');
    const criadoEm = `2026-${mes}-${dia}`;
    const criadoPor = autores[index % autores.length];
    const situacao: 'ativo' | 'inativo' = num % 8 === 0 ? 'inativo' : 'ativo';
    const pasta = formatarPastaCliente(item.nome, cpf);

    const cliente: Cliente = {
      id,
      escritorioId,
      cpf,
      nome: item.nome,
      rg: `${4200000 + num * 137} PC/PA`,
      sexo: item.sexo,
      nascimento: item.nascimento,
      estadoCivil: ESTADOS_CIVIS[index % ESTADOS_CIVIS.length],
      naturalidade: `${cidade} - PA`,
      nomeMae: item.mae,
      nomePai: item.pai,
      alfabetizado: num % 6 !== 0,
      escolaridade: ESCOLARIDADES[index % ESCOLARIDADES.length],
      telefone: `(91) 98${String(100 + num * 17).slice(-3)}-${String(1000 + num * 97).slice(-4)}`,
      telefone2: num % 3 === 0 ? `(91) 99${String(200 + num * 13).slice(-3)}-${String(2000 + num * 53).slice(-4)}` : undefined,
      email: num % 4 === 0 ? `${item.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0]}.${num}@email.com` : undefined,
      endereco: {
        cep: `68${String(400 + (num % 9) * 50).slice(0, 3)}-${String(100 + num).slice(-3)}`,
        logradouro: LOGRADOUROS[index % LOGRADOUROS.length],
        numero: String(12 + num * 7),
        complemento: num % 5 === 0 ? 'Casa B' : undefined,
        bairro: BAIRROS[index % BAIRROS.length],
        cidade,
        uf: 'PA',
      },
      regiaoId,
      localidade,
      origem: configuracao.origens[index % configuracao.origens.length],
      senhaGov,
      pasta,
      situacao,
      criadoEm,
      criadoPor,
    };

    clientes.push(cliente);

    // Serviços e saldo devedor
    const servicosAtivos: string[] = ['defeso'];
    if (num % 2 === 0) servicosAtivos.push('previdenciario');
    if (num % 3 === 0) servicosAtivos.push('recursos');
    if (num % 4 === 0) servicosAtivos.push('judicial');

    const saldoRemanescente =
      num % 3 === 0 ? 420 + (num % 5) * 280 : num % 5 === 0 ? 1200 : 0;

    resumosFinanceiros[id] = {
      saldoRemanescente,
      servicosAtivos,
    };

    acervo[id] = [
      {
        id: `arq-${id}-1`,
        servico: 'Cadastro Geral',
        nomeArquivo: 'RG_FRENTE_VERSO.pdf',
        tipo: 'RG',
        atualizadoEm: criadoEm,
      },
      {
        id: `arq-${id}-2`,
        servico: 'Cadastro Geral',
        nomeArquivo: 'CONTRATO_HONORARIOS_ASSINADO.pdf',
        tipo: 'CONTRATO ASSINADO',
        atualizadoEm: criadoEm,
      },
      {
        id: `arq-${id}-3`,
        servico: 'Cadastro Geral',
        nomeArquivo: 'FOTO_3X4.jpg',
        tipo: 'FOTO 3X4',
        atualizadoEm: criadoEm,
      },
      {
        id: `arq-${id}-4`,
        servico: 'Defeso 2028',
        nomeArquivo: 'RGP_PESCADOR_ATIVO.pdf',
        tipo: 'RGP',
        atualizadoEm: '2026-12-02',
      },
      ...(servicosAtivos.includes('previdenciario')
        ? [
            {
              id: `arq-${id}-5`,
              servico: 'Previdenciário',
              nomeArquivo: 'CNIS_ATUALIZADO.pdf',
              tipo: 'CNIS',
              atualizadoEm: '2026-12-04',
            },
          ]
        : []),
    ];

    historico[id] = [
      {
        id: `ev-${id}-1`,
        titulo: 'Cadastro criado',
        descricao: `Origem: ${cliente.origem}`,
        data: `${dia}/${mes}/2026 09:15`,
        autor: criadoPor,
        tom: 'sucesso',
        icone: 'user-check',
      },
      {
        id: `ev-${id}-2`,
        titulo: 'Documentos arquivados na pasta do cliente',
        descricao: pasta,
        data: `${dia}/${mes}/2026 09:30`,
        autor: criadoPor,
        tom: 'info',
        icone: 'folder',
      },
      ...(servicosAtivos.includes('defeso')
        ? [
            {
              id: `ev-${id}-3`,
              titulo: 'Incluído no Seguro-Defeso 2028',
              descricao: 'Etapa atual: Em liberação',
              data: '09/12/2026 14:20',
              autor: 'Saulo Ferreira',
              tom: 'marca' as const,
              icone: 'waves',
            },
          ]
        : []),
    ];
  });

  // 15 cadastros vindos do APP de campo
  const funcionariosApp = [
    { id: 'pes-07', nome: 'Renata Lopes' },
    { id: 'pes-08', nome: 'Manoel Raimundo Silva' },
    { id: 'pes-02', nome: 'Saulo Ferreira' },
  ];

  const baseChecklist = (tudoMarcado: boolean, parcial: boolean = false) =>
    configuracao.checklistApp.map((item, idx) => ({
      id: item.id,
      rotulo: item.rotulo,
      marcado: tudoMarcado ? true : parcial ? idx < 3 : false,
    }));

  const montarArquivos = (faltandoContrato: boolean = false) => [
    {
      tipo: 'RG',
      situacao: 'recebido' as const,
      nomeArquivo: 'rg_digitalizado.pdf',
      categoria: 'documento' as const,
    },
    {
      tipo: 'CIN',
      situacao: 'recebido' as const,
      nomeArquivo: 'cin_frente_verso.pdf',
      categoria: 'documento' as const,
    },
    {
      tipo: 'CNH',
      situacao: 'recebido' as const,
      nomeArquivo: 'cnh_digital.pdf',
      categoria: 'documento' as const,
    },
    {
      tipo: 'VIDEO ACEITE',
      situacao: 'recebido' as const,
      nomeArquivo: 'video_aceite_cliente.mp4',
      url: URL_VIDEO_ACEITE_AMOSTRA,
      categoria: 'video' as const,
    },
    {
      tipo: 'CONTRATO ASSINADO',
      situacao: faltandoContrato ? ('faltando' as const) : ('recebido' as const),
      nomeArquivo: faltandoContrato ? undefined : 'contrato_assinado.pdf',
      categoria: 'documento' as const,
    },
    {
      tipo: 'FOTO 3X4',
      situacao: 'recebido' as const,
      nomeArquivo: 'foto_3x4.jpg',
      url: URL_FOTO_3X4_AMOSTRA,
      categoria: 'imagem' as const,
    },
  ];

  const r1 = escritorioId === 'demo' ? 'filial-norte' : 'regiao-8';
  const r2 = escritorioId === 'demo' ? 'filial-sul' : 'regiao-5';
  const r3 = escritorioId === 'demo' ? 'matriz' : 'regiao-2';
  const r4 = escritorioId === 'demo' ? 'filial-norte' : 'regiao-1';

  const primeiroCliente = clientes[0];

  const cadastrosAppSpec: Array<{
    id: string;
    versao: number;
    nome: string;
    cpf: string;
    telefone: string;
    regiaoId: string;
    localidade: string;
    cidade: string;
    logradouro: string;
    numero: string;
    bairro: string;
    cep: string;
    govNivel: NivelGov;
    govSituacao: SituacaoGov;
    situacao: CadastroApp['situacao'];
    recebidoEm: string;
    funcIdx: number;
    faltando?: boolean;
    clienteExistenteId?: string;
    observacaoDevolucao?: string;
    motivoEncerramento?: string;
    tudoMarcado?: boolean;
    parcial?: boolean;
  }> = [
    // 9 em_analise (mais antigos primeiro)
    {
      id: 'app-01',
      versao: 1,
      nome: 'Almirante dos Santos Silva',
      cpf: gerarCpfValido(201),
      telefone: '(91) 98211-4401',
      regiaoId: r1,
      localidade: configuracao.localidadesPorRegiao[r1]?.[0] ?? 'Bragança',
      cidade: 'Bragança',
      logradouro: 'Rua Beira Rio',
      numero: '118',
      bairro: 'Porto',
      cep: '68600-000',
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      situacao: 'em_analise',
      recebidoEm: '2026-12-03T08:40:00',
      funcIdx: 0,
      tudoMarcado: true,
    },
    {
      id: 'app-02',
      versao: 2,
      nome: 'Cirlene Maria da Costa',
      cpf: gerarCpfValido(202),
      telefone: '(91) 98305-2190',
      regiaoId: r2,
      localidade: configuracao.localidadesPorRegiao[r2]?.[0] ?? 'Cametá',
      cidade: 'Cametá',
      logradouro: 'Rua Coronel Raimundo Leão',
      numero: '45',
      bairro: 'Centro',
      cep: '68400-000',
      govNivel: 'prata',
      govSituacao: 'aprovado',
      situacao: 'em_analise',
      recebidoEm: '2026-12-04T10:15:00',
      funcIdx: 1,
      observacaoDevolucao: 'Foto do RG anterior estava cortada na margem direita.',
      tudoMarcado: true,
    },
    {
      id: 'app-03',
      versao: 1,
      nome: primeiroCliente.nome,
      cpf: primeiroCliente.cpf,
      telefone: '(91) 98999-7711',
      regiaoId: primeiroCliente.regiaoId,
      localidade: configuracao.localidadesPorRegiao[primeiroCliente.regiaoId]?.[1] ?? 'Tracuateua',
      cidade: 'Tracuateua',
      logradouro: 'Avenida dos Pescadores',
      numero: '310',
      bairro: 'Vila Nova',
      cep: '68647-000',
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      situacao: 'em_analise',
      recebidoEm: '2026-12-05T09:20:00',
      funcIdx: 0,
      clienteExistenteId: primeiroCliente.id,
      parcial: true,
    },
    {
      id: 'app-04',
      versao: 1,
      nome: 'Valdemir Pereira dos Reis',
      cpf: gerarCpfValido(204),
      telefone: '(91) 98412-5590',
      regiaoId: r3,
      localidade: configuracao.localidadesPorRegiao[r3]?.[0] ?? 'Soure',
      cidade: 'Soure',
      logradouro: 'Segunda Rua',
      numero: '204',
      bairro: 'Centro',
      cep: '68870-000',
      govNivel: 'prata',
      govSituacao: 'senha_incorreta',
      situacao: 'em_analise',
      recebidoEm: '2026-12-06T14:05:00',
      funcIdx: 2,
      parcial: true,
    },
    {
      id: 'app-05',
      versao: 1,
      nome: 'Socorro de Fátima Amaral',
      cpf: gerarCpfValido(205),
      telefone: '(91) 98533-1128',
      regiaoId: r1,
      localidade: configuracao.localidadesPorRegiao[r1]?.[2] ?? 'Augusto Corrêa',
      cidade: 'Augusto Corrêa',
      logradouro: 'Travessa São Pedro',
      numero: '87',
      bairro: 'São Pedro',
      cep: '68610-000',
      govNivel: 'ouro',
      govSituacao: '2fa_ativo',
      situacao: 'em_analise',
      recebidoEm: '2026-12-07T11:30:00',
      funcIdx: 0,
    },
    {
      id: 'app-06',
      versao: 1,
      nome: 'Edinaldo Barbosa Queiroz',
      cpf: gerarCpfValido(206),
      telefone: '(91) 98610-7743',
      regiaoId: r2,
      localidade: configuracao.localidadesPorRegiao[r2]?.[1] ?? 'Mocajuba',
      cidade: 'Mocajuba',
      logradouro: 'Rua da Praia',
      numero: '19',
      bairro: 'Porto',
      cep: '68420-000',
      govNivel: 'bronze',
      govSituacao: 'conta_bronze',
      situacao: 'em_analise',
      recebidoEm: '2026-12-08T08:50:00',
      funcIdx: 1,
    },
    {
      id: 'app-07',
      versao: 1,
      nome: 'Nazaré do Socorro Brito',
      cpf: gerarCpfValido(207),
      telefone: '(91) 98745-3011',
      regiaoId: r4,
      localidade: configuracao.localidadesPorRegiao[r4]?.[0] ?? 'Vigia',
      cidade: 'Vigia',
      logradouro: 'Avenida da Colônia',
      numero: '502',
      bairro: 'Centro',
      cep: '68780-000',
      govNivel: 'prata',
      govSituacao: 'aprovado',
      situacao: 'em_analise',
      recebidoEm: '2026-12-08T16:10:00',
      funcIdx: 2,
      faltando: true,
    },
    {
      id: 'app-08',
      versao: 1,
      nome: 'Raimundo Sérgio Pantoja',
      cpf: gerarCpfValido(208),
      telefone: '(91) 98802-6619',
      regiaoId: r1,
      localidade: configuracao.localidadesPorRegiao[r1]?.[0] ?? 'Bragança',
      cidade: 'Bragança',
      logradouro: 'Avenida Nazeazeno Ferreira',
      numero: '77',
      bairro: 'Aldeia',
      cep: '68600-000',
      govNivel: 'nao_identificado',
      govSituacao: 'aguardando',
      situacao: 'em_analise',
      recebidoEm: '2026-12-09T13:25:00',
      funcIdx: 0,
    },
    {
      id: 'app-09',
      versao: 1,
      nome: 'Luciana Aparecida Mendes',
      cpf: gerarCpfValido(209),
      telefone: '(91) 98915-8240',
      regiaoId: r3,
      localidade: configuracao.localidadesPorRegiao[r3]?.[1] ?? 'Salvaterra',
      cidade: 'Salvaterra',
      logradouro: 'Rua dos Navegantes',
      numero: '150',
      bairro: 'Centro',
      cep: '68860-000',
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      situacao: 'em_analise',
      recebidoEm: '2026-12-10T09:45:00',
      funcIdx: 1,
      parcial: true,
    },
    // 2 aprovados
    {
      id: 'app-10',
      versao: 1,
      nome: clientes[1].nome,
      cpf: clientes[1].cpf,
      telefone: clientes[1].telefone,
      regiaoId: clientes[1].regiaoId,
      localidade: clientes[1].localidade ?? 'Cametá',
      cidade: clientes[1].endereco.cidade ?? 'Cametá',
      logradouro: clientes[1].endereco.logradouro ?? 'Rua Principal',
      numero: clientes[1].endereco.numero ?? '20',
      bairro: clientes[1].endereco.bairro ?? 'Centro',
      cep: clientes[1].endereco.cep ?? '68400-000',
      govNivel: 'prata',
      govSituacao: 'aprovado',
      situacao: 'aprovado',
      recebidoEm: '2026-11-28T10:00:00',
      funcIdx: 0,
      tudoMarcado: true,
    },
    {
      id: 'app-11',
      versao: 1,
      nome: clientes[2].nome,
      cpf: clientes[2].cpf,
      telefone: clientes[2].telefone,
      regiaoId: clientes[2].regiaoId,
      localidade: clientes[2].localidade ?? 'Soure',
      cidade: clientes[2].endereco.cidade ?? 'Soure',
      logradouro: clientes[2].endereco.logradouro ?? 'Segunda Rua',
      numero: clientes[2].endereco.numero ?? '33',
      bairro: clientes[2].endereco.bairro ?? 'Centro',
      cep: clientes[2].endereco.cep ?? '68870-000',
      govNivel: 'ouro',
      govSituacao: 'aprovado',
      situacao: 'aprovado',
      recebidoEm: '2026-11-29T15:30:00',
      funcIdx: 2,
      tudoMarcado: true,
    },
    // 2 devolvidos
    {
      id: 'app-12',
      versao: 1,
      nome: 'Gilberto Carlos dos Santos',
      cpf: gerarCpfValido(212),
      telefone: '(91) 99123-4481',
      regiaoId: r2,
      localidade: configuracao.localidadesPorRegiao[r2]?.[2] ?? 'Baião',
      cidade: 'Baião',
      logradouro: 'Rua Beira Mar',
      numero: '61',
      bairro: 'Porto',
      cep: '68465-000',
      govNivel: 'bronze',
      govSituacao: 'conta_bronze',
      situacao: 'devolvido',
      recebidoEm: '2026-12-01T11:00:00',
      funcIdx: 1,
      observacaoDevolucao: 'Elevar conta gov.br para Prata ou Ouro e reenviar vídeo de aceite com áudio nítido.',
    },
    {
      id: 'app-13',
      versao: 1,
      nome: 'Rosângela Ferreira Lopes',
      cpf: gerarCpfValido(213),
      telefone: '(91) 99234-5510',
      regiaoId: r1,
      localidade: configuracao.localidadesPorRegiao[r1]?.[1] ?? 'Tracuateua',
      cidade: 'Tracuateua',
      logradouro: 'Travessa da Igreja',
      numero: '12',
      bairro: 'Centro',
      cep: '68647-000',
      govNivel: 'prata',
      govSituacao: 'senha_incorreta',
      situacao: 'devolvido',
      recebidoEm: '2026-12-02T14:20:00',
      funcIdx: 0,
      observacaoDevolucao: 'Senha gov.br incorreta e assinatura do contrato ausente na página 2.',
    },
    // 2 encerrados
    {
      id: 'app-14',
      versao: 1,
      nome: 'Evaldo José Nascimento',
      cpf: gerarCpfValido(214),
      telefone: '(91) 99341-2290',
      regiaoId: r4,
      localidade: configuracao.localidadesPorRegiao[r4]?.[1] ?? 'Colares',
      cidade: 'Colares',
      logradouro: 'Rua das Flores',
      numero: '90',
      bairro: 'Centro',
      cep: '68785-000',
      govNivel: 'nao_identificado',
      govSituacao: 'aguardando',
      situacao: 'encerrado',
      recebidoEm: '2026-11-25T09:10:00',
      funcIdx: 2,
      motivoEncerramento: 'Cliente desistiu da contratação antes da validação.',
    },
    {
      id: 'app-15',
      versao: 1,
      nome: 'Dalva Regina Oliveira',
      cpf: gerarCpfValido(215),
      telefone: '(91) 99450-1182',
      regiaoId: r3,
      localidade: configuracao.localidadesPorRegiao[r3]?.[0] ?? 'Soure',
      cidade: 'Soure',
      logradouro: 'Quarta Rua',
      numero: '412',
      bairro: 'Centro',
      cep: '68870-000',
      govNivel: 'bronze',
      govSituacao: 'conta_bronze',
      situacao: 'encerrado',
      recebidoEm: '2026-11-26T16:45:00',
      funcIdx: 1,
      motivoEncerramento: 'Cadastro duplicado enviado por engano pelo aplicativo.',
    },
  ];

  const cadastrosApp: CadastroApp[] = cadastrosAppSpec.map((spec) => {
    const func = funcionariosApp[spec.funcIdx];
    return {
      id: spec.id,
      versao: spec.versao,
      escritorioId,
      dados: {
        cpf: spec.cpf,
        nome: spec.nome,
        telefone: spec.telefone,
        regiaoId: spec.regiaoId,
        localidade: spec.localidade,
        origem: 'APP de Campo',
        endereco: {
          cep: spec.cep,
          logradouro: spec.logradouro,
          numero: spec.numero,
          bairro: spec.bairro,
          cidade: spec.cidade,
          uf: 'PA',
        },
        senhaGov: {
          definida: true,
          nivel: spec.govNivel,
          situacao: spec.govSituacao,
        },
      },
      funcionarioId: func.id,
      funcionarioNome: func.nome,
      regiaoId: spec.regiaoId,
      arquivos: montarArquivos(spec.faltando),
      checklist: baseChecklist(Boolean(spec.tudoMarcado), Boolean(spec.parcial)),
      situacao: spec.situacao,
      observacaoDevolucao: spec.observacaoDevolucao,
      motivoEncerramento: spec.motivoEncerramento,
      clienteExistenteId: spec.clienteExistenteId,
      recebidoEm: spec.recebidoEm,
    };
  });

  return {
    clientes,
    senhasGov,
    resumosFinanceiros,
    acervo,
    historico,
    cadastrosApp,
    configuracao,
  };
}
