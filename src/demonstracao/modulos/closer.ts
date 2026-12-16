// Canal Closer no demo: produtos, motivos, metas, vendas e pós-venda (segue a API real, snake_case).
import { CLIENTES, CONFIG_ESCRITORIO, EQUIPE, EU_ID } from '../base';
import { buscaCasa, falhar, rota } from '../servidor';

/* ------------------------------------------------------------------------------------------------
 * utilitários locais (determinísticos por chave, sem gastar a sequência compartilhada)
 * ---------------------------------------------------------------------------------------------- */

/** número estável em [0, 1) a partir de um texto */
function sorte(chave: string) {
  let h = 2166136261;
  for (let i = 0; i < chave.length; i++) {
    h ^= chave.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/* ------------------------------------------------------------------------------------------------
 * Canal Closer: produtos (config do escritório) e vendas
 * ---------------------------------------------------------------------------------------------- */

type SetorProduto = 'defeso' | 'previdenciario' | 'judicial' | 'recursos';
interface Produto {
  id: string;
  nome: string;
  valor: number;
  setor: SetorProduto;
  ativo: boolean;
}

const PRODUTOS_INICIAIS: Produto[] = [
  { id: 'ri_agua_salgada', nome: 'Registro Inicial Água Salgada', valor: 4052.5, setor: 'defeso', ativo: true },
  { id: 'ri_agua_doce', nome: 'Registro Inicial Água Doce', valor: 3242, setor: 'defeso', ativo: true },
  { id: 'reativacao_carteira', nome: 'Reativação de Carteira', valor: 1000, setor: 'judicial', ativo: true },
  { id: 'dnr_agua_doce', nome: 'Defeso Não Recebido Água Doce', valor: 3242, setor: 'judicial', ativo: true },
  { id: 'dnr_agua_salgada', nome: 'Defeso Não Recebido Água Salgada', valor: 4052.5, setor: 'judicial', ativo: true },
  { id: 'auxilio_oleo', nome: 'Auxílio Óleo (Medida Provisória 908)', valor: 1621, setor: 'judicial', ativo: true },
  { id: 'auxilio_seca', nome: 'Auxílio Seca', valor: 1621, setor: 'judicial', ativo: true },
  { id: 'salario_maternidade', nome: 'Salário-Maternidade', valor: 3242, setor: 'previdenciario', ativo: true },
  { id: 'auxilio_doenca', nome: 'Auxílio-Doença', valor: 1458.9, setor: 'previdenciario', ativo: true },
  { id: 'auxilio_acidente', nome: 'Auxílio-Acidente', valor: 8000, setor: 'previdenciario', ativo: true },
  { id: 'aposentadoria_rural', nome: 'Aposentadoria Rural', valor: 10000, setor: 'previdenciario', ativo: true },
  { id: 'bpc_loas_adm', nome: 'Benefício de Prestação Continuada Administrativo', valor: 9000, setor: 'previdenciario', ativo: true },
  { id: 'bpc_loas_jud', nome: 'Benefício de Prestação Continuada Judicial', valor: 10000, setor: 'judicial', ativo: true },
  { id: 'bpc_negado', nome: 'Benefício de Prestação Continuada Negado', valor: 9000, setor: 'judicial', ativo: true },
  { id: 'recurso', nome: 'Recurso', valor: 500, setor: 'recursos', ativo: true },
];
interface MotivoDemo {
  id: string;
  rotulo: string;
  ativo: boolean;
}
const MOTIVO_DIVERSO: MotivoDemo = { id: 'diverso', rotulo: 'Motivo diverso', ativo: true };
const MOTIVOS_INICIAIS: MotivoDemo[] = [
  { id: 'litispendencia', rotulo: 'Litispendência', ativo: true },
  { id: 'ja_tem_advogado', rotulo: 'Já tem advogado', ativo: true },
  { id: 'renda', rotulo: 'Não tem direito pela renda', ativo: true },
  { id: 'documentos_medicos', rotulo: 'Não tem direito por falta de documentos médicos', ativo: true },
  { id: 'qualidade_segurado', rotulo: 'Não tem direito pela qualidade de segurado', ativo: true },
];
Object.assign(CONFIG_ESCRITORIO, {
  closer: {
    produtos: PRODUTOS_INICIAIS.map((p) => ({ ...p })),
    motivos_desqualificacao: MOTIVOS_INICIAIS.map((m) => ({ ...m })),
    marcos: [70, 80, 90, 100],
    prazo_pos_venda: 30,
  },
});

function motivosAtuais(): MotivoDemo[] {
  const c = CONFIG_ESCRITORIO.closer as { motivos_desqualificacao?: MotivoDemo[] } | undefined;
  return Array.isArray(c?.motivos_desqualificacao) ? c.motivos_desqualificacao : [];
}

function produtosAtuais(): Produto[] {
  const c = CONFIG_ESCRITORIO.closer as { produtos?: Produto[] } | undefined;
  return Array.isArray(c?.produtos) ? c.produtos : [];
}

const SETORES_PRODUTO: SetorProduto[] = ['defeso', 'previdenciario', 'judicial', 'recursos'];
const slugProduto = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

/* ---- vendas ---- */

interface ProdutoVendaDemo {
  produto: string;
  produto_nome: string;
  valor: number;
  setor: SetorProduto;
  servico_id: string | null;
  servico_setor: string | null;
  servico_situacao: string | null;
}

interface VendaDemo {
  id: string;
  entrada_id: string;
  closer_id: string;
  produtos: ProdutoVendaDemo[];
  valor: number;
  origem_lead: string;
  assinado_em: string; // 'YYYY-MM-DDTHH:MM' (horário local)
  via_ia: boolean;
  observacoes: string | null;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_cpf: string;
  regiao_id: string | null;
  situacao: 'pasta' | 'controladoria' | 'setor' | 'desqualificada';
  motivo: string | null;
  pendencia: string | null;
  pasta_fechada_em: string | null;
  pasta_fechada_por: string | null;
  motivo_desqualificacao: string | null;
  /** a pasta: documentos recebidos e a Senha Gov */
  documentos: number;
  senha_gov: boolean;
  gov_situacao: string;
  validado_em: string | null;
  validado_por: string | null;
  /** o setor devolveu a venda validada à Controladoria */
  devolvida_em?: string | null;
  devolvida_setor?: string | null;
  devolucao?: string | null;
  devolvida_por?: string | null;
}

function dataHoraLocal(diasAntes: number, hora: number, minuto: number) {
  const d = new Date();
  d.setDate(d.getDate() - diasAntes);
  d.setHours(hora, minuto, 0, 0);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const SETOR_SERVICO: Record<SetorProduto, string> = { defeso: 'Defeso', previdenciario: 'Previdenciário', judicial: 'Judicial', recursos: 'Recursos' };
const SITUACAO_SERVICO: Record<SetorProduto, string[]> = {
  defeso: ['Aguardando documentos', 'Requerimento protocolado', 'Benefício concedido'],
  previdenciario: ['Em análise no INSS', 'Exigência', 'Concedido'],
  judicial: ['Petição inicial', 'Aguardando audiência', 'Sentença'],
  recursos: ['Recurso protocolado', 'Aguardando julgamento', 'Provido'],
};
const OBSERVACOES = [
  'Cliente pediu contato pelo WhatsApp à tarde.',
  'Indicado pela vizinha, que já é cliente.',
  'Prefere atendimento no ponto de apoio.',
  null,
  null,
];
const ORIGENS = ['meta_ads', 'meta_ads', 'meta_ads', 'google_ads', 'indicacao', 'organico', 'site', 'outros'];

const clientesCloser = [
  ...CLIENTES.filter((c) => c.origem === 'digital_closer'),
  ...CLIENTES.filter((c) => c.origem !== 'digital_closer'),
];

export const vendas: VendaDemo[] = (() => {
  const lista: VendaDemo[] = [];
  const ativos = PRODUTOS_INICIAIS.filter((p) => p.ativo);
  const diaHoje = new Date().getDate();
  // ~12 no mês corrente (nos dias já passados), o resto nos dois anteriores
  const dias = [
    ...Array.from({ length: 12 }, (_, i) => Math.floor((i * Math.max(diaHoje - 1, 0)) / 12)),
    ...Array.from({ length: 10 }, (_, i) => diaHoje + 2 + i * 5),
  ];
  dias.forEach((diasAtrasVenda, i) => {
    const dias = diasAtrasVenda;
    const c = clientesCloser[i % clientesCloser.length];
    // um em cada quatro é combo (como no histórico: Registro Inicial + Defeso Não Recebido, por exemplo)
    const prods = [ativos[(i * 7) % ativos.length], ...(i % 4 === 2 ? [ativos[(i * 7 + 3) % ativos.length]] : [])]
      .filter((p, k, a) => a.findIndex((x) => x.id === p.id) === k);
    const recente = dias <= 3;
    const r = sorte(`venda-${i}`);
    const situacao: VendaDemo['situacao'] = recente || r < 0.2 ? 'pasta' : r < 0.32 ? 'controladoria' : r < 0.8 ? 'setor' : 'desqualificada';
    const closerId = i % 6 === 5 ? EU_ID : 'pes-bruno';
    const produtos: ProdutoVendaDemo[] = prods.map((prod, k) => {
      const sitServ = SITUACAO_SERVICO[prod.setor];
      return {
        produto: prod.id,
        produto_nome: prod.nome,
        valor: prod.valor,
        setor: prod.setor,
        servico_id: situacao === 'setor' ? `srv-closer-${i + 1}-${k + 1}` : null,
        servico_setor: situacao === 'setor' ? SETOR_SERVICO[prod.setor] : null,
        servico_situacao: situacao === 'setor' ? sitServ[Math.min(Math.floor(dias / 15), sitServ.length - 1)] : null,
      };
    });
    lista.push({
      id: `venda-${String(i + 1).padStart(3, '0')}`,
      entrada_id: `ent-closer-${String(i + 1).padStart(3, '0')}`,
      closer_id: closerId,
      produtos,
      valor: produtos.reduce((t, p) => t + p.valor, 0),
      origem_lead: ORIGENS[i % ORIGENS.length],
      assinado_em: dataHoraLocal(dias, 8 + (i % 10), (i * 13) % 60),
      via_ia: i % 4 === 1,
      observacoes: OBSERVACOES[i % OBSERVACOES.length],
      cliente_id: c.id,
      cliente_nome: c.nome,
      cliente_cpf: c.cpf,
      regiao_id: c.regiao_id,
      situacao,
      motivo: situacao === 'desqualificada' ? MOTIVOS_INICIAIS[i % MOTIVOS_INICIAIS.length].rotulo : null,
      pendencia: situacao === 'pasta' && i % 3 === 2 ? 'Falta o comprovante de residência atualizado.' : null,
      pasta_fechada_em: situacao === 'controladoria' || situacao === 'setor' ? diasAntesIso(Math.max(dias - 1, 0)) : null,
      pasta_fechada_por: situacao === 'controladoria' || situacao === 'setor' ? 'Carlos Fechador' : null,
      documentos: situacao === 'pasta' && i % 3 === 1 ? 0 : 3 + (i % 4),
      senha_gov: true,
      gov_situacao: situacao === 'pasta' && i % 4 === 3 ? 'senha_incorreta' : 'aprovado',
      motivo_desqualificacao: situacao === 'desqualificada' ? MOTIVOS_INICIAIS[i % MOTIVOS_INICIAIS.length].id : null,
      validado_em: situacao === 'setor' || situacao === 'desqualificada' ? diasAntesIso(Math.max(dias - 1, 0)) : null,
      validado_por: situacao === 'setor' ? 'Ana Paula Controladoria' : situacao === 'desqualificada' ? 'Carlos Fechador' : null,
    });
  });
  // uma validada que o Judicial devolveu
  const devolvida = lista.find((v) => v.situacao === 'controladoria' && v.produtos.some((p) => p.setor === 'judicial'))
    ?? lista.find((v) => v.situacao === 'controladoria');
  if (devolvida) Object.assign(devolvida, { devolvida_em: diasAntesIso(1), devolvida_setor: 'judicial', devolucao: 'Carteira antiga ilegível.', devolvida_por: 'Dra. Marina Judicial' });
  return lista.sort((a, b) => b.assinado_em.localeCompare(a.assinado_em));
})();

function diasAntesIso(dias: number) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(15, 20, 0, 0);
  return d.toISOString();
}

// metas do demo: o mês corrente já vem com metas para o Bruno e para o gestor
const METAS_DEMO = new Map<string, Array<{ closer_id: string; produto: string; quantidade: number }>>();
export function metasDemo(mes: string) {
  if (!METAS_DEMO.has(mes)) {
    const hoje = new Date();
    const corrente = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const ativos = PRODUTOS_INICIAIS.filter((p) => p.ativo).slice(0, 6);
    METAS_DEMO.set(
      mes,
      mes === corrente
        ? ativos.flatMap((p, i) => [
            { closer_id: 'pes-bruno', produto: p.id, quantidade: 2 + (i % 3) },
            ...(i % 2 === 0 ? [{ closer_id: EU_ID, produto: p.id, quantidade: 1 + (i % 2) }] : []),
          ])
        : [],
    );
  }
  return METAS_DEMO.get(mes)!;
}
function semanasDemo(mes: string) {
  const [a, m] = mes.split('-').map(Number);
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const semanas: Array<{ numero: number; inicio: string; fim: string; dias: number }> = [];
  let ini = 1;
  for (let d = 1; d <= dias; d++) {
    if (new Date(Date.UTC(a, m - 1, d)).getUTCDay() === 0 || d === dias) {
      semanas.push({ numero: semanas.length + 1, inicio: `${mes}-${String(ini).padStart(2, '0')}`, fim: `${mes}-${String(d).padStart(2, '0')}`, dias: d - ini + 1 });
      ini = d + 1;
    }
  }
  return { dias, semanas };
}

function nomePessoa(id: string | null) {
  return EQUIPE.find((p) => p.id === id)?.nome ?? null;
}

function linhaVenda(v: VendaDemo) {
  return { ...v, closer_nome: nomePessoa(v.closer_id) };
}

function vendaDemo(id: string) {
  const v = vendas.find((x) => x.id === id);
  if (!v) falhar(404, 'nao_encontrado', 'Venda não encontrada.');
  return v;
}
function vendaNaEtapa(id: string, etapa: 'pasta' | 'controladoria') {
  const v = vendaDemo(id);
  if (v.situacao !== etapa) falhar(409, 'fora_da_etapa', etapa === 'pasta' ? 'A pasta desta venda não está aberta.' : 'Esta venda não está na Controladoria.');
  return v;
}
function prazoDemo() {
  return Number((CONFIG_ESCRITORIO.closer as { prazo_pos_venda?: number }).prazo_pos_venda) || 30;
}

function pastaDemo(v: VendaDemo) {
  const completa = v.documentos > 0 && v.senha_gov && !['senha_incorreta', '2fa_ativo', 'conta_bronze'].includes(v.gov_situacao);
  return { documentos: v.documentos, senha_gov: v.senha_gov, gov_situacao: v.gov_situacao, completa };
}

function historicoVenda(v: VendaDemo) {
  const h: Array<{ id: string; acao: string; em: string; autor: string | null; dados: Record<string, unknown> | null }> = [];
  const registrada = new Date(v.assinado_em).toISOString();
  h.push({
    id: `${v.id}-h1`,
    acao: 'registrar_venda',
    em: registrada,
    autor: nomePessoa(v.closer_id),
    dados: { produtos: v.produtos.map((p) => ({ produto: p.produto_nome, valor: p.valor })), origem_lead: v.origem_lead },
  });
  if (v.pasta_fechada_em)
    h.push({ id: `${v.id}-h2`, acao: 'fechar_pasta', em: v.pasta_fechada_em, autor: v.pasta_fechada_por, dados: null });
  if (v.situacao === 'setor' || v.situacao === 'desqualificada')
    h.push({
      id: `${v.id}-h3`,
      acao: v.situacao === 'setor' ? 'validar_pasta' : 'desqualificar',
      em: v.validado_em ?? registrada,
      autor: v.validado_por,
      dados: v.motivo ? { motivo: v.motivo } : null,
    });
  return h.sort((a, b) => b.em.localeCompare(a.em));
}

export const rotasCloser = [
  rota('GET', '/closer/produtos', () => ({ produtos: produtosAtuais() })),

  rota('GET', '/closer/metas', ({ query }) => {
    const mes = String(query.get('mes') ?? '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    const { dias, semanas } = semanasDemo(mes);
    const n = Number(query.get('semana')) || 0;
    const semana = n ? semanas.find((x) => x.numero === n) : null;
    if (n && !semana) falhar(400, 'dados_invalidos', 'Semana inválida.');
    const inicio = semana?.inicio ?? `${mes}-01`;
    const fim = semana?.fim ?? `${mes}-${String(dias).padStart(2, '0')}`;
    const fator = semana ? semana.dias / dias : 1;
    const catalogo = produtosAtuais();
    const metas = metasDemo(mes);
    const feitos: Array<{ closer_id: string; produto: string; quantidade: number; valor: number }> = [];
    for (const v of vendas) {
      const dia = v.assinado_em.slice(0, 10);
      if (v.situacao === 'desqualificada' || dia < inicio || dia > fim) continue;
      for (const p of v.produtos) {
        const f = feitos.find((x) => x.closer_id === v.closer_id && x.produto === p.produto);
        if (f) {
          f.quantidade += 1;
          f.valor += p.valor;
        } else feitos.push({ closer_id: v.closer_id, produto: p.produto, quantidade: 1, valor: p.valor });
      }
    }
    const ids = [...new Set(['pes-bruno', ...metas.map((m) => m.closer_id), ...feitos.map((f) => f.closer_id)])];
    const uma = (x: number) => Math.round(x * 10) / 10;
    const closers = ids
      .map((id) => {
        const produtos = [...new Set([...metas, ...feitos].filter((x) => x.closer_id === id).map((x) => x.produto))].map((pid) => {
          const meta = metas.find((x) => x.closer_id === id && x.produto === pid)?.quantidade ?? 0;
          const f = feitos.find((x) => x.closer_id === id && x.produto === pid);
          const valor = catalogo.find((c) => c.id === pid)?.valor ?? 0;
          return { produto: pid, meta: uma(meta * fator), realizado: f?.quantidade ?? 0, valor_meta: meta * fator * valor, valor_realizado: f?.valor ?? 0 };
        });
        const soma = (k: 'meta' | 'realizado' | 'valor_meta' | 'valor_realizado') => produtos.reduce((a, x) => a + x[k], 0);
        const meta = uma(soma('meta'));
        return {
          id,
          nome: nomePessoa(id) ?? '—',
          meta,
          realizado: soma('realizado'),
          percentual: meta > 0 ? Math.round((soma('realizado') / meta) * 100) : null,
          valor_meta: soma('valor_meta'),
          valor_realizado: soma('valor_realizado'),
          produtos,
        };
      })
      .sort((a, b) => (b.percentual ?? -1) - (a.percentual ?? -1) || b.realizado - a.realizado);
    const marcos = ((CONFIG_ESCRITORIO.closer as { marcos?: number[] }).marcos ?? [70, 80, 90, 100]);
    return {
      mes,
      semana: semana ? semana.numero : null,
      semanas: semanas.map(({ numero, inicio: i, fim: f }) => ({ numero, inicio: i, fim: f })),
      marcos,
      produtos: catalogo,
      closers,
      metas,
      pode_editar: true,
    };
  }),

  rota('PUT', '/closer/metas', ({ corpo }) => {
    const b = (corpo ?? {}) as { mes?: string; metas?: Array<{ closer_id: string; produto: string; quantidade: number }> };
    const mes = String(b.mes ?? '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    METAS_DEMO.set(mes, (b.metas ?? []).filter((m) => Number(m.quantidade) > 0).map((m) => ({ ...m, quantidade: Number(m.quantidade) })));
    return { ok: true };
  }),

  rota('PUT', '/closer/marcos', ({ corpo }) => {
    const marcos = (((corpo ?? {}) as { marcos?: unknown[] }).marcos ?? []).map(Number);
    const valido = marcos.length >= 1 && marcos.length <= 6 && marcos.every((x, i) => Number.isInteger(x) && x >= 1 && x <= 300 && (i === 0 || x > marcos[i - 1]));
    if (!valido) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { marcos: 'De 1 a 6 marcos, em ordem crescente, de 1% a 300%.' });
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), marcos } });
    return { marcos };
  }),

  rota('GET', '/closer/motivos', () => ({
    motivos: motivosAtuais().map((m) => ({ ...m, em_uso: vendas.some((v) => v.motivo_desqualificacao === m.id) })),
  })),
  rota('PUT', '/closer/motivos', ({ corpo }) => {
    const antes = motivosAtuais();
    const entrada: Array<Partial<MotivoDemo>> = Array.isArray(corpo?.motivos) ? corpo.motivos.slice(0, 50) : [];
    const erros: Record<string, string> = {};
    const ids = new Set([MOTIVO_DIVERSO.id, ...antes.map((m) => m.id)]);
    const motivos: MotivoDemo[] = [];
    entrada.forEach((x, n) => {
      const rotulo = String(x?.rotulo ?? '').trim().replace(/\s+/g, ' ');
      if (rotulo.length < 2 || rotulo.length > 80) {
        erros[`motivos.${n}.rotulo`] = 'De 2 a 80 caracteres.';
        return;
      }
      if ([MOTIVO_DIVERSO, ...motivos].some((m) => m.rotulo.toLowerCase() === rotulo.toLowerCase())) {
        erros[`motivos.${n}.rotulo`] = 'Repetido.';
        return;
      }
      const velho = antes.find((m) => m.id === x?.id);
      let id = velho?.id ?? (slugProduto(rotulo) || 'motivo');
      if (!velho) {
        const base = id;
        let i = 2;
        while (ids.has(id)) id = `${base}_${i++}`;
        ids.add(id);
      }
      motivos.push({ id, rotulo, ativo: x?.ativo !== false });
    });
    for (const m of antes)
      if (vendas.some((v) => v.motivo_desqualificacao === m.id) && !motivos.some((y) => y.id === m.id))
        erros.motivos = `"${m.rotulo}" está em uso: desative em vez de remover.`;
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), motivos_desqualificacao: motivos } });
    return { ok: true };
  }),

  rota('PUT', '/closer/produtos', ({ corpo }) => {
    const antes = produtosAtuais();
    const entrada: Array<Partial<Produto>> = Array.isArray(corpo?.produtos) ? corpo.produtos.slice(0, 100) : [];
    const erros: Record<string, string> = {};
    const nomes = new Set<string>();
    const ids = new Set(antes.map((p) => p.id));
    const produtos: Produto[] = entrada.map((e, n) => {
      const nome = String(e?.nome ?? '').trim().replace(/\s+/g, ' ');
      const chave = nome.toLowerCase();
      if (nome.length < 2 || nome.length > 60) erros[`produtos.${n}.nome`] = 'De 2 a 60 caracteres.';
      else if (nomes.has(chave)) erros[`produtos.${n}.nome`] = 'Produto repetido.';
      nomes.add(chave);
      const valor = Math.round(Number(e?.valor) * 100) / 100;
      if (!(valor > 0 && valor <= 1_000_000)) erros[`produtos.${n}.valor`] = 'Informe o valor.';
      if (!SETORES_PRODUTO.includes(e?.setor as SetorProduto)) erros[`produtos.${n}.setor`] = 'Escolha o setor.';
      const anterior = antes.find((p) => p.id === e?.id);
      let id = anterior?.id ?? (slugProduto(nome) || 'produto');
      if (!anterior) {
        const base = id;
        let i = 2;
        while (ids.has(id)) id = `${base}_${i++}`;
        ids.add(id);
      }
      return { id, nome, valor, setor: e?.setor as SetorProduto, ativo: e?.ativo !== false };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), produtos } });
    return { ok: true };
  }),

  rota('GET', '/closer/vendas', ({ query }) => {
    const mes = query.get('mes') ?? '';
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) falhar(400, 'dados_invalidos', 'Informe o mês.');
    const closerId = query.get('closer_id') ?? '';
    const termo = (query.get('busca') ?? '').trim();
    const digitos = termo.replace(/\D/g, '');
    const soCpf = digitos.length >= 3 && digitos.length === termo.replace(/[\s.\-/]/g, '').length;
    const todas = vendas
      .filter((v) => v.assinado_em.slice(0, 7) === mes)
      .filter((v) => !closerId || v.closer_id === closerId)
      .filter((v) => (soCpf ? v.cliente_cpf.startsWith(digitos) : buscaCasa(termo, v.cliente_nome)));
    const contagem: Record<string, number> = {};
    for (const v of todas) contagem[v.situacao] = (contagem[v.situacao] ?? 0) + 1;
    const soma = (s: string) => Math.round(todas.filter((v) => v.situacao === s).reduce((a, v) => a + v.valor, 0) * 100) / 100;
    const situacao = query.get('situacao') ?? '';
    const filtradas = situacao ? todas.filter((v) => v.situacao === situacao) : todas;
    const porPagina = Math.min(Math.max(Number(query.get('por_pagina')) || 50, 1), 200);
    const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
    const closers = [...new Set(vendas.map((v) => v.closer_id))]
      .map((id) => ({ id, nome: nomePessoa(id) ?? '' }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return {
      vendas: filtradas.slice((pagina - 1) * porPagina, pagina * porPagina).map(linhaVenda),
      total: filtradas.length,
      pagina,
      por_pagina: porPagina,
      contagem,
      totais: { setor: soma('setor'), pos_venda: Math.round((soma('pasta') + soma('controladoria')) * 100) / 100 },
      closers,
    };
  }),

  rota('GET', '/closer/vendas/:id', ({ params }) => {
    const v = vendaDemo(params.id);
    const pasta = pastaDemo(v);
    const aberta = v.situacao === 'pasta';
    const naControladoria = v.situacao === 'controladoria';
    return {
      venda: linhaVenda(v),
      historico: historicoVenda(v),
      pasta,
      pode_fechar: aberta && pasta.completa,
      pode_anotar: aberta,
      pode_desqualificar: aberta && !v.devolvida_em,
      pode_validar: naControladoria,
      pode_reprovar: naControladoria,
    };
  }),

  // a fila da Controladoria: as devolvidas pelo setor primeiro
  rota('GET', '/closer/controladoria', () => ({
    vendas: vendas
      .filter((v) => v.situacao === 'controladoria')
      .sort((a, b) => Number(!a.devolvida_em) - Number(!b.devolvida_em) || (a.pasta_fechada_em ?? '').localeCompare(b.pasta_fechada_em ?? ''))
      .map(linhaVenda),
  })),

  // o quadro do pós-venda: pastas abertas, na Controladoria e as validadas no mês
  rota('GET', '/closer/pos-venda', () => {
    const mes = new Date().toISOString().slice(0, 7);
    return {
      vendas: vendas
        .filter((v) => v.situacao === 'pasta' || v.situacao === 'controladoria' || (v.situacao === 'setor' && (v.validado_em ?? '').slice(0, 7) === mes))
        .sort((a, b) => a.assinado_em.localeCompare(b.assinado_em))
        .map(linhaVenda),
      prazo_dias: prazoDemo(),
      pode_fechar: true,
      pode_validar: true,
    };
  }),
  rota('PUT', '/closer/pos-venda/prazo', ({ corpo }) => {
    const dias = Number(corpo?.prazo_dias);
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { prazo_dias: 'De 1 a 365 dias.' });
    Object.assign(CONFIG_ESCRITORIO, { closer: { ...((CONFIG_ESCRITORIO.closer as object) ?? {}), prazo_pos_venda: dias } });
    return { prazo_dias: dias };
  }),

  // o Fechador de pasta fecha a pasta (vai para a Controladoria) ou anota a pendência
  rota('POST', '/closer/vendas/:id/fechar-pasta', ({ params }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    if (!pastaDemo(v).completa) falhar(409, 'pasta_incompleta', 'A pasta ainda não tem os documentos e a Senha Gov.');
    Object.assign(v, { situacao: 'controladoria', pendencia: null, pasta_fechada_em: new Date().toISOString(), pasta_fechada_por: nomePessoa(EU_ID) });
    return { situacao: 'controladoria' };
  }),
  rota('PUT', '/closer/vendas/:id/pendencia', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    const texto = String(corpo?.pendencia ?? '').trim().replace(/\s+/g, ' ');
    if (texto.length > 500) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { pendencia: 'Até 500 caracteres.' });
    v.pendencia = texto || null;
    return { pendencia: v.pendencia };
  }),
  // a Controladoria valida (abre o serviço no setor de cada produto) ou reprova com o que falta
  rota('POST', '/closer/vendas/:id/validar', ({ params }) => {
    const v = vendaNaEtapa(params.id, 'controladoria');
    Object.assign(v, { devolvida_em: null, devolvida_setor: null, devolucao: null, devolvida_por: null });
    Object.assign(v, { situacao: 'setor', validado_em: new Date().toISOString(), validado_por: nomePessoa(EU_ID) });
    v.produtos.forEach((p, k) =>
      Object.assign(p, { servico_id: `srv-closer-${v.id}-${k + 1}`, servico_setor: SETOR_SERVICO[p.setor], servico_situacao: SITUACAO_SERVICO[p.setor][0] }));
    return { cliente_id: v.cliente_id, atualizado: false };
  }),
  rota('POST', '/closer/vendas/:id/reprovar', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'controladoria');
    const motivo = String(corpo?.motivo ?? '').trim().replace(/\s+/g, ' ');
    if (motivo.length < 3 || motivo.length > 500) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { motivo: 'Informe o que falta.' });
    Object.assign(v, { situacao: 'pasta', pendencia: motivo, pasta_fechada_em: null, pasta_fechada_por: null });
    return { situacao: 'pasta' };
  }),
  rota('POST', '/closer/vendas/:id/desqualificar', ({ params, corpo }) => {
    const v = vendaNaEtapa(params.id, 'pasta');
    const id = String(corpo?.motivo ?? '');
    const item = id === MOTIVO_DIVERSO.id ? MOTIVO_DIVERSO : motivosAtuais().find((m) => m.id === id && m.ativo);
    const detalhe = String(corpo?.detalhe ?? '').trim().replace(/\s+/g, ' ').slice(0, 500);
    if (!item) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { motivo: 'Escolha o motivo.' });
    if (item === MOTIVO_DIVERSO && detalhe.length < 3) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { detalhe: 'Informe o motivo.' });
    const motivo = item === MOTIVO_DIVERSO ? detalhe : detalhe ? `${item.rotulo}: ${detalhe}` : item.rotulo;
    Object.assign(v, { situacao: 'desqualificada', motivo, motivo_desqualificacao: item.id, validado_em: new Date().toISOString(), validado_por: nomePessoa(EU_ID) });
    return { situacao: 'desqualificada' };
  }),
];
