/*
 * Dados de base da demonstração, compartilhados entre os módulos: regiões, localidades, equipe e clientes.
 * Os módulos (Defeso, Judicial, Recursos…) apontam para estes clientes pelo id.
 */
import { aleatorio, dataIso, diasAtras, escolher, inteiro } from './servidor';

export const ESCRITORIO = { id: 'esc-demo', nome: 'Grupo Kalleb Mendonça Advocacia', slug: 'gkm' };

export const REGIOES = [
  { id: 'reg-braganca', codigo: 'BRG', nome: 'Bragança', ativa: true },
  { id: 'reg-augusto', codigo: 'AUG', nome: 'Augusto Corrêa', ativa: true },
  { id: 'reg-viseu', codigo: 'VIS', nome: 'Viseu', ativa: true },
  { id: 'reg-capanema', codigo: 'CAP', nome: 'Capanema', ativa: true },
  { id: 'reg-salinas', codigo: 'SAL', nome: 'Salinópolis', ativa: true },
  { id: 'reg-curuca', codigo: 'CUR', nome: 'Curuçá', ativa: false },
];

export const LOCALIDADES = [
  { id: 'loc-1', nome: 'Vila do Treme', regiao_id: 'reg-braganca' },
  { id: 'loc-2', nome: 'Ajuruteua', regiao_id: 'reg-braganca' },
  { id: 'loc-3', nome: 'Bacuriteua', regiao_id: 'reg-braganca' },
  { id: 'loc-4', nome: 'Aturiaí', regiao_id: 'reg-augusto' },
  { id: 'loc-5', nome: 'Nova Olinda', regiao_id: 'reg-augusto' },
  { id: 'loc-6', nome: 'Fernandes Belo', regiao_id: 'reg-viseu' },
  { id: 'loc-7', nome: 'Limoeiro', regiao_id: 'reg-viseu' },
  { id: 'loc-8', nome: 'Tauari', regiao_id: 'reg-capanema' },
  { id: 'loc-9', nome: 'Cuiarana', regiao_id: 'reg-salinas' },
  { id: 'loc-10', nome: 'Atalaia', regiao_id: 'reg-salinas' },
];

export const REGIMES = [
  { id: 'regime-clt', nome: 'CLT', ativo: true },
  { id: 'regime-pj', nome: 'PJ', ativo: true },
  { id: 'regime-estagio', nome: 'Estágio', ativo: true },
];

/** cargos; permissões como a API manda (chave e escopo) */
export const CARGOS = [
  { id: 'cargo-gestor', nome: 'Gestor', origem: null, ativo: true, folha: false, sistema: true, pode_dar: false, permissoes: [{ chave: '*' }] },
  { id: 'cargo-advogado', nome: 'Advogado', origem: null, ativo: true, folha: true, permissoes: [{ chave: 'clientes:*:*' }, { chave: 'judicial:*:*' }, { chave: 'recursos:*:*' }] },
  { id: 'cargo-validador', nome: 'Validador', origem: null, ativo: true, folha: true, permissoes: [{ chave: 'clientes:validacao:*' }, { chave: 'clientes:cliente:ver' }] },
  { id: 'cargo-atendente', nome: 'Atendente', origem: 'organico_base', ativo: true, folha: true, permissoes: [{ chave: 'clientes:cliente:*', escopo: 'minhas-unidades' }, { chave: 'defeso:*:*', escopo: 'minhas-unidades' }] },
  { id: 'cargo-prospectador', nome: 'Prospectador', origem: 'organico_prospectador', ativo: true, folha: false, permissoes: [{ chave: 'clientes:cliente:criar', escopo: 'proprios' }] },
  { id: 'cargo-closer', nome: 'Closer', origem: 'digital_closer', ativo: true, folha: true, permissoes: [{ chave: 'closer:*:*', escopo: 'proprios' }] },
  { id: 'cargo-financeiro', nome: 'Financeiro', origem: null, ativo: true, folha: true, permissoes: [{ chave: 'financeiro:*:*' }, { chave: 'cobranca:*:*' }] },
];

export interface PessoaBase {
  id: string;
  nome: string;
  cargo_id: string;
  regioes: string[];
  email: string;
  cpf: string;
  telefone: string;
  admissao: string;
  salario: number;
  acesso: 'ativo' | 'sem_acesso' | 'aguardando_primeiro_acesso' | 'desativado';
}

function cpfValido(): string {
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
function telefone() {
  return `91${inteiro(98000, 99999)}${inteiro(1000, 9999)}`;
}

export const EU_ID = 'pes-gestor';

export const EQUIPE: PessoaBase[] = [
  { id: EU_ID, nome: 'Kalleb Mendonça', cargo_id: 'cargo-gestor', regioes: REGIOES.map((r) => r.id), email: 'gestor@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2019-02-01', salario: 0, acesso: 'ativo' },
  { id: 'pes-ana', nome: 'Ana Paula Validadora', cargo_id: 'cargo-validador', regioes: [], email: 'ana@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2023-03-13', salario: 2800, acesso: 'ativo' },
  { id: 'pes-rafael', nome: 'Rafael Monteiro', cargo_id: 'cargo-advogado', regioes: [], email: 'rafael@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2021-08-02', salario: 6500, acesso: 'ativo' },
  { id: 'pes-lucia', nome: 'Lúcia Ferreira', cargo_id: 'cargo-atendente', regioes: ['reg-braganca', 'reg-augusto'], email: 'lucia@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2022-01-10', salario: 2100, acesso: 'ativo' },
  { id: 'pes-marcos', nome: 'Marcos Vinícius Lima', cargo_id: 'cargo-atendente', regioes: ['reg-viseu', 'reg-capanema'], email: 'marcos@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2024-05-06', salario: 2100, acesso: 'aguardando_primeiro_acesso' },
  { id: 'pes-joao', nome: 'João Batista Prospectador', cargo_id: 'cargo-prospectador', regioes: ['reg-braganca'], email: '', cpf: cpfValido(), telefone: telefone(), admissao: '2023-11-20', salario: 0, acesso: 'ativo' },
  { id: 'pes-carla', nome: 'Carla Souza', cargo_id: 'cargo-prospectador', regioes: ['reg-salinas', 'reg-viseu'], email: '', cpf: cpfValido(), telefone: telefone(), admissao: '2024-02-15', salario: 0, acesso: 'sem_acesso' },
  { id: 'pes-bruno', nome: 'Bruno Closer', cargo_id: 'cargo-closer', regioes: [], email: 'bruno@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2024-07-01', salario: 1800, acesso: 'ativo' },
  { id: 'pes-patricia', nome: 'Patrícia Gomes', cargo_id: 'cargo-financeiro', regioes: [], email: 'patricia@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2022-09-12', salario: 3400, acesso: 'ativo' },
  { id: 'pes-helena', nome: 'Helena Duarte', cargo_id: 'cargo-atendente', regioes: ['reg-salinas'], email: 'helena@demonstracao.local', cpf: cpfValido(), telefone: telefone(), admissao: '2020-04-01', salario: 2100, acesso: 'desativado' },
];

/** base + responsável: a Carla responde ao João (ele vê o que é dela) */
export const RESPONSAVEIS: Record<string, string> = { 'pes-carla': 'pes-joao' };

/** agregados: indicadores sem acesso, cadastrados por quem indica; indicam pelo link fixo */
export interface AgregadoBase {
  id: string;
  responsavel_id: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  chave_pix: string | null;
  ativo: boolean;
  criado_em: string;
  token: string;
}
export const AGREGADOS: AgregadoBase[] = [
  { id: 'agr-1', responsavel_id: 'pes-joao', nome: 'RAIMUNDO NONATO SILVA', cpf: cpfValido(), telefone: telefone(), chave_pix: null, ativo: true, criado_em: '2026-09-02T13:00:00Z', token: 'demo-agregado-raimundo' },
  { id: 'agr-2', responsavel_id: 'pes-joao', nome: 'LUZIA FERREIRA COSTA', cpf: null, telefone: telefone(), chave_pix: null, ativo: true, criado_em: '2026-10-15T13:00:00Z', token: 'demo-agregado-luzia' },
  { id: 'agr-3', responsavel_id: 'pes-joao', nome: 'DOMINGOS PEREIRA', cpf: null, telefone: null, chave_pix: null, ativo: false, criado_em: '2026-06-20T13:00:00Z', token: 'demo-agregado-domingos' },
  { id: 'agr-4', responsavel_id: EU_ID, nome: 'TEREZA DOS SANTOS LIMA', cpf: cpfValido(), telefone: telefone(), chave_pix: null, ativo: true, criado_em: '2026-11-03T13:00:00Z', token: 'demo-agregado-tereza' },
];
export const agregado = (id: string | null | undefined) => AGREGADOS.find((a) => a.id === id) ?? null;

export function pessoa(id: string | null | undefined) {
  return EQUIPE.find((p) => p.id === id) ?? null;
}
export function regiao(id: string | null | undefined) {
  return REGIOES.find((r) => r.id === id) ?? null;
}

const PRIMEIROS = ['Maria', 'José', 'Antônio', 'Francisca', 'Raimundo', 'Ana', 'Francisco', 'Benedita', 'Manoel', 'Rosa', 'Sebastião', 'Joana', 'Pedro', 'Luzia', 'Raimunda', 'Domingos', 'Tereza', 'Paulo', 'Socorro', 'Valdir', 'Edilene', 'Jorge', 'Marinalva', 'Osvaldo'];
const MEIOS = ['das Graças', 'de Jesus', 'do Socorro', 'Nazaré', 'Pereira', 'da Conceição', 'Ribeiro', 'dos Santos', 'Costa', 'Barbosa', ''];
const ULTIMOS = ['Silva', 'Souza', 'Oliveira', 'Pinheiro', 'Lima', 'Ferreira', 'Rodrigues', 'Alves', 'Monteiro', 'Cardoso', 'Nascimento', 'Moraes', 'Gomes', 'Brito'];

export type OrigemBase = 'organico_base' | 'organico_prospectador' | 'digital_closer';

export interface ClienteBase {
  id: string;
  nome: string;
  cpf: string;
  telefone: string;
  nascimento: string;
  sexo: 'F' | 'M';
  regiao_id: string;
  localidade_id: string | null;
  indicado_por: string;
  origem: OrigemBase;
  criado_em: string;
  ativo: boolean;
}

function gerarClientes(qtd: number): ClienteBase[] {
  const lista: ClienteBase[] = [];
  const usados = new Set<string>();
  const indicadores = ['pes-lucia', 'pes-marcos', 'pes-joao', 'pes-carla', 'pes-bruno', 'pes-gestor'];
  while (lista.length < qtd) {
    const primeiro = escolher(PRIMEIROS);
    const nome = [primeiro, escolher(MEIOS), escolher(ULTIMOS)].filter(Boolean).join(' ').toUpperCase();
    if (usados.has(nome)) continue;
    usados.add(nome);
    const reg = escolher(REGIOES.filter((r) => r.ativa));
    const locs = LOCALIDADES.filter((l) => l.regiao_id === reg.id);
    const indicador = escolher(indicadores);
    const origem: OrigemBase = indicador === 'pes-bruno' ? 'digital_closer' : indicador === 'pes-joao' || indicador === 'pes-carla' ? 'organico_prospectador' : 'organico_base';
    const feminino = /a$|Rosa|Socorro|Luzia|Tereza|Edilene|Marinalva|Joana|Benedita/.test(primeiro);
    lista.push({
      id: `cli-${String(lista.length + 1).padStart(3, '0')}`,
      nome,
      cpf: cpfValido(),
      telefone: telefone(),
      nascimento: dataIso(inteiro(25 * 365, 68 * 365)),
      sexo: feminino ? 'F' : 'M',
      regiao_id: reg.id,
      localidade_id: locs.length && aleatorio() > 0.2 ? escolher(locs).id : null,
      indicado_por: indicador,
      origem,
      criado_em: diasAtras(inteiro(5, 900)),
      ativo: aleatorio() > 0.08,
    });
  }
  return lista;
}

/** 60 clientes; os módulos usam os primeiros para seus serviços */
export const CLIENTES: ClienteBase[] = gerarClientes(60);

export function cliente(id: string | null | undefined) {
  return CLIENTES.find((c) => c.id === id) ?? null;
}

/** resumo do cliente como as listas da API costumam mandar */
export function resumoCliente(c: ClienteBase) {
  return { id: c.id, nome: c.nome, cpf: c.cpf, telefone: c.telefone, regiao_id: c.regiao_id, regiao: regiao(c.regiao_id)?.nome ?? null };
}

/** pedaços de config do escritório que cada módulo acrescenta (vão em /eu → escritorio.config) */
export const CONFIG_ESCRITORIO: Record<string, unknown> = {
  temaId: 'gkm',
  sigla: 'GKM',
  rotulos: { unidade: 'Região', unidades: 'Regiões', defeso: 'Defeso' },
};
