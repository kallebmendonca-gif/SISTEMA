import { paraRestricao, type Restricao, type TipoRestricao } from './restricoes';
import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';

export type SituacaoCobranca = 'atrasada' | 'a_vencer' | 'devendo' | 'aguardando' | 'em_dia' | 'sem_cobranca';
export type SituacaoTitulo = 'aguardando' | 'a_vencer' | 'atrasada' | 'paga' | 'renegociada';
export type MeioContato = 'whatsapp' | 'ligacao' | 'email' | 'sms' | 'presencial' | 'tarefa';
export type CanalRegua = 'whatsapp' | 'email' | 'sms' | 'tarefa';
export type FormaRecebimento = 'dinheiro' | 'pix' | 'boleto' | 'cartao' | 'nao_informada';

export const ROTULO_SITUACAO_COBRANCA: Record<SituacaoCobranca, string> = {
  atrasada: 'Atrasados',
  a_vencer: 'A vencer',
  devendo: 'Devendo',
  aguardando: 'Aguardando',
  em_dia: 'Em dia',
  sem_cobranca: 'Sem cobrança',
};

export const ROTULO_MEIO: Record<MeioContato, string> = {
  whatsapp: 'WhatsApp',
  ligacao: 'Ligação',
  email: 'E-mail',
  sms: 'SMS',
  presencial: 'Presencial',
  tarefa: 'Tarefa',
};

export const ROTULO_CANAL: Record<CanalRegua, string> = {
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  sms: 'SMS',
  tarefa: 'Tarefa',
};

export const ROTULO_FORMA: Record<FormaRecebimento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  boleto: 'Boleto',
  cartao: 'Cartão',
  nao_informada: 'Forma não informada',
};

/** "3 dias antes", "No dia", "10 dias depois" */
export function rotuloDiasRegua(dias: number): string {
  if (dias === 0) return 'No dia';
  const n = Math.abs(dias);
  return `${n} ${n === 1 ? 'dia' : 'dias'} ${dias < 0 ? 'antes' : 'depois'}`;
}

/** link do WhatsApp com a mensagem pronta (telefone só com dígitos, DDD incluso) */
export function linkWhatsapp(telefone: string, mensagem: string): string {
  return `https://wa.me/55${telefone.replace(/\D/g, '')}?text=${encodeURIComponent(mensagem)}`;
}

export interface ClienteCobranca {
  id: string;
  nome: string;
  cpf: string;
  regiaoCodigo: number | null;
  localidadeNome: string;
  servicos: Array<{ id: string; titulo: string }>;
  parcelas: number;
  pagas: number;
  atrasadas: number;
  maiorAtraso: number;
  aVencer: number;
  semValor: boolean;
  deve: number;
  situacao: SituacaoCobranca;
  /** lançamentos que ainda não viraram título */
  aConfirmar: number;
  ultimoContato: string | null;
  promessaEm: string | null;
}

export interface ListaCobranca {
  clientes: ClienteCobranca[];
  total: number;
  pagina: number;
  porPagina: number;
  /** a_confirmar: clientes com lançamento por confirmar, à parte da situação */
  contagem: Partial<Record<SituacaoCobranca | 'a_confirmar', number>>;
  indicadores: { atrasados: number; aReceber: number; encargos: number; aVencer: number };
  modulos: Array<{ id: string; nome: string }>;
  /** os ciclos do Defeso com clientes, do mais novo para o mais antigo */
  ciclos: string[];
}

export interface FiltrosCobranca {
  modulo: string;
  ciclo: string;
  situacao: SituacaoCobranca | 'a_confirmar' | '';
  regiaoId: string;
  busca: string;
  pagina: number;
}

export type OrigemRecebimento = 'automatico' | 'manual';

export const ROTULO_ORIGEM_RECEBIMENTO: Record<OrigemRecebimento, string> = {
  automatico: 'Automático',
  manual: 'Manual',
};

export interface Recebimento {
  id: string;
  valor: number;
  pagoEm: string;
  forma: FormaRecebimento;
  /** a conta escolhida ao registrar; sem ela, vale a da forma */
  conta: string | null;
  /** pago, com o crédito na conta previsto para este dia */
  creditoEm: string | null;
  /** avisado pelo provedor de cobrança ou registrado por uma pessoa */
  origem: OrigemRecebimento | null;
  registradoPor: string | null;
}

export type TipoItemTitulo = 'taxa' | 'adicional' | 'encargos' | 'desconto';
export type ParteTitulo = 'encargos' | 'taxa' | 'adicional' | 'honorarios';

export const ROTULO_ITEM_TITULO: Record<TipoItemTitulo, string> = {
  taxa: 'Taxa',
  adicional: 'Adicional',
  encargos: 'Multa e juros',
  desconto: 'Desconto',
};

export const ROTULO_PARTE_TITULO: Record<ParteTitulo, string> = {
  encargos: 'Multa e juros',
  taxa: 'Taxas',
  adicional: 'Adicional',
  honorarios: 'Honorários',
};

export type TipoBoleto = 'UNDEFINED' | 'PIX' | 'BOLETO';
export const ROTULO_TIPO_BOLETO: Record<TipoBoleto, string> = { UNDEFINED: 'Pix, boleto ou cartão', BOLETO: 'Boleto', PIX: 'Pix' };

export type SituacaoBoleto = 'a_gerar' | 'em_aberto' | 'vencido' | 'pago' | 'cancelado';
export const ROTULO_SITUACAO_BOLETO: Record<SituacaoBoleto, string> = {
  a_gerar: 'A gerar',
  em_aberto: 'Em aberto',
  vencido: 'Vencidos',
  pago: 'Pagos',
  cancelado: 'Cancelados',
};

export interface Boleto {
  /** o boleto gerado; no "a gerar", o próprio título */
  id: string;
  tituloId: string;
  clienteId: string;
  clienteNome: string;
  descricao: string;
  valor: number;
  valorPago: number | null;
  /** no "a gerar", o sugerido */
  vencimento: string | null;
  pagoEm: string | null;
  link: string | null;
  pix: string | null;
  podeEditar: boolean;
}

export interface ListaBoletos {
  boletos: Boleto[];
  situacao: SituacaoBoleto;
  total: number;
  porPagina: number;
  resumo: Record<SituacaoBoleto, { quantos: number; valor: number }>;
  modulos: Array<{ id: string; nome: string }>;
  ligado: boolean;
  tipo: TipoBoleto | null;
  podeGerar: boolean;
}

export interface ItemTitulo {
  id: string;
  tipo: TipoItemTitulo;
  descricao: string;
  valor: number;
}

export interface TituloCobranca {
  id: string;
  modulo: string;
  moduloNome: string;
  /** o serviço ou processo de onde veio; nulo: avulso ou acordo */
  servicoId: string | null;
  doAcordo: boolean;
  /** a Cobrança muda o vencimento e exclui; as outras parcelas seguem o serviço de origem */
  livre: boolean;
  numero: number;
  descricao: string;
  valor: number | null;
  vencimento: string | null;
  /** parcela do Defeso: o dia em que o cliente recebeu o benefício e a data prevista do MTE */
  recebidoEm: string | null;
  previstoEm: string | null;
  situacao: SituacaoTitulo;
  diasAtraso: number;
  multa: number | null;
  juros: number | null;
  total: number | null;
  pago: number;
  saldo: number | null;
  /** além dos honorários (valor): taxas, adicionais, multa e juros trazidos, descontos */
  itens: ItemTitulo[];
  /** honorários − desconto + taxa + adicional + multa e juros trazidos */
  principal: number | null;
  /** quanto de cada parte ainda está em aberto */
  partes: Record<ParteTitulo, { devido: number; pago: number; saldo: number }> | null;
  acordoId: string | null;
  recebimentos: Recebimento[];
  /** o boleto em aberto */
  boleto: { id: string; valor: number; vencimento: string; link: string | null; pix: string | null } | null;
  /** quanto o boleto cobraria hoje (antes de vencer também) */
  aCobrar: number;
  /** quando se espera receber: o vencimento ou, sem ele, a data programada do benefício */
  vencimentoEsperado: string | null;
  vencimentoSugerido: string | null;
}

export interface AcordoCobranca {
  id: string;
  valor: number;
  parcelas: number;
  primeiroVencimento: string;
  devido: number;
  situacao: 'ativo' | 'cancelado';
  observacao: string;
  criadoEm: string;
  criadoPor: string | null;
  podeCancelar: boolean;
}

export interface ContatoCobranca {
  id: string;
  data: string;
  meio: MeioContato;
  resumo: string;
  promessaEm: string | null;
  promessaValor: number | null;
  autor: string | null;
}

export interface ServicoCobranca {
  id: string;
  titulo: string;
  /** o número do processo */
  numero: string | null;
  modulo: string;
  moduloNome: string;
  podeParcelas: boolean;
  podeExcluir: boolean;
}

/** o que pode virar serviço de antes do sistema em cada módulo (o Defeso pede o biênio) */
export interface OpcaoServicoAnterior {
  modulo: string;
  nome: string;
  opcoes: Array<{ id: string; rotulo: string }>;
}

export interface ParcelaPedida {
  valor: number | null;
  vencimento: string;
  pago_em?: string;
  forma?: string;
}

export type MotivoImportacao =
  | 'sem_cliente' | 'sem_ciclo' | 'sem_tipo' | 'ciclo_atual' | 'sem_boleto' | 'divergente' | 'repetido' | 'valor' | 'multa' | 'ja_existe';

export const ROTULO_MOTIVO_IMPORTACAO: Record<MotivoImportacao, string> = {
  sem_cliente: 'Sem cliente',
  sem_ciclo: 'Sem ciclo',
  sem_tipo: 'Sem classificação',
  ciclo_atual: 'Ciclo em andamento',
  sem_boleto: 'Sem boleto',
  divergente: 'Difere do boleto',
  repetido: 'Repetido',
  valor: 'Valor simbólico',
  multa: 'Multa e juros',
  ja_existe: 'Já existe',
};

/** o lançamento que espera a decisão de quem cobra */
export interface ImportacaoPendente {
  id: string;
  descricao: string;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
  motivo: MotivoImportacao | null;
  podeConfirmar: boolean;
}

/** boleto aberto no provedor de cobrança que não saiu do sistema */
export interface BoletoDeFora {
  id: string;
  valor: number;
  vencimento: string | null;
  descricao: string;
  link: string | null;
}

export interface FichaCobranca {
  cliente: { id: string; nome: string; cpf: string; telefone: string | null };
  /** quem paga pelo cliente (ex.: o responsável de um menor): é quem recebe a cobrança */
  pagador: { nome: string; cpf: string } | null;
  servicos: ServicoCobranca[];
  opcoesServico: OpcaoServicoAnterior[];
  importacoes: ImportacaoPendente[];
  titulos: TituloCobranca[];
  acordos: AcordoCobranca[];
  contatos: ContatoCobranca[];
  restricoes: Restricao[];
  /** nulo: ainda não se pode pedir */
  regraRestricao: { diasMinimos: number } | null;
  deve: number;
  /** onde o pagamento pode entrar */
  contas: Array<{ id: string; rotulo: string }>;
  contaPorForma: Record<string, string>;
  podeBaixar: boolean;
  podeContato: boolean;
  podeNegociar: boolean;
  podeBoleto: boolean;
  tipoBoleto: TipoBoleto | null;
}

export interface GrupoInadimplencia {
  /** valor em cada faixa de atraso */
  valores: number[];
  valor: number;
  titulos: number;
  clientes: number;
}

export interface Inadimplencia {
  faixas: Array<GrupoInadimplencia & { de: number; ate: number | null }>;
  total: GrupoInadimplencia;
  modulos: Array<GrupoInadimplencia & { id: string; rotulo: string }>;
  regioes: Array<GrupoInadimplencia & { id: string; rotulo: string }>;
}

export interface Lembrete {
  tituloId: string;
  clienteId: string;
  clienteNome: string;
  telefone: string | null;
  moduloNome: string;
  descricao: string;
  vencimento: string;
  saldo: number;
  diasAtraso: number;
  etapa: string;
  dias: number;
  canal: CanalRegua;
  data: string;
  mensagem: string;
}

export interface EtapaReguaEditavel {
  chave: string;
  id?: string;
  dias: string;
  canal: CanalRegua;
  modelo: string;
  /** o nome do modelo aprovado na Meta: o envio automático pelo WhatsApp usa ele */
  modeloWhatsapp: string;
  ativo: boolean;
}

export interface RegraCobrancaEditavel {
  prazoHoras: string;
  multa: string;
  jurosMes: string;
  /** módulos com multa e juros próprios */
  porModulo: Record<string, { multa: string; jurosMes: string }>;
  regua: EtapaReguaEditavel[];
  modulos: Array<{ id: string; nome: string }>;
  /** em que ordem o pagamento abate as partes do título */
  ordemAbatimento: ParteTitulo[];
  /** limites das faixas de atraso da inadimplência, em dias: "30, 60, 90" */
  faixasAtraso: string;
  /** o que se exige antes de pedir negativação ou protesto */
  restricao: { diasMinimos: string; exigeContato: boolean };
}

const numero = (v: string) => Number(v.replace(',', '.'));
const texto = (v: number) => String(v).replace('.', ',');

const paraFicha = (r: Record<string, any>): FichaCobranca => ({
  cliente: r.cliente,
  pagador: r.pagador ?? null,
  servicos: (r.servicos ?? []).map((s: Record<string, any>) => ({
    id: s.id,
    titulo: s.titulo,
    numero: s.numero ?? null,
    modulo: s.modulo,
    moduloNome: s.modulo_nome,
    podeParcelas: Boolean(s.pode_parcelas),
    podeExcluir: Boolean(s.pode_excluir),
  })),
  opcoesServico: r.opcoes_servico ?? [],
  importacoes: (r.importacoes ?? []).map((i: Record<string, any>) => ({
    id: i.id,
    descricao: i.descricao,
    valor: i.valor,
    vencimento: i.vencimento,
    pagoEm: i.pago_em ?? null,
    motivo: i.motivo ?? null,
    podeConfirmar: Boolean(i.pode_confirmar),
  })),
  titulos: (r.titulos ?? []).map((t: Record<string, any>) => ({
    id: t.id,
    modulo: t.modulo,
    moduloNome: t.modulo_nome,
    servicoId: t.servico_id ?? null,
    doAcordo: Boolean(t.do_acordo),
    livre: Boolean(t.livre),
    numero: t.numero,
    recebidoEm: t.recebido_em ?? null,
    previstoEm: t.previsto_em ?? null,
    descricao: t.descricao,
    valor: t.valor,
    vencimento: t.vencimento,
    situacao: t.situacao,
    diasAtraso: t.dias_atraso ?? 0,
    multa: t.multa,
    juros: t.juros,
    total: t.total,
    pago: t.pago ?? 0,
    saldo: t.saldo,
    itens: t.itens ?? [],
    principal: t.principal ?? null,
    partes: t.partes ?? null,
    acordoId: t.acordo_id ?? null,
    recebimentos: (t.recebimentos ?? []).map((g: Record<string, any>) => ({
      id: g.id,
      valor: g.valor,
      pagoEm: g.pago_em,
      forma: g.forma,
      conta: g.conta ?? null,
      creditoEm: g.credito_em ?? null,
      origem: g.origem ?? null,
      registradoPor: g.registrado_por ?? null,
    })),
    boleto: t.boleto ?? t.asaas ?? null,
    aCobrar: t.a_cobrar ?? 0,
    vencimentoEsperado: t.vencimento_esperado ?? null,
    vencimentoSugerido: t.vencimento_sugerido ?? null,
  })),
  acordos: (r.acordos ?? []).map((a: Record<string, any>) => ({
    id: a.id,
    valor: a.valor,
    parcelas: a.parcelas,
    primeiroVencimento: a.primeiro_vencimento,
    devido: a.devido,
    situacao: a.situacao,
    observacao: a.observacao ?? '',
    criadoEm: a.criado_em,
    criadoPor: a.criado_por ?? null,
    podeCancelar: Boolean(a.pode_cancelar),
  })),
  contatos: (r.contatos ?? []).map((k: Record<string, any>) => ({
    id: k.id,
    data: k.data,
    meio: k.meio,
    resumo: k.resumo,
    promessaEm: k.promessa_em ?? null,
    promessaValor: k.promessa_valor ?? null,
    autor: k.autor ?? null,
  })),
  restricoes: (r.restricoes ?? []).map(paraRestricao),
  regraRestricao: r.regra_restricao ? { diasMinimos: r.regra_restricao.dias_minimos } : null,
  deve: r.deve ?? 0,
  contas: r.contas ?? [],
  contaPorForma: r.conta_por_forma ?? {},
  podeBaixar: Boolean(r.pode_baixar),
  podeContato: Boolean(r.pode_contato),
  podeNegociar: Boolean(r.pode_negociar),
  podeBoleto: Boolean(r.pode_boleto ?? r.pode_asaas),
  tipoBoleto: r.tipo_boleto ?? null,
});

export const servicoCobrancaApi = {
  async listar(f: FiltrosCobranca): Promise<ListaCobranca> {
    const q = new URLSearchParams({ pagina: String(f.pagina) });
    if (f.modulo) q.set('modulo', f.modulo);
    if (f.modulo === 'defeso' && f.ciclo) q.set('ciclo', f.ciclo);
    if (f.situacao) q.set('situacao', f.situacao);
    if (f.regiaoId) q.set('regiao_id', f.regiaoId);
    if (f.busca.trim()) q.set('busca', f.busca.trim());
    const r = await requisitarApi<Record<string, any>>(`/cobranca/clientes?${q}`);
    return {
      clientes: (r.clientes ?? []).map((c: Record<string, any>) => ({
        id: c.id,
        nome: c.nome,
        cpf: c.cpf,
        regiaoCodigo: c.regiao_codigo ?? null,
        localidadeNome: c.localidade_nome ?? '',
        servicos: c.servicos ?? [],
        parcelas: c.parcelas,
        pagas: c.pagas,
        atrasadas: c.atrasadas,
        maiorAtraso: c.maior_atraso,
        aVencer: c.a_vencer,
        semValor: Boolean(c.sem_valor),
        aConfirmar: c.a_confirmar ?? 0,
        deve: Number(c.deve) || 0,
        situacao: c.situacao,
        ultimoContato: c.ultimo_contato ?? null,
        promessaEm: c.promessa_em ?? null,
      })),
      total: r.total ?? 0,
      pagina: r.pagina ?? 1,
      porPagina: r.por_pagina ?? 50,
      contagem: r.contagem ?? {},
      indicadores: {
        atrasados: r.indicadores?.atrasados ?? 0,
        aReceber: r.indicadores?.a_receber ?? 0,
        encargos: r.indicadores?.encargos ?? 0,
        aVencer: r.indicadores?.a_vencer ?? 0,
      },
      modulos: r.modulos ?? [],
      ciclos: r.ciclos ?? [],
    };
  },

  async obterFicha(clienteId: string): Promise<FichaCobranca> {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}`));
  },

  /** sem nome e CPF: o cliente volta a pagar por si */
  async salvarPagador(clienteId: string, pagador: { nome: string; cpf: string } | null): Promise<FichaCobranca> {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}/pagador`, { metodo: 'PUT', corpo: pagador ?? {} }));
  },

  obterInadimplencia() {
    return requisitarApi<Inadimplencia>('/cobranca/inadimplencia');
  },

  async criarTitulo(clienteId: string, dados: { descricao: string; valor: number; vencimento: string }) {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}/titulos`, { metodo: 'POST', corpo: dados }));
  },

  async registrarServico(
    clienteId: string,
    dados: { modulo: string; bienio?: string; classificacao?: string; servico?: string; parcelas: ParcelaPedida[] },
  ) {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}/servicos`, { metodo: 'POST', corpo: dados }));
  },

  async incluirParcelas(clienteId: string, servicoId: string, parcelas: ParcelaPedida[]) {
    return paraFicha(
      await requisitarApi(`/cobranca/clientes/${clienteId}/servicos/${servicoId}/parcelas`, { metodo: 'POST', corpo: { parcelas } }),
    );
  },

  async excluirServico(clienteId: string, servicoId: string) {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}/servicos/${servicoId}`, { metodo: 'DELETE' }));
  },

  async excluirTitulo(tituloId: string) {
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}`, { metodo: 'DELETE' }));
  },

  async salvarTitulo(tituloId: string, dados: { recebidoEm?: string | null; vencimento?: string; valor: number | null }) {
    const corpo: Record<string, unknown> = { valor: dados.valor };
    if ('vencimento' in dados) corpo.vencimento = dados.vencimento;
    if ('recebidoEm' in dados) corpo.recebido_em = dados.recebidoEm || null;
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}`, { metodo: 'PATCH', corpo }));
  },

  /** conta: só quando há contas para escolher; acimaDoSaldo: quem registra confirmou que o valor passa do que falta */
  async registrarRecebimento(tituloId: string, dados: { valor: number | null; pagoEm: string; forma: string; conta?: string; acimaDoSaldo?: boolean }) {
    return paraFicha(
      await requisitarApi(`/cobranca/titulos/${tituloId}/recebimentos`, {
        metodo: 'POST',
        corpo: {
          valor: dados.valor,
          pago_em: dados.pagoEm,
          forma: dados.forma,
          ...(dados.conta === undefined ? {} : { conta: dados.conta }),
          ...(dados.acimaDoSaldo ? { acima_do_saldo: true } : {}),
        },
      }),
    );
  },

  /** outrasCobrancas: os boletos de fora que a pessoa viu e disse que são de outra cobrança */
  // os caminhos com /asaas valem na API publicada e na nova (que também atende em /boleto e /boletos)
  async gerarBoleto(tituloId: string, dados: { vencimento: string; tipo: TipoBoleto; outrasCobrancas?: string[] }) {
    const corpo = { vencimento: dados.vencimento, tipo: dados.tipo, outras_cobrancas: dados.outrasCobrancas ?? [] };
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}/asaas`, { metodo: 'POST', corpo }));
  },

  /** o boleto que já existe no provedor passa a ser o do título */
  async vincularBoleto(tituloId: string, boletoId: string) {
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}/asaas/ligar`, { metodo: 'POST', corpo: { boleto_id: boletoId, asaas_id: boletoId } }));
  },

  async decidirImportacoes(clienteId: string, acao: 'confirmar' | 'descartar', ids: string[]) {
    return paraFicha(await requisitarApi(`/cobranca/clientes/${clienteId}/importacoes`, { metodo: 'POST', corpo: { acao, ids } }));
  },

  async alterarVencimentoBoleto(id: string, vencimento: string) {
    return paraFicha(await requisitarApi(`/cobranca/asaas/${id}`, { metodo: 'PATCH', corpo: { vencimento } }));
  },

  async listarBoletos(f: { situacao: SituacaoBoleto; modulo: string; regiaoId: string; busca: string; pagina: number }): Promise<ListaBoletos> {
    const q = new URLSearchParams({ situacao: f.situacao, pagina: String(f.pagina) });
    if (f.modulo) q.set('modulo', f.modulo);
    if (f.regiaoId) q.set('regiao_id', f.regiaoId);
    if (f.busca.trim()) q.set('busca', f.busca.trim());
    const r = await requisitarApi<Record<string, any>>(`/cobranca/boletos?${q}`);
    return {
      boletos: (r.boletos ?? []).map((b: Record<string, any>) => ({
        id: b.id,
        tituloId: b.titulo_id,
        clienteId: b.cliente_id,
        clienteNome: b.cliente_nome,
        descricao: b.descricao,
        valor: b.valor,
        valorPago: b.valor_pago ?? null,
        vencimento: b.vencimento ?? null,
        pagoEm: b.pago_em ?? null,
        link: b.link ?? null,
        pix: b.pix ?? null,
        podeEditar: Boolean(b.pode_editar),
      })),
      situacao: r.situacao,
      total: r.total,
      porPagina: r.por_pagina,
      resumo: r.resumo,
      modulos: r.modulos ?? [],
      ligado: Boolean(r.ligado),
      tipo: r.tipo ?? null,
      podeGerar: Boolean(r.pode_gerar),
    };
  },

  /** o último dia em que o link de cada boleto em aberto foi visto; nulo: não se sabe */
  async boletosVistos(): Promise<Record<string, string> | null> {
    try {
      return (await requisitarApi<{ vistos: Record<string, string> | null }>('/cobranca/boletos/vistos')).vistos;
    } catch {
      // a lista vale sem isso
      return null;
    }
  },

  conferirBoletos() {
    return requisitarApi<{ recebidas: number; alteradas: number; apagadas: number }>('/cobranca/boletos/conferir', { metodo: 'POST' });
  },

  async cancelarBoleto(id: string) {
    return paraFicha(await requisitarApi(`/cobranca/asaas/${id}`, { metodo: 'DELETE' }));
  },

  async incluirItem(tituloId: string, dados: { tipo: TipoItemTitulo; descricao: string; valor: number | null }) {
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}/itens`, { metodo: 'POST', corpo: dados }));
  },

  async excluirItem(tituloId: string, itemId: string) {
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}/itens/${itemId}`, { metodo: 'DELETE' }));
  },

  async pedirRestricao(tituloId: string, dados: { tipo: TipoRestricao; motivo: string }) {
    return paraFicha(await requisitarApi(`/cobranca/titulos/${tituloId}/restricoes`, { metodo: 'POST', corpo: dados }));
  },

  async excluirRecebimento(id: string) {
    return paraFicha(await requisitarApi(`/cobranca/recebimentos/${id}`, { metodo: 'DELETE' }));
  },

  async registrarContato(
    clienteId: string,
    dados: { data: string; meio: MeioContato; resumo: string; promessaEm: string | null; promessaValor: number | null },
  ) {
    return paraFicha(
      await requisitarApi(`/cobranca/clientes/${clienteId}/contatos`, {
        metodo: 'POST',
        corpo: { data: dados.data, meio: dados.meio, resumo: dados.resumo, promessa_em: dados.promessaEm, promessa_valor: dados.promessaValor },
      }),
    );
  },

  async criarAcordo(
    clienteId: string,
    dados: { titulos: string[]; valor: number | null; parcelas: number; primeiroVencimento: string; observacao: string },
  ) {
    return paraFicha(
      await requisitarApi(`/cobranca/clientes/${clienteId}/acordos`, {
        metodo: 'POST',
        corpo: { titulos: dados.titulos, valor: dados.valor, parcelas: dados.parcelas, primeiro_vencimento: dados.primeiroVencimento, observacao: dados.observacao },
      }),
    );
  },

  async cancelarAcordo(id: string) {
    return paraFicha(await requisitarApi(`/cobranca/acordos/${id}/cancelar`, { metodo: 'POST' }));
  },

  async listarLembretes(): Promise<Lembrete[]> {
    const r = await requisitarApi<{ itens: Record<string, any>[] }>('/cobranca/lembretes');
    return r.itens.map((l) => ({
      tituloId: l.titulo_id,
      clienteId: l.cliente_id,
      clienteNome: l.cliente_nome,
      telefone: l.telefone ?? null,
      moduloNome: l.modulo_nome,
      descricao: l.descricao,
      vencimento: l.vencimento,
      saldo: l.saldo,
      diasAtraso: l.dias_atraso ?? 0,
      etapa: l.etapa,
      dias: l.dias,
      canal: l.canal,
      data: l.data,
      mensagem: l.mensagem,
    }));
  },

  async marcarLembrete(l: Lembrete) {
    await requisitarApi('/cobranca/lembretes', {
      metodo: 'POST',
      corpo: { titulo_id: l.tituloId, etapa: l.etapa, mensagem: l.mensagem },
    });
  },

  async obterRegra(): Promise<RegraCobrancaEditavel> {
    const r = await requisitarApi<Record<string, any>>('/cobranca/configuracao');
    return {
      prazoHoras: String(r.prazo_horas),
      multa: texto(r.multa),
      jurosMes: texto(r.juros_mes),
      porModulo: Object.fromEntries(
        Object.entries((r.por_modulo ?? {}) as Record<string, { multa: number; juros_mes: number }>).map(([m, x]) => [
          m,
          { multa: texto(x.multa), jurosMes: texto(x.juros_mes) },
        ]),
      ),
      regua: (r.regua ?? []).map((e: Record<string, any>) => ({
        chave: e.id,
        id: e.id,
        dias: String(e.dias),
        canal: e.canal,
        modelo: e.modelo,
        modeloWhatsapp: e.modeloWhatsapp ?? '',
        ativo: e.ativo !== false,
      })),
      modulos: r.modulos ?? [],
      ordemAbatimento: r.ordem_abatimento ?? ['encargos', 'taxa', 'adicional', 'honorarios'],
      faixasAtraso: (r.faixas_atraso ?? []).join(', '),
      restricao: { diasMinimos: String(r.restricao?.dias_minimos ?? 30), exigeContato: r.restricao?.exige_contato ?? true },
    };
  },

  async salvarRegra(r: RegraCobrancaEditavel): Promise<void> {
    await requisitarApi('/cobranca/configuracao', {
      metodo: 'PUT',
      corpo: {
        prazo_horas: numero(r.prazoHoras),
        multa: numero(r.multa),
        juros_mes: numero(r.jurosMes),
        por_modulo: Object.fromEntries(
          Object.entries(r.porModulo).map(([m, x]) => [m, { multa: numero(x.multa), juros_mes: numero(x.jurosMes) }]),
        ),
        regua: r.regua.map((e) => ({
          id: e.id,
          dias: Number(e.dias),
          canal: e.canal,
          modelo: e.modelo,
          modeloWhatsapp: e.modeloWhatsapp || undefined,
          ativo: e.ativo,
        })),
        ordem_abatimento: r.ordemAbatimento,
        faixas_atraso: r.faixasAtraso.split(/[^\d]+/).filter(Boolean).map(Number),
        restricao: { dias_minimos: r.restricao.diasMinimos === '' ? null : Number(r.restricao.diasMinimos), exige_contato: r.restricao.exigeContato },
      },
    });
  },
};
