/*
 * Equipe (RH), cargos, regimes e auditoria do gestor.
 * Pessoas montadas a partir de EQUIPE (base) mais algumas só do RH, para cobrir todas as situações:
 * acesso ativo, sem acesso, aguardando primeiro acesso, provisória vencida, desativado; fora da folha; desligada;
 * admissão agendada; sem cargo.
 */
import { AGREGADOS, CARGOS, CLIENTES, EQUIPE, EU_ID, REGIMES, REGIOES, RESPONSAVEIS, regiao } from '../base';
import type { AgregadoBase } from '../base';
import type { PessoaBase } from '../base';
import { RespostaDemo, buscaCasa, dataIso, diasAtras, escolher, falhar, inteiro, novoId, rota } from '../servidor';

/* ------------------------------------------------------------------ tipos internos */

type Escopo = 'todas' | 'minhas-unidades' | 'proprios';
interface Permissao { chave: string; escopo: Escopo }
interface Cargo {
  id: string;
  nome: string;
  origem: string | null;
  ativo: boolean;
  folha: boolean;
  sistema: boolean;
  permissoes: Permissao[];
}
interface EventoFolha {
  id: string;
  vigencia: string;
  motivo: string;
  cargo_id: string;
  salario: number;
  regime_id: string | null;
  observacao: string | null;
  em: string;
  autor: string | null; // id
}
interface Folha {
  lotacao_id: string | null;
  regime_id: string | null;
  admissao: string;
  desligamento: string | null;
  salario: number;
  bonificacao: number;
  gratificacao: number;
  historico: EventoFolha[];
}
interface Pessoa {
  id: string;
  nome: string;
  cpf: string;
  telefone: string | null;
  email: string | null;
  rg: string | null;
  nascimento: string | null;
  estado_civil: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  chave_pix: string | null;
  observacoes: string | null;
  cargo_id: string | null;
  ativo: boolean;
  tem_conta: boolean;
  acesso: boolean;
  senha_provisoria_ate: string | null;
  criado_em: string;
  regioes: string[];
  /** base + responsável */
  responsavel_id?: string | null;
  folha: Folha | null;
  base: PessoaBase | null;
}
interface Registro {
  id: string;
  entidade: string;
  entidade_id: string | null;
  acao: string;
  dados: Record<string, unknown>;
  em: string;
  autor: string | null; // id
  alvo_nome?: string | null;
}

/* ------------------------------------------------------------------ cargos */

function normalizarEscopo(e: unknown): Escopo {
  if (e === 'regiao' || e === 'minhas-unidades') return 'minhas-unidades';
  if (e === 'proprio' || e === 'proprios') return 'proprios';
  return 'todas';
}

const cargos: Cargo[] = [
  ...CARGOS.map((c) => ({
    id: c.id,
    nome: c.nome,
    origem: c.origem ?? null,
    ativo: c.ativo !== false,
    folha: c.folha !== false,
    sistema: 'sistema' in c && c.sistema === true,
    permissoes: c.permissoes.map((p) => ({ chave: p.chave, escopo: normalizarEscopo((p as { escopo?: string }).escopo) })),
  })),
  // cargo desativado, para a tela mostrar a situação
  {
    id: 'cargo-recepcao',
    nome: 'Recepção',
    origem: null,
    ativo: false,
    folha: true,
    sistema: false,
    permissoes: [{ chave: 'clientes:cliente:ver', escopo: 'minhas-unidades' }],
  },
];

const cargoDe = (id: string | null | undefined) => cargos.find((c) => c.id === id) ?? null;
const regimeDe = (id: string | null | undefined) => REGIMES.find((r) => r.id === id) ?? null;
const hoje = () => new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ pessoas */

const RUAS = ['Rua Barão do Rio Branco', 'Travessa Floriano Peixoto', 'Avenida Nazeazeno Ferreira', 'Rua Coronel Antônio Pedro', 'Travessa Cônego Miguel', 'Rua São Benedito', 'Avenida Marechal Deodoro'];
const BAIRROS = ['Centro', 'Riozinho', 'Aldeia', 'Taíra', 'Perpétuo Socorro', 'Vila Sinhá', 'Cereja'];
const CIDADES: Record<string, { cidade: string; cep: string }> = {
  'reg-braganca': { cidade: 'Bragança', cep: '68600' },
  'reg-augusto': { cidade: 'Augusto Corrêa', cep: '68610' },
  'reg-viseu': { cidade: 'Viseu', cep: '68620' },
  'reg-capanema': { cidade: 'Capanema', cep: '68700' },
  'reg-salinas': { cidade: 'Salinópolis', cep: '68721' },
};
const ESTADOS_CIVIS = ['solteiro', 'casado', 'uniao_estavel', 'divorciado', 'viuvo'];

function dadosPessoais(nome: string, cpf: string, email: string | null, telefone: string | null, regioesIds: string[], i: number) {
  const reg = regioesIds[0] ?? 'reg-braganca';
  const local = CIDADES[reg] ?? CIDADES['reg-braganca'];
  const completo = i % 4 !== 3; // alguns cadastros incompletos
  const pix = i % 3 === 0 ? cpf : i % 3 === 1 ? (email || telefone || cpf) : `${Math.random().toString(16).slice(2, 10)}-${Math.random().toString(16).slice(2, 6)}-4${Math.random().toString(16).slice(2, 5)}-a${Math.random().toString(16).slice(2, 5)}-${Math.random().toString(16).slice(2, 14)}`;
  return {
    rg: completo ? `${inteiro(1000000, 9999999)} SSP/PA` : null,
    nascimento: dataIso(inteiro(22 * 365, 55 * 365)),
    estado_civil: completo ? ESTADOS_CIVIS[i % ESTADOS_CIVIS.length] : null,
    cep: completo ? `${local.cep}${String(inteiro(0, 999)).padStart(3, '0')}` : null,
    logradouro: completo ? escolher(RUAS) : null,
    numero: completo ? String(inteiro(10, 1999)) : null,
    complemento: completo && i % 2 === 0 ? escolher(['Casa A', 'Apto 102', 'Fundos', 'Próximo à praça']) : null,
    bairro: completo ? escolher(BAIRROS) : null,
    cidade: completo ? local.cidade : null,
    uf: completo ? 'PA' : null,
    chave_pix: completo ? pix : null,
    observacoes: i === 2 ? 'Atende também aos sábados pela manhã.' : i === 5 ? 'Prefere contato por WhatsApp.' : null,
    _nome: nome,
  };
}

/** trajetória na folha (do mais antigo ao mais novo): [vigência, cargo, salário, regime, observação] */
type Passo = [string, string, number, string, string | null];
const TRAJETORIAS: Record<string, { passos: Passo[]; desligamento?: string | null; bonificacao?: number; gratificacao?: number; lotacao?: string }> = {
  'pes-ana': {
    passos: [
      ['2023-03-13', 'cargo-atendente', 1900, 'regime-clt', null],
      ['2024-02-01', 'cargo-validador', 2500, 'regime-clt', 'Assumiu a validação de documentos.'],
      ['2025-03-01', 'cargo-validador', 2800, 'regime-clt', 'Reajuste anual.'],
    ],
    gratificacao: 300,
  },
  'pes-rafael': {
    passos: [
      ['2021-08-02', 'cargo-advogado', 4200, 'regime-pj', null],
      ['2023-01-02', 'cargo-advogado', 5500, 'regime-pj', 'Responsável pelo Judicial.'],
      ['2025-01-02', 'cargo-advogado', 6500, 'regime-pj', null],
    ],
    bonificacao: 800,
  },
  'pes-lucia': {
    passos: [
      ['2022-01-10', 'cargo-atendente', 1600, 'regime-estagio', null],
      ['2023-01-10', 'cargo-atendente', 1900, 'regime-clt', 'Efetivada após o estágio.'],
      ['2024-06-01', 'cargo-atendente', 2100, 'regime-clt', null],
    ],
  },
  'pes-marcos': { passos: [['2024-05-06', 'cargo-atendente', 2100, 'regime-clt', null]] },
  'pes-bruno': {
    passos: [
      ['2024-07-01', 'cargo-closer', 1500, 'regime-pj', null],
      ['2025-07-01', 'cargo-closer', 1800, 'regime-pj', 'Meta do semestre batida.'],
    ],
    bonificacao: 450,
  },
  'pes-patricia': {
    passos: [
      ['2022-09-12', 'cargo-atendente', 2000, 'regime-clt', null],
      ['2023-08-01', 'cargo-financeiro', 2900, 'regime-clt', 'Passou para o Financeiro.'],
      ['2025-02-01', 'cargo-financeiro', 3400, 'regime-clt', null],
    ],
    gratificacao: 250,
  },
  'pes-helena': {
    passos: [
      ['2020-04-01', 'cargo-atendente', 1500, 'regime-clt', null],
      ['2022-04-01', 'cargo-atendente', 2100, 'regime-clt', null],
    ],
    desligamento: '2025-06-30',
  },
  'pes-diego': { passos: [['2025-10-01', 'cargo-atendente', 2100, 'regime-clt', null]] },
  'pes-sandra': {
    passos: [
      ['2023-05-02', 'cargo-validador', 2400, 'regime-clt', null],
      ['2024-05-02', 'cargo-validador', 2600, 'regime-clt', null],
    ],
    desligamento: '2025-08-29',
  },
  // admissão agendada (daqui a 15 dias)
  'pes-tiago': { passos: [[dataIso(-15), 'cargo-atendente', 1200, 'regime-estagio', null]], lotacao: 'reg-augusto' },
};

/** pessoas só do RH (não estão na base) */
const EXTRAS: Array<PessoaBase & { situacao: 'provisoria_vencida' | 'sem_acesso' | 'desativado' }> = [
  { id: 'pes-diego', nome: 'Diego Albuquerque', cargo_id: 'cargo-atendente', regioes: ['reg-capanema'], email: 'diego@demonstracao.local', cpf: '52998224725', telefone: '91988123344', admissao: '2025-10-01', salario: 2100, acesso: 'aguardando_primeiro_acesso', situacao: 'provisoria_vencida' },
  { id: 'pes-sandra', nome: 'Sandra Regina Costa', cargo_id: 'cargo-validador', regioes: [], email: 'sandra@demonstracao.local', cpf: '11144477735', telefone: '91991234567', admissao: '2023-05-02', salario: 2600, acesso: 'desativado', situacao: 'desativado' },
  { id: 'pes-otavio', nome: 'Otávio Pantoja', cargo_id: '', regioes: [], email: '', cpf: '39053344705', telefone: '91984561230', admissao: '2025-01-15', salario: 0, acesso: 'sem_acesso', situacao: 'sem_acesso' },
  { id: 'pes-tiago', nome: 'Tiago Nunes', cargo_id: 'cargo-atendente', regioes: [], email: 'tiago@demonstracao.local', cpf: '15350946056', telefone: '91983217788', admissao: dataIso(-15), salario: 1200, acesso: 'sem_acesso', situacao: 'sem_acesso' },
];

function montarFolha(id: string, cargoId: string | null, regioesIds: string[]): Folha | null {
  const t = TRAJETORIAS[id];
  if (!t || !cargoId) return null;
  const historico: EventoFolha[] = t.passos.map(([vigencia, cargo_id, salario, regime_id, observacao], i) => ({
    id: `fh-${id}-${i}`,
    vigencia,
    motivo: i === 0 ? 'admissao' : 'promocao',
    cargo_id,
    salario,
    regime_id,
    observacao,
    em: new Date(`${vigencia}T13:${String(10 + i).padStart(2, '0')}:00Z`).toISOString(),
    autor: i === 0 ? EU_ID : escolher([EU_ID, 'pes-patricia']),
  }));
  const ultimo = historico[historico.length - 1];
  return {
    lotacao_id: t.lotacao ?? regioesIds[0] ?? 'reg-braganca',
    regime_id: ultimo.regime_id,
    admissao: historico[0].vigencia,
    desligamento: t.desligamento ?? null,
    salario: ultimo.salario,
    bonificacao: t.bonificacao ?? 0,
    gratificacao: t.gratificacao ?? 0,
    historico: historico.reverse(),
  };
}

function montarPessoa(b: PessoaBase, i: number, situacaoExtra?: string): Pessoa {
  const situacao = situacaoExtra ?? b.acesso;
  const extras = dadosPessoais(b.nome, b.cpf, b.email || null, b.telefone, b.regioes, i);
  const { _nome: _n, ...pessoais } = extras;
  const temConta = situacao !== 'sem_acesso';
  const provisoria =
    situacao === 'aguardando_primeiro_acesso' ? new Date(Date.now() + 30 * 3600_000).toISOString()
      : situacao === 'provisoria_vencida' ? diasAtras(3, 9)
        : null;
  return {
    id: b.id,
    nome: b.nome,
    cpf: b.cpf,
    telefone: b.telefone || null,
    email: b.email || null,
    ...pessoais,
    cargo_id: b.cargo_id || null,
    ativo: true,
    tem_conta: temConta,
    acesso: temConta && situacao !== 'desativado',
    senha_provisoria_ate: provisoria,
    criado_em: new Date(`${b.admissao < hoje() ? b.admissao : dataIso(5)}T12:00:00Z`).toISOString(),
    regioes: [...b.regioes],
    folha: montarFolha(b.id, b.cargo_id || null, b.regioes),
    base: EQUIPE.includes(b) ? b : null,
  };
}

const pessoas: Pessoa[] = [
  ...EQUIPE.map((b, i) => montarPessoa(b, i)),
  ...EXTRAS.map((b, i) => montarPessoa(b, EQUIPE.length + i, b.situacao)),
];
// Otávio: parceiro sem cargo; Tiago: na folha, ainda sem acesso; Sandra: desligada (acesso cortado)

for (const p of pessoas) p.responsavel_id = RESPONSAVEIS[p.id] ?? null;

const pessoaDe = (id: string | null | undefined) => pessoas.find((p) => p.id === id) ?? null;

function situacaoAcesso(p: Pessoa) {
  if (!p.tem_conta) return 'sem_acesso';
  if (!p.acesso) return 'desativado';
  if (p.senha_provisoria_ate) return new Date(p.senha_provisoria_ate) < new Date() ? 'provisoria_vencida' : 'aguardando_primeiro_acesso';
  return 'ativo';
}
const naFolha = (p: Pessoa) => !!p.folha && (!p.folha.desligamento || p.folha.desligamento > hoje());

/** mantém a base (usada pelos outros módulos) em dia com o que o RH muda */
function sincronizarBase(p: Pessoa) {
  if (!p.base) return;
  const s = situacaoAcesso(p);
  Object.assign(p.base, {
    nome: p.nome,
    email: p.email ?? '',
    telefone: p.telefone ?? '',
    cargo_id: p.cargo_id ?? '',
    regioes: [...p.regioes],
    salario: p.folha?.salario ?? 0,
    acesso: s === 'provisoria_vencida' ? 'aguardando_primeiro_acesso' : s,
  });
}

/* ------------------------------------------------------------------ auditoria */

const registros: Registro[] = [];
let proximoId = 1;

function registrar(autor: string | null, entidade: string, entidadeId: string | null, acao: string, dados: Record<string, unknown> = {}, alvo_nome?: string) {
  const r: Registro = { id: String(proximoId++), entidade, entidade_id: entidadeId, acao, dados, em: new Date().toISOString(), autor, alvo_nome };
  registros.unshift(r);
  return r;
}

function gerarAuditoria() {
  const brutos: Omit<Registro, 'id'>[] = [];
  const add = (em: string, autor: string | null, entidade: string, entidade_id: string | null, acao: string, dados: Record<string, unknown> = {}, alvo_nome?: string) =>
    brutos.push({ em, autor, entidade, entidade_id, acao, dados, alvo_nome });
  const emDe = (data: string, hora = 10) => new Date(`${data}T${String(hora + 3).padStart(2, '0')}:${String(inteiro(0, 59)).padStart(2, '0')}:00Z`).toISOString();
  const nomesRegioes = (ids: string[]) => ids.map((id) => regiao(id)?.nome ?? id).sort();

  // ficha de cada pessoa: criação, acesso, folha e promoções
  for (const p of pessoas) {
    if (p.id === EU_ID) continue;
    const criado = p.criado_em.slice(0, 10);
    add(emDe(criado, 9), EU_ID, 'pessoa', p.id, 'criar');
    if (p.folha) {
      const eventos = [...p.folha.historico].reverse();
      add(emDe(criado, 10), 'pes-patricia', 'pessoa', p.id, 'incluir_folha');
      eventos.slice(1).forEach((ev) => {
        add(emDe(ev.vigencia, 11), ev.autor, 'pessoa', p.id, 'promocao', { vigencia: ev.vigencia, cargo: cargoDe(ev.cargo_id)?.nome ?? '' });
        if (ev.cargo_id !== eventos[0].cargo_id) {
          add(emDe(ev.vigencia, 11), ev.autor, 'pessoa', p.id, 'editar_cargo', { cargo: { de: cargoDe(eventos[0].cargo_id)?.nome ?? null, para: cargoDe(ev.cargo_id)?.nome ?? null } });
        }
      });
      if (p.folha.desligamento) {
        add(emDe(p.folha.desligamento, 16), 'pes-patricia', 'pessoa', p.id, 'editar_folha', { desligamento: { de: null, para: p.folha.desligamento } });
      }
    } else if (p.cargo_id) {
      add(emDe(criado, 10), EU_ID, 'pessoa', p.id, 'editar_cargo', { cargo: { de: null, para: cargoDe(p.cargo_id)?.nome ?? null } });
    }
    if (p.tem_conta) {
      add(emDe(criado, 14), EU_ID, 'pessoa', p.id, 'dar_acesso');
      if (p.regioes.length) add(emDe(criado, 14), EU_ID, 'pessoa', p.id, 'editar_acesso', { regioes: { de: [], para: nomesRegioes(p.regioes) } });
      const s = situacaoAcesso(p);
      if (s === 'ativo' || s === 'desativado') add(emDe(criado, 17), p.id, 'pessoa', p.id, 'trocar_senha');
      if (s === 'provisoria_vencida') add(diasAtras(5, 9), EU_ID, 'pessoa', p.id, 'gerar_senha_provisoria');
      if (s === 'aguardando_primeiro_acesso') add(diasAtras(0, 8), EU_ID, 'pessoa', p.id, 'gerar_senha_provisoria');
      if (s === 'desativado') add(p.folha?.desligamento ? emDe(p.folha.desligamento, 17) : diasAtras(40), EU_ID, 'pessoa', p.id, 'desativar_acesso');
    }
  }

  // movimentos recentes variados (últimos 90 dias)
  const clientes = CLIENTES.slice(0, 25);
  const recentes: Array<() => void> = [
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), escolher(['pes-ana', 'pes-lucia', 'pes-rafael']), 'cliente', escolher(clientes).id, 'ver_senha_gov'),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), escolher(['pes-lucia', 'pes-ana']), 'cliente', escolher(clientes).id, 'trocar_senha_gov'),
    () => {
      const c = escolher(clientes);
      add(diasAtras(inteiro(0, 90), inteiro(8, 18)), escolher(['pes-lucia', 'pes-marcos', 'pes-gestor']), 'cliente', c.id, 'editar', { telefone: { de: c.telefone, para: `91${inteiro(98000, 99999)}${inteiro(1000, 9999)}` }, logradouro: 'alterado' });
    },
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), escolher(['pes-lucia', 'pes-joao']), 'cliente', escolher(clientes).id, 'criar'),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-ana', 'express', novoId('exp'), 'conferir_gov', { situacao: escolher(['confere', 'diverge']) }, escolher(clientes).nome),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-ana', 'cadastro_app', novoId('app'), 'aprovar', {}, escolher(clientes).nome),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-gestor', 'localidade', escolher(['loc-3', 'loc-7', 'loc-9']), 'editar', { nome: { de: 'Vila do Bonifácio', para: 'Bonifácio' } }, escolher(['Bacuriteua', 'Limoeiro', 'Cuiarana'])),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-gestor', 'escritorio', null, escolher(['editar_config_defeso', 'publicar_regras', 'editar_lista_validacao', 'editar_reserva_express', 'editar_config_cobranca']), { dias: { de: 30, para: 45 } }, 'Configuração'),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-rafael', 'recurso', novoId('rec'), escolher(['abrir', 'encaminhar']), {}, escolher(clientes).nome),
    () => add(diasAtras(inteiro(0, 90), inteiro(8, 18)), 'pes-patricia', 'servico', novoId('srv'), escolher(['registrar_pagamento', 'confirmar_pagamento', 'editar_parcela']), { valor: { de: 350, para: 400 } }, escolher(clientes).nome),
    () => {
      const p = escolher(pessoas.filter((x) => x.id !== EU_ID && x.telefone));
      add(diasAtras(inteiro(0, 90), inteiro(8, 18)), escolher(['pes-gestor', 'pes-patricia']), 'pessoa', p.id, 'editar', { telefone: { de: `91${inteiro(98000, 99999)}${inteiro(1000, 9999)}`, para: p.telefone }, chave_pix: 'alterado' });
    },
  ];
  for (let i = 0; i < 34; i++) recentes[i % recentes.length]();

  // cargos, regimes e regiões
  add(diasAtras(85, 10), 'pes-gestor', 'cargo', 'cargo-closer', 'criar', { nome: 'Closer', origem: 'digital_closer', folha: true, permissoes: ['closer:*:*@proprios'] });
  add(diasAtras(60, 15), 'pes-gestor', 'cargo', 'cargo-atendente', 'editar', { permissoes: { pos: ['defeso:*:*@minhas-unidades'], tirou: ['clientes:cliente:apagar@todas'] } });
  add(diasAtras(22, 11), 'pes-gestor', 'cargo', 'cargo-recepcao', 'editar', { ativo: { de: true, para: false } });
  add(diasAtras(12, 9), 'pes-gestor', 'cargo', 'cargo-validador', 'editar', { nome: { de: 'Validação', para: 'Validador' } });
  add(diasAtras(75, 10), 'pes-gestor', 'regime', 'regime-estagio', 'criar', { nome: 'Estágio' });
  add(diasAtras(30, 14), 'pes-gestor', 'regime', 'regime-pj', 'editar', { nome: { de: 'Pessoa Jurídica', para: 'PJ' } });
  add(diasAtras(50, 16), 'pes-gestor', 'regiao', 'reg-curuca', 'editar', { ativa: { de: true, para: false } });
  add(diasAtras(88, 9), 'pes-gestor', 'regiao', 'reg-salinas', 'criar', { codigo: 'SAL', nome: 'Salinópolis' });

  const agora = Date.now();
  for (const r of brutos) if (new Date(r.em).getTime() > agora) r.em = new Date(agora - inteiro(5, 90) * 60_000).toISOString();
  brutos.sort((a, b) => a.em.localeCompare(b.em));
  for (const r of brutos) registros.unshift({ id: String(proximoId++), ...r });
}
gerarAuditoria();

function alvoNome(r: Registro): string | null {
  switch (r.entidade) {
    case 'pessoa': return pessoaDe(r.entidade_id)?.nome ?? r.alvo_nome ?? null;
    case 'cargo': return cargoDe(r.entidade_id)?.nome ?? r.alvo_nome ?? null;
    case 'regime': return regimeDe(r.entidade_id)?.nome ?? r.alvo_nome ?? null;
    case 'regiao': return regiao(r.entidade_id)?.nome ?? r.alvo_nome ?? null;
    case 'cliente': return CLIENTES.find((c) => c.id === r.entidade_id)?.nome ?? r.alvo_nome ?? null;
    default: return r.alvo_nome ?? null;
  }
}

/** dia (AAAA-MM-DD) em Belém */
const diaBelem = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);

/* ------------------------------------------------------------------ DTOs */

function dtoFolha(p: Pessoa) {
  const f = p.folha!;
  const cargo = cargoDe(p.cargo_id);
  return {
    cargo_id: p.cargo_id,
    cargo: cargo?.nome ?? null,
    lotacao_id: f.lotacao_id,
    lotacao: regiao(f.lotacao_id)?.nome ?? null,
    regime_id: f.regime_id,
    regime: regimeDe(f.regime_id)?.nome ?? null,
    admissao: f.admissao,
    desligamento: f.desligamento,
    salario: f.salario,
    bonificacao: f.bonificacao,
    gratificacao: f.gratificacao,
    historico: f.historico.map((ev) => ({
      id: ev.id,
      vigencia: ev.vigencia,
      motivo: ev.motivo,
      cargo_id: ev.cargo_id,
      cargo: cargoDe(ev.cargo_id)?.nome ?? '',
      salario: ev.salario,
      regime_id: ev.regime_id,
      regime: regimeDe(ev.regime_id)?.nome ?? null,
      observacao: ev.observacao,
      em: ev.em,
      autor: pessoaDe(ev.autor)?.nome ?? null,
    })),
  };
}

function dtoPessoa(p: Pessoa, completo = false) {
  const cargo = cargoDe(p.cargo_id);
  const { folha: _f, base: _b, regioes, ...resto } = p;
  const dto: Record<string, unknown> = {
    ...resto,
    cargo: cargo?.nome ?? null,
    cargo_na_folha: cargo ? cargo.folha : null,
    na_folha: naFolha(p),
    responsavel_nome: pessoaDe(p.responsavel_id)?.nome ?? null,
    regioes: REGIOES.filter((r) => regioes.includes(r.id)).map((r) => ({ id: r.id, codigo: r.codigo, nome: r.nome, ativa: r.ativa })),
    situacao_acesso: situacaoAcesso(p),
  };
  if (completo) {
    dto.folha = p.folha ? dtoFolha(p) : null;
    dto.historico = registros
      .filter((r) => r.entidade === 'pessoa' && r.entidade_id === p.id)
      .slice(0, 100)
      .map((r) => ({ id: r.id, acao: r.acao, dados: r.dados, em: r.em, autor: pessoaDe(r.autor)?.nome ?? null }));
  }
  return dto;
}

function dtoCargo(c: Cargo) {
  return {
    ...c,
    pode_dar: !c.sistema,
    pessoas: pessoas.filter((p) => p.cargo_id === c.id && p.ativo).length,
  };
}

/* ------------------------------------------------------------------ apoio às escritas */

const CAMPOS_TEXTO = ['rg', 'nascimento', 'estado_civil', 'cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'chave_pix', 'observacoes'] as const;
const SENSIVEIS = new Set(['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'chave_pix', 'observacoes', 'rg', 'nascimento']);

function obter(id: string) {
  const p = pessoaDe(id);
  if (!p) falhar(404, 'nao_encontrado', 'Pessoa não encontrada.');
  return p;
}
function naoProprio(p: Pessoa) {
  if (p.id === EU_ID) falhar(403, 'sem_permissao', 'Você não altera o próprio acesso. Peça a outro gestor.');
}
function invalido(campos: Record<string, string>): never {
  return falhar(400, 'dados_invalidos', 'Confira os campos marcados.', campos);
}
const PALAVRAS = ['Peixe', 'Mare', 'Rede', 'Barco', 'Remo', 'Vela', 'Porto', 'Praia'];
function senhaProvisoria(p: Pessoa) {
  const senha = `${escolher(PALAVRAS)}-${inteiro(1000, 9999)}-${escolher(PALAVRAS).toLowerCase()}`;
  const ate = new Date(Date.now() + 48 * 3600_000).toISOString();
  p.tem_conta = true;
  p.acesso = true;
  p.senha_provisoria_ate = ate;
  return { senha_provisoria: senha, valida_ate: ate };
}
function cargoParaPessoa(id: unknown, naFolhaPessoa: boolean) {
  const c = cargos.find((x) => x.id === String(id ?? '') && x.ativo);
  if (!c) invalido({ cargo_id: 'Escolha o cargo.' });
  if (c.folha !== naFolhaPessoa) invalido({ cargo_id: naFolhaPessoa ? 'Este cargo é fora da folha.' : 'Este cargo é da folha: inclua a pessoa na folha.' });
  if (c.sistema) falhar(403, 'sem_permissao', 'Você não pode dar este cargo.', { cargo_id: 'Você não pode dar este cargo.' });
  return c;
}
function trocarCargo(p: Pessoa, c: Cargo | null) {
  if ((c?.id ?? null) === (p.cargo_id ?? null)) return;
  registrar(EU_ID, 'pessoa', p.id, 'editar_cargo', { cargo: { de: cargoDe(p.cargo_id)?.nome ?? null, para: c?.nome ?? null } });
  p.cargo_id = c?.id ?? null;
}
const dataValida = (v: unknown) => {
  const t = String(v ?? '').trim();
  const br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = br ? `${br[3]}-${br[2]}-${br[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
  return iso && !Number.isNaN(new Date(`${iso}T00:00:00Z`).getTime()) ? iso : null;
};
const dinheiro = (v: unknown) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};
const maiusculas = (s: unknown) => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

/* ------------------------------------------------------------------ rotas */

/* ------------------------------------------------------------------ vínculos: responsável e agregados */

function trocarResponsavel(p: Pessoa, id: string | null) {
  if ((p.responsavel_id ?? null) === id) return;
  const novo = id ? pessoaDe(id) : null;
  if (id && (!novo || !novo.ativo)) invalido({ responsavel_id: 'Escolha o responsável.' });
  for (let atual = novo, i = 0; atual && i < 50; atual = pessoaDe(atual.responsavel_id), i++) {
    if (atual.id === p.id) invalido({ responsavel_id: 'Esta pessoa já responde a ela.' });
  }
  registrar(EU_ID, 'pessoa', p.id, 'editar_responsavel', { responsavel: { de: pessoaDe(p.responsavel_id)?.nome ?? null, para: novo?.nome ?? null } });
  p.responsavel_id = novo?.id ?? null;
}

// o que cada agregado já trouxe (a demonstração não cruza com o Express)
const CONTAGEM_AGREGADO: Record<string, { reservas: number; clientes: number }> = {
  'agr-1': { reservas: 1, clientes: 3 },
  'agr-2': { reservas: 1, clientes: 0 },
  'agr-3': { reservas: 0, clientes: 2 },
  'agr-4': { reservas: 0, clientes: 1 },
};
const URL_EXPRESS = `${typeof window !== 'undefined' ? window.location.origin : ''}/express`;

function dtoAgregado(a: AgregadoBase, comLink: boolean) {
  const { token, responsavel_id: _r, ...resto } = a;
  const contagem = CONTAGEM_AGREGADO[a.id] ?? { reservas: 0, clientes: 0 };
  return { ...resto, ...contagem, pode_excluir: !CONTAGEM_AGREGADO[a.id], ...(comLink ? { link: `${URL_EXPRESS}/a/${token}` } : {}) };
}
const ordenarAgregados = (l: AgregadoBase[]) => [...l].sort((x, y) => Number(y.ativo) - Number(x.ativo) || x.nome.localeCompare(y.nome, 'pt-BR'));

function prepararAgregado(corpo: Record<string, unknown> | null | undefined, atual: AgregadoBase | null) {
  const erros: Record<string, string> = {};
  const v: Partial<AgregadoBase> = {};
  const digitos = (x: unknown) => String(x ?? '').replace(/\D/g, '');
  if (!atual || corpo?.nome !== undefined) {
    v.nome = String(corpo?.nome ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (v.nome.length < 3 || !v.nome.includes(' ')) erros.nome = 'Informe o nome completo.';
  }
  if (!atual || corpo?.cpf !== undefined) {
    v.cpf = digitos(corpo?.cpf) || null;
    if (v.cpf && v.cpf.length !== 11) erros.cpf = 'CPF inválido.';
    else if (v.cpf && AGREGADOS.some((a) => a.cpf === v.cpf && a.id !== atual?.id)) erros.cpf = 'Este CPF já é agregado.';
  }
  if (!atual || corpo?.telefone !== undefined) {
    v.telefone = digitos(corpo?.telefone) || null;
    if (v.telefone && !/^[0-9]{10,11}$/.test(v.telefone)) erros.telefone = 'Telefone inválido.';
  }
  if (corpo?.ativo !== undefined) v.ativo = corpo.ativo === true;
  if (Object.keys(erros).length) invalido(erros);
  return v;
}

export const rotasEquipe = [
  /* agregados de quem está usando */
  rota('GET', '/agregados', () => ({
    agregados: ordenarAgregados(AGREGADOS.filter((a) => a.responsavel_id === EU_ID)).map((a) => dtoAgregado(a, true)),
  })),
  rota('POST', '/agregados', ({ corpo }) => {
    const v = prepararAgregado(corpo, null);
    const a: AgregadoBase = {
      id: novoId('agr'), responsavel_id: EU_ID, nome: v.nome!, cpf: v.cpf ?? null, telefone: v.telefone ?? null,
      ativo: true, criado_em: new Date().toISOString(), token: novoId('tok'),
    };
    AGREGADOS.push(a);
    registrar(EU_ID, 'agregado', a.id, 'criar', { nome: a.nome });
    return new RespostaDemo(201, { agregado: dtoAgregado(a, true) });
  }),
  rota('PATCH', '/agregados/:id', ({ params, corpo }) => {
    const a = AGREGADOS.find((x) => x.id === params.id && x.responsavel_id === EU_ID);
    if (!a) falhar(404, 'nao_encontrado', 'Agregado não encontrado.');
    Object.assign(a, prepararAgregado(corpo, a));
    return { agregado: dtoAgregado(a, true) };
  }),
  rota('DELETE', '/agregados/:id', ({ params }) => {
    const i = AGREGADOS.findIndex((x) => x.id === params.id && x.responsavel_id === EU_ID);
    if (i < 0) falhar(404, 'nao_encontrado', 'Agregado não encontrado.');
    if (CONTAGEM_AGREGADO[AGREGADOS[i].id]) falhar(409, 'em_uso', 'Este indicador já trouxe clientes: desative em vez de excluir.');
    registrar(EU_ID, 'agregado', AGREGADOS[i].id, 'excluir', { nome: AGREGADOS[i].nome });
    AGREGADOS.splice(i, 1);
    return { ok: true };
  }),
  rota('GET', '/equipe/:id/agregados', ({ params }) => ({
    agregados: ordenarAgregados(AGREGADOS.filter((a) => a.responsavel_id === obter(params.id).id)).map((a) => dtoAgregado(a, false)),
  })),

  /* equipe */
  rota('GET', '/equipe', ({ query }) => {
    const busca = query.get('busca');
    const filtro = query.get('acesso') || 'todos';
    const lista = pessoas
      .filter((p) =>
        filtro === 'todos' ||
        (filtro === 'com_acesso' ? p.tem_conta && p.acesso : filtro === 'desativado' ? p.tem_conta && !p.acesso : !p.tem_conta))
      .filter((p) => buscaCasa(busca, p.nome, p.cpf, p.email))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { pessoas: lista.map((p) => dtoPessoa(p)) };
  }),

  rota('GET', '/equipe/:id', ({ params }) => ({ pessoa: dtoPessoa(obter(params.id), true) })),

  rota('POST', '/equipe', ({ corpo }) => {
    const erros: Record<string, string> = {};
    const nome = maiusculas(corpo?.nome);
    const cpf = String(corpo?.cpf ?? '').replace(/\D/g, '');
    if (nome.length < 3 || !nome.includes(' ')) erros.nome = 'Informe o nome completo.';
    if (cpf.length !== 11) erros.cpf = 'CPF inválido.';
    else if (pessoas.some((p) => p.cpf === cpf)) erros.cpf = 'Já existe uma pessoa com este CPF.';
    const email = String(corpo?.email ?? '').trim().toLowerCase() || null;
    if (email && pessoas.some((p) => p.email?.toLowerCase() === email)) erros.email = 'Este e-mail já é usado por outra pessoa.';
    if (Object.keys(erros).length) invalido(erros);
    const p: Pessoa = {
      id: novoId('pes'),
      nome,
      cpf,
      telefone: corpo.telefone ?? null,
      email,
      rg: null, nascimento: null, estado_civil: null, cep: null, logradouro: null, numero: null, complemento: null,
      bairro: null, cidade: null, uf: null, chave_pix: null, observacoes: null,
      cargo_id: null,
      ativo: true,
      tem_conta: false,
      acesso: false,
      senha_provisoria_ate: null,
      criado_em: new Date().toISOString(),
      regioes: [],
      folha: null,
      base: null,
    };
    for (const k of CAMPOS_TEXTO) if (corpo[k] !== undefined) (p as unknown as Record<string, unknown>)[k] = corpo[k] || null;
    pessoas.push(p);
    registrar(EU_ID, 'pessoa', p.id, 'criar');
    return new RespostaDemo(201, { pessoa_id: p.id });
  }),

  rota('PATCH', '/equipe/:id', ({ params, corpo }) => {
    const p = obter(params.id);
    const atual = p as unknown as Record<string, unknown>;
    const v: Record<string, unknown> = {};
    if ('nome' in corpo) {
      v.nome = maiusculas(corpo.nome);
      if (String(v.nome).length < 3 || !String(v.nome).includes(' ')) invalido({ nome: 'Informe o nome completo.' });
    }
    for (const k of ['telefone', 'email', ...CAMPOS_TEXTO]) if (k in corpo) v[k] = corpo[k] === '' ? null : corpo[k];
    if (typeof v.email === 'string') v.email = v.email.toLowerCase();
    const mudou = Object.keys(v).filter((k) => (v[k] ?? '') !== (atual[k] ?? ''));
    if (mudou.length) {
      registrar(EU_ID, 'pessoa', p.id, 'editar', Object.fromEntries(mudou.map((k) => [k, SENSIVEIS.has(k) ? 'alterado' : { de: atual[k] ?? null, para: v[k] }])));
      for (const k of mudou) atual[k] = v[k];
      sincronizarBase(p);
    }
    return { pessoa: dtoPessoa(p, true) };
  }),

  /* acesso */
  rota('PUT', '/equipe/:id/acesso', ({ params, corpo }) => {
    const p = obter(params.id);
    naoProprio(p);
    if (!p.cpf && !p.email) falhar(403, 'sem_permissao', 'Cadastre o CPF ou o e-mail antes de dar acesso.');
    if (!p.cargo_id) falhar(400, 'dados_invalidos', 'Escolha o cargo antes de dar acesso.', { cargo_id: 'Escolha o cargo.' });
    const ids = [...new Set((Array.isArray(corpo?.regioes) ? corpo.regioes : []).map(String))] as string[];
    if (ids.some((id) => !regiao(id))) invalido({ regioes: 'Região inválida.' });
    const nomes = (l: string[]) => l.map((id) => regiao(id)?.nome ?? id).sort();
    const antes = nomes(p.regioes);
    const depois = nomes(ids);
    p.regioes = ids;
    if (antes.join('|') !== depois.join('|')) registrar(EU_ID, 'pessoa', p.id, 'editar_acesso', { regioes: { de: antes, para: depois } });
    if (corpo?.responsavel_id !== undefined) trocarResponsavel(p, corpo.responsavel_id ? String(corpo.responsavel_id) : null);
    if (p.tem_conta) {
      sincronizarBase(p);
      return { pessoa: dtoPessoa(p, true) };
    }
    const senha = senhaProvisoria(p);
    registrar(EU_ID, 'pessoa', p.id, 'dar_acesso');
    sincronizarBase(p);
    return new RespostaDemo(201, { pessoa: dtoPessoa(p, true), ...senha });
  }),

  rota('POST', '/equipe/:id/senha-provisoria', ({ params }) => {
    const p = obter(params.id);
    naoProprio(p);
    if (!p.tem_conta) falhar(409, 'sem_acesso', 'Esta pessoa ainda não tem acesso.');
    const senha = senhaProvisoria(p);
    registrar(EU_ID, 'pessoa', p.id, 'gerar_senha_provisoria');
    sincronizarBase(p);
    return { pessoa: dtoPessoa(p, true), ...senha };
  }),

  rota('POST', '/equipe/:id/acesso/desativar', ({ params }) => {
    const p = obter(params.id);
    naoProprio(p);
    if (!p.tem_conta) falhar(409, 'sem_acesso', 'Esta pessoa ainda não tem acesso.');
    if (p.acesso) {
      p.acesso = false;
      registrar(EU_ID, 'pessoa', p.id, 'desativar_acesso');
      sincronizarBase(p);
    }
    return { pessoa: dtoPessoa(p, true) };
  }),

  rota('POST', '/equipe/:id/acesso/reativar', ({ params }) => {
    const p = obter(params.id);
    naoProprio(p);
    if (!p.tem_conta) falhar(409, 'sem_acesso', 'Esta pessoa ainda não tem acesso.');
    if (!p.acesso) {
      p.acesso = true;
      registrar(EU_ID, 'pessoa', p.id, 'reativar_acesso');
      sincronizarBase(p);
    }
    return { pessoa: dtoPessoa(p, true) };
  }),

  /* cargo fora da folha */
  rota('PUT', '/equipe/:id/cargo', ({ params, corpo }) => {
    const p = obter(params.id);
    naoProprio(p);
    if (naFolha(p)) falhar(409, 'na_folha', 'Na folha, o cargo muda pela promoção.');
    const c = corpo?.cargo_id ? cargoParaPessoa(corpo.cargo_id, false) : null;
    trocarCargo(p, c);
    sincronizarBase(p);
    return { pessoa: dtoPessoa(p, true) };
  }),

  /* folha */
  rota('PUT', '/equipe/:id/folha', ({ params, corpo }) => {
    const p = obter(params.id);
    const erros: Record<string, string> = {};
    let cargo: Cargo | null = null;
    try {
      cargo = cargoParaPessoa(corpo?.cargo_id, true);
    } catch (e) {
      if (e instanceof RespostaDemo) Object.assign(erros, (e.corpo as { erro: { campos?: Record<string, string> } }).erro.campos ?? {});
      else throw e;
    }
    const lotacao = corpo.lotacao_id ? (regiao(corpo.lotacao_id) ? String(corpo.lotacao_id) : undefined) : null;
    const regime = corpo.regime_id ? (regimeDe(corpo.regime_id) ? String(corpo.regime_id) : undefined) : null;
    const admissao = dataValida(corpo.admissao);
    const desligamento = corpo.desligamento ? dataValida(corpo.desligamento) : null;
    const salario = dinheiro(corpo.salario);
    const bonificacao = dinheiro(corpo.bonificacao);
    const gratificacao = dinheiro(corpo.gratificacao);
    if (lotacao === undefined) erros.lotacao_id = 'Região inválida.';
    if (regime === undefined) erros.regime_id = 'Regime inválido.';
    if (!admissao) erros.admissao = 'Data inválida.';
    if (corpo.desligamento && !desligamento) erros.desligamento = 'Data inválida.';
    else if (desligamento && admissao && desligamento < admissao) erros.desligamento = 'Antes da admissão.';
    if (salario === null) erros.salario = 'Valor inválido.';
    if (bonificacao === null) erros.bonificacao = 'Valor inválido.';
    if (gratificacao === null) erros.gratificacao = 'Valor inválido.';
    if (Object.keys(erros).length) invalido(erros);
    const v = {
      lotacao_id: lotacao ?? null,
      regime_id: regime ?? null,
      admissao: admissao!,
      desligamento: corpo.desligamento === undefined ? (p.folha?.desligamento ?? null) : desligamento,
      salario: salario!,
      bonificacao: bonificacao!,
      gratificacao: gratificacao!,
    };
    trocarCargo(p, cargo);
    if (!p.folha) {
      p.folha = {
        ...v,
        historico: [{ id: novoId('fh'), vigencia: v.admissao, motivo: 'admissao', cargo_id: cargo!.id, salario: v.salario, regime_id: v.regime_id, observacao: null, em: new Date().toISOString(), autor: EU_ID }],
      };
      registrar(EU_ID, 'pessoa', p.id, 'incluir_folha');
      sincronizarBase(p);
      return new RespostaDemo(201, { folha: dtoFolha(p) });
    }
    const f = p.folha as unknown as Record<string, unknown>;
    const mudou = (Object.keys(v) as Array<keyof typeof v>).filter((k) => (v[k] ?? null) !== (f[k] ?? null));
    if (mudou.length) {
      registrar(EU_ID, 'pessoa', p.id, 'editar_folha', Object.fromEntries(mudou.map((k) => [k, { de: f[k] ?? null, para: v[k] }])));
      for (const k of mudou) f[k] = v[k];
    }
    sincronizarBase(p);
    return { folha: dtoFolha(p) };
  }),

  rota('POST', '/equipe/:id/folha/promocao', ({ params, corpo }) => {
    const p = obter(params.id);
    const f = p.folha;
    if (!f) falhar(409, 'sem_folha', 'Esta pessoa não está na folha.');
    if (f.desligamento) falhar(409, 'desligado', 'Esta pessoa foi desligada.');
    const erros: Record<string, string> = {};
    let cargo: Cargo | null = null;
    try {
      cargo = cargoParaPessoa(corpo?.cargo_id, true);
    } catch (e) {
      if (e instanceof RespostaDemo) Object.assign(erros, (e.corpo as { erro: { campos?: Record<string, string> } }).erro.campos ?? {});
      else throw e;
    }
    const vigencia = dataValida(corpo.vigencia);
    const salario = corpo.salario === undefined || corpo.salario === '' ? null : dinheiro(corpo.salario);
    const regime = 'regime_id' in corpo ? (corpo.regime_id ? (regimeDe(corpo.regime_id) ? String(corpo.regime_id) : undefined) : null) : f.regime_id;
    if (!vigencia) erros.vigencia = 'Data inválida.';
    else if (vigencia < f.admissao) erros.vigencia = 'Antes da admissão.';
    else if (vigencia > hoje()) erros.vigencia = 'Registre na data em que passou a valer.';
    if (salario === null) erros.salario = 'Valor inválido.';
    if (regime === undefined) erros.regime_id = 'Regime inválido.';
    if (Object.keys(erros).length) invalido(erros);
    f.historico.push({
      id: novoId('fh'),
      vigencia: vigencia!,
      motivo: 'promocao',
      cargo_id: cargo!.id,
      salario: salario!,
      regime_id: regime ?? null,
      observacao: String(corpo.observacao ?? '').trim() || null,
      em: new Date().toISOString(),
      autor: EU_ID,
    });
    f.historico.sort((a, b) => b.vigencia.localeCompare(a.vigencia) || b.em.localeCompare(a.em));
    const vigente = f.historico[0];
    f.salario = vigente.salario;
    f.regime_id = vigente.regime_id;
    trocarCargo(p, cargoDe(vigente.cargo_id));
    registrar(EU_ID, 'pessoa', p.id, 'promocao', { vigencia, cargo: cargo!.nome });
    sincronizarBase(p);
    return new RespostaDemo(201, { folha: dtoFolha(p) });
  }),

  /* cargos */
  rota('GET', '/cargos', () => ({
    cargos: [...cargos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(dtoCargo),
  })),

  rota('POST', '/cargos', ({ corpo }) => {
    const erros: Record<string, string> = {};
    const nome = maiusculas(corpo?.nome);
    if (nome.length < 2 || nome.length > 80) erros.nome = 'Informe o nome do cargo.';
    else if (cargos.some((c) => c.nome.toUpperCase() === nome)) erros.nome = 'Já existe com este nome.';
    const origem = corpo?.origem || null;
    if (origem && !['organico_base', 'organico_prospectador', 'digital_closer'].includes(origem)) erros.origem = 'Origem inválida.';
    const permissoes: Permissao[] = Array.isArray(corpo?.permissoes)
      ? corpo.permissoes.map((x: { chave: string; escopo?: string }) => ({ chave: String(x.chave), escopo: normalizarEscopo(x.escopo) }))
      : [];
    if (permissoes.some((x) => x.chave === '*')) erros.permissoes = 'Só o cargo Gestor tem acesso total.';
    if (Object.keys(erros).length) invalido(erros);
    const c: Cargo = { id: novoId('cargo'), nome, origem, ativo: true, folha: corpo.folha !== false, sistema: false, permissoes };
    cargos.push(c);
    registrar(EU_ID, 'cargo', c.id, 'criar', { nome, origem, folha: c.folha, permissoes: permissoes.map((x) => `${x.chave}@${x.escopo}`) });
    return new RespostaDemo(201, { cargo: dtoCargo(c) });
  }),

  rota('PATCH', '/cargos/:id', ({ params, corpo }) => {
    const c = cargoDe(params.id);
    if (!c) falhar(404, 'nao_encontrado', 'Cargo não encontrado.');
    if (c.sistema) falhar(409, 'cargo_do_sistema', 'O cargo Gestor não se altera.');
    const diff: Record<string, unknown> = {};
    if ('nome' in corpo) {
      const nome = maiusculas(corpo.nome);
      if (nome.length < 2 || nome.length > 80) invalido({ nome: 'Informe o nome do cargo.' });
      if (cargos.some((x) => x.id !== c.id && x.nome.toUpperCase() === nome)) invalido({ nome: 'Já existe com este nome.' });
      if (nome !== c.nome) diff.nome = { de: c.nome, para: nome };
    }
    if ('ativo' in corpo && (corpo.ativo === true) !== c.ativo) diff.ativo = { de: c.ativo, para: corpo.ativo === true };
    if ('origem' in corpo && (corpo.origem || null) !== c.origem) diff.origem = { de: c.origem, para: corpo.origem || null };
    if ('folha' in corpo && (corpo.folha !== false) !== c.folha) {
      const ocupantes = pessoas.filter((p) => p.cargo_id === c.id && p.ativo).length;
      if (ocupantes) falhar(409, 'cargo_em_uso', `Cargo de ${ocupantes} pessoa(s): crie outro cargo.`);
      diff.folha = { de: c.folha, para: corpo.folha !== false };
    }
    let novas: Permissao[] | null = null;
    if (Array.isArray(corpo.permissoes)) {
      novas = corpo.permissoes.map((x: { chave: string; escopo?: string }) => ({ chave: String(x.chave), escopo: normalizarEscopo(x.escopo) }));
      if (novas!.some((x) => x.chave === '*')) invalido({ permissoes: 'Só o cargo Gestor tem acesso total.' });
      const chave = (x: Permissao) => `${x.chave}@${x.escopo}`;
      const antes = c.permissoes.map(chave);
      const depois = novas!.map(chave);
      const tirou = antes.filter((x) => !depois.includes(x));
      const pos = depois.filter((x) => !antes.includes(x));
      if (tirou.length || pos.length) diff.permissoes = { tirou, pos };
    }
    if (Object.keys(diff).length) {
      if (diff.nome) c.nome = (diff.nome as { para: string }).para;
      if (diff.ativo) c.ativo = corpo.ativo === true;
      if (diff.origem) c.origem = corpo.origem || null;
      if (diff.folha) c.folha = corpo.folha !== false;
      if (diff.permissoes && novas) c.permissoes = novas;
      registrar(EU_ID, 'cargo', c.id, 'editar', diff);
    }
    return { cargo: dtoCargo(c) };
  }),

  /* regimes */
  rota('GET', '/regimes', () => ({ regimes: [...REGIMES].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) })),

  rota('POST', '/regimes', ({ corpo }) => {
    const nome = maiusculas(corpo?.nome);
    if (nome.length < 2 || nome.length > 60) invalido({ nome: 'Informe o nome.' });
    if (REGIMES.some((r) => r.nome.toUpperCase() === nome)) invalido({ nome: 'Já existe com este nome.' });
    const r = { id: novoId('regime'), nome, ativo: true };
    REGIMES.push(r);
    registrar(EU_ID, 'regime', r.id, 'criar', { nome });
    return new RespostaDemo(201, { regime: r });
  }),

  rota('PATCH', '/regimes/:id', ({ params, corpo }) => {
    const r = regimeDe(params.id);
    if (!r) falhar(404, 'nao_encontrado', 'Regime não encontrado.');
    const v: Record<string, unknown> = {};
    if ('nome' in corpo) {
      v.nome = maiusculas(corpo.nome);
      if (String(v.nome).length < 2 || String(v.nome).length > 60) invalido({ nome: 'Informe o nome.' });
    }
    if ('ativo' in corpo) v.ativo = corpo.ativo === true;
    const atual = r as unknown as Record<string, unknown>;
    const mudou = Object.keys(v).filter((k) => v[k] !== atual[k]);
    if (mudou.length) {
      registrar(EU_ID, 'regime', r.id, 'editar', Object.fromEntries(mudou.map((k) => [k, { de: atual[k], para: v[k] }])));
      for (const k of mudou) atual[k] = v[k];
    }
    return { regime: r };
  }),

  /* auditoria geral: da mais nova para a mais antiga, 50 por página; "antes" = id do último item */
  rota('GET', '/auditoria', ({ query }) => {
    const entidade = query.get('entidade');
    const acao = query.get('acao');
    const autor = query.get('autor');
    const entidadeId = query.get('entidade_id');
    const de = query.get('de');
    const ate = query.get('ate');
    const antes = Number(query.get('antes') ?? '') || null;
    const lista = registros
      .filter((r) => !entidade || r.entidade === entidade)
      .filter((r) => !acao || r.acao === acao)
      .filter((r) => !autor || r.autor === autor)
      .filter((r) => !entidadeId || r.entidade_id === entidadeId)
      .filter((r) => !de || diaBelem(r.em) >= de)
      .filter((r) => !ate || diaBelem(r.em) <= ate)
      .filter((r) => !antes || Number(r.id) < antes)
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, 51);
    return {
      registros: lista.slice(0, 50).map((r) => ({
        id: r.id,
        entidade: r.entidade,
        entidade_id: r.entidade_id,
        acao: r.acao,
        dados: r.dados,
        em: r.em,
        autor: r.autor,
        autor_nome: pessoaDe(r.autor)?.nome ?? null,
        alvo_nome: alvoNome(r),
      })),
      mais: lista.length > 50,
    };
  }),
];

