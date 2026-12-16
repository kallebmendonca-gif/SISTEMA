// Judicial, Recursos e acertos, e Regras: dados de demonstração sobre os clientes da base
import { CLIENTES, CONFIG_ESCRITORIO, EQUIPE, EU_ID, LOCALIDADES, cliente, regiao } from '../base';
import type { ClienteBase } from '../base';
import { RespostaDemo, buscaCasa, diasAtras, falhar, novoId, rota } from '../servidor';
import type { Rota } from '../servidor';
import type {
  AbaJudicial,
  ConfiguracaoJudicial,
  ItemListaJudicial,
  ItemPosicaoMensal,
  MeioContatoJudicial,
  NotificacaoJudicial,
  OrigemJudicial,
  PayloadAtualizarExito,
  PayloadAtualizarProcesso,
  PayloadNovaNotificacao,
  PayloadNovoContatoExito,
  PayloadNovoPrazo,
  PayloadNovoProcesso,
  PrazoJudicial,
  ProcessoJudicialDetalhe,
  SituacaoExito,
  TipoPrazoJudicial,
} from '../../modulos/gerais/judicial/tipos';
import {
  TIPOS_PRAZO,
  calcularSituacaoPrazo,
  caminhoOrigemJudicial,
  hojeIsoLocal,
  mascararCnj,
  ordenarListaJudicial,
} from '../../modulos/gerais/judicial/servicos/codigosJudicial';
import {
  ADVOGADOS_SEED,
  CLIENTES_BUSCA_JUDICIAL_SEED,
  criarConfiguracaoJudicialSeed,
  somarDias,
} from '../../modulos/gerais/judicial/servicos/dadosExemploJudicial';
import { rotuloCiclo } from '../../modulos/verticais/defeso/servicos/codigosDefeso';

/* ================================================================================================
 * Utilitários
 * ================================================================================================ */

const HOJE = hojeIsoLocal();
const dia = (delta: number) => somarDias(HOJE, delta);
const nomePessoa = (id: string) => EQUIPE.find((p) => p.id === id)?.nome ?? null;
const localidadeNome = (c: ClienteBase) => LOCALIDADES.find((l) => l.id === c.localidade_id)?.nome ?? null;
const soDigitos = (s: string) => s.replace(/\D/g, '');
const texto = (v: unknown) => String(v ?? '').trim();
const vazio = (v: unknown) => v === null || v === undefined || v === '';
function slug(t: string) {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/* ================================================================================================
 * JUDICIAL (o serviço HTTP lê os tipos do front direto, em camelCase)
 * ================================================================================================ */

const ADVOGADO_ID = 'pes-rafael';
const ADVOGADO_NOME = nomePessoa(ADVOGADO_ID) ?? 'Rafael Monteiro';

function advogado(id: string | null | undefined) {
  if (!id) return null;
  if (id === ADVOGADO_ID) return { id, nome: ADVOGADO_NOME };
  const p = EQUIPE.find((x) => x.id === id);
  if (p) return { id: p.id, nome: p.nome };
  return ADVOGADOS_SEED.find((a) => a.id === id) ?? null;
}

let configJudicial: ConfiguracaoJudicial = criarConfiguracaoJudicialSeed();
const fasePorId = (id: string) => configJudicial.fases.find((f) => f.id === id);
const tipoPorId = (id: string) => configJudicial.tiposAcao.find((t) => t.id === id);
const primeiraFase = () => [...configJudicial.fases].filter((f) => f.ativo).sort((a, b) => a.ordem - b.ordem)[0] ?? configJudicial.fases[0];

let seqJud = 500;
const idJud = (p: string) => `${p}-${++seqJud}`;

function numeroCnj(i: number, ano: number) {
  const seq = String(1000000 + i * 73519).slice(-7);
  return `${seq}-${String(10 + ((i * 37) % 89)).padStart(2, '0')}.${ano}.4.01.${String(3900 + (i % 9)).padStart(4, '0')}`;
}

const VARAS = ['1ª Vara Federal', '2ª Vara Federal Cível e Criminal', 'Juizado Especial Federal Adjunto', 'Vara Única'];
const COMARCAS = ['Subseção Judiciária de Castanhal', 'Subseção Judiciária de Bragança', 'Comarca de Capanema', 'Subseção Judiciária de Belém'];

type ExitoSpec = { situacao: SituacaoExito; previsto: number | null; recebido?: number; contatos?: number } | null;
interface SpecProcesso {
  fase: string;
  tipo: string;
  origem: OrigemJudicial;
  prazos?: Array<[TipoPrazoJudicial, number, boolean?, string?]>; // [tipo, dias a partir de hoje, cumprido, hora]
  notifs?: Array<NotificacaoJudicial['situacao']>;
  exito?: ExitoSpec;
  semNumero?: boolean;
  polo?: 'autor' | 'reu';
  sync?: boolean;
  faseHa: number;
}

const DESCR_PRAZO: Record<TipoPrazoJudicial, string[]> = {
  prazo: ['Manifestação sobre contestação', 'Réplica', 'Juntar documentos rurais', 'Contrarrazões ao recurso', 'Emenda à inicial'],
  audiencia: ['Audiência de instrução e julgamento', 'Audiência de conciliação'],
  pericia: ['Perícia médica', 'Perícia socioeconômica'],
  compromisso: ['Reunião com o cliente para preparar testemunhas', 'Levar rol de testemunhas ao cartório'],
};

const TITULOS_NOTIF: Array<[NotificacaoJudicial['tipo'], string, string]> = [
  ['intimacao', 'Intimação para manifestação', 'Fica a parte autora intimada para, no prazo de 15 dias, manifestar-se sobre a contestação apresentada pelo INSS.'],
  ['publicacao', 'Despacho publicado', 'Designo audiência de instrução e julgamento. Intimem-se as partes e testemunhas.'],
  ['movimentacao', 'Juntada de petição', 'Juntada de petição do INSS com proposta de acordo.'],
  ['intimacao', 'Intimação da perícia', 'Perícia médica designada; a parte deve comparecer com documentos e exames.'],
  ['publicacao', 'Sentença publicada', 'Julgo procedente o pedido para condenar o INSS a conceder o benefício desde a DER.'],
];

const SPECS: SpecProcesso[] = [
  // em andamento
  { fase: 'a_ajuizar', tipo: 'seguro_defeso_judicial', origem: 'defeso', semNumero: true, faseHa: 6, prazos: [['compromisso', 4]] },
  { fase: 'a_ajuizar', tipo: 'aposentadoria_idade_rural', origem: 'manual', semNumero: true, faseHa: 21 },
  { fase: 'distribuido', tipo: 'aposentadoria_idade_rural', origem: 'previdenciario', faseHa: 12, prazos: [['prazo', -3], ['prazo', -20, true]], notifs: ['nova'] },
  { fase: 'distribuido', tipo: 'salario_maternidade', origem: 'recurso', faseHa: 40, prazos: [['prazo', 0]], notifs: ['lida'], sync: true },
  { fase: 'aguardando_citacao', tipo: 'bpc_loas', origem: 'closer', faseHa: 33, prazos: [['prazo', 2]], notifs: ['nova', 'tratada'] },
  { fase: 'aguardando_citacao', tipo: 'auxilio_incapacidade', origem: 'previdenciario', faseHa: 58, notifs: ['tratada'] },
  { fase: 'em_instrucao', tipo: 'auxilio_incapacidade', origem: 'previdenciario', faseHa: 25, prazos: [['pericia', 6, false, '08:30'], ['prazo', -1]], notifs: ['nova', 'nova', 'lida'], sync: true },
  { fase: 'em_instrucao', tipo: 'bpc_loas', origem: 'manual', faseHa: 70, prazos: [['pericia', 19, false, '14:00']] },
  { fase: 'audiencia_agendada', tipo: 'aposentadoria_idade_rural', origem: 'defeso', faseHa: 18, prazos: [['audiencia', 0, false, '10:00'], ['compromisso', -2, true]], notifs: ['tratada', 'lida'], sync: true },
  { fase: 'audiencia_agendada', tipo: 'pensao_morte', origem: 'recurso', faseHa: 9, prazos: [['audiencia', 27, false, '09:30'], ['compromisso', 12]], notifs: ['lida'] },
  { fase: 'concluso_sentenca', tipo: 'seguro_defeso_judicial', origem: 'defeso', faseHa: 46, notifs: ['lida'] },
  { fase: 'sentenca_improcedente', tipo: 'revisao_beneficio', origem: 'manual', faseHa: 8, prazos: [['prazo', -6]], notifs: ['nova'] },
  { fase: 'em_recurso', tipo: 'aposentadoria_idade_rural', origem: 'previdenciario', faseHa: 120, prazos: [['prazo', 45]], polo: 'reu' },
  // êxito
  { fase: 'sentenca_procedente', tipo: 'salario_maternidade', origem: 'closer', faseHa: 5, exito: { situacao: 'a_contatar', previsto: 6800 }, notifs: ['nova'] },
  { fase: 'transito_julgado', tipo: 'aposentadoria_idade_rural', origem: 'previdenciario', faseHa: 30, exito: { situacao: 'contatado', previsto: 18400, contatos: 2 } },
  { fase: 'cumprimento_rpv', tipo: 'seguro_defeso_judicial', origem: 'defeso', faseHa: 60, exito: { situacao: 'recebido', previsto: 5200, recebido: 5200, contatos: 1 } },
  { fase: 'cumprimento_rpv', tipo: 'bpc_loas', origem: 'manual', faseHa: 22, exito: { situacao: 'contatado', previsto: null, contatos: 1 }, prazos: [['prazo', 10]] },
  // encerrados
  { fase: 'encerrado', tipo: 'auxilio_incapacidade', origem: 'manual', faseHa: 15, exito: null },
  { fase: 'encerrado', tipo: 'pensao_morte', origem: 'recurso', faseHa: 95, exito: { situacao: 'recebido', previsto: 9100, recebido: 8650, contatos: 2 } },
  { fase: 'encerrado', tipo: 'seguro_defeso_judicial', origem: 'defeso', faseHa: 210, exito: null },
];

function montarProcesso(spec: SpecProcesso, c: ClienteBase, i: number): ProcessoJudicialDetalhe {
  const fase = fasePorId(spec.fase)!;
  const tipo = tipoPorId(spec.tipo)!;
  const origemServicoId = spec.origem === 'manual' ? null : `srv-${spec.origem}-${c.id}`;
  const distribuidoHa = spec.faseHa + 30 + i * 9;
  const andamentos = [
    { id: idJud('and'), data: dia(-spec.faseHa), texto: `Fase alterada para "${fase.rotulo}".`, por: ADVOGADO_NOME },
    ...(spec.semNumero
      ? []
      : [
          { id: idJud('and'), data: dia(-distribuidoHa), texto: 'Petição inicial distribuída.', por: ADVOGADO_NOME },
          { id: idJud('and'), data: dia(-Math.round((spec.faseHa + distribuidoHa) / 2)), texto: 'Citação do INSS expedida.', por: 'Equipe Judicial' },
        ]),
    { id: idJud('and'), data: dia(-distribuidoHa - 10), texto: 'Processo cadastrado no setor Judicial.', por: 'Equipe Judicial' },
  ].sort((a, b) => b.data.localeCompare(a.data));
  const prazos: PrazoJudicial[] = (spec.prazos ?? [])
    .map(([t, d, cumprido, hora], k) => ({
      id: idJud('prz'),
      tipo: t,
      data: dia(d),
      hora: hora ?? null,
      descricao: DESCR_PRAZO[t][(i + k) % DESCR_PRAZO[t].length],
      cumprido: Boolean(cumprido),
      cumpridoEm: cumprido ? dia(d) : null,
    }))
    .sort((a, b) => a.data.localeCompare(b.data));
  const notificacoes: NotificacaoJudicial[] = (spec.notifs ?? []).map((sit, k) => {
    const [t, titulo, corpo] = TITULOS_NOTIF[(i + k) % TITULOS_NOTIF.length];
    return {
      id: idJud('not'),
      tipo: t,
      data: dia(-(k * 6 + (sit === 'nova' ? 1 : 8))),
      titulo,
      texto: corpo,
      link: k % 2 === 0 ? 'https://pje1g.trf1.jus.br/consultapublica' : null,
      situacao: sit,
      tratamentoResumo: sit === 'tratada' ? 'Prazo cadastrado e cliente avisado pelo WhatsApp.' : null,
    };
  });
  const meios: MeioContatoJudicial[] = ['whatsapp', 'ligacao', 'presencial', 'outro'];
  const exito = spec.exito
    ? {
        situacao: spec.exito.situacao,
        previsto: spec.exito.previsto,
        recebido: spec.exito.recebido ?? null,
        recebidoEm: spec.exito.recebido ? dia(-Math.max(1, spec.faseHa - 10)) : null,
        observacao: spec.exito.recebido ? 'Honorários contratuais destacados na RPV.' : '',
        contatos: Array.from({ length: spec.exito.contatos ?? 0 }, (_, k) => ({
          id: idJud('cnt'),
          data: dia(-(k * 5 + 2)),
          meio: meios[(i + k) % meios.length],
          resumo: k === 0 ? 'Cliente avisado do resultado; combinado o pagamento dos honorários.' : 'Primeiro contato; cliente pediu para retornar depois.',
          por: ADVOGADO_NOME,
        })),
      }
    : null;
  return {
    id: `proc-${String(i + 1).padStart(2, '0')}`,
    clienteId: c.id,
    clienteNome: c.nome,
    clienteCpf: c.cpf,
    regiaoId: c.regiao_id,
    regiaoNome: regiao(c.regiao_id)?.nome ?? '',
    localidadeNome: localidadeNome(c),
    origem: spec.origem,
    origemServicoId,
    origemCaminho: caminhoOrigemJudicial(spec.origem, origemServicoId),
    observacaoOrigem: spec.origem === 'manual' ? null : spec.origem === 'recurso' ? 'Recurso administrativo indeferido; cliente quer seguir na Justiça.' : 'Indeferido no INSS; documentos completos no acervo.',
    numero: spec.semNumero ? null : numeroCnj(i + 1, 2023 + (i % 3)),
    tipoAcaoId: tipo.id!,
    tipoAcaoRotulo: tipo.rotulo,
    polo: spec.polo ?? 'autor',
    parteContraria: spec.polo === 'reu' ? 'Ministério Público Federal' : 'INSS',
    vara: spec.semNumero ? '' : VARAS[i % VARAS.length],
    comarca: spec.semNumero ? '' : COMARCAS[i % COMARCAS.length],
    tribunal: spec.semNumero ? '' : 'TRF1',
    distribuidoEm: spec.semNumero ? null : dia(-distribuidoHa),
    // o filtro de advogado da tela usa a lista fixa do Judicial
    advogadoId: ADVOGADOS_SEED[i % ADVOGADOS_SEED.length].id,
    advogadoNome: ADVOGADOS_SEED[i % ADVOGADOS_SEED.length].nome,
    valorCausa: spec.semNumero ? null : 8000 + ((i * 4137) % 40000),
    faseId: fase.id!,
    faseRotulo: fase.rotulo,
    faseDesde: dia(-spec.faseHa),
    observacoes: i % 4 === 0 ? 'Cliente prefere contato pelo WhatsApp da filha.' : '',
    monitorarSync: Boolean(spec.sync),
    syncId: spec.sync ? `SYNC-PA-${80000 + i * 131}` : '',
    andamentos,
    prazos,
    notificacoes,
    exito,
    encerradoEm: fase.encerra ? dia(-spec.faseHa) : null,
    outrosProcessosCliente: [],
  };
}

// 20 processos: clientes 1 a 19 (o cliente 3 tem dois processos)
const processos: ProcessoJudicialDetalhe[] = SPECS.map((s, i) => montarProcesso(s, CLIENTES[i === 19 ? 2 : i], i));

interface Encaminhamento {
  id: string;
  clienteId: string;
  origem: OrigemJudicial;
  origemServicoId: string;
  observacaoOrigem: string | null;
  encaminhadoEm: string;
  tipoAcaoId: string;
}
const encaminhamentos: Encaminhamento[] = [
  { id: 'enc-01', clienteId: CLIENTES[20].id, origem: 'recurso', origemServicoId: 'rec-05', observacaoOrigem: 'Quebra de contrato; cliente quer ação judicial.', encaminhadoEm: dia(-11), tipoAcaoId: 'aposentadoria_idade_rural' },
  { id: 'enc-02', clienteId: CLIENTES[21].id, origem: 'defeso', origemServicoId: `srv-defeso-${CLIENTES[21].id}`, observacaoOrigem: 'RGP ativo mas parcelas bloqueadas por cruzamento CNIS.', encaminhadoEm: dia(-4), tipoAcaoId: 'seguro_defeso_judicial' },
  { id: 'enc-03', clienteId: CLIENTES[22].id, origem: 'closer', origemServicoId: `srv-closer-${CLIENTES[22].id}`, observacaoOrigem: null, encaminhadoEm: dia(-1), tipoAcaoId: 'bpc_loas' },
];

// posição mensal: alguns já enviados neste mês
const posicoesEnviadas = new Map<string, { meio: MeioContatoJudicial; enviadaEm: string }>();
const MES_ATUAL = HOJE.slice(0, 7);
posicoesEnviadas.set(`proc-03::${MES_ATUAL}`, { meio: 'whatsapp', enviadaEm: dia(-2) });
posicoesEnviadas.set(`proc-09::${MES_ATUAL}`, { meio: 'ligacao', enviadaEm: dia(-1) });
posicoesEnviadas.set(`proc-15::${MES_ATUAL}`, { meio: 'presencial', enviadaEm: HOJE });

function abaDo(p: ProcessoJudicialDetalhe): AbaJudicial {
  const f = fasePorId(p.faseId);
  if (f?.encerra || p.encerradoEm) return 'encerrado';
  if (f?.exito) return 'exito';
  return 'andamento';
}

function resumoPrazos(p: ProcessoJudicialDetalhe) {
  const pend = p.prazos.filter((x) => !x.cumprido).sort((a, b) => a.data.localeCompare(b.data));
  const prox = pend[0];
  return {
    atrasados: pend.filter((x) => calcularSituacaoPrazo(x, HOJE) === 'atrasado').length,
    proximoPrazo: prox ? { id: prox.id, tipo: prox.tipo, data: prox.data, hora: prox.hora, descricao: prox.descricao } : null,
  };
}

function itemDoProcesso(p: ProcessoJudicialDetalhe): ItemListaJudicial {
  const r = resumoPrazos(p);
  return {
    id: p.id,
    clienteId: p.clienteId,
    clienteNome: p.clienteNome,
    clienteCpf: p.clienteCpf,
    regiaoId: p.regiaoId,
    regiaoNome: p.regiaoNome,
    localidadeNome: p.localidadeNome,
    numero: p.numero,
    tipoAcaoId: p.tipoAcaoId,
    tipoAcaoRotulo: p.tipoAcaoRotulo,
    faseId: p.faseId,
    faseRotulo: p.faseRotulo,
    faseDesde: p.faseDesde,
    origem: p.origem,
    origemServicoId: p.origemServicoId,
    observacaoOrigem: p.observacaoOrigem,
    encaminhadoEm: null,
    advogadoId: p.advogadoId,
    advogadoNome: p.advogadoNome,
    proximoPrazo: r.proximoPrazo,
    atrasados: r.atrasados,
    notificacoesNovas: p.notificacoes.filter((n) => n.situacao === 'nova').length,
    situacaoExito: p.exito?.situacao ?? null,
    valorPrevisto: p.exito?.previsto ?? null,
    valorRecebido: p.exito?.recebido ?? null,
    encerradoEm: p.encerradoEm,
  };
}

function itemDoEncaminhamento(e: Encaminhamento): ItemListaJudicial {
  const c = cliente(e.clienteId)!;
  const f = primeiraFase();
  const t = tipoPorId(e.tipoAcaoId);
  return {
    id: e.id,
    encaminhamentoId: e.id,
    clienteId: c.id,
    clienteNome: c.nome,
    clienteCpf: c.cpf,
    regiaoId: c.regiao_id,
    regiaoNome: regiao(c.regiao_id)?.nome ?? '',
    localidadeNome: localidadeNome(c),
    numero: null,
    tipoAcaoId: e.tipoAcaoId,
    tipoAcaoRotulo: t?.rotulo ?? e.tipoAcaoId,
    faseId: f?.id ?? 'a_ajuizar',
    faseRotulo: f?.rotulo ?? 'A ajuizar',
    faseDesde: e.encaminhadoEm,
    origem: e.origem,
    origemServicoId: e.origemServicoId,
    observacaoOrigem: e.observacaoOrigem,
    encaminhadoEm: e.encaminhadoEm,
    advogadoId: null,
    advogadoNome: null,
    proximoPrazo: null,
    atrasados: 0,
    notificacoesNovas: 0,
    situacaoExito: null,
    valorPrevisto: null,
    valorRecebido: null,
    encerradoEm: null,
  };
}

function processoDetalhe(p: ProcessoJudicialDetalhe): ProcessoJudicialDetalhe {
  const irmaos = processos
    .filter((o) => o.clienteId === p.clienteId && o.id !== p.id)
    .map((o) => ({ id: o.id, numero: o.numero, tipoAcaoRotulo: o.tipoAcaoRotulo, faseRotulo: o.faseRotulo }));
  return structuredClone({ ...p, outrosProcessosCliente: irmaos });
}

function achar(id: string) {
  const p = processos.find((x) => x.id === id);
  if (!p) falhar(404, 'nao_encontrado', 'Processo não encontrado.');
  return p;
}

const exitoVazio = () => ({ situacao: 'a_contatar' as SituacaoExito, previsto: null, recebido: null, recebidoEm: null, observacao: '', contatos: [] });

function garantirTipo(tipoAcaoId: string | undefined, novoRotulo?: string) {
  const limpo = novoRotulo?.trim();
  if (limpo) {
    const ja = configJudicial.tiposAcao.find((t) => t.rotulo.toLocaleLowerCase('pt-BR') === limpo.toLocaleLowerCase('pt-BR'));
    if (ja?.id) return { id: ja.id, rotulo: ja.rotulo };
    const id = slug(limpo) || idJud('tipo');
    configJudicial.tiposAcao.push({ chave: idJud('t'), id, rotulo: limpo, ativo: true, emUso: true });
    return { id, rotulo: limpo };
  }
  const t = configJudicial.tiposAcao.find((x) => x.id === tipoAcaoId);
  if (!t?.id) falhar(422, 'validacao', 'Escolha o tipo de ação.', { tipoAcaoId: 'Escolha o tipo de ação.' });
  return { id: t.id, rotulo: t.rotulo };
}

function sincronizarEmUso() {
  const fases = new Set(processos.map((p) => p.faseId));
  const tipos = new Set([...processos.map((p) => p.tipoAcaoId), ...encaminhamentos.map((e) => e.tipoAcaoId)]);
  configJudicial.fases.forEach((f) => (f.emUso = Boolean(f.id && fases.has(f.id))));
  configJudicial.tiposAcao.forEach((t) => (t.emUso = Boolean(t.id && tipos.has(t.id))));
}

function novoPrazo(p: ProcessoJudicialDetalhe, x: PayloadNovoPrazo) {
  if (!x?.data || !texto(x.descricao)) falhar(422, 'validacao', 'Verifique os campos destacados.', { ...(x?.data ? {} : { data: 'Informe a data.' }), ...(texto(x?.descricao) ? {} : { descricao: 'Descreva o prazo.' }) });
  p.prazos.push({ id: idJud('prz'), tipo: x.tipo, data: x.data, hora: x.hora || null, descricao: texto(x.descricao), cumprido: false, cumpridoEm: null });
  p.prazos.sort((a, b) => a.data.localeCompare(b.data));
}

export const rotasJudicial: Rota[] = [
  rota('GET', '/judicial/processos', ({ query }) => {
    const aba = (['a_receber', 'andamento', 'exito', 'encerrado'].includes(query.get('aba') ?? '') ? query.get('aba') : 'andamento') as AbaJudicial;
    const porAba: Record<AbaJudicial, ItemListaJudicial[]> = { a_receber: encaminhamentos.map(itemDoEncaminhamento), andamento: [], exito: [], encerrado: [] };
    for (const p of processos) porAba[abaDo(p)].push(itemDoProcesso(p));
    const contagem = { a_receber: porAba.a_receber.length, andamento: porAba.andamento.length, exito: porAba.exito.length, encerrado: porAba.encerrado.length };
    const busca = query.get('busca');
    const fase = query.get('fase');
    const origem = query.get('origem');
    const reg = query.get('regiao');
    const adv = query.get('advogado');
    const prazo = query.get('prazo');
    let lista = porAba[aba].filter(
      (i) =>
        buscaCasa(busca, i.clienteNome, i.numero) ||
        (soDigitos(busca ?? '').length >= 3 && (i.clienteCpf.includes(soDigitos(busca!)) || soDigitos(i.numero ?? '').includes(soDigitos(busca!)))),
    );
    if (fase) lista = lista.filter((i) => i.faseId === fase);
    if (origem) lista = lista.filter((i) => i.origem === origem);
    if (reg) lista = lista.filter((i) => i.regiaoId === reg);
    if (adv) lista = lista.filter((i) => i.advogadoId === adv);
    if (prazo === 'atrasado') lista = lista.filter((i) => i.atrasados > 0);
    else if (prazo === 'proximos_7')
      lista = lista.filter((i) => i.proximoPrazo && ['hoje', 'em_7_dias'].includes(calcularSituacaoPrazo({ data: i.proximoPrazo.data, cumprido: false }, HOJE)));
    else if (prazo === 'sem_prazo') lista = lista.filter((i) => !i.proximoPrazo);
    const ordenada = ordenarListaJudicial(lista, aba);
    const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
    const porPagina = Math.max(Number(query.get('por_pagina') ?? query.get('porPagina')) || 15, 1);
    return { total: ordenada.length, pagina, porPagina, contagem, itens: ordenada.slice((pagina - 1) * porPagina, pagina * porPagina) };
  }),

  rota('POST', '/judicial/encaminhamentos/:id/devolver', ({ params, corpo }) => {
    const idx = encaminhamentos.findIndex((e) => e.id === params.id);
    if (idx < 0) falhar(404, 'nao_encontrado', 'Encaminhamento não encontrado.');
    if (encaminhamentos[idx].origem !== 'closer') falhar(422, 'sem_devolucao', 'Só a venda do closer volta à Controladoria.');
    const motivo = String(corpo?.motivo ?? '').trim();
    if (motivo.length < 3) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { motivo: 'Informe o motivo.' });
    encaminhamentos.splice(idx, 1);
    return { situacao: 'controladoria' };
  }),

  rota('POST', '/judicial/encaminhamentos/:id/receber', ({ params }) => {
    const idx = encaminhamentos.findIndex((e) => e.id === params.id);
    if (idx < 0) falhar(404, 'nao_encontrado', 'Encaminhamento não encontrado.');
    const [e] = encaminhamentos.splice(idx, 1);
    const c = cliente(e.clienteId)!;
    const f = primeiraFase();
    const t = tipoPorId(e.tipoAcaoId);
    const id = idJud('proc');
    processos.unshift({
      id,
      clienteId: c.id,
      clienteNome: c.nome,
      clienteCpf: c.cpf,
      regiaoId: c.regiao_id,
      regiaoNome: regiao(c.regiao_id)?.nome ?? '',
      localidadeNome: localidadeNome(c),
      origem: e.origem,
      origemServicoId: e.origemServicoId,
      origemCaminho: caminhoOrigemJudicial(e.origem, e.origemServicoId),
      observacaoOrigem: e.observacaoOrigem,
      numero: null,
      tipoAcaoId: e.tipoAcaoId,
      tipoAcaoRotulo: t?.rotulo ?? e.tipoAcaoId,
      polo: 'autor',
      parteContraria: 'INSS',
      vara: '',
      comarca: localidadeNome(c) ?? '',
      tribunal: 'TRF1',
      distribuidoEm: null,
      advogadoId: ADVOGADO_ID,
      advogadoNome: ADVOGADO_NOME,
      valorCausa: null,
      faseId: f?.id ?? 'a_ajuizar',
      faseRotulo: f?.rotulo ?? 'A ajuizar',
      faseDesde: HOJE,
      observacoes: e.observacaoOrigem ?? '',
      monitorarSync: false,
      syncId: '',
      andamentos: [{ id: idJud('and'), data: HOJE, texto: 'Encaminhamento recebido no setor Judicial.', por: nomePessoa(EU_ID) ?? 'Equipe Judicial' }],
      prazos: [],
      notificacoes: [],
      exito: null,
      encerradoEm: null,
      outrosProcessosCliente: [],
    });
    sincronizarEmUso();
    return { processo_id: id };
  }),

  rota('GET', '/judicial/processos/:id', ({ params }) => processoDetalhe(achar(params.id))),

  rota('POST', '/judicial/processos', ({ corpo }) => {
    const x = (corpo ?? {}) as PayloadNovoProcesso;
    const base = cliente(x.clienteId);
    const seed = CLIENTES_BUSCA_JUDICIAL_SEED.find((c) => c.id === x.clienteId);
    if (!base && !seed) falhar(422, 'validacao', 'Selecione um cliente.', { clienteId: 'Selecione um cliente.' });
    const tipo = garantirTipo(x.tipoAcaoId, x.tipoAcaoNovoRotulo);
    const f = fasePorId(x.faseId) ?? primeiraFase();
    const adv = advogado(x.advogadoId);
    const srv = seed?.servicosOrigem.find((s) => s.id === x.origemServicoId);
    const origem: OrigemJudicial = srv?.origem ?? x.origem ?? 'manual';
    const origemServicoId = srv?.id ?? x.origemServicoId ?? null;
    const id = idJud('proc');
    processos.unshift({
      id,
      clienteId: base?.id ?? seed!.id,
      clienteNome: base?.nome ?? seed!.nome,
      clienteCpf: base?.cpf ?? seed!.cpf,
      regiaoId: base?.regiao_id ?? seed!.regiaoId,
      regiaoNome: base ? (regiao(base.regiao_id)?.nome ?? '') : seed!.regiaoNome,
      localidadeNome: base ? localidadeNome(base) : seed!.localidadeNome,
      origem,
      origemServicoId,
      origemCaminho: caminhoOrigemJudicial(origem, origemServicoId),
      observacaoOrigem: null,
      numero: x.numero ? mascararCnj(x.numero) : null,
      tipoAcaoId: tipo.id,
      tipoAcaoRotulo: tipo.rotulo,
      polo: x.polo ?? 'autor',
      parteContraria: texto(x.parteContraria) || 'INSS',
      vara: texto(x.vara),
      comarca: texto(x.comarca),
      tribunal: texto(x.tribunal),
      distribuidoEm: x.distribuidoEm || null,
      advogadoId: adv?.id ?? null,
      advogadoNome: adv?.nome ?? null,
      valorCausa: x.valorCausa ?? null,
      faseId: f?.id ?? 'a_ajuizar',
      faseRotulo: f?.rotulo ?? 'A ajuizar',
      faseDesde: x.faseDesde || HOJE,
      observacoes: texto(x.observacoes),
      monitorarSync: false,
      syncId: '',
      andamentos: [{ id: idJud('and'), data: HOJE, texto: `Processo cadastrado na fase "${f?.rotulo ?? 'A ajuizar'}".`, por: adv?.nome ?? 'Equipe Judicial' }],
      prazos: [],
      notificacoes: [],
      exito: f?.exito ? exitoVazio() : null,
      encerradoEm: f?.encerra ? HOJE : null,
      outrosProcessosCliente: [],
    });
    sincronizarEmUso();
    return new RespostaDemo(201, { processo_id: id });
  }),

  rota('PATCH', '/judicial/processos/:id', ({ params, corpo }) => {
    const p = achar(params.id);
    const x = (corpo ?? {}) as PayloadAtualizarProcesso;
    if (x.numero !== undefined) p.numero = x.numero ? mascararCnj(x.numero) : null;
    if (x.tipoAcaoId !== undefined || x.tipoAcaoNovoRotulo) {
      const t = garantirTipo(x.tipoAcaoId ?? p.tipoAcaoId, x.tipoAcaoNovoRotulo);
      p.tipoAcaoId = t.id;
      p.tipoAcaoRotulo = t.rotulo;
    }
    if (x.polo !== undefined) p.polo = x.polo;
    if (x.parteContraria !== undefined) p.parteContraria = texto(x.parteContraria);
    if (x.vara !== undefined) p.vara = texto(x.vara);
    if (x.comarca !== undefined) p.comarca = texto(x.comarca);
    if (x.tribunal !== undefined) p.tribunal = texto(x.tribunal);
    if (x.distribuidoEm !== undefined) p.distribuidoEm = x.distribuidoEm || null;
    if (x.advogadoId !== undefined) {
      const a = advogado(x.advogadoId);
      p.advogadoId = a?.id ?? null;
      p.advogadoNome = a?.nome ?? null;
    }
    if (x.valorCausa !== undefined) p.valorCausa = x.valorCausa;
    if (x.observacoes !== undefined) p.observacoes = x.observacoes;
    if (x.monitorarSync !== undefined) p.monitorarSync = x.monitorarSync;
    if (x.syncId !== undefined) p.syncId = texto(x.syncId);
    if (x.faseId && x.faseId !== p.faseId) {
      const f = fasePorId(x.faseId);
      if (f?.id) {
        p.faseId = f.id;
        p.faseRotulo = f.rotulo;
        p.faseDesde = x.faseDesde || HOJE;
        if (f.exito && !p.exito) p.exito = exitoVazio();
        p.encerradoEm = f.encerra ? x.faseDesde || HOJE : null;
        p.andamentos.unshift({ id: idJud('and'), data: p.faseDesde, texto: `Fase alterada para "${f.rotulo}".`, por: nomePessoa(EU_ID) ?? 'Equipe Judicial' });
      }
    } else if (x.faseDesde) p.faseDesde = x.faseDesde;
    sincronizarEmUso();
    return processoDetalhe(p);
  }),

  rota('POST', '/judicial/processos/:id/andamentos', ({ params, corpo }) => {
    const p = achar(params.id);
    if (!texto(corpo?.texto)) falhar(422, 'validacao', 'Descreva o andamento.', { texto: 'Descreva o andamento.' });
    p.andamentos.unshift({ id: idJud('and'), data: corpo.data || HOJE, texto: texto(corpo.texto), por: nomePessoa(EU_ID) ?? 'Equipe Judicial' });
    p.andamentos.sort((a, b) => b.data.localeCompare(a.data));
    return processoDetalhe(p);
  }),

  rota('POST', '/judicial/processos/:id/prazos', ({ params, corpo }) => {
    const p = achar(params.id);
    novoPrazo(p, corpo as PayloadNovoPrazo);
    return processoDetalhe(p);
  }),

  rota('PATCH', '/judicial/processos/:id/prazos/:prazoId', ({ params, corpo }) => {
    const p = achar(params.id);
    const z = p.prazos.find((x) => x.id === params.prazoId);
    if (!z) falhar(404, 'nao_encontrado', 'Prazo não encontrado.');
    z.cumprido = Boolean(corpo?.cumprido);
    z.cumpridoEm = z.cumprido ? HOJE : null;
    return processoDetalhe(p);
  }),

  rota('DELETE', '/judicial/processos/:id/prazos/:prazoId', ({ params }) => {
    const p = achar(params.id);
    p.prazos = p.prazos.filter((x) => x.id !== params.prazoId);
    return processoDetalhe(p);
  }),

  rota('POST', '/judicial/processos/:id/notificacoes', ({ params, corpo }) => {
    const p = achar(params.id);
    const x = (corpo ?? {}) as PayloadNovaNotificacao;
    if (!texto(x.titulo)) falhar(422, 'validacao', 'Informe o título.', { titulo: 'Informe o título.' });
    p.notificacoes.unshift({ id: idJud('not'), tipo: x.tipo, data: x.data || HOJE, titulo: texto(x.titulo), texto: texto(x.texto), link: texto(x.link) || null, situacao: 'nova', tratamentoResumo: null });
    return processoDetalhe(p);
  }),

  rota('PATCH', '/judicial/processos/:id/notificacoes/:notifId', ({ params, corpo }) => {
    const p = achar(params.id);
    const n = p.notificacoes.find((x) => x.id === params.notifId);
    if (!n) falhar(404, 'nao_encontrado', 'Notificação não encontrada.');
    if (corpo?.situacao === 'lida') {
      if (n.situacao === 'nova') n.situacao = 'lida';
    } else if (corpo?.situacao === 'tratada') {
      const resumo = texto(corpo.resumo);
      n.situacao = 'tratada';
      n.tratamentoResumo = resumo || null;
      if (corpo.registrarAndamento && resumo) p.andamentos.unshift({ id: idJud('and'), data: HOJE, texto: resumo, por: nomePessoa(EU_ID) ?? 'Equipe Judicial' });
      if (corpo.criarPrazo) novoPrazo(p, corpo.criarPrazo as PayloadNovoPrazo);
    }
    return processoDetalhe(p);
  }),

  rota('PATCH', '/judicial/processos/:id/exito', ({ params, corpo }) => {
    const p = achar(params.id);
    const x = (corpo ?? {}) as PayloadAtualizarExito;
    const e = (p.exito ??= exitoVazio());
    if (x.previsto !== undefined) e.previsto = x.previsto;
    if (x.recebido !== undefined) e.recebido = x.recebido;
    if (x.recebidoEm !== undefined) e.recebidoEm = x.recebidoEm || null;
    if (x.observacao !== undefined) e.observacao = x.observacao;
    if (e.recebido !== null && e.recebido > 0) {
      e.situacao = 'recebido';
      e.recebidoEm ??= HOJE;
    } else e.situacao = e.contatos.length ? 'contatado' : 'a_contatar';
    return processoDetalhe(p);
  }),

  rota('POST', '/judicial/processos/:id/exito/contatos', ({ params, corpo }) => {
    const p = achar(params.id);
    const x = (corpo ?? {}) as PayloadNovoContatoExito;
    if (!texto(x.resumo)) falhar(422, 'validacao', 'Descreva o contato.', { resumo: 'Descreva o contato.' });
    const e = (p.exito ??= exitoVazio());
    e.contatos.unshift({ id: idJud('cnt'), data: x.data || HOJE, meio: x.meio ?? 'whatsapp', resumo: texto(x.resumo), por: nomePessoa(EU_ID) ?? 'Equipe Judicial' });
    if (e.situacao === 'a_contatar') e.situacao = 'contatado';
    return processoDetalhe(p);
  }),

  rota('GET', '/judicial/posicao-mensal', ({ query }) => {
    const mes = /^\d{4}-\d{2}$/.test(query.get('mes') ?? '') ? query.get('mes')! : MES_ATUAL;
    const itens: ItemPosicaoMensal[] = processos
      .filter((p) => abaDo(p) !== 'encerrado')
      .map((p) => {
        const reg = posicoesEnviadas.get(`${p.id}::${mes}`);
        const prox = resumoPrazos(p).proximoPrazo;
        return {
          processoId: p.id,
          clienteId: p.clienteId,
          clienteNome: p.clienteNome,
          clienteCpf: p.clienteCpf,
          numero: p.numero,
          tipoAcaoRotulo: p.tipoAcaoRotulo,
          faseRotulo: p.faseRotulo,
          andamentosRecentes: p.andamentos.slice(0, 3).map((a) => ({ data: a.data, texto: a.texto })),
          proximoPasso: prox ? `${TIPOS_PRAZO[prox.tipo]} em ${prox.data.split('-').reverse().join('/')} — ${prox.descricao}` : null,
          enviada: Boolean(reg),
          meio: reg?.meio ?? null,
          enviadaEm: reg?.enviadaEm ?? null,
        };
      });
    return { itens: query.get('pendentes') === 'true' ? itens.filter((i) => !i.enviada) : itens };
  }),

  rota('GET', '/judicial/advogados', () => ({ advogados: ADVOGADOS_SEED })),

  rota('GET', '/judicial/clientes', ({ query }) => {
    const q = (query.get('busca') ?? '').trim().toLowerCase();
    const digitos = q.replace(/\D/g, '');
    return {
      clientes: CLIENTES_BUSCA_JUDICIAL_SEED.filter(
        (c) => !q || c.nome.toLowerCase().includes(q) || (digitos.length > 0 && c.cpf.includes(digitos)),
      ),
    };
  }),

  rota('POST', '/judicial/posicao-mensal', ({ corpo }) => {
    achar(String(corpo?.processo_id ?? ''));
    posicoesEnviadas.set(`${corpo.processo_id}::${corpo.mes}`, { meio: corpo.meio ?? 'whatsapp', enviadaEm: HOJE });
    return { ok: true };
  }),

  rota('DELETE', '/judicial/posicao-mensal/:processoId', ({ params, query }) => {
    posicoesEnviadas.delete(`${params.processoId}::${query.get('mes') ?? MES_ATUAL}`);
    return undefined;
  }),

  rota('GET', '/judicial/configuracao', () => {
    sincronizarEmUso();
    return structuredClone(configJudicial);
  }),

  rota('PUT', '/judicial/configuracao', ({ corpo }) => {
    const nova = corpo as ConfiguracaoJudicial;
    const erros: Record<string, string> = {};
    (nova?.fases ?? []).forEach((f, i) => {
      if (!texto(f.rotulo)) erros[`fases.${i}.rotulo`] = 'Informe o nome.';
    });
    (nova?.tiposAcao ?? []).forEach((t, i) => {
      if (!texto(t.rotulo)) erros[`tiposAcao.${i}.rotulo`] = 'Informe o nome.';
    });
    if (!(nova?.fases ?? []).some((f) => f.ativo)) erros.fases = 'Mantenha ao menos uma fase ativa.';
    if (Object.keys(erros).length) falhar(422, 'validacao', 'Verifique os campos destacados.', erros);
    configJudicial = {
      fases: nova.fases.map((f, i) => ({ ...f, id: f.id || slug(f.rotulo) || idJud('fase'), rotulo: texto(f.rotulo), ordem: i + 1 })),
      tiposAcao: nova.tiposAcao.map((t) => ({ ...t, id: t.id || slug(t.rotulo) || idJud('tipo'), rotulo: texto(t.rotulo) })),
    };
    for (const p of processos) {
      p.faseRotulo = fasePorId(p.faseId)?.rotulo ?? p.faseRotulo;
      p.tipoAcaoRotulo = tipoPorId(p.tipoAcaoId)?.rotulo ?? p.tipoAcaoRotulo;
    }
    sincronizarEmUso();
    return structuredClone(configJudicial);
  }),
];

/* ================================================================================================
 * RECURSOS E ACERTOS (formato do back-end: snake_case)
 * ================================================================================================ */

type Modulo = 'defeso' | 'previdenciario';
type SituacaoCaso = 'andamento' | 'deferido' | 'encerrado' | 'quebra';
type Forma = 'acerto' | 'recurso';
type SitNotif = 'pendente' | 'em_analise' | 'liberada' | 'indeferida';
type Destino = 'judicial' | 'closer' | 'financeiro';

interface ItemCfg {
  id: string;
  grupo?: 'cliente' | 'sistema';
  rotulo: string;
  ativo: boolean;
}
const configRecursos: Record<Modulo, { notificacoes: ItemCfg[]; criterios: ItemCfg[] }> = {
  defeso: {
    notificacoes: [
      { id: 'rgp_irregular', grupo: 'cliente', rotulo: 'RGP irregular ou suspenso', ativo: true },
      { id: 'vinculo_cnis', grupo: 'cliente', rotulo: 'Vínculo no CNIS', ativo: true },
      { id: 'beneficio_concomitante', grupo: 'cliente', rotulo: 'Benefício concomitante', ativo: true },
      { id: 'comprovante_residencia', grupo: 'cliente', rotulo: 'Comprovante de residência', ativo: true },
      { id: 'reap_pendente', grupo: 'sistema', rotulo: 'REAP / relatório de atividade pendente', ativo: true },
      { id: 'erro_sistema', grupo: 'sistema', rotulo: 'Erro no sistema do INSS', ativo: true },
      { id: 'duplicidade', grupo: 'sistema', rotulo: 'Requerimento em duplicidade', ativo: false },
    ],
    criterios: [
      { id: 'nao_responde', rotulo: 'Cliente não responde', ativo: true },
      { id: 'desistiu', rotulo: 'Desistiu do serviço', ativo: true },
      { id: 'nao_pagou', rotulo: 'Não pagou os honorários', ativo: true },
      { id: 'documento_inconsistente', rotulo: 'Documento inconsistente', ativo: false },
    ],
  },
  previdenciario: {
    notificacoes: [
      { id: 'docs_rurais', grupo: 'cliente', rotulo: 'Documentos rurais insuficientes', ativo: true },
      { id: 'autodeclaracao', grupo: 'cliente', rotulo: 'Autodeclaração rural', ativo: true },
      { id: 'certidao', grupo: 'cliente', rotulo: 'Certidão de nascimento ou casamento', ativo: true },
      { id: 'cnis_divergente', grupo: 'sistema', rotulo: 'CNIS divergente', ativo: true },
      { id: 'pericia_reagendar', grupo: 'sistema', rotulo: 'Perícia a reagendar', ativo: true },
    ],
    criterios: [
      { id: 'nao_responde', rotulo: 'Cliente não responde', ativo: true },
      { id: 'desistiu', rotulo: 'Desistiu do serviço', ativo: true },
      { id: 'nao_pagou', rotulo: 'Não pagou os honorários', ativo: true },
    ],
  },
};
Object.assign(CONFIG_ESCRITORIO, { recursos: configRecursos });

const ROT_FORMA: Record<Forma, string> = { acerto: 'Acerto', recurso: 'Recurso' };
const ROT_SIT: Record<SitNotif, string> = { pendente: 'Pendente', em_analise: 'Em análise', liberada: 'Liberada', indeferida: 'Indeferida' };
const ROT_DESTINO: Record<Destino, string> = { judicial: 'Judicial', closer: 'Closer', financeiro: 'Financeiro e Cobrança' };
const SERVICO_CLOSER: Record<SituacaoCaso, string> = { andamento: 'em_andamento', deferido: 'deferido', encerrado: 'encerrado', quebra: 'quebra' };

interface NotifCaso {
  id: string;
  notificacao: string;
  forma: Forma;
  situacao: SitNotif;
  observacao: string | null;
  atualizado_em: string;
}
interface Evento {
  id: string;
  acao: string;
  dados: Record<string, unknown> | null;
  em: string;
  autor: string | null;
}
interface Caso {
  id: string;
  cliente_id: string;
  modulo: Modulo;
  origem: 'requerimento' | 'closer';
  servico_id: string;
  titulo: string;
  servico_situacao: string;
  ciclo: string | null;
  situacao: SituacaoCaso;
  notificacoes: NotifCaso[];
  quebra: { criterios: string[]; observacao: string; em: string } | null;
  encerrado_obs: string | null;
  encaminhamento: { id: string; destino: Destino; em: string; recebido_em: string | null } | null;
  aberto_em: string;
  concluido_em: string | null;
  historico: Evento[];
}

const AUTORES = ['Kalleb Mendonça', 'Rafael Monteiro', 'Ana Paula Validadora', 'Lúcia Ferreira'];
const rotuloNotif = (modulo: Modulo, id: string) => configRecursos[modulo].notificacoes.find((n) => n.id === id)?.rotulo ?? id;
const grupoNotif = (modulo: Modulo, id: string) => configRecursos[modulo].notificacoes.find((n) => n.id === id)?.grupo ?? 'sistema';
const rotuloCriterio = (modulo: Modulo, id: string) => configRecursos[modulo].criterios.find((n) => n.id === id)?.rotulo ?? id;
const descreverNotif = (n?: Pick<NotifCaso, 'forma' | 'situacao' | 'observacao'>) =>
  n ? `${ROT_FORMA[n.forma]} · ${ROT_SIT[n.situacao]}${n.observacao ? ` · ${n.observacao}` : ''}` : null;
const OBS_NOTIF = ['Cliente levou o documento na sexta.', 'Aguardando resposta do INSS.', 'Protocolado no Meu INSS.', null, 'Cliente diz que já regularizou na colônia.'];

interface SpecCaso {
  modulo: Modulo;
  situacao: SituacaoCaso;
  origem?: 'requerimento' | 'closer';
  abertoHa: number;
  notifs: Array<[string, Forma, SitNotif]>;
  encaminhamento?: [Destino, boolean];
  reaberto?: boolean;
  quebraDesfeita?: boolean;
  criterios?: string[];
  ciclo?: string;
}

const SPECS_CASO: SpecCaso[] = [
  // Defeso — em andamento
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 3, notifs: [['rgp_irregular', 'acerto', 'pendente']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 12, notifs: [['vinculo_cnis', 'recurso', 'em_analise'], ['reap_pendente', 'acerto', 'liberada']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 21, notifs: [['beneficio_concomitante', 'recurso', 'pendente'], ['erro_sistema', 'acerto', 'em_analise'], ['comprovante_residencia', 'acerto', 'liberada']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 45, notifs: [['rgp_irregular', 'recurso', 'indeferida'], ['reap_pendente', 'acerto', 'liberada']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 8, notifs: [['erro_sistema', 'acerto', 'liberada'], ['comprovante_residencia', 'acerto', 'liberada']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 60, notifs: [], ciclo: '2024' },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 34, reaberto: true, notifs: [['vinculo_cnis', 'recurso', 'em_analise']] },
  { modulo: 'defeso', situacao: 'andamento', origem: 'closer', abertoHa: 15, notifs: [['rgp_irregular', 'recurso', 'pendente'], ['duplicidade', 'acerto', 'em_analise']] },
  { modulo: 'defeso', situacao: 'andamento', abertoHa: 26, quebraDesfeita: true, notifs: [['beneficio_concomitante', 'acerto', 'em_analise']] },
  // Defeso — concluídos
  { modulo: 'defeso', situacao: 'deferido', abertoHa: 50, notifs: [['rgp_irregular', 'acerto', 'liberada'], ['reap_pendente', 'acerto', 'liberada']] },
  { modulo: 'defeso', situacao: 'deferido', abertoHa: 90, notifs: [['vinculo_cnis', 'recurso', 'liberada']], ciclo: '2024' },
  { modulo: 'defeso', situacao: 'deferido', origem: 'closer', abertoHa: 40, notifs: [['erro_sistema', 'recurso', 'liberada']] },
  { modulo: 'defeso', situacao: 'encerrado', abertoHa: 70, notifs: [['beneficio_concomitante', 'recurso', 'indeferida']], encaminhamento: ['judicial', true] },
  { modulo: 'defeso', situacao: 'encerrado', abertoHa: 55, notifs: [['vinculo_cnis', 'recurso', 'indeferida']], encaminhamento: ['closer', false] },
  { modulo: 'defeso', situacao: 'encerrado', abertoHa: 110, notifs: [['erro_sistema', 'acerto', 'pendente']], ciclo: '2024' },
  { modulo: 'defeso', situacao: 'quebra', abertoHa: 48, notifs: [['rgp_irregular', 'acerto', 'indeferida']], criterios: ['nao_responde'] },
  { modulo: 'defeso', situacao: 'quebra', abertoHa: 80, notifs: [['comprovante_residencia', 'acerto', 'pendente']], criterios: ['nao_pagou', 'desistiu'], encaminhamento: ['financeiro', false] },
  { modulo: 'defeso', situacao: 'quebra', abertoHa: 130, notifs: [['beneficio_concomitante', 'recurso', 'indeferida']], criterios: ['documento_inconsistente'], encaminhamento: ['judicial', true], ciclo: '2024' },
  // Previdenciário
  { modulo: 'previdenciario', situacao: 'andamento', abertoHa: 5, notifs: [['docs_rurais', 'acerto', 'pendente'], ['autodeclaracao', 'acerto', 'pendente']] },
  { modulo: 'previdenciario', situacao: 'andamento', abertoHa: 38, notifs: [['cnis_divergente', 'recurso', 'em_analise'], ['certidao', 'acerto', 'liberada']] },
  { modulo: 'previdenciario', situacao: 'andamento', abertoHa: 17, notifs: [['docs_rurais', 'recurso', 'indeferida']] },
  { modulo: 'previdenciario', situacao: 'andamento', origem: 'closer', abertoHa: 9, notifs: [['pericia_reagendar', 'acerto', 'liberada']] },
  { modulo: 'previdenciario', situacao: 'deferido', abertoHa: 65, notifs: [['autodeclaracao', 'acerto', 'liberada'], ['cnis_divergente', 'recurso', 'liberada']] },
  { modulo: 'previdenciario', situacao: 'encerrado', abertoHa: 75, notifs: [['docs_rurais', 'recurso', 'indeferida']], encaminhamento: ['judicial', false] },
  { modulo: 'previdenciario', situacao: 'quebra', abertoHa: 52, notifs: [['certidao', 'acerto', 'pendente']], criterios: ['nao_responde'] },
];

const TITULOS_PREV = ['Aposentadoria por idade rural', 'Salário-maternidade rural', 'Auxílio por incapacidade', 'Benefício de Prestação Continuada', 'Pensão por morte'];

function servicoSituacao(modulo: Modulo, origem: 'requerimento' | 'closer', situacao: SituacaoCaso) {
  if (origem === 'closer') return SERVICO_CLOSER[situacao];
  if (modulo === 'defeso') return situacao === 'deferido' ? 'deferido' : situacao === 'andamento' ? 'notificado' : 'indeferido';
  return situacao === 'deferido' ? 'concedido' : situacao === 'andamento' ? 'exigencia' : 'indeferido';
}

function montarCaso(s: SpecCaso, c: ClienteBase, i: number): Caso {
  const origem = s.origem ?? 'requerimento';
  const ciclo = s.modulo === 'defeso' ? (s.ciclo ?? '2025') : null;
  const titulo =
    origem === 'closer'
      ? `Recurso administrativo${s.modulo === 'defeso' ? ` · Defeso ${rotuloCiclo(String(ciclo))}` : ''}`
      : s.modulo === 'defeso'
        ? `Seguro-defeso ${ciclo}`
        : TITULOS_PREV[i % TITULOS_PREV.length];
  const aberto = diasAtras(s.abertoHa, 9);
  const concluido = s.situacao === 'andamento' ? null : diasAtras(Math.max(1, Math.floor(s.abertoHa / 3)), 15);
  const autor = (k: number) => AUTORES[(i + k) % AUTORES.length];
  const notificacoes: NotifCaso[] = s.notifs.map(([id, forma, situacao], k) => ({
    id: `rn-${i}-${k}`,
    notificacao: id,
    forma,
    situacao,
    observacao: OBS_NOTIF[(i + k) % OBS_NOTIF.length],
    atualizado_em: diasAtras(Math.max(0, s.abertoHa - 2 - k * 3), 11),
  }));
  const historico: Evento[] = [{ id: novoId('ev'), acao: 'abrir', dados: { modulo: s.modulo, origem: origem === 'closer' ? 'Closer' : 'Requerimento' }, em: aberto, autor: autor(0) }];
  if (notificacoes.length) {
    const ini: Record<string, unknown> = {};
    for (const n of notificacoes) ini[rotuloNotif(s.modulo, n.notificacao)] = { de: null, para: descreverNotif({ ...n, situacao: 'pendente', observacao: null }) };
    historico.push({ id: novoId('ev'), acao: 'editar_notificacoes', dados: ini, em: diasAtras(s.abertoHa - 1, 10), autor: autor(1) });
    const mudou = notificacoes.filter((n) => n.situacao !== 'pendente');
    if (mudou.length) {
      const d: Record<string, unknown> = {};
      for (const n of mudou) d[rotuloNotif(s.modulo, n.notificacao)] = { de: descreverNotif({ ...n, situacao: 'pendente', observacao: null }), para: descreverNotif(n) };
      historico.push({ id: novoId('ev'), acao: 'editar_notificacoes', dados: d, em: diasAtras(Math.max(0, s.abertoHa - 4), 14), autor: autor(2) });
    }
  }
  if (s.reaberto) {
    historico.push({ id: novoId('ev'), acao: 'encerrar', dados: { observacao: 'Encerrado por engano.' }, em: diasAtras(s.abertoHa - 10, 16), autor: autor(1) });
    historico.push({ id: novoId('ev'), acao: 'reabrir', dados: { situacao: { de: 'encerrado', para: 'andamento' } }, em: diasAtras(s.abertoHa - 11, 9), autor: autor(0) });
  }
  if (s.quebraDesfeita) {
    historico.push({ id: novoId('ev'), acao: 'registrar_quebra', dados: { criterios: ['Cliente não responde'], observacao: 'Sem retorno há 20 dias.' }, em: diasAtras(s.abertoHa - 6, 10), autor: autor(1) });
    historico.push({ id: novoId('ev'), acao: 'desfazer_quebra', dados: {}, em: diasAtras(s.abertoHa - 8, 10), autor: autor(2) });
  }
  let quebra: Caso['quebra'] = null;
  let encerradoObs: string | null = null;
  if (s.situacao === 'deferido') historico.push({ id: novoId('ev'), acao: 'deferir', dados: { deferido_em: concluido!.slice(0, 10) }, em: concluido!, autor: autor(0) });
  if (s.situacao === 'encerrado') {
    encerradoObs = s.encaminhamento ? 'Notificação indeferida; cliente quer seguir por outro caminho.' : 'Cliente mudou de cidade e pediu para encerrar.';
    historico.push({ id: novoId('ev'), acao: 'encerrar', dados: { observacao: encerradoObs }, em: concluido!, autor: autor(0) });
  }
  if (s.situacao === 'quebra') {
    const criterios = s.criterios ?? ['nao_responde'];
    quebra = { criterios, observacao: 'Cliente não retorna as ligações nem as mensagens desde a notificação.', em: concluido! };
    historico.push({ id: novoId('ev'), acao: 'registrar_quebra', dados: { criterios: criterios.map((x) => rotuloCriterio(s.modulo, x)), observacao: quebra.observacao }, em: concluido!, autor: autor(1) });
  }
  let encaminhamento: Caso['encaminhamento'] = null;
  if (s.encaminhamento) {
    const [destino, recebido] = s.encaminhamento;
    const em = diasAtras(Math.max(0, Math.floor(s.abertoHa / 3) - 1), 16);
    encaminhamento = { id: `encrec-${i}`, destino, em, recebido_em: recebido ? diasAtras(Math.max(0, Math.floor(s.abertoHa / 3) - 3), 10) : null };
    historico.push({ id: novoId('ev'), acao: 'encaminhar', dados: { destino }, em, autor: autor(0) });
  }
  historico.sort((a, b) => b.em.localeCompare(a.em));
  return {
    id: `rec-${String(i + 1).padStart(2, '0')}`,
    cliente_id: c.id,
    modulo: s.modulo,
    origem,
    servico_id: `srv-${s.modulo}-rec-${String(i + 1).padStart(2, '0')}`,
    titulo,
    servico_situacao: servicoSituacao(s.modulo, origem, s.situacao),
    ciclo,
    situacao: s.situacao,
    notificacoes,
    quebra,
    encerrado_obs: encerradoObs,
    encaminhamento,
    aberto_em: aberto,
    concluido_em: concluido,
    historico,
  };
}

// 25 casos: clientes 24 a 48 (o primeiro encaminhamento ao Judicial vem do caso rec-05)
const casos: Caso[] = SPECS_CASO.map((s, i) => montarCaso(s, CLIENTES[24 + i], i));

// vendas do produto Recurso pelo closer, com o pagamento ainda não confirmado
const vendasPendentes = [
  { servico_id: 'srv-venda-rec-1', cliente: CLIENTES[50], titulo: 'Recurso administrativo · Defeso 2025', aberto_em: diasAtras(2, 10) },
  { servico_id: 'srv-venda-rec-2', cliente: CLIENTES[51], titulo: 'Recurso administrativo · Aposentadoria rural', aberto_em: diasAtras(6, 15) },
  { servico_id: 'srv-venda-rec-3', cliente: CLIENTES[52], titulo: 'Recurso administrativo · Defeso 2025', aberto_em: diasAtras(13, 9) },
  { servico_id: 'srv-venda-rec-4', cliente: CLIENTES[53], titulo: 'Recurso administrativo · Salário-maternidade', aberto_em: diasAtras(21, 11) },
];

const diasDesde = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
const eu = () => nomePessoa(EU_ID);

function evento(x: Caso, acao: string, dados: Record<string, unknown>) {
  x.historico.unshift({ id: novoId('ev'), acao, dados, em: new Date().toISOString(), autor: eu() });
}

function acharCaso(id: string) {
  const x = casos.find((c) => c.id === id);
  if (!x) falhar(404, 'nao_encontrado', 'Caso não encontrado.');
  return x;
}

function mudarCaso(x: Caso, situacao: SituacaoCaso, acao: string, dados: Record<string, unknown>) {
  x.situacao = situacao;
  x.concluido_em = situacao === 'andamento' ? null : new Date().toISOString();
  if (situacao !== 'quebra') x.quebra = null;
  if (situacao !== 'encerrado') x.encerrado_obs = null;
  x.servico_situacao = servicoSituacao(x.modulo, x.origem, situacao === 'andamento' ? 'andamento' : situacao);
  evento(x, acao, dados);
}

function encaminharCaso(x: Caso, destino: Destino) {
  x.encaminhamento = { id: novoId('encrec'), destino, em: new Date().toISOString(), recebido_em: null };
  evento(x, 'encaminhar', { destino });
}

function abrirCaso(modulo: Modulo, origem: 'requerimento' | 'closer', servicoId: string, c: ClienteBase, titulo: string) {
  const ja = casos.find((x) => x.servico_id === servicoId && x.situacao === 'andamento');
  if (ja) return { id: ja.id, novo: false };
  const x: Caso = {
    id: novoId('rec'),
    cliente_id: c.id,
    modulo,
    origem,
    servico_id: servicoId,
    titulo,
    servico_situacao: servicoSituacao(modulo, origem, 'andamento'),
    ciclo: modulo === 'defeso' ? (/(\d{4})/.exec(titulo)?.[1] ?? '2025') : null,
    situacao: 'andamento',
    notificacoes: [],
    quebra: null,
    encerrado_obs: null,
    encaminhamento: null,
    aberto_em: new Date().toISOString(),
    concluido_em: null,
    historico: [],
  };
  evento(x, 'abrir', { modulo, origem: origem === 'closer' ? 'Closer' : 'Requerimento' });
  casos.push(x);
  return { id: x.id, novo: true };
}

function configComUso(modulo: Modulo) {
  const notifs = new Set(casos.filter((x) => x.modulo === modulo).flatMap((x) => x.notificacoes.map((n) => n.notificacao)));
  const crit = new Set(casos.filter((x) => x.modulo === modulo).flatMap((x) => x.quebra?.criterios ?? []));
  const cfg = configRecursos[modulo];
  return {
    notificacoes: cfg.notificacoes.map((n) => ({ id: n.id, grupo: n.grupo, rotulo: n.rotulo, ativo: n.ativo, em_uso: notifs.has(n.id) })),
    criterios: cfg.criterios.map((n) => ({ id: n.id, rotulo: n.rotulo, ativo: n.ativo, em_uso: crit.has(n.id) })),
  };
}

function ordemNotif(modulo: Modulo, lista: NotifCaso[]) {
  const ordem = (id: string) => {
    const i = configRecursos[modulo].notificacoes.findIndex((n) => n.id === id);
    return i < 0 ? 999 : i;
  };
  return [...lista].sort((a, b) => ordem(a.notificacao) - ordem(b.notificacao));
}

function abrirPorServico(modulo: Modulo, servicoId: string) {
  const ja = casos.find((x) => x.servico_id === servicoId && x.situacao === 'andamento');
  if (ja) return { recurso_id: ja.id };
  // o requerimento é de outro módulo da demonstração: o cliente sai de um número estável pelo id
  const n = [...servicoId].reduce((t, ch) => t + ch.charCodeAt(0), 0);
  const c = CLIENTES[n % CLIENTES.length];
  const titulo = modulo === 'defeso' ? 'Seguro-defeso 2025' : 'Benefício previdenciário';
  return new RespostaDemo(201, { recurso_id: abrirCaso(modulo, 'requerimento', servicoId, c, titulo).id });
}

export const rotasRecursos: Rota[] = [
  rota('POST', '/defeso/servicos/:id/recurso', ({ params }) => abrirPorServico('defeso', params.id)),
  rota('POST', '/previdenciario/servicos/:id/recurso', ({ params }) => abrirPorServico('previdenciario', params.id)),

  rota('GET', '/recursos/pagamentos', () => ({
    itens: vendasPendentes.map((v) => ({
      servico_id: v.servico_id,
      cliente_id: v.cliente.id,
      nome: v.cliente.nome,
      cpf: v.cliente.cpf,
      regiao_id: v.cliente.regiao_id,
      regiao_codigo: regiao(v.cliente.regiao_id)?.codigo ?? null,
      regiao_nome: regiao(v.cliente.regiao_id)?.nome ?? null,
      titulo: v.titulo,
      aberto_em: v.aberto_em,
    })),
    pode_confirmar: true,
  })),

  rota('POST', '/recursos/pagamentos/:id', ({ params, corpo }) => {
    const idx = vendasPendentes.findIndex((v) => v.servico_id === params.id);
    if (idx < 0) {
      if (casos.some((x) => x.servico_id === params.id)) falhar(409, 'ja_confirmado', 'O pagamento já foi confirmado.');
      falhar(404, 'nao_encontrado', 'Venda não encontrada.');
    }
    const modulo = String(corpo?.modulo ?? '');
    if (modulo !== 'defeso' && modulo !== 'previdenciario') falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { modulo: 'Escolha o setor.' });
    const [v] = vendasPendentes.splice(idx, 1);
    const caso = abrirCaso(modulo, 'closer', v.servico_id, v.cliente, v.titulo);
    return new RespostaDemo(201, { recurso_id: caso.id });
  }),

  rota('GET', '/recursos', ({ query }) => {
    const modulo = query.get('modulo') ?? '';
    if (modulo !== 'defeso' && modulo !== 'previdenciario') falhar(400, 'dados_invalidos', 'Informe o setor.');
    const cfg = configRecursos[modulo];
    const busca = query.get('busca');
    const reg = query.get('regiao_id');
    const ciclo = query.get('ciclo');
    const notif = query.get('notificacao');
    const grupo = query.get('grupo');
    const forma = query.get('forma');
    const filtrados = casos.filter((x) => {
      if (x.modulo !== modulo) return false;
      const c = cliente(x.cliente_id)!;
      if (busca?.trim()) {
        const dig = soDigitos(busca);
        const soNumero = dig.length >= 3 && dig.length === busca.replace(/[\s.\-/]/g, '').length;
        if (soNumero ? !c.cpf.startsWith(dig) : !buscaCasa(busca, c.nome)) return false;
      }
      if (reg && c.regiao_id !== reg) return false;
      if (modulo === 'defeso' && /^\d{4}$/.test(ciclo ?? '') && x.ciclo !== ciclo) return false;
      if (notif && cfg.notificacoes.some((n) => n.id === notif) && !x.notificacoes.some((n) => n.notificacao === notif)) return false;
      if ((grupo === 'cliente' || grupo === 'sistema') && !x.notificacoes.some((n) => grupoNotif(modulo, n.notificacao) === grupo)) return false;
      if ((forma === 'acerto' || forma === 'recurso') && !x.notificacoes.some((n) => n.forma === forma)) return false;
      return true;
    });
    const contagem = { andamento: 0, deferido: 0, encerrado: 0, quebra: 0 };
    for (const x of filtrados) contagem[x.situacao]++;
    const sit = (['andamento', 'deferido', 'encerrado', 'quebra'].includes(query.get('situacao') ?? '') ? query.get('situacao') : 'andamento') as SituacaoCaso;
    const lista = filtrados.filter((x) => x.situacao === sit).sort((a, b) => a.aberto_em.localeCompare(b.aberto_em));
    const porPagina = Math.min(Math.max(Number(query.get('por_pagina')) || 50, 1), 1000);
    const pagina = Math.max(Number(query.get('pagina')) || 1, 1);
    return {
      total: lista.length,
      pagina,
      por_pagina: porPagina,
      contagem,
      itens: lista.slice((pagina - 1) * porPagina, pagina * porPagina).map((x) => {
        const c = cliente(x.cliente_id)!;
        const r = regiao(c.regiao_id);
        return {
          id: x.id,
          cliente_id: c.id,
          nome: c.nome,
          cpf: c.cpf,
          regiao: r ? { id: r.id, codigo: r.codigo, nome: r.nome } : null,
          localidade: localidadeNome(c),
          origem: { tipo: x.origem, titulo: x.titulo },
          situacao: x.situacao,
          notificacoes: ordemNotif(modulo, x.notificacoes).map((n) => ({
            id: n.notificacao,
            grupo: grupoNotif(modulo, n.notificacao),
            rotulo: rotuloNotif(modulo, n.notificacao),
            forma: n.forma,
            situacao: n.situacao,
          })),
          encaminhamento: x.encaminhamento ? { destino: x.encaminhamento.destino, recebido: Boolean(x.encaminhamento.recebido_em) } : null,
          aberto_em: x.aberto_em,
          dias: diasDesde(x.aberto_em),
        };
      }),
    };
  }),

  rota('GET', '/recursos/:id', ({ params }) => {
    const x = acharCaso(params.id);
    const notifs = ordemNotif(x.modulo, x.notificacoes).map((n) => ({
      ...n,
      grupo: grupoNotif(x.modulo, n.notificacao),
      rotulo: rotuloNotif(x.modulo, n.notificacao),
    }));
    const andamento = x.situacao === 'andamento';
    return {
      recurso: {
        id: x.id,
        cliente_id: x.cliente_id,
        modulo: x.modulo,
        situacao: x.situacao,
        origem: { tipo: x.origem, servico_id: x.servico_id, titulo: x.titulo, situacao: x.servico_situacao },
        notificacoes: notifs,
        quebra: x.quebra,
        encerramento: x.situacao === 'encerrado' ? { observacao: x.encerrado_obs, em: x.concluido_em } : null,
        encaminhamento: x.encaminhamento,
        aberto_em: x.aberto_em,
        concluido_em: x.concluido_em,
        dias: diasDesde(x.aberto_em),
        pode_deferir: andamento && notifs.length > 0 && notifs.every((n) => n.situacao === 'liberada'),
        sugerir_quebra: andamento && notifs.some((n) => n.situacao === 'indeferida' && n.grupo === 'cliente'),
        pode_editar: true,
      },
      config: configComUso(x.modulo),
      historico: x.historico,
    };
  }),

  rota('PUT', '/recursos/:id/notificacoes', ({ params, corpo }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'andamento') falhar(422, 'caso_concluido', 'Reabra o caso para mudar as notificações.');
    const entrada = Array.isArray(corpo?.notificacoes) ? (corpo.notificacoes as Array<Record<string, unknown>>) : null;
    if (!entrada || entrada.length > 40) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { notificacoes: 'Lista inválida.' });
    const cfg = configRecursos[x.modulo];
    const erros: Record<string, string> = {};
    const lista: NotifCaso[] = [];
    entrada.forEach((n, i) => {
      const id = String(n.notificacao ?? '');
      const item = cfg.notificacoes.find((c) => c.id === id);
      const velha = x.notificacoes.find((a) => a.notificacao === id);
      if (!item || (!item.ativo && !velha)) erros[`notificacoes.${i}.notificacao`] = 'Escolha a notificação.';
      else if (lista.some((y) => y.notificacao === id)) erros[`notificacoes.${i}.notificacao`] = 'Repetida.';
      const forma = n.forma as Forma;
      if (!ROT_FORMA[forma]) erros[`notificacoes.${i}.forma`] = 'Escolha acerto ou recurso.';
      const situacao = (vazio(n.situacao) ? 'pendente' : String(n.situacao)) as SitNotif;
      if (!ROT_SIT[situacao]) erros[`notificacoes.${i}.situacao`] = 'Escolha a situação.';
      const observacao = texto(n.observacao);
      if (observacao.length > 3000) erros[`notificacoes.${i}.observacao`] = 'Use até 3.000 caracteres.';
      const mudou = !velha || velha.forma !== forma || velha.situacao !== situacao || (velha.observacao ?? '') !== observacao;
      lista.push({
        id: velha?.id ?? novoId('rn'),
        notificacao: id,
        forma,
        situacao,
        observacao: observacao || null,
        atualizado_em: mudou ? new Date().toISOString() : velha.atualizado_em,
      });
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const diff: Record<string, unknown> = {};
    for (const id of new Set([...x.notificacoes.map((a) => a.notificacao), ...lista.map((y) => y.notificacao)])) {
      const de = descreverNotif(x.notificacoes.find((a) => a.notificacao === id));
      const para = descreverNotif(lista.find((y) => y.notificacao === id));
      if (de !== para) diff[rotuloNotif(x.modulo, id)] = { de, para };
    }
    x.notificacoes = lista;
    if (Object.keys(diff).length) evento(x, 'editar_notificacoes', diff);
    return { ok: true };
  }),

  rota('POST', '/recursos/:id/deferir', ({ params, corpo }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'andamento') falhar(422, 'caso_concluido', 'O caso não está em andamento.');
    if (!x.notificacoes.length) falhar(422, 'sem_notificacao', 'Informe as notificações do caso.');
    if (x.notificacoes.some((n) => n.situacao !== 'liberada')) falhar(422, 'notificacao_aberta', 'Todas as notificações precisam estar liberadas.');
    const data = vazio(corpo?.deferido_em) ? HOJE : String(corpo.deferido_em).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { deferido_em: 'Data inválida.' });
    mudarCaso(x, 'deferido', 'deferir', { deferido_em: data });
    return { ok: true };
  }),

  rota('POST', '/recursos/:id/encerrar', ({ params, corpo }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'andamento') falhar(422, 'caso_concluido', 'O caso não está em andamento.');
    const erros: Record<string, string> = {};
    const destino = vazio(corpo?.destino) ? null : (String(corpo.destino) as Destino);
    if (destino && !ROT_DESTINO[destino]) erros.destino = 'Escolha o destino.';
    const observacao = texto(corpo?.observacao);
    if (observacao.length < 3) erros.observacao = 'Descreva o motivo.';
    else if (observacao.length > 3000) erros.observacao = 'Use até 3.000 caracteres.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    mudarCaso(x, 'encerrado', 'encerrar', { observacao });
    x.encerrado_obs = observacao;
    if (destino) encaminharCaso(x, destino);
    return { ok: true };
  }),

  rota('PUT', '/recursos/:id/quebra', ({ params, corpo }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'andamento' && x.situacao !== 'quebra') falhar(422, 'caso_concluido', 'Reabra o caso para registrar a quebra.');
    if (x.encaminhamento) falhar(422, 'encaminhado', 'Cancele o encaminhamento antes de mudar a quebra.');
    const cfg = configRecursos[x.modulo];
    const erros: Record<string, string> = {};
    const marcados: string[] = Array.isArray(corpo?.criterios) ? [...new Set((corpo.criterios as unknown[]).map(String))] : [];
    const validos = marcados.filter((id) => cfg.criterios.some((c) => c.id === id && (c.ativo || (x.quebra?.criterios ?? []).includes(id))));
    if (!validos.length || validos.length !== marcados.length) erros.criterios = 'Marque pelo menos um critério.';
    const observacao = texto(corpo?.observacao);
    if (observacao.length < 3) erros.observacao = 'Descreva a situação do cliente.';
    else if (observacao.length > 3000) erros.observacao = 'Use até 3.000 caracteres.';
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const em = x.quebra?.em ?? new Date().toISOString();
    const acao = x.situacao === 'quebra' ? 'editar_quebra' : 'registrar_quebra';
    mudarCaso(x, 'quebra', acao, { criterios: validos.map((id) => rotuloCriterio(x.modulo, id)), observacao });
    x.quebra = { criterios: validos, observacao, em };
    return { ok: true };
  }),

  rota('DELETE', '/recursos/:id/quebra', ({ params }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'quebra') falhar(422, 'sem_quebra', 'O caso não tem quebra de contrato.');
    if (x.encaminhamento) falhar(422, 'encaminhado', 'Cancele o encaminhamento antes de desfazer a quebra.');
    mudarCaso(x, 'andamento', 'desfazer_quebra', {});
    return { ok: true };
  }),

  rota('POST', '/recursos/:id/encaminhar', ({ params, corpo }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'quebra' && x.situacao !== 'encerrado') falhar(422, 'em_andamento', 'Só se encaminha depois da quebra ou do encerramento.');
    if (x.encaminhamento) falhar(409, 'ja_encaminhado', 'O caso já foi encaminhado.');
    const destino = String(corpo?.destino ?? '') as Destino;
    if (!ROT_DESTINO[destino]) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', { destino: 'Escolha o destino.' });
    encaminharCaso(x, destino);
    return { ok: true };
  }),

  rota('DELETE', '/recursos/:id/encaminhamento', ({ params }) => {
    const x = acharCaso(params.id);
    if (!x.encaminhamento) falhar(404, 'nao_encontrado', 'O caso não foi encaminhado.');
    if (x.encaminhamento.recebido_em) falhar(422, 'recebido', 'O encaminhamento já foi recebido.');
    const destino = x.encaminhamento.destino;
    x.encaminhamento = null;
    evento(x, 'cancelar_encaminhamento', { destino });
    return { ok: true };
  }),

  rota('POST', '/recursos/:id/reabrir', ({ params }) => {
    const x = acharCaso(params.id);
    if (x.situacao !== 'deferido' && x.situacao !== 'encerrado') falhar(422, 'nao_concluido', 'Só se reabre um caso deferido ou encerrado.');
    if (x.encaminhamento) falhar(422, 'encaminhado', 'Cancele o encaminhamento antes de reabrir.');
    if (casos.some((o) => o.id !== x.id && o.servico_id === x.servico_id && o.situacao === 'andamento'))
      falhar(409, 'outro_aberto', 'Já há um caso em andamento para este requerimento.');
    mudarCaso(x, 'andamento', 'reabrir', { situacao: { de: x.situacao, para: 'andamento' } });
    return { ok: true };
  }),

  rota('GET', '/configuracao/recursos/:modulo', ({ params }) => {
    if (params.modulo !== 'defeso' && params.modulo !== 'previdenciario') falhar(404, 'nao_encontrado', 'Setor não encontrado.');
    return configComUso(params.modulo);
  }),

  rota('PUT', '/configuracao/recursos/:modulo', ({ params, corpo }) => {
    const modulo = params.modulo;
    if (modulo !== 'defeso' && modulo !== 'previdenciario') falhar(404, 'nao_encontrado', 'Setor não encontrado.');
    const antes = configComUso(modulo);
    const erros: Record<string, string> = {};
    const novo: { notificacoes: ItemCfg[]; criterios: ItemCfg[] } = { notificacoes: [], criterios: [] };
    for (const k of ['notificacoes', 'criterios'] as const) {
      const entrada = Array.isArray(corpo?.[k]) ? (corpo[k] as Array<Record<string, unknown>>) : null;
      if (!entrada || entrada.length > 100) {
        erros[k] = 'Lista inválida.';
        continue;
      }
      const lista: ItemCfg[] = [];
      entrada.forEach((x, i) => {
        const rotulo = texto(x.rotulo).replace(/\s+/g, ' ');
        if (rotulo.length < 2 || rotulo.length > 120) return void (erros[`${k}.${i}.rotulo`] = 'De 2 a 120 caracteres.');
        if (lista.some((y) => slug(y.rotulo) === slug(rotulo))) return void (erros[`${k}.${i}.rotulo`] = 'Repetido.');
        const grupo = x.grupo as ItemCfg['grupo'];
        if (k === 'notificacoes' && grupo !== 'cliente' && grupo !== 'sistema') return void (erros[`${k}.${i}.grupo`] = 'Escolha o grupo.');
        const velho = antes[k].find((y) => y.id === x.id);
        let id = velho?.id ?? (slug(rotulo) || novoId('item'));
        while (!velho && [...antes[k], ...lista].some((y) => y.id === id)) id = `${id}_2`;
        lista.push(k === 'notificacoes' ? { id, grupo, rotulo, ativo: x.ativo !== false } : { id, rotulo, ativo: x.ativo !== false });
      });
      for (const v of antes[k]) if (v.em_uso && !lista.some((y) => y.id === v.id)) erros[k] = `"${v.rotulo}" está em uso: desative em vez de remover.`;
      novo[k] = lista;
    }
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    configRecursos[modulo] = novo;
    return { ok: true };
  }),
];

/* ================================================================================================
 * REGRAS (regulamento com versões)
 * ================================================================================================ */

interface VersaoRegra {
  numero: number;
  itens: Array<{ titulo?: string; texto: string }>;
  publicado_em: string;
  publicado_por: string | null;
}

const REGRAS_V1 = [
  { titulo: 'Horário', texto: 'O expediente é de segunda a sexta, das 8h às 17h, com uma hora de almoço.' },
  { titulo: 'Atendimento', texto: 'Todo cliente é atendido com o cadastro aberto no sistema. Nada de anotação em papel.' },
  { texto: 'Documentos do cliente só saem do escritório com autorização do gestor.' },
];
const REGRAS_V2 = [
  ...REGRAS_V1,
  { titulo: 'Senha gov.br', texto: 'A senha gov.br do cliente nunca é enviada por mensagem. Consulte sempre pelo sistema.' },
];
const REGRAS_V3 = [
  { titulo: 'Horário', texto: 'O expediente é de segunda a sexta, das 8h às 17h. Aos sábados de defeso, das 8h às 12h.' },
  ...REGRAS_V2.slice(1),
  { titulo: 'Indicação', texto: 'A indicação é do cliente: quem trouxe o cliente fica registrado no cadastro e não se troca depois.' },
];
const REGRAS_V4 = [
  ...REGRAS_V3,
  { titulo: 'Prazos judiciais', texto: 'Prazo vencendo hoje tem prioridade sobre qualquer atendimento.\n\nO advogado responsável confirma no sistema quando cumprir.' },
  { titulo: 'Recursos e acertos', texto: 'Toda notificação do INSS vira um caso no mesmo dia. Quebra de contrato só com observação descrevendo a situação.' },
];

const versoesRegras: VersaoRegra[] = [
  { numero: 1, itens: REGRAS_V1, publicado_em: diasAtras(400, 9), publicado_por: nomePessoa(EU_ID) },
  { numero: 2, itens: REGRAS_V2, publicado_em: diasAtras(260, 14), publicado_por: nomePessoa(EU_ID) },
  { numero: 3, itens: REGRAS_V3, publicado_em: diasAtras(95, 10), publicado_por: nomePessoa('pes-rafael') },
  { numero: 4, itens: REGRAS_V4, publicado_em: diasAtras(12, 16), publicado_por: nomePessoa(EU_ID) },
];

export const rotasRegras: Rota[] = [
  rota('GET', '/regras', () => {
    const atual = versoesRegras[versoesRegras.length - 1] ?? null;
    return {
      versao: atual,
      versoes: [...versoesRegras].reverse().map(({ numero, publicado_em, publicado_por }) => ({ numero, publicado_em, publicado_por })),
    };
  }),

  rota('GET', '/regras/versoes/:numero', ({ params }) => {
    const v = versoesRegras.find((x) => x.numero === Number(params.numero));
    if (!v) falhar(404, 'nao_encontrado', 'Versão não encontrada.');
    return { versao: v };
  }),

  rota('POST', '/regras', ({ corpo }) => {
    const lista = Array.isArray(corpo?.itens) ? (corpo.itens as Array<Record<string, unknown>>) : null;
    if (!lista || !lista.length) falhar(400, 'dados_invalidos', 'Escreva ao menos uma regra.');
    if (lista.length > 200) falhar(400, 'dados_invalidos', 'No máximo 200 regras.');
    const erros: Record<string, string> = {};
    const itens = lista.map((x, n) => {
      const titulo = texto(x.titulo).replace(/\s+/g, ' ');
      const t = texto(x.texto).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
      if (titulo.length > 120) erros[`itens.${n}.titulo`] = 'Até 120 caracteres.';
      if (t.length < 3) erros[`itens.${n}.texto`] = 'Escreva a regra.';
      else if (t.length > 3000) erros[`itens.${n}.texto`] = 'Até 3.000 caracteres.';
      return titulo ? { titulo, texto: t } : { texto: t };
    });
    if (Object.keys(erros).length) falhar(400, 'dados_invalidos', 'Confira os campos marcados.', erros);
    const atual = versoesRegras[versoesRegras.length - 1];
    const norm = (l: VersaoRegra['itens']) => JSON.stringify(l.map((i) => [i.titulo ?? '', i.texto]));
    if (atual && norm(atual.itens) === norm(itens)) falhar(400, 'sem_mudanca', 'Nada mudou.');
    const numero = (atual?.numero ?? 0) + 1;
    versoesRegras.push({ numero, itens, publicado_em: new Date().toISOString(), publicado_por: nomePessoa(EU_ID) });
    return new RespostaDemo(201, { numero });
  }),
];
