// Clientes: lista e ficha, Senha Gov, localidades, fila de validação (cadastros do APP / entradas), respostas do Express,
// listas de validação, configuração e acervo. Tudo na memória.
import { CLIENTES, CONFIG_ESCRITORIO, EU_ID, LOCALIDADES, REGIOES, agregado, pessoa, regiao } from '../base';
import type { ClienteBase } from '../base';
import { RespostaDemo, aleatorio, buscaCasa, dataIso, diasAtras, escolher, falhar, inteiro, novoId, rota } from '../servidor';

/* ------------------------------------------------------------------------------------------------ */
/* tipos locais (formato da API, snake_case)                                                         */
/* ------------------------------------------------------------------------------------------------ */

type Dados = Record<string, unknown>;

interface ServicoDemo {
  id: string;
  modulo: string;
  tipo: string;
  chave: string;
  titulo: string;
  situacao: string;
  tom: string;
  setor: string | null;
  subpasta: string | null;
  saldo_remanescente: number;
  aberto_em: string;
  atualizado_em: string;
  encerrado_em: string | null;
}

interface EventoDemo {
  acao: string;
  entidade: string;
  dados?: Dados;
  em: string;
  autor: string;
}

interface FichaDemo {
  id: string;
  cpf: string;
  nome: string;
  telefone: string | null;
  telefone2: string | null;
  email: string | null;
  rg: string | null;
  sexo: string | null;
  nascimento: string | null;
  estado_civil: string | null;
  naturalidade: string | null;
  nome_mae: string | null;
  nome_pai: string | null;
  escolaridade: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  regiao_id: string;
  localidade_id: string | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
  origem: string;
  canal: string;
  indicado_por: string | null;
  indicado_em: string | null;
  obs: string | null;
  gov_nivel: string;
  gov_situacao: string;
  senha: string | null;
  servicos: ServicoDemo[];
  historico: EventoDemo[];
}

interface LocalidadeDemo {
  id: string;
  nome: string;
  regiao_id: string;
  ativa: boolean;
}

interface MarcaDemo {
  id: string;
  situacao: 'aprovado' | 'reprovado';
  motivo?: string;
}

interface ArquivoFinalDemo {
  chave: string;
  nome: string;
  sha256: string;
  tamanho: number;
}

interface CadastroDemo {
  id: string;
  origem: 'app' | 'base' | 'ficha' | 'closer';
  servico: Dados | null;
  registro_app: string | null;
  versao: number;
  cpf: string;
  nome: string;
  situacao: 'em_analise' | 'aprovado' | 'devolvido' | 'encerrado';
  gov_situacao: string | null;
  gov_nivel: string | null;
  recebido_em: string;
  devolutiva: string | null;
  regiao_id: string;
  localidade_id: string | null;
  enviado_por: string;
  dados: Dados;
  checklist: MarcaDemo[];
  analisado_em: string | null;
  analisado_por: string | null;
  arquivos_finais: ArquivoFinalDemo[];
  senha: string | null;
  anteriores: Array<{ versao: number; situacao: string; devolutiva: string | null; analisado_em: string | null; checklist: Array<{ id: string; situacao: string; motivo: string }> }>;
  cliente_id: string | null;
}

interface ExpressDemo {
  id: string;
  nome: string;
  cpf: string;
  telefone: string | null;
  obs: string | null;
  indicado_por: string;
  regiao_id: string | null;
  respondido_em: string;
  reserva_ate: string | null;
  sem_reserva: string | null;
  usado_em: string | null;
  concluido_em: string | null;
  cliente_id: string | null;
  senha: string | null;
  cadastro_id: string | null;
  /** respondido no link fixo de um agregado de quem indicou */
  agregado_id?: string | null;
}

/* ------------------------------------------------------------------------------------------------ */
/* utilitários                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const agora = () => new Date().toISOString();
const soDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const pastaDe = (nome: string, cpf: string) => `${semAcento(nome).toUpperCase()} - ${cpf}`;
const nomePessoa = (id: string | null | undefined) => pessoa(id)?.nome ?? null;
const nomeAutor = (id: string | null | undefined) => nomePessoa(id) ?? 'Sistema';
/** todas as palavras da busca aparecem no nome (sem acento e sem caixa) */
const casaNome = (busca: string, nome: string) => busca.split(/\s+/).filter(Boolean).every((p) => buscaCasa(p, nome));

function cpfNovo(): string {
  const n = Array.from({ length: 9 }, () => inteiro(0, 9));
  const dv = (base: number[]) => {
    const s = base.reduce((t, d, i) => t + d * (base.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join('');
}
const telefoneNovo = () => `91${inteiro(98000, 99999)}${inteiro(1000, 9999)}`;
const senhaFicticia = () => `${escolher(['Pesca', 'Mare', 'Rio', 'Barco', 'Rede', 'Caranguejo'])}@${inteiro(1000, 9999)}`;

const CIDADE_DA_REGIAO: Record<string, { cidade: string; cep: string }> = {
  'reg-braganca': { cidade: 'Bragança', cep: '68600000' },
  'reg-augusto': { cidade: 'Augusto Corrêa', cep: '68610000' },
  'reg-viseu': { cidade: 'Viseu', cep: '68620000' },
  'reg-capanema': { cidade: 'Capanema', cep: '68700000' },
  'reg-salinas': { cidade: 'Salinópolis', cep: '68721000' },
  'reg-curuca': { cidade: 'Curuçá', cep: '68750000' },
};

const RUAS = ['Rua Siqueira Mendes', 'Travessa Sete de Setembro', 'Rua Benjamin Constant', 'Avenida Nazaré', 'Rua do Porto', 'Travessa da Pesca', 'Ramal do Caranguejo', 'Estrada da Vila', 'Rua Principal', 'Passagem São Benedito'];
const BAIRROS = ['Centro', 'Aldeia', 'Taíra', 'Riozinho', 'Vila Sinhá', 'Perpétuo Socorro', 'Cereja', 'Zona Rural'];
const MAES = ['MARIA DO SOCORRO', 'RAIMUNDA NONATA', 'BENEDITA', 'FRANCISCA DAS CHAGAS', 'ANA LÚCIA', 'TEREZINHA', 'JOANA DARC', 'MARIA JOSÉ'];
const PAIS = ['JOSÉ RIBAMAR', 'RAIMUNDO NONATO', 'MANOEL', 'FRANCISCO', 'SEBASTIÃO', 'ANTÔNIO', 'DOMINGOS'];
const ESTADOS_CIVIS = ['solteiro', 'casado', 'uniao_estavel', 'divorciado', 'viuvo'];
const ESCOLARIDADES = ['nao_alfabetizado', 'fund1_incompleto', 'fund1_completo', 'fund2_incompleto', 'fund2_completo', 'medio_incompleto', 'medio_completo', 'superior_incompleto', 'superior_completo', 'outros'];
const SOBRENOMES = ['SILVA', 'SOUZA', 'OLIVEIRA', 'PINHEIRO', 'LIMA', 'FERREIRA', 'RODRIGUES', 'ALVES', 'MONTEIRO', 'CARDOSO', 'NASCIMENTO', 'MORAES'];

function sorteioPeso<T>(opcoes: Array<[T, number]>): T {
  const total = opcoes.reduce((t, [, p]) => t + p, 0);
  let r = aleatorio() * total;
  for (const [v, p] of opcoes) {
    r -= p;
    if (r <= 0) return v;
  }
  return opcoes[opcoes.length - 1][0];
}

/* ------------------------------------------------------------------------------------------------ */
/* localidades                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

const LOCS: LocalidadeDemo[] = [
  ...LOCALIDADES.map((l) => ({ id: l.id, nome: l.nome.toUpperCase(), regiao_id: l.regiao_id, ativa: true })),
  { id: 'loc-cli-1', nome: 'CAMPO DE CIMA', regiao_id: 'reg-braganca', ativa: true },
  { id: 'loc-cli-2', nome: 'PERIMIRIM', regiao_id: 'reg-augusto', ativa: true },
  { id: 'loc-cli-3', nome: 'APEÚ-SALVADOR', regiao_id: 'reg-viseu', ativa: true },
  { id: 'loc-cli-4', nome: 'VILA ANTIGA DO TREME', regiao_id: 'reg-braganca', ativa: false },
  { id: 'loc-cli-5', nome: 'SÃO JOÃO DE PIRABAS', regiao_id: 'reg-salinas', ativa: true },
  { id: 'loc-cli-6', nome: 'ABADE', regiao_id: 'reg-curuca', ativa: true },
];
const localidade = (id: string | null | undefined) => LOCS.find((l) => l.id === id) ?? null;

function obterOuCriarLocalidade(regiaoId: string, nome: string): string {
  const nomeMai = nome.trim().toUpperCase();
  const ja = LOCS.find((l) => l.regiao_id === regiaoId && semAcento(l.nome) === semAcento(nomeMai));
  if (ja) {
    ja.ativa = true;
    return ja.id;
  }
  const nova = { id: novoId('loc'), nome: nomeMai, regiao_id: regiaoId, ativa: true };
  LOCS.push(nova);
  return nova.id;
}

function localidadeDto(l: LocalidadeDemo) {
  return { ...l, clientes: FICHAS.filter((f) => f.localidade_id === l.id).length };
}

/* ------------------------------------------------------------------------------------------------ */
/* fichas dos clientes                                                                               */
/* ------------------------------------------------------------------------------------------------ */

const SITUACOES_DEFESO: Array<[string, string, number]> = [
  ['em_preparacao', 'neutro', 4],
  ['preparado', 'info', 3],
  ['em_analise', 'info', 4],
  ['notificado', 'alerta', 2],
  ['deferido', 'sucesso', 3],
  ['indeferido', 'perigo', 1],
];
const BENEFICIOS_INATIVAVEIS = ['bpc_loas', 'salario_maternidade'];
const SETORES_CADASTRO = ['defeso', ...BENEFICIOS_INATIVAVEIS];
function cadastroManualDemo(): string[] {
  const c = (CONFIG_ESCRITORIO.clientes as { cadastro_manual?: unknown } | undefined)?.cadastro_manual;
  return Array.isArray(c) ? SETORES_CADASTRO.filter((x) => c.includes(x)) : SETORES_CADASTRO;
}

const BENEFICIOS = ['Salário-Maternidade', 'Aposentadoria por Idade Rural', 'Auxílio por Incapacidade Temporária', 'Pensão por Morte', 'Benefício de Prestação Continuada'];
const SITUACOES_PREV: Array<[string, string]> = [
  ['em_preparacao', 'neutro'],
  ['protocolado', 'info'],
  ['em_exigencia', 'alerta'],
  ['concedido', 'sucesso'],
  ['indeferido', 'perigo'],
];
const SITUACOES_JUDICIAL: Array<[string, string]> = [
  ['em_andamento', 'info'],
  ['aguardando_audiencia', 'alerta'],
  ['procedente', 'sucesso'],
];

/** o serviço do Defeso que o funcionário preenche no APP (o RGP vem da consulta ao PesqBrasil) */
function servicoDoApp(i: number): Dados {
  const hoje = new Date();
  const ano = hoje.getMonth() >= 8 ? hoje.getFullYear() + 1 : hoje.getFullYear(); // o ciclo do Defeso, como na demonstração do módulo
  const rgp = [
    { situacao: 'ativo', tipo: 'recadastramento', data: dataIso(2400 + i * 37) },
    { situacao: 'ativo', tipo: 'inicial', data: dataIso(900 + i * 11) },
    { situacao: 'rascunho', tipo: 'protocolo', data: dataIso(120 + i) },
    { situacao: 'suspenso', tipo: 'recadastramento', data: dataIso(4100 + i * 23) },
    { situacao: 'sem_registro' },
  ][i % 5];
  return i % 3 === 2
    ? { modulo: 'defeso', tipo_cliente: 'manutencao', portaria: '6', primeiro_recebimento: String(ano - 1), rgp }
    : { modulo: 'defeso', tipo_cliente: 'metade', portaria: '48', primeiro_recebimento: `${ano - 1}-${ano}`, rgp };
}

function servico(parcial: Partial<ServicoDemo> & Pick<ServicoDemo, 'modulo' | 'titulo' | 'situacao'>, diasAberto: number): ServicoDemo {
  return {
    id: novoId('srv'),
    tipo: parcial.modulo,
    chave: parcial.titulo,
    tom: 'neutro',
    setor: null,
    subpasta: semAcento(parcial.titulo).toUpperCase().replace(/[^A-Z0-9/ ]/g, ' ').replace(/\s+/g, ' ').replace(/\//g, '-'),
    saldo_remanescente: 0,
    aberto_em: diasAtras(diasAberto),
    atualizado_em: diasAtras(Math.max(0, diasAberto - inteiro(1, 40))),
    encerrado_em: null,
    ...parcial,
  };
}

function servicosDe(idx: number): ServicoDemo[] {
  const lista: ServicoDemo[] = [];
  if (idx % 9 === 4) return lista; // alguns clientes sem serviço
  if (idx % 10 !== 7) {
    const sit = sorteioPeso(SITUACOES_DEFESO.map(([s, t, p]) => [[s, t] as const, p]));
    const setor = sit[0] === 'em_preparacao' && idx % 4 === 0 ? escolher(['Judicial', 'Sucesso do Cliente']) : null;
    lista.push(
      servico(
        {
          modulo: 'defeso',
          tipo: 'seguro_defeso',
          chave: '2025/2026',
          titulo: 'Defeso 2025-2026',
          situacao: sit[0],
          tom: sit[1],
          setor,
          subpasta: 'DEFESO 2025-2026',
          saldo_remanescente: sit[0] === 'deferido' && idx % 3 === 0 ? escolher([350, 506, 759, 1012]) : 0,
        },
        inteiro(20, 120),
      ),
    );
  }
  if (idx % 3 === 1) {
    lista.push(
      servico(
        {
          modulo: 'defeso',
          tipo: 'seguro_defeso',
          chave: '2024/2025',
          titulo: 'Defeso 2024-2025',
          situacao: idx % 2 ? 'deferido' : 'indeferido',
          tom: idx % 2 ? 'sucesso' : 'perigo',
          subpasta: 'DEFESO 2024-2025',
          saldo_remanescente: idx % 12 === 1 ? 253 : 0,
          encerrado_em: diasAtras(inteiro(150, 260)),
        },
        inteiro(380, 460),
      ),
    );
  }
  if (idx % 5 === 2) {
    const [s, t] = escolher(SITUACOES_PREV);
    const b = escolher(BENEFICIOS);
    lista.push(
      servico(
        {
          modulo: 'previdenciario',
          tipo: 'beneficio',
          chave: b,
          titulo: b,
          situacao: s,
          tom: t,
          saldo_remanescente: s === 'concedido' && idx % 2 === 0 ? 1518 : 0,
        },
        inteiro(30, 300),
      ),
    );
  }
  if (idx % 11 === 3) {
    const [s, t] = escolher(SITUACOES_JUDICIAL);
    lista.push(servico({ modulo: 'judicial', tipo: 'acao', titulo: 'Reativação do RGP', situacao: s, tom: t, setor: 'Judicial' }, inteiro(60, 400)));
  }
  if (idx % 13 === 6) {
    lista.push(servico({ modulo: 'recursos', tipo: 'recurso', titulo: 'Recurso ao CRPS', situacao: 'em_analise', tom: 'info' }, inteiro(40, 200)));
  }
  return lista;
}

function fichaDeBase(c: ClienteBase, idx: number): FichaDemo {
  const cidade = CIDADE_DA_REGIAO[c.regiao_id] ?? { cidade: 'Bragança', cep: '68600000' };
  const nivel = sorteioPeso<string>([['ouro', 40], ['prata', 30], ['bronze', 15], ['nao_identificado', 15]]);
  const situacaoGov =
    nivel === 'bronze' && aleatorio() > 0.4
      ? 'conta_bronze'
      : sorteioPeso<string>([['aprovado', 62], ['aguardando', 15], ['senha_incorreta', 12], ['2fa_ativo', 11]]);
  const canal = sorteioPeso<string>([['app', 50], ['express', 20], ['sistema', 30]]);
  const completo = idx % 6 !== 5; // alguns com a ficha incompleta
  const sobrenome = c.nome.split(' ').slice(-1)[0];
  const nova: FichaDemo = {
    id: c.id,
    cpf: c.cpf,
    nome: c.nome,
    telefone: c.telefone,
    telefone2: idx % 4 === 0 ? telefoneNovo() : null,
    email: idx % 7 === 0 ? `${semAcento(c.nome.split(' ')[0]).toLowerCase()}.${sobrenome.toLowerCase()}@gmail.com` : null,
    rg: completo ? `${inteiro(1000000, 9999999)} PC/PA` : null,
    sexo: c.sexo === 'F' ? 'feminino' : 'masculino',
    nascimento: c.nascimento,
    estado_civil: completo ? escolher(ESTADOS_CIVIS) : null,
    naturalidade: completo ? `${cidade.cidade}/PA` : null,
    nome_mae: completo ? `${escolher(MAES)} ${sobrenome}` : null,
    nome_pai: completo && idx % 5 !== 0 ? `${escolher(PAIS)} ${sobrenome}` : null,
    escolaridade: completo ? escolher(ESCOLARIDADES.slice(0, 7)) : null,
    cep: completo ? cidade.cep : null,
    logradouro: completo ? escolher(RUAS) : null,
    numero: completo ? (idx % 8 === 0 ? 'S/N' : String(inteiro(10, 1500))) : null,
    complemento: idx % 9 === 0 ? 'Próximo ao trapiche' : null,
    bairro: completo ? escolher(BAIRROS) : null,
    cidade: completo ? cidade.cidade : null,
    uf: completo ? 'PA' : null,
    regiao_id: c.regiao_id,
    localidade_id: c.localidade_id,
    ativo: c.ativo,
    criado_em: c.criado_em,
    atualizado_em: diasAtras(inteiro(0, 30)),
    origem: c.origem,
    canal,
    indicado_por: c.indicado_por,
    indicado_em: c.criado_em,
    obs: idx % 8 === 2 ? 'Prefere contato à tarde; mora em área de difícil acesso na maré cheia.' : null,
    gov_nivel: nivel,
    gov_situacao: situacaoGov,
    senha: idx % 10 === 9 ? null : senhaFicticia(),
    servicos: servicosDe(idx),
    historico: [],
  };
  const h: EventoDemo[] = [
    { acao: 'criar', entidade: 'cliente', dados: { origem: canal === 'app' ? 'app' : 'sistema' }, em: c.criado_em, autor: nomeAutor(c.indicado_por) },
  ];
  if (canal === 'app') {
    h.push({ acao: 'enviar', entidade: 'cadastro_app', dados: { origem: 'app' }, em: c.criado_em, autor: nomeAutor(c.indicado_por) });
    h.push({ acao: 'aprovar', entidade: 'cadastro_app', em: c.criado_em, autor: 'Ana Paula Validadora' });
  }
  if (idx % 3 === 0) {
    h.push({ acao: 'editar', entidade: 'cliente', dados: { telefone: { de: telefoneNovo(), para: c.telefone } }, em: diasAtras(inteiro(10, 60)), autor: 'Lúcia Ferreira' });
  }
  if (idx % 4 === 1) {
    h.push({ acao: 'trocar_senha_gov', entidade: 'cliente', dados: { gov_situacao: { de: 'senha_incorreta', para: situacaoGov } }, em: diasAtras(inteiro(3, 40)), autor: 'Ana Paula Validadora' });
  }
  if (idx % 5 === 0 && nova.senha) {
    h.push({ acao: 'ver_senha_gov', entidade: 'cliente', em: diasAtras(inteiro(1, 9)), autor: 'Kalleb Mendonça' });
  }
  nova.historico = h.sort((a, b) => b.em.localeCompare(a.em));
  return nova;
}

const FICHAS: FichaDemo[] = CLIENTES.map(fichaDeBase);
const ficha = (id: string) => FICHAS.find((f) => f.id === id) ?? null;
const fichaPorCpf = (cpf: string) => FICHAS.find((f) => f.cpf === cpf) ?? null;

function pendenciasDe(f: FichaDemo) {
  const saldo = f.servicos.reduce((t, s) => t + (s.saldo_remanescente || 0), 0);
  const p: string[] = [];
  if (f.gov_situacao !== 'aprovado') p.push('gov_pendente');
  if (f.gov_nivel === 'bronze' || f.gov_nivel === 'nao_identificado') p.push('gov_nivel_baixo');
  if (saldo > 0) p.push('saldo_devedor');
  return { saldo, pendencias: p };
}

function fichaLista(f: FichaDemo) {
  const r = regiao(f.regiao_id);
  const { saldo, pendencias } = pendenciasDe(f);
  const servicos = [...f.servicos].sort((a, b) => Number(!!a.encerrado_em) - Number(!!b.encerrado_em) || b.aberto_em.localeCompare(a.aberto_em));
  return {
    id: f.id,
    cpf: f.cpf,
    nome: f.nome,
    telefone: f.telefone,
    regiao_id: f.regiao_id,
    regiao_codigo: r?.codigo ?? null,
    regiao_nome: r?.nome ?? null,
    localidade_id: f.localidade_id,
    localidade_nome: localidade(f.localidade_id)?.nome ?? null,
    pasta: pastaDe(f.nome, f.cpf),
    ativo: f.ativo,
    criado_em: f.criado_em,
    gov_nivel: f.gov_nivel,
    gov_situacao: f.gov_situacao,
    tem_senha_gov: !!f.senha,
    pendencias,
    saldo_remanescente: saldo,
    servicos,
    origem: f.origem,
    canal: f.canal,
    indicado_por: f.indicado_por,
  };
}

function fichaDetalhe(f: FichaDemo) {
  return {
    ...fichaLista(f),
    rg: f.rg,
    sexo: f.sexo,
    nascimento: f.nascimento,
    estado_civil: f.estado_civil,
    naturalidade: f.naturalidade,
    nome_mae: f.nome_mae,
    nome_pai: f.nome_pai,
    escolaridade: f.escolaridade,
    telefone2: f.telefone2,
    email: f.email,
    cep: f.cep,
    logradouro: f.logradouro,
    numero: f.numero,
    complemento: f.complemento,
    bairro: f.bairro,
    cidade: f.cidade,
    uf: f.uf,
    historico: f.historico,
    pode_editar: true,
    pode_ver_senha: true,
    indicado_por_nome: nomePessoa(f.indicado_por),
    indicado_em: f.indicado_em,
    obs: f.obs,
    atualizado_em: f.atualizado_em,
  };
}

function registrar(f: FichaDemo, acao: string, dados?: Dados, entidade = 'cliente') {
  f.historico.unshift({ acao, entidade, dados, em: agora(), autor: nomeAutor(EU_ID) });
  f.atualizado_em = agora();
}

/** campos que o formulário manda (iguais na criação, na edição e nos dados do cadastro do APP) */
const CAMPOS_TEXTO = ['nome', 'rg', 'sexo', 'nascimento', 'estado_civil', 'naturalidade', 'nome_mae', 'nome_pai', 'escolaridade', 'telefone', 'telefone2', 'email', 'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'obs'] as const;
type CampoTexto = (typeof CAMPOS_TEXTO)[number];

function limparCampo(campo: CampoTexto, valor: unknown): string | null {
  if (valor == null) return null;
  const t = String(valor).trim();
  if (!t) return null;
  if (campo === 'telefone' || campo === 'telefone2' || campo === 'cep') return soDigitos(t) || null;
  if (campo === 'nome' || campo === 'nome_mae' || campo === 'nome_pai') return t.toUpperCase();
  return t;
}

/** aplica os campos do corpo na ficha e devolve o diff { campo: { de, para } } */
function aplicarCampos(f: FichaDemo, corpo: Dados): Dados {
  const diff: Dados = {};
  for (const campo of CAMPOS_TEXTO) {
    if (!(campo in corpo)) continue;
    const novo = limparCampo(campo, corpo[campo]);
    if (campo === 'nome' && !novo) continue;
    if (novo !== f[campo]) {
      diff[campo] = { de: f[campo], para: novo };
      (f as unknown as Record<string, unknown>)[campo] = novo;
    }
  }
  if (typeof corpo.regiao_id === 'string' && corpo.regiao_id && corpo.regiao_id !== f.regiao_id) {
    diff.regiao_id = { de: regiao(f.regiao_id)?.nome ?? f.regiao_id, para: regiao(corpo.regiao_id)?.nome ?? corpo.regiao_id };
    f.regiao_id = corpo.regiao_id;
  }
  let loc: string | null | undefined;
  if (typeof corpo.localidade_nova === 'string' && corpo.localidade_nova.trim()) loc = obterOuCriarLocalidade(f.regiao_id, corpo.localidade_nova);
  else if ('localidade_id' in corpo) loc = (corpo.localidade_id as string | null) || null;
  if (loc !== undefined && loc !== f.localidade_id) {
    diff.localidade = { de: localidade(f.localidade_id)?.nome ?? null, para: localidade(loc)?.nome ?? null };
    f.localidade_id = loc;
  }
  if (typeof corpo.ativo === 'boolean' && corpo.ativo !== f.ativo) {
    diff.ativo = { de: f.ativo, para: corpo.ativo };
    f.ativo = corpo.ativo;
  }
  // mantém o cadastro base coerente para os outros módulos
  const base = CLIENTES.find((c) => c.id === f.id);
  if (base) {
    base.nome = f.nome;
    if (f.telefone) base.telefone = f.telefone;
    base.regiao_id = f.regiao_id;
    base.localidade_id = f.localidade_id;
    base.ativo = f.ativo;
  }
  return diff;
}

function validarCliente(corpo: Dados, novo: boolean) {
  const erros: Record<string, string> = {};
  if (novo && soDigitos(corpo.cpf).length !== 11) erros.cpf = 'CPF inválido.';
  if ('nome' in corpo || novo) {
    const nome = String(corpo.nome ?? '').trim();
    if (nome.length < 3) erros.nome = 'Informe o nome completo.';
  }
  if (novo && !REGIOES.some((r) => r.id === corpo.regiao_id)) erros.regiao_id = 'Escolha a região.';
  if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
}

function criarFicha(corpo: Dados, extras: { canal: string; origem?: string; indicado_por?: string | null }): FichaDemo {
  const g = (corpo.senha_gov && typeof corpo.senha_gov === 'object' ? corpo.senha_gov : {}) as Dados;
  const f: FichaDemo = {
    id: novoId('cli'),
    cpf: soDigitos(corpo.cpf),
    nome: '',
    telefone: null,
    telefone2: null,
    email: null,
    rg: null,
    sexo: null,
    nascimento: null,
    estado_civil: null,
    naturalidade: null,
    nome_mae: null,
    nome_pai: null,
    escolaridade: null,
    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    uf: null,
    regiao_id: String(corpo.regiao_id ?? REGIOES[0].id),
    localidade_id: null,
    ativo: true,
    criado_em: agora(),
    atualizado_em: agora(),
    origem: extras.origem ?? 'organico_base',
    canal: extras.canal,
    indicado_por: extras.indicado_por ?? EU_ID,
    indicado_em: agora(),
    obs: null,
    gov_nivel: typeof g.nivel === 'string' ? g.nivel : 'nao_identificado',
    gov_situacao: typeof g.situacao === 'string' ? g.situacao : 'aguardando',
    senha: typeof g.senha === 'string' && g.senha ? g.senha : null,
    servicos: [],
    historico: [],
  };
  aplicarCampos(f, corpo);
  FICHAS.push(f);
  return f;
}

/* ------------------------------------------------------------------------------------------------ */
/* listas de validação (uma por módulo)                                                              */
/* ------------------------------------------------------------------------------------------------ */

const DOCUMENTOS = ['RG', 'CIN', 'CNH', 'VIDEO ACEITE', 'CONTRATO ASSINADO', 'FOTO 3X4'];

const LISTAS_VALIDACAO: Record<string, Array<{ id: string; rotulo: string; documentos: string[]; campos?: string[] }>> = {
  defeso: [
    { id: 'nivel_conta', rotulo: 'Nível da conta', documentos: [] },
    { id: 'documento_identificacao', rotulo: 'Documento de identificação', documentos: ['RG', 'CIN', 'CNH'] },
    { id: 'video', rotulo: 'Vídeo', documentos: ['VIDEO ACEITE'] },
    { id: 'contrato', rotulo: 'Contrato', documentos: ['CONTRATO ASSINADO'] },
    { id: 'foto', rotulo: 'Foto', documentos: ['FOTO 3X4'] },
    { id: 'dados_pessoais_endereco', rotulo: 'Dados pessoais e endereço', documentos: [] },
    { id: 'sigess', rotulo: 'SIGESS', documentos: [] },
    { id: 'sem_vinculo', rotulo: 'Sem vínculo (CNIS, MTE e REDSIM)', documentos: [] },
    { id: 'cadunico', rotulo: 'CadÚnico', documentos: [] },
  ],
  previdenciario: [
    { id: 'ident', rotulo: 'Documento de identificação legível', documentos: ['RG', 'CIN', 'CNH'] },
    { id: 'contrato', rotulo: 'Contrato assinado', documentos: ['CONTRATO ASSINADO'] },
    { id: 'video', rotulo: 'Vídeo de aceite', documentos: ['VIDEO ACEITE'] },
    { id: 'provas', rotulo: 'Provas de atividade rural', documentos: [] },
  ],
};

function modeloDe(modulo: string) {
  return LISTAS_VALIDACAO[modulo] ?? LISTAS_VALIDACAO.defeso;
}

/* ------------------------------------------------------------------------------------------------ */
/* cadastros do APP e entradas (fila de validação)                                                   */
/* ------------------------------------------------------------------------------------------------ */

const ARQUIVOS_APP = (tipoId: 'RG' | 'CIN' | 'CNH' = 'RG'): ArquivoFinalDemo[] => [
  { chave: 'identificacao-0', nome: `${tipoId}.pdf`, sha256: 'a1'.repeat(32), tamanho: inteiro(300_000, 2_400_000) },
  { chave: 'video_aceite-1', nome: 'VIDEO ACEITE.mp4', sha256: 'b2'.repeat(32), tamanho: inteiro(8_000_000, 60_000_000) },
  { chave: 'contrato-2', nome: 'CONTRATO ASSINADO.pdf', sha256: 'c3'.repeat(32), tamanho: inteiro(200_000, 900_000) },
  { chave: 'foto-3', nome: 'FOTO 3X4.jpg', sha256: 'd4'.repeat(32), tamanho: inteiro(80_000, 400_000) },
];

function dadosPessoa(nome: string, regiaoId: string, sexo: 'feminino' | 'masculino', localidadeId: string | null): Dados {
  const cidade = CIDADE_DA_REGIAO[regiaoId] ?? CIDADE_DA_REGIAO['reg-braganca'];
  const sobrenome = nome.split(' ').slice(-1)[0];
  return {
    telefone: telefoneNovo(),
    telefone2: aleatorio() > 0.6 ? telefoneNovo() : undefined,
    rg: `${inteiro(1000000, 9999999)} PC/PA`,
    nascimento: dataIso(inteiro(22 * 365, 64 * 365)),
    sexo,
    estado_civil: escolher(ESTADOS_CIVIS),
    naturalidade: `${cidade.cidade}/PA`,
    nome_mae: `${escolher(MAES)} ${sobrenome}`,
    nome_pai: aleatorio() > 0.25 ? `${escolher(PAIS)} ${sobrenome}` : undefined,
    escolaridade: escolher(ESCOLARIDADES.slice(0, 7)),
    cep: cidade.cep,
    logradouro: escolher(RUAS),
    numero: String(inteiro(5, 900)),
    bairro: escolher(BAIRROS),
    cidade: cidade.cidade,
    uf: 'PA',
    localidade_id: localidadeId ?? undefined,
  };
}

interface Semente {
  nome: string;
  sexo: 'feminino' | 'masculino';
  regiao: string;
  situacao: CadastroDemo['situacao'];
  origem?: CadastroDemo['origem'];
  dias: number;
  enviado: string;
  gov: [string, string];
  marcas?: MarcaDemo[];
  devolutiva?: string;
  versao?: number;
  existente?: number; // índice em CLIENTES: atualização de cliente já cadastrado
  servico?: Dados;
  semSenha?: boolean;
}

const MOTIVO_RG = 'Foto do documento cortada; reenviar frente e verso.';
const SEMENTES: Semente[] = [
  { nome: 'MARIA JOSÉ DOS SANTOS PINHEIRO', sexo: 'feminino', regiao: 'reg-braganca', situacao: 'em_analise', dias: 0, enviado: 'pes-joao', gov: ['ouro', 'aprovado'] },
  { nome: 'RAIMUNDO NONATO COSTA', sexo: 'masculino', regiao: 'reg-augusto', situacao: 'em_analise', dias: 1, enviado: 'pes-lucia', gov: ['prata', 'aguardando'], marcas: [{ id: 'documento_identificacao', situacao: 'aprovado' }, { id: 'dados_pessoais_endereco', situacao: 'aprovado' }] },
  { nome: 'FRANCISCA DAS CHAGAS LIMA', sexo: 'feminino', regiao: 'reg-viseu', situacao: 'em_analise', dias: 1, enviado: 'pes-carla', gov: ['bronze', 'conta_bronze'], marcas: [{ id: 'nivel_conta', situacao: 'reprovado', motivo: 'Conta bronze; precisa subir o nível no aplicativo gov.br.' }] },
  { nome: 'JOSÉ RIBAMAR FERREIRA', sexo: 'masculino', regiao: 'reg-braganca', situacao: 'em_analise', dias: 2, enviado: 'pes-joao', gov: ['ouro', 'aprovado'], versao: 2, existente: 0 },
  { nome: 'BENEDITA NAZARÉ MONTEIRO', sexo: 'feminino', regiao: 'reg-salinas', situacao: 'em_analise', dias: 3, enviado: 'pes-carla', gov: ['nao_identificado', 'senha_incorreta'], versao: 3 },
  { nome: 'ANTÔNIO CARLOS DE JESUS', sexo: 'masculino', regiao: 'reg-capanema', situacao: 'em_analise', origem: 'base', dias: 0, enviado: 'pes-marcos', gov: ['prata', 'aprovado'], servico: { modulo: 'defeso', tipo_cliente: 'metade', portaria: 'Portaria SAP/MAPA nº 48/2025', primeiro_recebimento: dataIso(-20), rgp: { situacao: 'ativo', tipo: 'recadastramento', data: dataIso(400) } } },
  { nome: 'JOANA DARC RIBEIRO ALVES', sexo: 'feminino', regiao: 'reg-braganca', situacao: 'em_analise', origem: 'ficha', dias: 1, enviado: 'pes-lucia', gov: ['ouro', 'aprovado'], existente: 1, servico: { modulo: 'previdenciario', beneficio: 'salario_maternidade', categoria: 'segurada_especial', provas: ['Carteira de pescadora', 'Declaração da colônia Z-17'] } },
  { nome: 'PEDRO PAULO CARDOSO', sexo: 'masculino', regiao: 'reg-augusto', situacao: 'em_analise', origem: 'closer', dias: 0, enviado: 'pes-bruno', gov: ['prata', '2fa_ativo'], servico: { modulo: 'judicial' } },
  { nome: 'LUZIA DO SOCORRO GOMES', sexo: 'feminino', regiao: 'reg-viseu', situacao: 'em_analise', dias: 4, enviado: 'pes-marcos', gov: ['ouro', 'aguardando'], semSenha: true, marcas: [{ id: 'documento_identificacao', situacao: 'aprovado' }, { id: 'contrato', situacao: 'reprovado', motivo: 'Falta a assinatura na última página.' }] },
  { nome: 'SEBASTIÃO DOS SANTOS BRITO', sexo: 'masculino', regiao: 'reg-braganca', situacao: 'devolvido', dias: 6, enviado: 'pes-joao', gov: ['prata', 'aprovado'], marcas: [{ id: 'documento_identificacao', situacao: 'reprovado', motivo: MOTIVO_RG }, { id: 'dados_pessoais_endereco', situacao: 'aprovado' }, { id: 'contrato', situacao: 'aprovado' }], devolutiva: `Documento de identificação: ${MOTIVO_RG}` },
  { nome: 'TEREZA CRISTINA MORAES', sexo: 'feminino', regiao: 'reg-salinas', situacao: 'devolvido', dias: 9, enviado: 'pes-carla', gov: ['bronze', 'conta_bronze'], versao: 2, marcas: [{ id: 'nivel_conta', situacao: 'reprovado', motivo: 'Conta bronze.' }, { id: 'video', situacao: 'reprovado', motivo: 'O vídeo não tem áudio.' }], devolutiva: 'Nível da conta: Conta bronze.\nVídeo: O vídeo não tem áudio.\nPedir para gravar em lugar sem vento.' },
  { nome: 'DOMINGOS SÁVIO OLIVEIRA', sexo: 'masculino', regiao: 'reg-capanema', situacao: 'aprovado', dias: 15, enviado: 'pes-marcos', gov: ['ouro', 'aprovado'], marcas: LISTAS_VALIDACAO.defeso.map((i) => ({ id: i.id, situacao: 'aprovado' as const })) },
  { nome: 'MARINALVA DE JESUS SOUZA', sexo: 'feminino', regiao: 'reg-augusto', situacao: 'aprovado', dias: 22, enviado: 'pes-lucia', gov: ['prata', 'aprovado'], versao: 2, marcas: LISTAS_VALIDACAO.defeso.map((i) => ({ id: i.id, situacao: 'aprovado' as const })) },
  { nome: 'OSVALDO PEREIRA NASCIMENTO', sexo: 'masculino', regiao: 'reg-viseu', situacao: 'encerrado', dias: 30, enviado: 'pes-carla', gov: ['nao_identificado', 'senha_incorreta'], marcas: [{ id: 'documento_identificacao', situacao: 'reprovado', motivo: 'Documento de outra pessoa.' }], devolutiva: 'Cliente desistiu do serviço; não respondeu às devolutivas.' },
  { nome: 'EDILENE BARBOSA RODRIGUES', sexo: 'feminino', regiao: 'reg-braganca', situacao: 'em_analise', dias: 2, enviado: 'pes-gestor', gov: ['ouro', 'aprovado'], marcas: LISTAS_VALIDACAO.defeso.map((i) => ({ id: i.id, situacao: 'aprovado' as const })) },
];

const CADASTROS: CadastroDemo[] = SEMENTES.map((s, i) => {
  const existente = s.existente !== undefined ? FICHAS[s.existente] : null;
  const regiaoId = existente?.regiao_id ?? s.regiao;
  const locs = LOCS.filter((l) => l.regiao_id === regiaoId && l.ativa);
  const locId = existente?.localidade_id ?? (locs.length && i % 4 !== 3 ? escolher(locs).id : null);
  const nome = existente?.nome ?? s.nome;
  const origem = s.origem ?? 'app';
  const versao = s.versao ?? 1;
  const recebido = diasAtras(s.dias, 8 + (i % 9));
  const analisado = s.situacao === 'em_analise' ? null : diasAtras(Math.max(0, s.dias - 1));
  const tipoId = escolher(['RG', 'RG', 'CIN', 'CNH'] as const);
  const dados = dadosPessoa(nome, regiaoId, existente ? (existente.sexo as 'feminino' | 'masculino') : s.sexo, locId);
  if (existente) {
    // atualização: o telefone e o endereço mudaram
    dados.nascimento = existente.nascimento ?? dados.nascimento;
  }
  const anteriores: CadastroDemo['anteriores'] = [];
  for (let v = 1; v < versao; v++) {
    anteriores.push({
      versao: v,
      situacao: 'devolvido',
      devolutiva: v === 1 ? 'Documento de identificação: foto tremida.\nPedir foto com luz natural.' : 'SIGESS: não cadastrado.',
      analisado_em: diasAtras(s.dias + (versao - v) * 4),
      checklist: [v === 1
        ? { id: 'documento_identificacao', situacao: 'reprovado', motivo: 'foto tremida.' }
        : { id: 'sigess', situacao: 'reprovado', motivo: 'não cadastrado.' }],
    });
  }
  return {
    id: `cad-${String(i + 1).padStart(3, '0')}`,
    origem,
    servico: s.servico ?? (origem === 'app' ? servicoDoApp(i) : null),
    registro_app: origem === 'app' ? `APP-${String(48213 + i * 7)}` : null,
    versao,
    cpf: existente?.cpf ?? cpfNovo(),
    nome,
    situacao: s.situacao,
    gov_situacao: s.gov[1],
    gov_nivel: s.gov[0],
    recebido_em: recebido,
    devolutiva: s.devolutiva ?? null,
    regiao_id: regiaoId,
    localidade_id: locId,
    enviado_por: s.enviado,
    dados,
    checklist: s.marcas ?? [],
    analisado_em: analisado,
    analisado_por: analisado ? 'pes-ana' : null,
    arquivos_finais: origem === 'ficha' && existente ? [] : ARQUIVOS_APP(tipoId),
    senha: s.semSenha ? null : senhaFicticia(),
    anteriores,
    cliente_id: null,
  };
});

// os aprovados viraram clientes (fichas próprias)
for (const c of CADASTROS.filter((x) => x.situacao === 'aprovado')) {
  const f = criarFicha({ ...c.dados, cpf: c.cpf, nome: c.nome, regiao_id: c.regiao_id, senha_gov: { nivel: c.gov_nivel, situacao: c.gov_situacao, senha: senhaFicticia() } }, { canal: 'app', indicado_por: c.enviado_por, origem: c.enviado_por === 'pes-joao' || c.enviado_por === 'pes-carla' ? 'organico_prospectador' : 'organico_base' });
  f.criado_em = c.analisado_em ?? c.recebido_em;
  f.historico = [
    { acao: 'aprovar', entidade: 'cadastro_app', em: f.criado_em, autor: 'Ana Paula Validadora' },
    { acao: 'criar', entidade: 'cliente', dados: { origem: 'app' }, em: f.criado_em, autor: 'Ana Paula Validadora' },
    { acao: 'enviar', entidade: 'cadastro_app', em: c.recebido_em, autor: nomeAutor(c.enviado_por) },
  ];
  f.servicos.push(servico({ modulo: 'defeso', tipo: 'seguro_defeso', chave: '2025/2026', titulo: 'Defeso 2025-2026', situacao: 'em_preparacao', subpasta: 'DEFESO 2025-2026' }, 10));
  c.cliente_id = f.id;
}

const cadastro = (id: string) => CADASTROS.find((c) => c.id === id) ?? null;

function cadastroLista(c: CadastroDemo) {
  const r = regiao(c.regiao_id);
  return {
    id: c.id,
    origem: c.origem,
    servico: c.servico,
    registro_app: c.registro_app,
    versao: c.versao,
    cpf: c.cpf,
    nome: c.nome,
    situacao: c.situacao,
    gov_situacao: c.gov_situacao,
    gov_nivel: c.gov_nivel,
    recebido_em: c.recebido_em,
    devolutiva: c.devolutiva,
    regiao_id: c.regiao_id,
    regiao_codigo: r?.codigo ?? null,
    regiao_nome: r?.nome ?? null,
    localidade_id: c.localidade_id,
    localidade_nome: localidade(c.localidade_id)?.nome ?? null,
    enviado_por: c.enviado_por,
    enviado_por_nome: nomePessoa(c.enviado_por),
    arquivos: c.arquivos_finais.length,
    cliente_existente_id: c.situacao === 'aprovado' ? null : (fichaPorCpf(c.cpf)?.id ?? null),
  };
}

function moduloDoCadastro(c: CadastroDemo) {
  return c.servico?.modulo === 'previdenciario' ? 'previdenciario' : 'defeso';
}

function checklistCompleto(c: CadastroDemo) {
  return modeloDe(moduloDoCadastro(c)).map((m) => {
    const marca = c.checklist.find((x) => x.id === m.id);
    return { ...m, situacao: marca?.situacao ?? 'pendente', motivo: marca?.situacao === 'reprovado' ? (marca.motivo ?? '') : null };
  });
}

function cadastroDetalhe(c: CadastroDemo) {
  return {
    ...cadastroLista(c),
    dados: c.dados,
    checklist: checklistCompleto(c),
    checklist_modelo: modeloDe(moduloDoCadastro(c)),
    pasta_final: c.arquivos_finais.length ? pastaDe(c.nome, c.cpf) : null,
    arquivos_finais: c.arquivos_finais,
    tem_senha_gov: !!c.senha,
    analisado_em: c.analisado_em,
    analisado_por: c.analisado_por,
    analisado_por_nome: nomePessoa(c.analisado_por),
    anteriores: c.anteriores,
  };
}

/** guarda só as marcações válidas (aprovado/reprovado com motivo) dos itens da lista do módulo */
function lerMarcas(c: CadastroDemo, bruto: unknown): MarcaDemo[] {
  if (!Array.isArray(bruto)) return c.checklist;
  const ids = new Set(modeloDe(moduloDoCadastro(c)).map((m) => m.id));
  const marcas: MarcaDemo[] = [];
  for (const item of bruto as Dados[]) {
    if (!item || typeof item.id !== 'string' || !ids.has(item.id)) continue;
    if (item.situacao === 'aprovado') marcas.push({ id: item.id, situacao: 'aprovado' });
    else if (item.situacao === 'reprovado') marcas.push({ id: item.id, situacao: 'reprovado', motivo: String(item.motivo ?? '').trim() });
  }
  return marcas;
}

function cadastroParaAnalise(id: string) {
  const c = cadastro(id);
  if (!c) falhar(404, 'nao_encontrado', 'Cadastro não encontrado.');
  if (c.situacao !== 'em_analise') falhar(409, 'cadastro_analisado', 'Este cadastro já foi analisado.');
  return c;
}

const ROTULO_BENEFICIO: Record<string, string> = {
  salario_maternidade: 'Salário-Maternidade',
  aposentadoria_idade_rural: 'Aposentadoria por Idade Rural',
  auxilio_incapacidade: 'Auxílio por Incapacidade Temporária',
  pensao_morte: 'Pensão por Morte',
};
const SETOR_DO_RGP: Record<string, string | null> = { ativo: null, suspenso: 'Judicial', cancelado: 'Judicial', rascunho: 'Sucesso do Cliente', sem_registro: 'Sucesso do Cliente' };

function abrirServicoPedido(f: FichaDemo, pedido: Dados | null, rgp?: Dados | null): ServicoDemo {
  const modulo = String(pedido?.modulo ?? 'defeso');
  let s: ServicoDemo;
  if (modulo === 'previdenciario') {
    const b = String(pedido?.beneficio ?? 'beneficio');
    const titulo = ROTULO_BENEFICIO[b] ?? b.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());
    s = servico({ modulo, tipo: 'beneficio', chave: b, titulo, situacao: 'em_preparacao' }, 0);
  } else if (modulo === 'judicial' || modulo === 'recursos') {
    s = servico({ modulo, tipo: modulo, titulo: modulo === 'judicial' ? 'Judicial' : 'Recursos', situacao: 'aguardando_setor', setor: modulo === 'judicial' ? 'Judicial' : 'Recursos' }, 0);
  } else {
    const r = (rgp ?? (pedido?.rgp as Dados | undefined)) as Dados | undefined;
    s = servico(
      { modulo: 'defeso', tipo: 'seguro_defeso', chave: '2025/2026', titulo: 'Defeso 2025-2026', situacao: 'em_preparacao', subpasta: 'DEFESO 2025-2026', setor: r ? (SETOR_DO_RGP[String(r.situacao)] ?? null) : null },
      0,
    );
  }
  const aberto = f.servicos.find((x) => x.modulo === s.modulo && x.chave === s.chave && !x.encerrado_em);
  if (aberto) falhar(409, 'servico_aberto', `O cliente já tem ${aberto.titulo} em aberto.`);
  f.servicos.unshift(s);
  registrar(f, 'abrir_servico', { modulo: s.modulo, texto: s.titulo }, 'servico');
  return s;
}

/* ------------------------------------------------------------------------------------------------ */
/* respostas do Express                                                                              */
/* ------------------------------------------------------------------------------------------------ */

let reservaDias = 30;

// aplicativo de campo: versão e avisos
let versaoApp = { versao_minima: 1, versao_atual: 2, versao_nome: '1.0.1', apk_url: 'https://exemplo.local/defeso-1.0.1.apk', apk_url_32: '', novidades: 'Busca de regiões e selo de cadastro enviado.' };
interface AvisoAppDemo { id: string; titulo: string; texto: string; tom: string; ativo: boolean; ate: string | null; regiao_id: string | null; criado_em: string; atualizado_em: string; criado_por: string }
const AVISOS_APP: AvisoAppDemo[] = [
  { id: novoId('aviso'), titulo: 'Reunião de equipe na sexta', texto: 'Às 9h no escritório de Bragança. Tragam os cadastros devolvidos.', tom: 'info', ativo: true, ate: null, regiao_id: null, criado_em: diasAtras(2), atualizado_em: diasAtras(2), criado_por: EU_ID },
  { id: novoId('aviso'), titulo: 'Atualize o aplicativo', texto: 'A versão 1.0.1 corrige o envio de vídeos grandes.', tom: 'alerta', ativo: false, ate: null, regiao_id: REGIOES[0].id, criado_em: diasAtras(9), atualizado_em: diasAtras(5), criado_por: EU_ID },
];
function avisoParaApi(a: AvisoAppDemo) {
  const r = regiao(a.regiao_id);
  return { ...a, regiao_codigo: r ? Number(r.codigo) : null, regiao_nome: r?.nome ?? null, criado_por_nome: pessoa(a.criado_por)?.nome ?? null };
}
function dadosAvisoDemo(corpo: Dados, parcial: boolean) {
  const v: Partial<AvisoAppDemo> = {};
  const erros: Record<string, string> = {};
  if (!parcial || 'titulo' in corpo) {
    v.titulo = String(corpo.titulo ?? '').trim();
    if (v.titulo.length < 3 || v.titulo.length > 120) erros.titulo = 'Título: de 3 a 120 caracteres.';
  }
  if (!parcial || 'texto' in corpo) v.texto = String(corpo.texto ?? '').trim();
  if (!parcial || 'tom' in corpo) v.tom = corpo.tom === 'alerta' ? 'alerta' : 'info';
  if ('ativo' in corpo) v.ativo = corpo.ativo === true;
  if (!parcial || 'ate' in corpo) v.ate = String(corpo.ate ?? '').trim() ? new Date(String(corpo.ate)).toISOString() : null;
  if (!parcial || 'regiao_id' in corpo) {
    v.regiao_id = corpo.regiao_id ? String(corpo.regiao_id) : null;
    if (v.regiao_id && !regiao(v.regiao_id)) erros.regiao_id = 'Região inválida.';
  }
  if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
  return v;
}

const MENSAGENS_SEM_RESERVA: Record<string, string> = {
  cliente_existente: 'Cliente já cadastrado.',
  indicado_por_outro: 'Já indicado por outro prospectador.',
  cadastro_em_analise: 'Já existe um cadastro deste CPF em análise no escritório.',
  cadastro_devolvido: 'Já existe um cadastro deste CPF devolvido para correção. Corrija aquele cadastro.',
};

function express(
  i: number,
  nome: string,
  p: Partial<ExpressDemo> & { dias: number },
): ExpressDemo {
  const { dias, ...resto } = p;
  const respondido = diasAtras(dias, 9 + (i % 8));
  const reserva = new Date(respondido);
  reserva.setDate(reserva.getDate() + reservaDias);
  return {
    id: `exp-${String(i).padStart(3, '0')}`,
    nome,
    cpf: cpfNovo(),
    telefone: telefoneNovo(),
    obs: null,
    indicado_por: escolher(['pes-joao', 'pes-carla', 'pes-joao', 'pes-bruno']),
    regiao_id: escolher(REGIOES.filter((r) => r.ativa)).id,
    respondido_em: respondido,
    reserva_ate: reserva.toISOString(),
    sem_reserva: null,
    usado_em: null,
    concluido_em: null,
    cliente_id: null,
    senha: senhaFicticia(),
    cadastro_id: null,
    ...resto,
  };
}

const cadEmAnalise = CADASTROS[0];
const cadDevolvido = CADASTROS[9];
const cadAprovado = CADASTROS[11];
const cadBronze = CADASTROS[2];

const EXPRESS: ExpressDemo[] = [
  express(1, 'ROSA MARIA DA CONCEIÇÃO', { dias: 0, obs: 'Mora na Vila do Treme; trabalha com caranguejo.', indicado_por: 'pes-joao', agregado_id: 'agr-2' }),
  express(2, 'MANOEL MESSIAS BARBOSA', { dias: 3 }),
  express(3, 'ANA CLÁUDIA PINHEIRO', { dias: 5, usado_em: diasAtras(1) }),
  express(4, cadEmAnalise.nome, { dias: 4, cpf: cadEmAnalise.cpf, usado_em: diasAtras(1), cadastro_id: cadEmAnalise.id, regiao_id: cadEmAnalise.regiao_id, indicado_por: cadEmAnalise.enviado_por }),
  express(5, cadDevolvido.nome, { dias: 12, cpf: cadDevolvido.cpf, usado_em: diasAtras(8), cadastro_id: cadDevolvido.id, regiao_id: cadDevolvido.regiao_id, indicado_por: cadDevolvido.enviado_por }),
  express(6, 'JORGE LUÍS NASCIMENTO', { dias: reservaDias - 2, obs: 'Pediu para ligar só depois das 17h.', indicado_por: 'pes-joao', agregado_id: 'agr-1' }),
  express(7, 'VALDIR SANTOS MORAES', { dias: reservaDias + 8 }),
  express(8, FICHAS[2].nome, { dias: 6, cpf: FICHAS[2].cpf, sem_reserva: 'cliente_existente', regiao_id: FICHAS[2].regiao_id }),
  express(9, cadBronze.nome, { dias: 2, cpf: cadBronze.cpf, sem_reserva: 'cadastro_em_analise', regiao_id: cadBronze.regiao_id }),
  express(10, cadAprovado.nome, { dias: 25, cpf: cadAprovado.cpf, usado_em: diasAtras(20), concluido_em: cadAprovado.analisado_em, cliente_id: cadAprovado.cliente_id, cadastro_id: cadAprovado.id, regiao_id: cadAprovado.regiao_id }),
  express(11, FICHAS[5].nome, { dias: 40, cpf: FICHAS[5].cpf, concluido_em: diasAtras(35), cliente_id: FICHAS[5].id, regiao_id: FICHAS[5].regiao_id }),
  express(12, 'PAULO ROBERTO GOMES', { dias: 1, senha: null, regiao_id: null }),
  express(13, 'SOCORRO DE FÁTIMA LIMA', { dias: 8, sem_reserva: 'indicado_por_outro' }),
];

function situacaoExpress(l: ExpressDemo) {
  if (l.sem_reserva) return 'sem_reserva';
  if (l.concluido_em) return 'concluido';
  if (l.reserva_ate && new Date(l.reserva_ate).getTime() < Date.now()) return 'reserva_vencida';
  return 'reservado';
}

function expressDto(l: ExpressDemo) {
  const c = l.cadastro_id ? cadastro(l.cadastro_id) : null;
  const resumo = c
    ? {
        id: c.id,
        situacao: c.situacao,
        versao: c.versao,
        devolutiva: c.devolutiva,
        recebido_em: c.recebido_em,
        analisado_em: c.analisado_em,
        analisado_por: nomePessoa(c.analisado_por),
        gov_situacao: c.gov_situacao,
        gov_nivel: c.gov_nivel,
      }
    : null;
  return {
    id: l.id,
    nome: l.nome,
    cpf: l.cpf,
    telefone: l.telefone,
    obs: l.obs,
    indicado_por: l.indicado_por,
    indicado_por_nome: nomePessoa(l.indicado_por),
    agregado_nome: agregado(l.agregado_id)?.nome ?? null,
    regiao_id: l.regiao_id,
    regiao_nome: regiao(l.regiao_id)?.nome ?? null,
    respondido_em: l.respondido_em,
    reserva_ate: l.reserva_ate,
    situacao: situacaoExpress(l),
    em_cadastro_no_app: !!l.usado_em && !l.concluido_em && (!c || c.situacao === 'devolvido'),
    usado_em: l.usado_em,
    sem_reserva: l.sem_reserva ? { codigo: l.sem_reserva, mensagem: MENSAGENS_SEM_RESERVA[l.sem_reserva] ?? 'Sem reserva.' } : null,
    tem_senha: !!l.senha,
    gov_nivel: c?.gov_nivel ?? null,
    gov_situacao: c?.gov_situacao ?? null,
    cliente_id: l.cliente_id,
    cadastro: resumo,
  };
}

/** o APP já mandou o cadastro completo: daí em diante ele é do Formulário (devolvido também) */
function naFilaDoFormulario(l: Parameters<typeof expressDto>[0]) {
  return !!expressDto(l).cadastro;
}

function expressPorId(id: string) {
  const l = EXPRESS.find((x) => x.id === id);
  if (!l) falhar(404, 'nao_encontrado', 'Resposta do Express não encontrada.');
  return l;
}

function exigirReserva(l: ExpressDemo) {
  const s = situacaoExpress(l);
  if (s === 'reservado') return;
  if (s === 'sem_reserva') falhar(409, l.sem_reserva ?? 'sem_reserva', MENSAGENS_SEM_RESERVA[l.sem_reserva ?? ''] ?? 'Sem reserva.');
  if (s === 'reserva_vencida') falhar(410, 'reserva_vencida', 'A reserva deste cliente venceu.');
  falhar(409, 'express_concluido', 'Este cliente já foi cadastrado.');
}

function concluirExpressDoCpf(cpf: string, clienteId: string) {
  for (const l of EXPRESS) {
    if (l.cpf === cpf && situacaoExpress(l) === 'reservado') {
      l.concluido_em = agora();
      l.cliente_id = clienteId;
    }
  }
}

/* ------------------------------------------------------------------------------------------------ */
/* acervo: a lista vai como data: URL (o navegador lê sem servidor); os arquivos mostram um cartão     */
/* ------------------------------------------------------------------------------------------------ */

function svgCartao(titulo: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 595 842" preserveAspectRatio="xMidYMid meet" style="position:fixed;inset:0"><rect width="595" height="842" fill="#f4f1ea"/><rect x="40" y="40" width="515" height="762" rx="12" fill="#fff" stroke="#c9c2b2"/><text x="297" y="400" font-family="sans-serif" font-size="26" fill="#5b5446" text-anchor="middle">${titulo}</text><text x="297" y="440" font-family="sans-serif" font-size="16" fill="#8a8272" text-anchor="middle">Arquivo de demonstração</text></svg>`;
}

/** a tela acrescenta "?caminho=…&t=<token>": o resto vira comentário do SVG e o token fecha o comentário */
const URL_ARQUIVO_DEMO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgCartao('Documento') + '<!--')}`;
const TOKEN_DEMO = '-->';

const esc = (t: unknown) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const dataBr = (iso: unknown) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** carteira de identidade com os dados da pessoa (alguns com o nascimento trocado, para a conferência ter o que achar) */
function svgIdentidade(d: Dados, nome: string, cpf: string, diverge: boolean) {
  let nasc = dataBr(d.nascimento);
  if (diverge && nasc) nasc = `${nasc.slice(0, 6)}${Number(nasc.slice(6)) + 1}`;
  const linha = (x: number, y: number, rotulo: string, valor: string, largura = 380) =>
    `<text x="${x}" y="${y}" font-size="11" fill="#6b7a6b" font-family="sans-serif">${rotulo}</text><text x="${x}" y="${y + 20}" font-size="17" fill="#1d2a1d" font-family="monospace" textLength="${Math.min(largura, Math.max(10, valor.length * 10))}" lengthAdjust="spacingAndGlyphs">${esc(valor || '—')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 640 420" preserveAspectRatio="xMidYMid meet" style="position:fixed;inset:0"><rect width="640" height="420" fill="#e9ece4"/><rect x="20" y="20" width="600" height="380" rx="14" fill="#dfe9d6" stroke="#9fb393"/><text x="320" y="52" font-size="13" fill="#3f5a3f" font-family="sans-serif" text-anchor="middle" letter-spacing="2">REPÚBLICA FEDERATIVA DO BRASIL · CARTEIRA DE IDENTIDADE</text><rect x="44" y="76" width="120" height="150" rx="6" fill="#c9d6bf" stroke="#9fb393"/><circle cx="104" cy="132" r="26" fill="#a9bb9d"/><rect x="66" y="166" width="76" height="44" rx="20" fill="#a9bb9d"/>${linha(190, 84, 'REGISTRO GERAL', String(d.rg ?? ''), 200)}${linha(420, 84, 'DATA DE NASCIMENTO', nasc, 160)}${linha(190, 134, 'NOME', nome)}${linha(190, 184, 'FILIAÇÃO', String(d.nome_mae ?? ''))}${linha(190, 234, 'NATURALIDADE', String(d.naturalidade ?? ''), 200)}${linha(420, 234, 'CPF', cpf, 160)}<line x1="190" y1="330" x2="560" y2="330" stroke="#6b7a6b"/><text x="375" y="350" font-size="11" fill="#6b7a6b" font-family="sans-serif" text-anchor="middle">ASSINATURA DO TITULAR</text></svg>`;
}

function urlIdentidade(d: Dados, nome: string, cpf: string, diverge: boolean) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgIdentidade(d, nome, cpf, diverge) + '<!--')}`;
}

function arquivosAcervo(nome: string, cpf: string, servicos: ServicoDemo[], finais: ArquivoFinalDemo[]) {
  const tipo = (n: string) => (n.endsWith('.pdf') ? 'application/pdf' : n.endsWith('.mp4') ? 'video/mp4' : n.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream');
  const base = finais.length ? finais : ARQUIVOS_APP('RG');
  const arquivos = base.map((a, i) => ({ caminho: a.nome, nome: a.nome, subpasta: '', tamanho: a.tamanho, modificado: diasAtras(30 + i), tipo: tipo(a.nome) }));
  for (const s of servicos) {
    if (!s.subpasta) continue;
    const docs = s.modulo === 'defeso' ? ['REQUERIMENTO.pdf', 'COMPROVANTE RGP.pdf', 'EXTRATO CNIS.pdf'] : ['PROCURACAO.pdf', 'DECLARACAO DA COLONIA.pdf'];
    for (const d of docs) arquivos.push({ caminho: `${s.subpasta}/${d}`, nome: d, subpasta: s.subpasta, tamanho: inteiro(90_000, 1_800_000), modificado: s.atualizado_em, tipo: 'application/pdf' });
  }
  const pasta = pastaDe(nome, cpf);
  return { pasta, existe: true, arquivos, cortado: false };
}

function acessoAcervo(lista: ReturnType<typeof arquivosAcervo>, arquivoUrl = URL_ARQUIVO_DEMO) {
  return {
    pasta: lista.pasta,
    lista_url: `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(lista))}`,
    arquivo_url: arquivoUrl,
    token: TOKEN_DEMO,
    expira_em: new Date(Date.now() + 3600_000).toISOString(),
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* rotas                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

function porPagina(q: URLSearchParams) {
  return Math.min(Math.max(Number(q.get('por_pagina')) || 50, 1), 1000);
}

export const rotasClientes = [
  /* ---- clientes ---- */
  rota('GET', '/clientes', ({ query }) => {
    const busca = query.get('busca')?.trim() ?? '';
    const situacao = query.get('situacao') || 'ativo';
    const pendencia = query.get('pendencia') ?? '';
    const digitos = soDigitos(busca);
    const soNumero = digitos.length >= 3 && digitos.length === busca.replace(/[\s.\-/]/g, '').length;
    const filtradas = FICHAS.filter((f) => {
      if (busca && (soNumero ? !f.cpf.startsWith(digitos) : !casaNome(busca, f.nome))) return false;
      if (query.get('regiao_id') && f.regiao_id !== query.get('regiao_id')) return false;
      if (query.get('localidade_id') && f.localidade_id !== query.get('localidade_id')) return false;
      if (situacao !== 'todos' && f.ativo !== (situacao === 'ativo')) return false;
      if (query.get('nivel_gov') && f.gov_nivel !== query.get('nivel_gov')) return false;
      if (query.get('situacao_gov') && f.gov_situacao !== query.get('situacao_gov')) return false;
      if (query.get('origem') && f.origem !== query.get('origem')) return false;
      if (query.get('canal') && f.canal !== query.get('canal')) return false;
      if (query.get('indicado_por') && f.indicado_por !== query.get('indicado_por')) return false;
      if (pendencia) {
        const p = pendenciasDe(f).pendencias;
        if (pendencia === 'qualquer' ? p.length === 0 : !p.includes(pendencia)) return false;
      }
      return true;
    }).sort((a, b) => semAcento(a.nome).localeCompare(semAcento(b.nome)));
    const pp = porPagina(query);
    const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
    return { clientes: filtradas.slice((pagina - 1) * pp, pagina * pp).map(fichaLista), total: filtradas.length, pagina, por_pagina: pp };
  }),

  rota('GET', '/clientes/cpf/:cpf', ({ params }) => {
    const cpf = soDigitos(params.cpf);
    const f = fichaPorCpf(cpf);
    if (f) return { cliente: { id: f.id, nome: f.nome, visivel: true }, reserva: null };
    const l = EXPRESS.filter((x) => x.cpf === cpf && situacaoExpress(x) === 'reservado').sort((a, b) => a.respondido_em.localeCompare(b.respondido_em))[0];
    return {
      cliente: null,
      reserva: l
        ? {
            express_id: l.id,
            nome: l.nome,
            telefone: l.telefone,
            obs: l.obs,
            indicado_por_nome: nomePessoa(l.indicado_por) ?? '',
            agregado_nome: agregado(l.agregado_id)?.nome ?? null,
            respondido_em: l.respondido_em,
            reserva_ate: l.reserva_ate,
            em_cadastro_no_app: !!l.usado_em,
            tem_senha: !!l.senha,
          }
        : null,
    };
  }),

  rota('GET', '/clientes/:id', ({ params }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    return { cliente: fichaDetalhe(f) };
  }),

  rota('POST', '/clientes', ({ corpo }) => {
    const c = (corpo ?? {}) as Dados;
    validarCliente(c, true);
    const cpf = soDigitos(c.cpf);
    const ja = fichaPorCpf(cpf);
    if (ja) falhar(409, 'cpf_existente', 'Este CPF já está cadastrado.', { cpf: 'Este CPF já está cadastrado.' });
    let l: ExpressDemo | null = null;
    if (c.express_id) {
      l = expressPorId(String(c.express_id));
      exigirReserva(l);
      if (l.cpf !== cpf) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { cpf: 'O CPF não confere com a resposta do Express.' });
    } else {
      l = EXPRESS.find((x) => x.cpf === cpf && situacaoExpress(x) === 'reservado') ?? null;
    }
    if (l) {
      const g = (c.senha_gov && typeof c.senha_gov === 'object' ? c.senha_gov : {}) as Dados;
      c.senha_gov = { nivel: 'nao_identificado', situacao: 'aguardando', ...g, senha: typeof g.senha === 'string' && g.senha ? g.senha : l.senha };
    }
    const f = criarFicha(c, { canal: l ? 'express' : 'sistema', indicado_por: l?.indicado_por ?? EU_ID, origem: l ? (l.indicado_por === 'pes-bruno' ? 'digital_closer' : 'organico_prospectador') : 'organico_base' });
    registrar(f, 'criar', { origem: l ? 'express' : 'sistema' });
    if (l) {
      l.concluido_em = agora();
      l.cliente_id = f.id;
      registrar(f, 'concluir', undefined, 'express');
    }
    return { cliente_id: f.id };
  }),

  rota('PATCH', '/clientes/:id', ({ params, corpo }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    const c = (corpo ?? {}) as Dados;
    validarCliente(c, false);
    const diff = aplicarCampos(f, c);
    if (Object.keys(diff).length) registrar(f, 'editar', diff);
    return { cliente_id: f.id };
  }),

  rota('POST', '/clientes/:id/servicos', ({ params, corpo }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    const s = abrirServicoPedido(f, (corpo ?? {}) as Dados);
    return { servico_id: s.id };
  }),

  rota('POST', '/clientes/:id/senha-gov/revelar', ({ params }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    if (!f.senha) falhar(409, 'sem_senha', 'Este cliente não tem Senha Gov guardada.');
    // registro de acesso: um a cada 30 minutos
    const recente = f.historico.find((h) => h.acao === 'ver_senha_gov' && Date.now() - new Date(h.em).getTime() < 30 * 60_000);
    if (!recente) registrar(f, 'ver_senha_gov');
    return { senha: f.senha };
  }),

  rota('PATCH', '/clientes/:id/senha-gov', ({ params, corpo }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    const c = (corpo ?? {}) as Dados;
    const erros: Record<string, string> = {};
    if ('nivel' in c && !['ouro', 'prata', 'bronze', 'nao_identificado'].includes(String(c.nivel))) erros.nivel = 'Nível gov.br inválido.';
    if ('situacao' in c && !['aguardando', 'aprovado', 'senha_incorreta', '2fa_ativo', 'conta_bronze'].includes(String(c.situacao))) erros.situacao = 'Situação gov.br inválida.';
    if ('senha' in c && !(typeof c.senha === 'string' && c.senha.trim())) erros.senha = 'Informe a nova Senha Gov.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const diff: Dados = {};
    if (typeof c.nivel === 'string' && c.nivel !== f.gov_nivel) {
      diff.gov_nivel = { de: f.gov_nivel, para: c.nivel };
      f.gov_nivel = c.nivel;
    }
    if (typeof c.situacao === 'string' && c.situacao !== f.gov_situacao) {
      diff.gov_situacao = { de: f.gov_situacao, para: c.situacao };
      f.gov_situacao = c.situacao;
    }
    if (typeof c.senha === 'string') {
      diff.senha = { de: '•••', para: '•••' };
      f.senha = c.senha;
    }
    if (Object.keys(diff).length) registrar(f, 'trocar_senha_gov', diff);
    return undefined;
  }),

  rota('GET', '/clientes/:id/acervo', ({ params }) => {
    const f = ficha(params.id);
    if (!f) falhar(404, 'nao_encontrado', 'Cliente não encontrado.');
    const c = CADASTROS.find((x) => x.cliente_id === f.id);
    return acessoAcervo(arquivosAcervo(f.nome, f.cpf, f.servicos, c?.arquivos_finais ?? []));
  }),

  /* ---- localidades ---- */
  rota('GET', '/localidades', ({ query }) => {
    const regiaoId = query.get('regiao_id') ?? '';
    const todas = query.get('todas') === '1';
    const lista = LOCS.filter((l) => (!regiaoId || l.regiao_id === regiaoId) && (todas || l.ativa)).sort((a, b) => semAcento(a.nome).localeCompare(semAcento(b.nome)));
    return { localidades: lista.map(localidadeDto) };
  }),

  rota('POST', '/localidades', ({ corpo }) => {
    const nome = String(corpo?.nome ?? '').trim();
    const erros: Record<string, string> = {};
    if (!REGIOES.some((r) => r.id === corpo?.regiao_id)) erros.regiao_id = 'Escolha a região.';
    if (nome.length < 2 || nome.length > 120) erros.nome = 'Nome: de 2 a 120 caracteres.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const ja = LOCS.find((l) => l.regiao_id === corpo.regiao_id && semAcento(l.nome) === semAcento(nome.toUpperCase()));
    if (ja?.ativa) falhar(409, 'localidade_existente', 'Esta localidade já existe nesta região.', { nome: 'Já existe nesta região.' });
    const id = obterOuCriarLocalidade(String(corpo.regiao_id), nome);
    return { localidade_id: id, localidade: localidadeDto(localidade(id)!) };
  }),

  rota('PATCH', '/localidades/:id', ({ params, corpo }) => {
    const l = localidade(params.id);
    if (!l) falhar(404, 'nao_encontrado', 'Localidade não encontrada.');
    if (corpo && 'ativa' in corpo) l.ativa = corpo.ativa === true;
    if (corpo && 'nome' in corpo) {
      const nome = String(corpo.nome ?? '').trim().toUpperCase();
      if (nome.length < 2 || nome.length > 120) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { nome: 'Nome: de 2 a 120 caracteres.' });
      if (LOCS.some((x) => x.id !== l.id && x.regiao_id === l.regiao_id && semAcento(x.nome) === semAcento(nome))) {
        falhar(409, 'localidade_existente', 'Já existe outra localidade com este nome nesta região.', { nome: 'Já existe nesta região.' });
      }
      l.nome = nome;
    }
    return { localidade_id: l.id, localidade: localidadeDto(l) };
  }),

  /* ---- fila de validação: cadastros do APP e entradas ---- */
  rota('GET', '/cadastros-app/contagem', () => ({
    em_analise: CADASTROS.filter((c) => c.origem !== 'closer' && c.situacao === 'em_analise').length,
    devolvido: CADASTROS.filter((c) => c.origem !== 'closer' && c.situacao === 'devolvido').length,
  })),

  rota('GET', '/cadastros-app', ({ query }) => {
    const situacao = query.get('situacao') || 'em_analise';
    const regiaoId = query.get('regiao_id') ?? '';
    const enviadoPor = query.get('enviado_por') ?? '';
    // a venda do closer é qualificada no Canal Closer, não na Validação
    const lista = CADASTROS.filter((c) => c.origem !== 'closer' && (situacao === 'todas' || c.situacao === situacao) && (!regiaoId || c.regiao_id === regiaoId) && (!enviadoPor || c.enviado_por === enviadoPor)).sort((a, b) =>
      a.recebido_em.localeCompare(b.recebido_em),
    );
    return { cadastros: lista.map(cadastroLista) };
  }),

  rota('GET', '/cadastros-app/:id', ({ params }) => {
    const c = cadastro(params.id);
    if (!c) falhar(404, 'nao_encontrado', 'Cadastro não encontrado.');
    return { cadastro: cadastroDetalhe(c) };
  }),

  rota('POST', '/cadastros-app/:id/senha-gov/revelar', ({ params }) => {
    // as vendas do closer do demo não têm cadastro próprio: senha de exemplo
    if (params.id.startsWith('ent-closer-')) return { senha_gov: 'Exemplo@2026' };
    const c = cadastro(params.id);
    if (!c) falhar(404, 'nao_encontrado', 'Cadastro não encontrado.');
    if (!c.senha) falhar(409, 'sem_senha', 'O cadastro chegou sem a Senha Gov.');
    return { senha_gov: c.senha };
  }),

  rota('GET', '/cadastros-app/:id/acervo', ({ params }) => {
    const c = cadastro(params.id);
    if (!c) falhar(404, 'nao_encontrado', 'Cadastro não encontrado.');
    const f = c.cliente_id ? ficha(c.cliente_id) : fichaPorCpf(c.cpf);
    if (!c.arquivos_finais.length && !f) falhar(404, 'sem_arquivos', 'Este cadastro não tem arquivos enviados.');
    // na demonstração todos os arquivos do cadastro mostram a identidade; 1 em 3 com o nascimento trocado
    const diverge = Number(c.id.replace(/\D/g, '')) % 3 === 1;
    return acessoAcervo(arquivosAcervo(c.nome, c.cpf, f?.servicos ?? [], c.arquivos_finais), urlIdentidade(c.dados, c.nome, c.cpf, diverge));
  }),

  rota('PATCH', '/cadastros-app/:id/checklist', ({ params, corpo }) => {
    const c = cadastroParaAnalise(params.id);
    c.checklist = lerMarcas(c, corpo?.checklist);
    return { checklist: checklistCompleto(c) };
  }),

  rota('POST', '/cadastros-app/:id/aprovar', ({ params, corpo }) => {
    const c = cadastroParaAnalise(params.id);
    const b = (corpo ?? {}) as Dados;
    if (c.origem !== 'ficha' && (c.gov_situacao !== 'aprovado' || !['prata', 'ouro'].includes(c.gov_nivel ?? ''))) {
      falhar(422, 'gov_invalido', 'A conta gov.br precisa estar aprovada e ser Prata ou Ouro.');
    }
    if (b.servico && typeof b.servico === 'object') c.servico = b.servico as Dados;
    if ('checklist' in b) c.checklist = lerMarcas(c, b.checklist);
    const itens = checklistCompleto(c);
    const reprovados = itens.filter((i) => i.situacao === 'reprovado').length;
    if (reprovados) falhar(422, 'item_reprovado', `${reprovados === 1 ? 'Há 1 item reprovado' : `Há ${reprovados} itens reprovados`}. Devolva o cadastro.`);
    const faltam = itens.filter((i) => i.situacao !== 'aprovado').length;
    if (faltam) falhar(422, 'checklist_incompleto', `Faltam ${faltam} itens do checklist.`);
    let f = fichaPorCpf(c.cpf);
    const atualizado = !!f && c.origem !== 'ficha';
    const campos: Dados = { ...c.dados, nome: c.nome, regiao_id: c.regiao_id };
    if (typeof b.localidade_nova === 'string' && b.localidade_nova.trim()) campos.localidade_nova = b.localidade_nova;
    else if (typeof b.localidade_id === 'string') campos.localidade_id = b.localidade_id;
    else if (c.localidade_id) campos.localidade_id = c.localidade_id;
    if (f) {
      if (atualizado) {
        const diff = aplicarCampos(f, campos);
        registrar(f, 'atualizar_pelo_app', diff);
      }
    } else {
      f = criarFicha(
        { ...campos, cpf: c.cpf, senha_gov: { nivel: c.gov_nivel, situacao: c.gov_situacao, senha: c.senha ?? '' } },
        { canal: c.origem === 'app' ? 'app' : 'sistema', indicado_por: c.enviado_por, origem: c.origem === 'closer' ? 'digital_closer' : c.enviado_por === 'pes-joao' || c.enviado_por === 'pes-carla' ? 'organico_prospectador' : 'organico_base' },
      );
      registrar(f, 'criar', { origem: c.origem === 'app' ? 'app' : 'sistema' });
    }
    registrar(f, 'aprovar', undefined, 'cadastro_app');
    const pedido = (b.servico as Dados | undefined) ?? c.servico;
    try {
      abrirServicoPedido(f, pedido ?? null, (b.rgp as Dados | undefined) ?? null);
    } catch {
      // já tem o serviço em aberto: segue
    }
    if (b.servico) c.servico = b.servico as Dados;
    c.situacao = 'aprovado';
    c.analisado_em = agora();
    c.analisado_por = EU_ID;
    c.cliente_id = f.id;
    c.senha = null;
    concluirExpressDoCpf(c.cpf, f.id);
    return { cliente_id: f.id, atualizado };
  }),

  rota('POST', '/cadastros-app/:id/devolver', ({ params, corpo }) => {
    const c = cadastroParaAnalise(params.id);
    if (corpo && 'checklist' in corpo) c.checklist = lerMarcas(c, corpo.checklist);
    const reprovados = checklistCompleto(c)
      .filter((i) => i.situacao === 'reprovado')
      .map((i) => `${i.rotulo}: ${i.motivo}`);
    const livre = String(corpo?.texto ?? '').trim();
    const texto = [...reprovados, ...(livre ? [livre] : [])].join('\n');
    if (texto.length < 3) falhar(400, 'dados_invalidos', 'Reprove um item ou escreva o que precisa ser corrigido.');
    c.situacao = 'devolvido';
    c.devolutiva = texto;
    c.analisado_em = agora();
    c.analisado_por = EU_ID;
    return { situacao: 'devolvido' };
  }),

  rota('POST', '/cadastros-app/:id/encerrar', ({ params, corpo }) => {
    const c = cadastroParaAnalise(params.id);
    const texto = String(corpo?.texto ?? '').trim();
    if (texto.length < 3) falhar(400, 'dados_invalidos', 'Informe o motivo.');
    c.situacao = 'encerrado';
    c.devolutiva = texto;
    c.analisado_em = agora();
    c.analisado_por = EU_ID;
    c.senha = null;
    return { situacao: 'encerrado' };
  }),

  rota('GET', '/clientes/cadastro-manual', () => ({ setores: cadastroManualDemo() })),

  rota('PUT', '/clientes/cadastro-manual', ({ corpo }) => {
    const lista = ((corpo ?? {}) as Dados).setores;
    if (!Array.isArray(lista) || lista.some((x) => !SETORES_CADASTRO.includes(String(x)))) {
      falhar(400, 'dados_invalidos', 'Setor inválido.', { setores: 'Setor inválido.' });
    }
    const setores = SETORES_CADASTRO.filter((x) => (lista as unknown[]).includes(x));
    Object.assign(CONFIG_ESCRITORIO, { clientes: { ...((CONFIG_ESCRITORIO.clientes as object) ?? {}), cadastro_manual: setores } });
    return { setores };
  }),

  rota('POST', '/entradas', ({ corpo }) => {
    const b = (corpo ?? {}) as Dados;
    const origem = String(b.origem ?? '');
    if (!['base', 'ficha', 'closer'].includes(origem)) falhar(400, 'dados_invalidos', 'Origem inválida.');
    const existente = typeof b.cliente_id === 'string' ? ficha(b.cliente_id) : null;
    const cli = (b.cliente && typeof b.cliente === 'object' ? b.cliente : {}) as Dados;
    if (!existente) validarCliente(cli, true);
    if (origem === 'base' && !cli.express_id) {
      const abertos = cadastroManualDemo();
      const servico = (b.servico ?? {}) as Dados;
      if (servico.modulo === 'defeso' && !abertos.includes('defeso')) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { modulo: 'Cadastro fechado neste setor.' });
      const beneficio = String(servico.beneficio ?? '');
      if (servico.modulo === 'previdenciario' && BENEFICIOS_INATIVAVEIS.includes(beneficio) && !abertos.includes(beneficio)) {
        falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { beneficio: 'Cadastro fechado para este benefício.' });
      }
    }
    const cpf = existente?.cpf ?? soDigitos(cli.cpf);
    if (CADASTROS.some((c) => c.cpf === cpf && (c.situacao === 'em_analise' || c.situacao === 'devolvido'))) {
      falhar(409, 'cadastro_em_validacao', 'Este CPF já tem um cadastro na fila de validação.');
    }
    const g = (cli.senha_gov && typeof cli.senha_gov === 'object' ? cli.senha_gov : {}) as Dados;
    const ARTEFATO_NOME: Record<string, string> = {
      IDENTITY_RG_PDF: 'RG.pdf',
      IDENTITY_CIN_PDF: 'CIN.pdf',
      IDENTITY_CNH_PDF: 'CNH.pdf',
      ACCEPTANCE_VIDEO_MP4: 'VIDEO ACEITE.mp4',
      SIGNED_CONTRACT_PDF: 'CONTRATO ASSINADO.pdf',
      PHOTO_3X4_JPG: 'FOTO 3X4.jpg',
      PHOTO_3X4_PNG: 'FOTO 3X4.png',
    };
    const arquivos = (Array.isArray(b.arquivos) ? b.arquivos : []) as Dados[];
    const dados: Dados = existente
      ? Object.fromEntries(CAMPOS_TEXTO.filter((k) => k !== 'nome' && k !== 'obs').map((k) => [k, existente[k] ?? undefined]))
      : Object.fromEntries(CAMPOS_TEXTO.filter((k) => k !== 'nome').map((k) => [k, cli[k]]));
    const novo: CadastroDemo = {
      id: novoId('cad'),
      origem: origem as CadastroDemo['origem'],
      servico: (b.servico as Dados | undefined) ?? null,
      registro_app: null,
      versao: 1,
      cpf,
      nome: existente?.nome ?? String(cli.nome ?? '').trim().toUpperCase(),
      situacao: 'em_analise',
      gov_situacao: existente?.gov_situacao ?? (typeof g.situacao === 'string' ? g.situacao : 'aguardando'),
      gov_nivel: existente?.gov_nivel ?? (typeof g.nivel === 'string' ? g.nivel : 'nao_identificado'),
      recebido_em: agora(),
      devolutiva: null,
      regiao_id: existente?.regiao_id ?? String(cli.regiao_id),
      localidade_id: existente?.localidade_id ?? (typeof cli.localidade_id === 'string' ? cli.localidade_id : null),
      enviado_por: EU_ID,
      dados,
      checklist: [],
      analisado_em: null,
      analisado_por: null,
      arquivos_finais: arquivos.map((a, i) => ({
        chave: String(a.chave ?? `arq-${i}`),
        nome: ARTEFATO_NOME[String(a.artefato)] ?? `ARQUIVO ${i + 1}`,
        sha256: String(a.sha256 ?? ''),
        tamanho: Number(a.tamanho) || 0,
      })),
      senha: typeof g.senha === 'string' && g.senha ? g.senha : null,
      anteriores: [],
      cliente_id: null,
    };
    if (typeof cli.localidade_nova === 'string' && cli.localidade_nova.trim()) novo.localidade_id = obterOuCriarLocalidade(novo.regiao_id, cli.localidade_nova);
    CADASTROS.push(novo);
    // sem "envio": a tela não sobe arquivos na demonstração
    return { entrada_id: novo.id };
  }),

  rota('POST', '/entradas/:id/recibo', () => undefined),

  /* ---- respostas do Express ---- */
  rota('GET', '/express-respostas/contagem', () => ({ reservado: EXPRESS.filter((l) => situacaoExpress(l) === 'reservado' && !naFilaDoFormulario(l)).length })),

  rota('GET', '/express-respostas', ({ query }) => {
    const situacao = query.get('situacao') || 'reservado';
    const busca = query.get('busca')?.trim() ?? '';
    const digitos = soDigitos(busca);
    const lista = EXPRESS.filter((l) => situacao === 'todas' || (situacaoExpress(l) === situacao && !(situacao === 'reservado' && naFilaDoFormulario(l))))
      .filter((l) => !busca || (digitos.length >= 3 && l.cpf.startsWith(digitos)) || casaNome(busca, l.nome))
      .sort((a, b) => b.respondido_em.localeCompare(a.respondido_em));
    return { respostas: lista.map(expressDto) };
  }),

  rota('GET', '/express-respostas/:id', ({ params }) => ({ resposta: expressDto(expressPorId(params.id)) })),

  rota('PATCH', '/express-respostas/:id', ({ params, corpo }) => {
    const l = expressPorId(params.id);
    if (!REGIOES.some((r) => r.id === corpo?.regiao_id)) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { regiao_id: 'Escolha a região.' });
    l.regiao_id = corpo.regiao_id;
    return { resposta: expressDto(l) };
  }),

  rota('POST', '/express-respostas/:id/senha-gov/revelar', ({ params }) => {
    const l = expressPorId(params.id);
    if (!l.senha) falhar(409, 'sem_senha', 'Esta resposta não tem senha guardada.');
    return { senha_gov: l.senha };
  }),

  /* ---- configuração ---- */
  rota('GET', '/configuracao/clientes', () => ({ reserva_express_dias: reservaDias })),

  rota('PUT', '/configuracao/clientes', ({ corpo }) => {
    const dias = Number(corpo?.reserva_express_dias);
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { reserva_express_dias: 'De 1 a 365 dias.' });
    reservaDias = dias;
    return { reserva_express_dias: reservaDias };
  }),

  rota('GET', '/configuracao/aplicativo', () => versaoApp),

  rota('PUT', '/configuracao/aplicativo', ({ corpo }) => {
    const v = { ...versaoApp, ...corpo } as typeof versaoApp;
    const erros: Record<string, string> = {};
    for (const c of ['versao_minima', 'versao_atual'] as const) {
      if (!Number.isInteger(Number(v[c])) || Number(v[c]) < 0 || Number(v[c]) > 999) erros[c] = 'Número inteiro de 0 a 999.';
    }
    if (!erros.versao_minima && Number(v.versao_minima) > Number(v.versao_atual)) erros.versao_minima = 'A mínima não pode passar da versão mais recente.';
    if (v.apk_url && !/^https:\/\/\S+$/.test(v.apk_url)) erros.apk_url = 'Use um endereço https://.';
    if (v.apk_url_32 && !/^https:\/\/\S+$/.test(v.apk_url_32)) erros.apk_url_32 = 'Use um endereço https://.';
    if (Number(v.versao_minima) > 0 && !v.apk_url && !erros.apk_url) erros.apk_url = 'Para exigir atualização, informe o link do APK.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    versaoApp = { ...v, versao_minima: Number(v.versao_minima), versao_atual: Number(v.versao_atual) };
    return versaoApp;
  }),

  rota('GET', '/avisos-app', () => ({
    avisos: [...AVISOS_APP].sort((a, b) => Number(b.ativo) - Number(a.ativo) || b.criado_em.localeCompare(a.criado_em)).map(avisoParaApi),
  })),

  rota('POST', '/avisos-app', ({ corpo }) => {
    const v = dadosAvisoDemo(corpo ?? {}, false);
    const agora = new Date().toISOString();
    const a: AvisoAppDemo = { id: novoId('aviso'), titulo: '', texto: '', tom: 'info', ativo: true, ate: null, regiao_id: null, criado_em: agora, atualizado_em: agora, criado_por: EU_ID, ...v };
    AVISOS_APP.push(a);
    return new RespostaDemo(201, { aviso_id: a.id });
  }),

  rota('PATCH', '/avisos-app/:id', ({ params, corpo }) => {
    const a = AVISOS_APP.find((x) => x.id === params.id);
    if (!a) falhar(404, 'nao_encontrado', 'Aviso não encontrado.');
    Object.assign(a, dadosAvisoDemo(corpo ?? {}, true), { atualizado_em: new Date().toISOString() });
    return { aviso_id: a.id };
  }),

  rota('DELETE', '/avisos-app/:id', ({ params }) => {
    const i = AVISOS_APP.findIndex((x) => x.id === params.id);
    if (i < 0) falhar(404, 'nao_encontrado', 'Aviso não encontrado.');
    AVISOS_APP.splice(i, 1);
    return { ok: true };
  }),

  rota('GET', '/configuracao/validacao/:modulo', ({ params }) => {
    if (!(params.modulo in LISTAS_VALIDACAO)) falhar(404, 'nao_encontrado', 'Módulo sem lista de validação.');
    return { itens: LISTAS_VALIDACAO[params.modulo], documentos: DOCUMENTOS };
  }),

  rota('PUT', '/configuracao/validacao/:modulo', ({ params, corpo }) => {
    if (!(params.modulo in LISTAS_VALIDACAO)) falhar(404, 'nao_encontrado', 'Módulo sem lista de validação.');
    const brutos = (Array.isArray(corpo?.itens) ? corpo.itens : []) as Dados[];
    const erros: Record<string, string> = {};
    const usados = new Set<string>();
    const itens = brutos.map((e, n) => {
      const rotulo = String(e?.rotulo ?? '').trim();
      if (rotulo.length < 2 || rotulo.length > 200) erros[`itens.${n}.rotulo`] = 'De 2 a 200 caracteres.';
      const documentos = [...new Set((Array.isArray(e?.documentos) ? e.documentos : []).map(String))];
      if (documentos.some((d) => !DOCUMENTOS.includes(d))) erros[`itens.${n}.documentos`] = 'Documento inválido.';
      let id = typeof e?.id === 'string' && e.id ? e.id : novoId('item');
      if (usados.has(id)) id = novoId('item');
      usados.add(id);
      const campos = Array.isArray(e?.campos) ? [...new Set((e.campos as unknown[]).map(String))] : null;
      return campos ? { id, rotulo, documentos, campos } : { id, rotulo, documentos };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    LISTAS_VALIDACAO[params.modulo] = itens;
    return { itens, documentos: DOCUMENTOS };
  }),
];

