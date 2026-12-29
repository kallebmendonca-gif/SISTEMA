import { consultarCep as consultarCepCompartilhado } from '../../../../../design-system';
import {
  ErroApi,
  requisitarApi,
} from '../../../../../nucleo/servicos/api/clienteApi';
import type {
  CadastroApp,
  CadastroExpressResumo,
  Cliente,
  ConfiguracaoClientesApi,
  TipoDocumento,
  ContagemCadastrosApp,
  DadosFormularioCliente,
  EnderecoCliente,
  EscolaridadeCliente,
  EstadoCivilCliente,
  EventoHistoricoCliente,
  FiltrosCadastroApp,
  FiltrosClientes,
  Localidade,
  NivelGov,
  ReservaExpressCpf,
  RespostaCep,
  RespostaExpress,
  RespostaListaClientes,
  ServicoClienteApiItem,
  SexoCliente,
  SituacaoCadastroApp,
  SituacaoExpressResposta,
  SituacaoGov,
  TipoPendenciaCliente,
  VerificacaoCpfResposta,
  ItemChecklistApp,
  ListaValidacao,
  ArquivoEntrada,
  NovoServicoCliente,
} from '../../tipos';
import {
  formatarEventoHistorico,
  normalizarCanal,
  normalizarOrigem,
  type EventoHistoricoBruto,
} from '../codigosClientes';
import {
  formatarCep,
  formatarCpf,
  formatarTelefone,
  limparCpf,
} from '../regrasClientes';
import { extensaoArquivo } from '../acervoRemoto';
import type { ServicoClientes } from '../ServicoClientes';

interface ServicoClienteDto {
  id: string;
  modulo: string;
  tipo?: string | null;
  chave?: string | null;
  titulo: string;
  situacao: string;
  tom?: string | null;
  setor?: string | null;
  subpasta?: string | null;
  aberto_em?: string | null;
  atualizado_em?: string | null;
  encerrado_em?: string | null;
  do_financeiro?: boolean;
}

const TONS_SERVICO = ['neutro', 'info', 'sucesso', 'alerta', 'perigo'] as const;

interface ClienteListaApiDto {
  id: string;
  cpf: string;
  nome: string;
  telefone?: string | null;
  regiao_id: string;
  regiao_codigo?: string | null;
  regiao_nome?: string | null;
  localidade_id?: string | null;
  localidade_nome?: string | null;
  pasta?: string | null;
  ativo: boolean;
  criado_em: string;
  gov_nivel?: string | null;
  gov_situacao?: string | null;
  tem_senha_gov?: boolean;
  pendencias?: string[] | null;
  servicos?: ServicoClienteDto[];
  origem?: string | null;
  canal?: string | null;
  indicado_por?: string | null;
}

interface ClienteDetalheApiDto extends ClienteListaApiDto {
  pedidos?: { id: string; modulo: string | null; situacao: SituacaoCadastroApp; recebido_em: string }[];
  pode_validar?: boolean;
  rg?: string | null;
  sexo?: string | null;
  nascimento?: string | null;
  estado_civil?: string | null;
  naturalidade?: string | null;
  nome_mae?: string | null;
  nome_pai?: string | null;
  escolaridade?: string | null;
  telefone2?: string | null;
  email?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  endereco?: Partial<EnderecoCliente> | null;
  dados?: Record<string, unknown> | null;
  historico?: EventoHistoricoBruto[];
  pode_editar?: boolean;
  pode_ver_senha?: boolean;
  indicado_por_nome?: string | null;
  /** o agregado de quem indicou (indicou pelo link fixo dele) */
  agregado_nome?: string | null;
  indicado_em?: string | null;
  obs?: string | null;
  atualizado_em?: string | null;
}

interface ReservaCpfApiDto {
  express_id: string;
  nome: string;
  telefone?: string | null;
  obs?: string | null;
  indicado_por_nome: string;
  agregado_nome?: string | null;
  respondido_em: string;
  reserva_ate?: string | null;
  em_cadastro_no_app?: boolean;
  tem_senha?: boolean;
  gov_nivel?: string | null;
  gov_situacao?: string | null;
}

interface ExpressCadastroApiDto {
  id: string;
  situacao: string;
  versao?: number | null;
  devolutiva?: string | null;
  recebido_em: string;
  analisado_em?: string | null;
  analisado_por?: string | null;
  analisado_por_nome?: string | null;
  gov_situacao?: string | null;
  gov_nivel?: string | null;
}

interface ExpressRespostaApiDto {
  id: string;
  nome: string;
  cpf: string;
  telefone?: string | null;
  obs?: string | null;
  indicado_por_nome?: string | null;
  agregado_nome?: string | null;
  regiao_id?: string | null;
  regiao_nome?: string | null;
  respondido_em: string;
  reserva_ate?: string | null;
  situacao: string;
  usado_em?: string | null;
  em_cadastro_no_app?: boolean;
  sem_reserva?:
    | {
        codigo?: string;
        mensagem?: string;
      }
    | string
    | null;
  tem_senha?: boolean;
  gov_nivel?: string | null;
  gov_situacao?: string | null;
  cliente_id?: string | null;
  cadastro?: ExpressCadastroApiDto | null;
}

interface LocalidadeApiDto {
  id: string;
  nome: string;
  regiao_id?: string | null;
  ativa?: boolean;
  clientes?: number | null;
}

interface CadastroAppListaApiDto {
  origem?: string | null;
  servico?: NovoServicoCliente | null;
  id: string;
  registro_app?: string | null;
  versao: number;
  cpf: string;
  nome: string;
  situacao: SituacaoCadastroApp;
  gov_situacao?: string | null;
  gov_nivel?: string | null;
  recebido_em: string;
  devolutiva?: string | null;
  regiao_id: string;
  regiao_codigo?: string | null;
  regiao_nome?: string | null;
  localidade_id?: string | null;
  localidade_nome?: string | null;
  enviado_por?: string | null;
  enviado_por_nome?: string | null;
  arquivos?: number | unknown[] | null;
  cliente_existente_id?: string | null;
}

interface ChecklistApiDto {
  id: string;
  rotulo: string;
  documentos?: string[] | null;
  campos?: string[] | null;
  situacao?: string | null;
  motivo?: string | null;
}

interface ListaValidacaoDto {
  itens?: Array<{ id: string; rotulo: string; documentos?: string[] | null; campos?: string[] | null }> | null;
  documentos?: string[] | null;
}

function mapearListaValidacao(dto: ListaValidacaoDto | null | undefined): ListaValidacao {
  return {
    itens: Array.isArray(dto?.itens)
      ? dto.itens.map((i) => ({
          id: i.id,
          rotulo: i.rotulo,
          documentos: Array.isArray(i.documentos) ? i.documentos : [],
          ...(Array.isArray(i.campos) ? { campos: i.campos } : {}),
        }))
      : [],
    documentos: Array.isArray(dto?.documentos) ? dto.documentos : [],
  };
}

export function mapearChecklistApi(lista?: ChecklistApiDto[] | null): ItemChecklistApp[] {
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((i) => i && typeof i.id === 'string')
    .map((i) => ({
      id: i.id,
      rotulo: i.rotulo ?? i.id,
      documentos: Array.isArray(i.documentos) ? i.documentos : [],
      ...(Array.isArray(i.campos) ? { campos: i.campos } : {}),
      situacao: i.situacao === 'aprovado' || i.situacao === 'reprovado' ? i.situacao : 'pendente',
      motivo: i.situacao === 'reprovado' ? (i.motivo ?? '') : null,
    }));
}

interface CadastroAppDetalheApiDto extends CadastroAppListaApiDto {
  dados?: Record<string, unknown> | null;
  checklist?: ChecklistApiDto[] | null;
  checklist_modelo?: Array<{ id: string; rotulo: string; documentos?: string[] | null; campos?: string[] | null }> | null;
  pasta_final?: string | null;
  arquivos_finais?: Array<{
    chave?: string;
    nome: string;
    sha256?: string;
    tamanho?: number;
  }> | null;
  tem_senha_gov?: boolean;
  analisado_em?: string | null;
  analisado_por?: string | null;
  analisado_por_nome?: string | null;
  anteriores?: Array<{
    versao: number;
    situacao: string;
    devolutiva?: string | null;
    analisado_em?: string | null;
    checklist?: Array<{ id: string; situacao: string; motivo?: string | null }> | null;
  }> | null;
}

function apenasDigitos(valor?: string | null): string {
  return (valor ?? '').replace(/\D/g, '');
}

function normalizarNivelGov(valor?: string | null): NivelGov {
  if (
    valor === 'ouro' ||
    valor === 'prata' ||
    valor === 'bronze' ||
    valor === 'nao_identificado'
  ) {
    return valor;
  }
  return 'nao_identificado';
}

function normalizarSituacaoGov(valor?: string | null): SituacaoGov {
  if (
    valor === 'aguardando' ||
    valor === 'aprovado' ||
    valor === 'senha_incorreta' ||
    valor === '2fa_ativo' ||
    valor === 'conta_bronze'
  ) {
    return valor;
  }
  if (valor === 'ok') return 'aprovado';
  return 'aguardando';
}

function normalizarNivelGovOpcional(valor?: string | null): NivelGov | null {
  if (
    valor === 'ouro' ||
    valor === 'prata' ||
    valor === 'bronze' ||
    valor === 'nao_identificado'
  ) {
    return valor;
  }
  return null;
}

function normalizarSituacaoGovOpcional(
  valor?: string | null,
): SituacaoGov | null {
  if (
    valor === 'aguardando' ||
    valor === 'aprovado' ||
    valor === 'senha_incorreta' ||
    valor === '2fa_ativo' ||
    valor === 'conta_bronze'
  ) {
    return valor;
  }
  if (valor === 'ok') return 'aprovado';
  return null;
}

function normalizarSituacaoExpress(
  valor?: string | null,
): SituacaoExpressResposta {
  if (
    valor === 'reservado' ||
    valor === 'reserva_vencida' ||
    valor === 'sem_reserva' ||
    valor === 'concluido'
  ) {
    return valor;
  }
  return 'reservado';
}

function normalizarSituacaoCadastroApp(valor?: string | null): SituacaoCadastroApp {
  if (
    valor === 'em_analise' ||
    valor === 'aprovado' ||
    valor === 'devolvido' ||
    valor === 'encerrado'
  ) {
    return valor;
  }
  return 'em_analise';
}

function mapearCadastroExpressApi(
  dto?: ExpressCadastroApiDto | null,
): CadastroExpressResumo | null {
  if (!dto || !dto.id) return null;
  return {
    id: dto.id,
    situacao: normalizarSituacaoCadastroApp(dto.situacao),
    versao: typeof dto.versao === 'number' && dto.versao > 0 ? dto.versao : 1,
    devolutiva: dto.devolutiva ?? null,
    recebidoEm: dto.recebido_em,
    analisadoEm: dto.analisado_em ?? null,
    analisadoPor: dto.analisado_por ?? dto.analisado_por_nome ?? null,
    govSituacao: normalizarSituacaoGovOpcional(dto.gov_situacao),
    govNivel: normalizarNivelGovOpcional(dto.gov_nivel),
  };
}

export function mapearRespostaExpressApi(
  dto: ExpressRespostaApiDto,
): RespostaExpress {
  const cadastro = mapearCadastroExpressApi(dto.cadastro);
  // a conta gov.br vem do cadastro que o APP mandou
  const govNivel = cadastro?.govNivel ?? null;
  const govSituacao = cadastro?.govSituacao ?? null;
  const govConferido = Boolean(govNivel || govSituacao);

  let semReserva: RespostaExpress['semReserva'] = null;
  if (dto.sem_reserva) {
    if (typeof dto.sem_reserva === 'string') {
      semReserva = { mensagem: dto.sem_reserva };
    } else if (
      typeof dto.sem_reserva === 'object' &&
      typeof dto.sem_reserva.mensagem === 'string' &&
      dto.sem_reserva.mensagem.trim()
    ) {
      semReserva = {
        codigo: dto.sem_reserva.codigo,
        mensagem: dto.sem_reserva.mensagem.trim(),
      };
    }
  }

  return {
    id: dto.id,
    nome: dto.nome,
    cpf: formatarCpf(dto.cpf),
    telefone: dto.telefone ? formatarTelefone(dto.telefone) : '',
    obs: dto.obs ?? null,
    indicadoPorNome: comAgregado(dto.indicado_por_nome?.trim() || '—', dto.agregado_nome),
    regiaoId: dto.regiao_id ?? null,
    regiaoNome: dto.regiao_nome ?? null,
    respondidoEm: dto.respondido_em,
    reservaAte: dto.reserva_ate ?? null,
    situacao: normalizarSituacaoExpress(dto.situacao),
    emCadastroNoApp: Boolean(dto.em_cadastro_no_app),
    usadoEm: dto.usado_em ?? null,
    semReserva,
    temSenha: Boolean(dto.tem_senha),
    govNivel,
    govSituacao,
    govConferido,
    clienteId: dto.cliente_id ?? null,
    cadastro,
  };
}

/** a indicação pelo agregado é dos dois: quem indicou e o agregado */
function comAgregado(nome: string, agregado?: string | null): string {
  return agregado ? `${nome} · ${agregado}` : nome;
}

function mapearReservaCpfApi(
  dto?: ReservaCpfApiDto | null,
): ReservaExpressCpf | null {
  if (!dto || !dto.express_id) return null;
  return {
    expressId: dto.express_id,
    nome: dto.nome ?? '',
    telefone: dto.telefone ? formatarTelefone(dto.telefone) : undefined,
    obs: dto.obs ?? null,
    indicadoPorNome: comAgregado(dto.indicado_por_nome ?? '', dto.agregado_nome),
    respondidoEm: dto.respondido_em ?? '',
    reservaAte: dto.reserva_ate ?? null,
    emCadastroNoApp: Boolean(dto.em_cadastro_no_app),
    temSenha: Boolean(dto.tem_senha),
  };
}

function normalizarPendencias(lista?: string[] | null): TipoPendenciaCliente[] {
  if (!Array.isArray(lista)) return [];
  const validas: TipoPendenciaCliente[] = [];
  for (const item of lista) {
    if (
      item === 'gov_pendente' ||
      item === 'gov_nivel_baixo' ||
      item === 'saldo_devedor'
    ) {
      validas.push(item);
    }
  }
  return validas;
}

function normalizarEnderecoDeCampos(
  fonte: {
    cep?: string | null;
    logradouro?: string | null;
    numero?: string | null;
    complemento?: string | null;
    bairro?: string | null;
    cidade?: string | null;
    uf?: string | null;
  },
  fallback?: Partial<EnderecoCliente> | null,
): EnderecoCliente | undefined {
  const cepBruto = fonte.cep ?? fallback?.cep ?? '';
  const logradouro = fonte.logradouro ?? fallback?.logradouro ?? '';
  const numero = fonte.numero ?? fallback?.numero ?? '';
  const complemento = fonte.complemento ?? fallback?.complemento ?? undefined;
  const bairro = fonte.bairro ?? fallback?.bairro ?? '';
  const cidade = fonte.cidade ?? fallback?.cidade ?? '';
  const uf = fonte.uf ?? fallback?.uf ?? '';

  const endereco: EnderecoCliente = {
    cep: cepBruto ? formatarCep(cepBruto) : '',
    logradouro,
    numero,
    complemento: complemento || undefined,
    bairro,
    cidade,
    uf,
  };

  const temAlgum = Boolean(
    endereco.cep ||
      endereco.logradouro ||
      endereco.numero ||
      endereco.complemento ||
      endereco.bairro ||
      endereco.cidade ||
      endereco.uf,
  );
  return temAlgum ? endereco : undefined;
}

function mapearServicos(lista?: ServicoClienteDto[]): ServicoClienteApiItem[] {
  if (!Array.isArray(lista)) return [];
  return lista.map((s) => {
    return {
      id: s.id,
      modulo: s.modulo,
      tipo: s.tipo ?? undefined,
      chave: s.chave ?? undefined,
      titulo: s.titulo,
      situacao: s.situacao,
      tom: (TONS_SERVICO as readonly string[]).includes(s.tom ?? '')
        ? (s.tom as ServicoClienteApiItem['tom'])
        : 'neutro',
      setor: s.setor ?? null,
      subpasta: s.subpasta ?? null,
      abertoEm: s.aberto_em ?? undefined,
      atualizadoEm: s.atualizado_em ?? undefined,
      encerradoEm: s.encerrado_em ?? null,
      doFinanceiro: Boolean(s.do_financeiro),
    };
  });
}

function mapearLocalidadeDto(dto: LocalidadeApiDto): Localidade {
  return {
    id: dto.id,
    nome: dto.nome,
    regiaoId: dto.regiao_id ?? undefined,
    ativa: dto.ativa !== false,
    clientes: typeof dto.clientes === 'number' ? dto.clientes : undefined,
  };
}

export function mapearClienteListaApi(
  escritorioId: string,
  dto: ClienteListaApiDto,
): Cliente {
  const nivel = normalizarNivelGov(dto.gov_nivel);
  const situacaoGov = normalizarSituacaoGov(dto.gov_situacao);
  const temSenha =
    dto.tem_senha_gov !== undefined
      ? Boolean(dto.tem_senha_gov)
      : Boolean(dto.gov_situacao || dto.gov_nivel);

  return {
    id: dto.id,
    escritorioId,
    cpf: formatarCpf(dto.cpf),
    nome: dto.nome,
    telefone: dto.telefone ? formatarTelefone(dto.telefone) : '',
    regiaoId: dto.regiao_id,
    regiaoCodigo: dto.regiao_codigo ?? undefined,
    regiaoNome: dto.regiao_nome ?? undefined,
    localidadeId: dto.localidade_id ?? undefined,
    localidadeNome: dto.localidade_nome ?? undefined,
    pastaServidor: dto.pasta ?? undefined,
    situacao: dto.ativo === false ? 'inativo' : 'ativo',
    senhaGov: {
      definida: temSenha,
      nivel,
      situacao: situacaoGov,
    },
    pendencias: normalizarPendencias(dto.pendencias),
    servicos: mapearServicos(dto.servicos),
    origem: normalizarOrigem(dto.origem),
    canal: normalizarCanal(dto.canal),
    indicadoPorId: dto.indicado_por ?? undefined,
    criadoEm: dto.criado_em,
  };
}

function lerTexto(
  direto: unknown,
  fallback?: unknown,
): string | undefined {
  if (typeof direto === 'string' && direto.trim().length > 0) return direto;
  if (typeof fallback === 'string' && fallback.trim().length > 0) {
    return fallback;
  }
  return undefined;
}

export function mapearClienteDetalheApi(
  escritorioId: string,
  dto: ClienteDetalheApiDto,
): Cliente {
  const base = mapearClienteListaApi(escritorioId, dto);
  const extras =
    dto.dados && typeof dto.dados === 'object' ? dto.dados : {};

  const historico: EventoHistoricoCliente[] = Array.isArray(dto.historico)
    ? dto.historico.map((item, idx) =>
        formatarEventoHistorico(dto.id, item, idx),
      )
    : [];

  const telefone2Bruto = lerTexto(dto.telefone2, extras.telefone2);

  return {
    ...base,
    rg: lerTexto(dto.rg, extras.rg),
    // vem com hora; o campo de data só aceita o dia
    nascimento: lerTexto(dto.nascimento, extras.nascimento)?.slice(0, 10),
    sexo: lerTexto(dto.sexo, extras.sexo) as SexoCliente | undefined,
    estadoCivil: lerTexto(
      dto.estado_civil,
      extras.estado_civil ?? extras.estadoCivil,
    ) as EstadoCivilCliente | undefined,
    naturalidade: lerTexto(dto.naturalidade, extras.naturalidade),
    nomeMae: lerTexto(dto.nome_mae, extras.nome_mae ?? extras.nomeMae),
    nomePai: lerTexto(dto.nome_pai, extras.nome_pai ?? extras.nomePai),
    escolaridade: lerTexto(dto.escolaridade, extras.escolaridade) as
      | EscolaridadeCliente
      | undefined,
    telefone2: telefone2Bruto ? formatarTelefone(telefone2Bruto) : undefined,
    email: lerTexto(dto.email, extras.email),
    endereco: normalizarEnderecoDeCampos(
      {
        cep: dto.cep,
        logradouro: dto.logradouro,
        numero: dto.numero,
        complemento: dto.complemento,
        bairro: dto.bairro,
        cidade: dto.cidade,
        uf: dto.uf,
      },
      dto.endereco,
    ),
    localidadeId:
      dto.localidade_id ??
      (typeof extras.localidade_id === 'string'
        ? extras.localidade_id
        : undefined),
    localidadeNome:
      dto.localidade_nome ??
      (typeof extras.localidade_nome === 'string'
        ? extras.localidade_nome
        : typeof extras.localidade === 'string'
          ? extras.localidade
          : undefined),
    historico,
    podeEditar:
      typeof dto.pode_editar === 'boolean' ? dto.pode_editar : undefined,
    pedidos: (dto.pedidos ?? []).map((p) => ({ id: p.id, modulo: p.modulo, situacao: p.situacao, recebidoEm: p.recebido_em })),
    podeValidar: dto.pode_validar,
    podeVerSenha:
      typeof dto.pode_ver_senha === 'boolean' ? dto.pode_ver_senha : undefined,
    indicadoPorNome: (() => {
      const nome = lerTexto(dto.indicado_por_nome, extras.indicado_por_nome);
      return nome ? comAgregado(nome, dto.agregado_nome) : nome;
    })(),
    indicadoEm: lerTexto(dto.indicado_em, extras.indicado_em),
    obs: lerTexto(dto.obs, extras.obs),
    atualizadoEm: dto.atualizado_em ?? undefined,
  };
}

export function mapearCadastroAppListaApi(
  escritorioId: string,
  dto: CadastroAppListaApiDto,
): CadastroApp {
  const qtdArquivos = Array.isArray(dto.arquivos)
    ? dto.arquivos.length
    : typeof dto.arquivos === 'number'
      ? dto.arquivos
      : 0;

  return {
    id: dto.id,
    escritorioId,
    origem: (['app', 'base', 'ficha'] as const).find((o) => o === dto.origem) ?? 'app',
    servico: dto.servico ?? null,
    registroApp: dto.registro_app ?? undefined,
    versao: dto.versao,
    recebidoEm: dto.recebido_em,
    enviadoPorId: dto.enviado_por ?? '',
    enviadoPorNome: dto.enviado_por_nome ?? '—',
    regiaoId: dto.regiao_id,
    regiaoCodigo: dto.regiao_codigo ?? undefined,
    regiaoNome: dto.regiao_nome ?? undefined,
    localidadeId: dto.localidade_id ?? undefined,
    localidadeNome: dto.localidade_nome ?? undefined,
    situacao: dto.situacao,
    clienteExistenteId: dto.cliente_existente_id ?? undefined,
    cpf: formatarCpf(dto.cpf),
    nome: dto.nome,
    telefone: '',
    govNivel: normalizarNivelGov(dto.gov_nivel),
    govSituacao: normalizarSituacaoGov(dto.gov_situacao),
    devolutiva: dto.devolutiva ?? null,
    qtdArquivos,
    checklist: [],
  };
}

export function mapearCadastroAppDetalheApi(
  escritorioId: string,
  dto: CadastroAppDetalheApiDto,
): CadastroApp {
  const base = mapearCadastroAppListaApi(escritorioId, dto);
  const dados = dto.dados && typeof dto.dados === 'object' ? dto.dados : {};
  const endObj =
    dados.endereco && typeof dados.endereco === 'object'
      ? (dados.endereco as Partial<EnderecoCliente>)
      : null;

  const modelo = Array.isArray(dto.checklist_modelo)
    ? dto.checklist_modelo.map((m) => ({
        id: m.id,
        rotulo: m.rotulo,
        documentos: Array.isArray(m.documentos) ? m.documentos : [],
        ...(Array.isArray(m.campos) ? { campos: m.campos } : {}),
      }))
    : [];
  const checklist = mapearChecklistApi(dto.checklist);

  const tel1 = lerTexto(dados.telefone);
  const tel2 = lerTexto(dados.telefone2);

  return {
    ...base,
    localidadeId: base.localidadeId ?? lerTexto(dados.localidade_id),
    localidadeNome:
      base.localidadeNome ??
      lerTexto(dados.localidade_nome, dados.localidade),
    telefone: tel1 ? formatarTelefone(tel1) : '',
    telefone2: tel2 ? formatarTelefone(tel2) : undefined,
    email: lerTexto(dados.email),
    rg: lerTexto(dados.rg),
    nascimento: lerTexto(dados.nascimento),
    sexo: lerTexto(dados.sexo) as SexoCliente | undefined,
    estadoCivil: lerTexto(dados.estado_civil) as EstadoCivilCliente | undefined,
    naturalidade: lerTexto(dados.naturalidade),
    nomeMae: lerTexto(dados.nome_mae),
    nomePai: lerTexto(dados.nome_pai),
    escolaridade: lerTexto(dados.escolaridade) as
      | EscolaridadeCliente
      | undefined,
    endereco: normalizarEnderecoDeCampos(
      {
        cep: lerTexto(dados.cep),
        logradouro: lerTexto(dados.logradouro),
        numero: lerTexto(dados.numero),
        complemento: lerTexto(dados.complemento),
        bairro: lerTexto(dados.bairro),
        cidade: lerTexto(dados.cidade),
        uf: lerTexto(dados.uf),
      },
      endObj,
    ),
    temSenhaGov: dto.tem_senha_gov,
    pastaFinal: dto.pasta_final ?? null,
    arquivosFinais: Array.isArray(dto.arquivos_finais)
      ? dto.arquivos_finais.map((arq, idx) => ({
          chave: arq.chave || `arq-${idx}-${arq.nome}`,
          nome: arq.nome,
          sha256: arq.sha256,
          tamanho: typeof arq.tamanho === 'number' ? arq.tamanho : undefined,
        }))
      : [],
    qtdArquivos: Array.isArray(dto.arquivos_finais)
      ? dto.arquivos_finais.length
      : base.qtdArquivos,
    checklistModelo: modelo,
    checklist,
    analisadoEm: dto.analisado_em ?? null,
    analisadoPorNome: dto.analisado_por_nome ?? dto.analisado_por ?? null,
    anteriores: Array.isArray(dto.anteriores)
      ? dto.anteriores.map((ant) => ({
          versao: ant.versao,
          situacao: ant.situacao,
          devolutiva: ant.devolutiva ?? null,
          analisadoEm: ant.analisado_em ?? null,
          reprovados: (ant.checklist ?? [])
            .filter((i) => i.situacao === 'reprovado')
            .map((i) => ({ id: i.id, motivo: i.motivo?.trim() ?? '' })),
        }))
      : [],
  };
}

export function montarQueryListaClientes(
  filtros?: FiltrosClientes,
): string {
  const params = new URLSearchParams();
  if (filtros?.busca?.trim()) params.set('busca', filtros.busca.trim());
  if (filtros?.regiaoId) params.set('regiao_id', filtros.regiaoId);
  if (filtros?.localidadeId) params.set('localidade_id', filtros.localidadeId);
  if (filtros?.situacao) params.set('situacao', filtros.situacao);
  if (filtros?.nivelGov) params.set('nivel_gov', filtros.nivelGov);
  if (filtros?.situacaoGov) params.set('situacao_gov', filtros.situacaoGov);
  if (filtros?.pendencia) params.set('pendencia', filtros.pendencia);
  if (filtros?.origem) params.set('origem', filtros.origem);
  if (filtros?.indicadoPor) params.set('indicado_por', filtros.indicadoPor);
  if (filtros?.pagina && filtros.pagina > 0) {
    params.set('pagina', String(filtros.pagina));
  }
  if (filtros?.porPagina && filtros.porPagina > 0) {
    params.set('por_pagina', String(filtros.porPagina));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function montarPayloadCriacaoCliente(
  dados: DadosFormularioCliente,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    cpf: limparCpf(dados.cpf),
    nome: dados.nome.trim(),
    regiao_id: dados.regiaoId,
  };

  if (dados.localidadeNova?.trim()) {
    payload.localidade_nova = dados.localidadeNova.trim();
  } else if (dados.localidadeId) {
    payload.localidade_id = dados.localidadeId;
  }

  if (dados.rg?.trim()) payload.rg = dados.rg.trim();
  if (dados.sexo) payload.sexo = dados.sexo;
  if (dados.nascimento?.trim()) payload.nascimento = dados.nascimento.trim();
  if (dados.estadoCivil) payload.estado_civil = dados.estadoCivil;
  if (dados.naturalidade?.trim()) {
    payload.naturalidade = dados.naturalidade.trim();
  }
  if (dados.nomeMae?.trim()) payload.nome_mae = dados.nomeMae.trim();
  if (dados.nomePai?.trim()) payload.nome_pai = dados.nomePai.trim();
  if (dados.escolaridade) payload.escolaridade = dados.escolaridade;
  if (dados.telefone?.trim()) payload.telefone = dados.telefone.trim();
  if (dados.telefone2?.trim()) payload.telefone2 = dados.telefone2.trim();
  if (dados.email?.trim()) payload.email = dados.email.trim();

  if (dados.endereco?.cep?.trim()) payload.cep = dados.endereco.cep.trim();
  if (dados.endereco?.logradouro?.trim()) {
    payload.logradouro = dados.endereco.logradouro.trim();
  }
  if (dados.endereco?.numero?.trim()) {
    payload.numero = dados.endereco.numero.trim();
  }
  if (dados.endereco?.complemento?.trim()) {
    payload.complemento = dados.endereco.complemento.trim();
  }
  if (dados.endereco?.bairro?.trim()) {
    payload.bairro = dados.endereco.bairro.trim();
  }
  if (dados.endereco?.cidade?.trim()) {
    payload.cidade = dados.endereco.cidade.trim();
  }
  if (dados.endereco?.uf?.trim()) payload.uf = dados.endereco.uf.trim();
  if (dados.obs?.trim()) payload.obs = dados.obs.trim();

  if (dados.expressId) {
    payload.express_id = dados.expressId;
  }

  if (dados.expressId && dados.usaSenhaExpress) {
    const senhaGovObj: Record<string, string> = {
      nivel: dados.senhaGovNivel ?? 'nao_identificado',
      situacao: dados.senhaGovSituacao ?? 'aguardando',
    };
    if (dados.senhaExpressAlterada && (dados.senhaGovTexto ?? '').length > 0) {
      senhaGovObj.senha = dados.senhaGovTexto ?? '';
    }
    payload.senha_gov = senhaGovObj;
  } else {
    payload.senha_gov = {
      senha: dados.senhaGovTexto ?? '',
      nivel: dados.senhaGovNivel ?? 'nao_identificado',
      situacao: dados.senhaGovSituacao ?? 'aguardando',
    };
  }

  return payload;
}

export function montarPayloadAlteracoesCliente(
  dados: DadosFormularioCliente,
  anterior?: Cliente | null,
): Record<string, unknown> {
  const ativoNovo = dados.situacao !== 'inativo';

  if (!anterior) {
    const completo = montarPayloadCriacaoCliente(dados);
    delete completo.cpf;
    delete completo.senha_gov;
    return { ...completo, ativo: ativoNovo };
  }

  const alteracoes: Record<string, unknown> = {};

  const compararTexto = (
    chaveApi: string,
    novoValor: string | undefined,
    anteriorValor: string | undefined,
  ) => {
    const n = (novoValor ?? '').trim();
    const a = (anteriorValor ?? '').trim();
    if (n !== a) {
      alteracoes[chaveApi] = n.length > 0 ? n : null;
    }
  };

  const compararDigitos = (
    chaveApi: string,
    novoValor: string | undefined,
    anteriorValor: string | undefined,
  ) => {
    const nDig = apenasDigitos(novoValor);
    const aDig = apenasDigitos(anteriorValor);
    if (nDig !== aDig) {
      const n = (novoValor ?? '').trim();
      alteracoes[chaveApi] = n.length > 0 ? n : null;
    }
  };

  if (dados.nome.trim() !== anterior.nome.trim()) {
    alteracoes.nome = dados.nome.trim();
  }
  compararTexto('rg', dados.rg, anterior.rg);
  compararTexto('sexo', dados.sexo, anterior.sexo);
  compararTexto('nascimento', dados.nascimento, anterior.nascimento);
  compararTexto('estado_civil', dados.estadoCivil, anterior.estadoCivil);
  compararTexto('naturalidade', dados.naturalidade, anterior.naturalidade);
  compararTexto('nome_mae', dados.nomeMae, anterior.nomeMae);
  compararTexto('nome_pai', dados.nomePai, anterior.nomePai);
  compararTexto('escolaridade', dados.escolaridade, anterior.escolaridade);

  compararDigitos('telefone', dados.telefone, anterior.telefone);
  compararDigitos('telefone2', dados.telefone2, anterior.telefone2);
  compararTexto('email', dados.email, anterior.email);

  compararDigitos('cep', dados.endereco?.cep, anterior.endereco?.cep);
  compararTexto(
    'logradouro',
    dados.endereco?.logradouro,
    anterior.endereco?.logradouro,
  );
  compararTexto('numero', dados.endereco?.numero, anterior.endereco?.numero);
  compararTexto(
    'complemento',
    dados.endereco?.complemento,
    anterior.endereco?.complemento,
  );
  compararTexto('bairro', dados.endereco?.bairro, anterior.endereco?.bairro);
  compararTexto('cidade', dados.endereco?.cidade, anterior.endereco?.cidade);
  compararTexto('uf', dados.endereco?.uf, anterior.endereco?.uf);

  if (dados.regiaoId !== anterior.regiaoId) {
    alteracoes.regiao_id = dados.regiaoId;
  }

  if (dados.localidadeNova?.trim()) {
    alteracoes.localidade_nova = dados.localidadeNova.trim();
  } else if ((dados.localidadeId ?? '') !== (anterior.localidadeId ?? '')) {
    alteracoes.localidade_id = dados.localidadeId || null;
  }

  compararTexto('obs', dados.obs, anterior.obs);

  if (ativoNovo !== (anterior.situacao !== 'inativo')) {
    alteracoes.ativo = ativoNovo;
  }

  return alteracoes;
}

export const servicoClientesApi: ServicoClientes = {
  async listar(escritorioId, filtros) {
    const qs = montarQueryListaClientes(filtros);
    const resposta = await requisitarApi<{
      clientes: ClienteListaApiDto[];
      total?: number;
      pagina?: number;
      por_pagina?: number;
    }>(`/clientes${qs}`, { signal: filtros?.signal });

    const lista = Array.isArray(resposta?.clientes) ? resposta.clientes : [];
    const clientes = lista.map((dto) =>
      mapearClienteListaApi(escritorioId, dto),
    );
    const total =
      typeof resposta?.total === 'number' ? resposta.total : clientes.length;
    const pagina =
      typeof resposta?.pagina === 'number'
        ? resposta.pagina
        : (filtros?.pagina ?? 1);
    const porPagina =
      typeof resposta?.por_pagina === 'number'
        ? resposta.por_pagina
        : (filtros?.porPagina ?? 50);

    return { clientes, total, pagina, porPagina };
  },

  async listarTodosParaExportacao(escritorioId, filtros) {
    const acumulados: Cliente[] = [];
    const porPagina = 1000;
    let pagina = 1;
    let total = Number.POSITIVE_INFINITY;

    while (acumulados.length < total && pagina <= 50) {
      const resp = await this.listar(escritorioId, {
        ...filtros,
        pagina,
        porPagina,
      });
      acumulados.push(...resp.clientes);
      total = resp.total;
      if (resp.clientes.length < porPagina || resp.clientes.length === 0) {
        break;
      }
      pagina += 1;
    }

    return acumulados;
  },

  async verificarCpf(_escritorioId, cpf) {
    const digitos = limparCpf(cpf);
    if (digitos.length !== 11) {
      return { cliente: null, reserva: null };
    }
    const resposta = await requisitarApi<{
      cliente?: VerificacaoCpfResposta['cliente'];
      reserva?: ReservaCpfApiDto | null;
    }>(`/clientes/cpf/${encodeURIComponent(digitos)}`);
    return {
      cliente: resposta?.cliente ?? null,
      reserva: mapearReservaCpfApi(resposta?.reserva),
    };
  },

  async obter(escritorioId, clienteId) {
    try {
      const resposta = await requisitarApi<{ cliente: ClienteDetalheApiDto }>(
        `/clientes/${encodeURIComponent(clienteId)}`,
      );
      if (!resposta?.cliente) return null;
      return mapearClienteDetalheApi(escritorioId, resposta.cliente);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 404) {
        return null;
      }
      throw erro;
    }
  },

  async criar(_escritorioId, dados) {
    const payload = montarPayloadCriacaoCliente(dados);
    const resposta = await requisitarApi<{ cliente_id: string }>('/clientes', {
      metodo: 'POST',
      corpo: payload,
    });
    return { clienteId: resposta.cliente_id };
  },

  async atualizar(_escritorioId, clienteId, dados, anterior) {
    const alteracoes = montarPayloadAlteracoesCliente(dados, anterior);
    if (Object.keys(alteracoes).length > 0) {
      await requisitarApi<{ cliente_id?: string }>(
        `/clientes/${encodeURIComponent(clienteId)}`,
        {
          metodo: 'PATCH',
          corpo: alteracoes,
        },
      );
    }
    return { clienteId };
  },

  async atualizarSenhaGov(_escritorioId, clienteId, payload) {
    const corpo: Record<string, string> = {};
    if (payload.senha !== undefined && payload.senha.length > 0) {
      corpo.senha = payload.senha;
    }
    if (payload.nivel !== undefined) {
      corpo.nivel = payload.nivel;
    }
    if (payload.situacao !== undefined) {
      corpo.situacao = payload.situacao;
    }
    if (Object.keys(corpo).length === 0) return;

    await requisitarApi(
      `/clientes/${encodeURIComponent(clienteId)}/senha-gov`,
      {
        metodo: 'PATCH',
        corpo,
      },
    );
  },

  async revelarSenhaGov(_escritorioId, clienteId) {
    const resposta = await requisitarApi<{ senha: string }>(
      `/clientes/${encodeURIComponent(clienteId)}/senha-gov/revelar`,
      { metodo: 'POST' },
    );
    return { senha: resposta.senha };
  },

  async listarLocalidades(_escritorioId, regiaoId, opcoes) {
    if (!regiaoId) return [];
    const params = new URLSearchParams({ regiao_id: regiaoId });
    if (opcoes?.todas) params.set('todas', '1');
    const resposta = await requisitarApi<
      LocalidadeApiDto[] | { localidades: LocalidadeApiDto[] }
    >(`/localidades?${params.toString()}`, { signal: opcoes?.signal });

    const lista = Array.isArray(resposta)
      ? resposta
      : Array.isArray(resposta?.localidades)
        ? resposta.localidades
        : [];
    return lista.map(mapearLocalidadeDto);
  },

  async criarLocalidade(_escritorioId, regiaoId, nome) {
    const resposta = await requisitarApi<
      LocalidadeApiDto | { localidade: LocalidadeApiDto }
    >('/localidades', {
      metodo: 'POST',
      corpo: { regiao_id: regiaoId, nome: nome.trim() },
    });
    const dto =
      'localidade' in resposta && resposta.localidade
        ? resposta.localidade
        : (resposta as LocalidadeApiDto);
    return mapearLocalidadeDto(dto);
  },

  async atualizarLocalidade(_escritorioId, localidadeId, payload) {
    const corpo: Record<string, unknown> = {};
    if (payload.nome !== undefined) corpo.nome = payload.nome.trim();
    if (payload.ativa !== undefined) corpo.ativa = payload.ativa;
    const resposta = await requisitarApi<
      LocalidadeApiDto | { localidade: LocalidadeApiDto }
    >(`/localidades/${encodeURIComponent(localidadeId)}`, {
      metodo: 'PATCH',
      corpo,
    });
    const dto =
      resposta && 'localidade' in resposta && resposta.localidade
        ? resposta.localidade
        : (resposta as LocalidadeApiDto);
    return mapearLocalidadeDto(dto);
  },

  async contarCadastrosApp(_escritorioId) {
    const resposta = await requisitarApi<{
      em_analise?: number;
      devolvido?: number;
    }>('/cadastros-app/contagem');
    return {
      emAnalise:
        typeof resposta?.em_analise === 'number' ? resposta.em_analise : 0,
      devolvido:
        typeof resposta?.devolvido === 'number' ? resposta.devolvido : 0,
    };
  },

  async listarCadastrosApp(escritorioId, filtros) {
    const params = new URLSearchParams();
    params.set('situacao', filtros?.situacao || 'todas');
    if (filtros?.regiaoId) params.set('regiao_id', filtros.regiaoId);
    if (filtros?.enviadoPor) params.set('enviado_por', filtros.enviadoPor);

    const resposta = await requisitarApi<{
      cadastros: CadastroAppListaApiDto[];
    }>(`/cadastros-app?${params.toString()}`, { signal: filtros?.signal });
    const lista = Array.isArray(resposta?.cadastros) ? resposta.cadastros : [];
    return lista.map((dto) => mapearCadastroAppListaApi(escritorioId, dto));
  },

  async obterCadastroApp(escritorioId, cadastroId) {
    try {
      const resposta = await requisitarApi<{
        cadastro: CadastroAppDetalheApiDto;
      }>(`/cadastros-app/${encodeURIComponent(cadastroId)}`);
      if (!resposta?.cadastro) return null;
      return mapearCadastroAppDetalheApi(escritorioId, resposta.cadastro);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 404) {
        return null;
      }
      throw erro;
    }
  },

  async salvarChecklistApp(_escritorioId, cadastroId, checklist) {
    const resposta = await requisitarApi<{ checklist?: ChecklistApiDto[] }>(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/checklist`,
      {
        metodo: 'PATCH',
        corpo: { checklist },
      },
    );
    return mapearChecklistApi(resposta?.checklist);
  },

  async aprovar(_escritorioId, cadastroId, opcoes) {
    const corpo: Record<string, unknown> = {};
    if (opcoes?.checklist) corpo.checklist = opcoes.checklist;
    if (opcoes?.rgp) corpo.rgp = opcoes.rgp;
    if (opcoes?.servico) corpo.servico = opcoes.servico;
    if (opcoes?.localidadeNova?.trim()) {
      corpo.localidade_nova = opcoes.localidadeNova.trim();
    } else if (opcoes?.localidadeId) {
      corpo.localidade_id = opcoes.localidadeId;
    }

    const resposta = await requisitarApi<{
      cliente_id: string;
      atualizado?: boolean;
    }>(`/cadastros-app/${encodeURIComponent(cadastroId)}/aprovar`, {
      metodo: 'POST',
      corpo,
    });
    return {
      clienteId: resposta.cliente_id,
      atualizado: resposta.atualizado,
    };
  },

  async devolver(_escritorioId, cadastroId, texto, checklist) {
    return requisitarApi<{ situacao: string }>(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/devolver`,
      {
        metodo: 'POST',
        corpo: checklist ? { texto, checklist } : { texto },
      },
    );
  },

  async encerrar(_escritorioId, cadastroId, texto) {
    return requisitarApi<{ situacao: string }>(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/encerrar`,
      {
        metodo: 'POST',
        corpo: { texto },
      },
    );
  },

  async contarExpressRespostas(_escritorioId) {
    const resposta = await requisitarApi<{ reservado?: number }>(
      '/express-respostas/contagem',
    );
    return {
      reservado:
        typeof resposta?.reservado === 'number' ? resposta.reservado : 0,
    };
  },

  async listarExpressRespostas(_escritorioId, filtros) {
    const params = new URLSearchParams();
    params.set('situacao', filtros?.situacao || 'reservado');
    if (filtros?.busca?.trim()) {
      params.set('busca', filtros.busca.trim());
    }
    const resposta = await requisitarApi<{
      respostas?: ExpressRespostaApiDto[];
    }>(`/express-respostas?${params.toString()}`, {
      signal: filtros?.signal,
    });
    const lista = Array.isArray(resposta?.respostas) ? resposta.respostas : [];
    return lista.map(mapearRespostaExpressApi);
  },

  async obterExpressResposta(_escritorioId, respostaId) {
    try {
      const resposta = await requisitarApi<{ resposta?: ExpressRespostaApiDto }>(
        `/express-respostas/${encodeURIComponent(respostaId)}`,
      );
      if (!resposta?.resposta) return null;
      return mapearRespostaExpressApi(resposta.resposta);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 404) {
        return null;
      }
      throw erro;
    }
  },

  async atualizarRegiaoExpressResposta(_escritorioId, respostaId, regiaoId) {
    const resposta = await requisitarApi<{ resposta: ExpressRespostaApiDto }>(
      `/express-respostas/${encodeURIComponent(respostaId)}`,
      {
        metodo: 'PATCH',
        corpo: { regiao_id: regiaoId },
      },
    );
    return mapearRespostaExpressApi(resposta.resposta);
  },

  async revelarSenhaExpress(_escritorioId, respostaId) {
    const resposta = await requisitarApi<{ senha_gov: string }>(
      `/express-respostas/${encodeURIComponent(respostaId)}/senha-gov/revelar`,
      { metodo: 'POST' },
    );
    return { senhaGov: resposta.senha_gov };
  },

  async revelarSenhaCadastroApp(_escritorioId, cadastroId) {
    const resposta = await requisitarApi<{ senha_gov: string }>(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/senha-gov/revelar`,
      { metodo: 'POST' },
    );
    return { senhaGov: resposta.senha_gov };
  },

  async obterConfiguracao(_escritorioId) {
    const resposta = await requisitarApi<{ reserva_express_dias?: number; tipos_documento?: TipoDocumento[] }>('/configuracao/clientes');
    return {
      reservaExpressDias:
        typeof resposta?.reserva_express_dias === 'number' ? resposta.reserva_express_dias : 0,
      tiposDocumento: resposta?.tipos_documento ?? [],
    };
  },

  async salvarConfiguracao(_escritorioId, payload) {
    const resposta = await requisitarApi<{ reserva_express_dias?: number; tipos_documento?: TipoDocumento[] }>('/configuracao/clientes', {
      metodo: 'PUT',
      corpo: { reserva_express_dias: payload.reservaExpressDias, tipos_documento: payload.tiposDocumento },
    });
    return {
      reservaExpressDias:
        typeof resposta?.reserva_express_dias === 'number'
          ? resposta.reserva_express_dias
          : (payload.reservaExpressDias ?? 0),
      tiposDocumento: resposta?.tipos_documento ?? payload.tiposDocumento ?? [],
    };
  },

  async consultarCep(cep) {
    return consultarCepCompartilhado(cep);
  },

  async obterListaValidacao(modulo) {
    const r = await requisitarApi<ListaValidacaoDto>(`/configuracao/validacao/${modulo}`);
    return mapearListaValidacao(r);
  },

  async salvarListaValidacao(modulo, itens) {
    const r = await requisitarApi<ListaValidacaoDto>(`/configuracao/validacao/${modulo}`, {
      metodo: 'PUT',
      corpo: { itens },
    });
    return mapearListaValidacao(r);
  },

  async enviarEntrada(entrada, aoProgredir) {
    const arquivos = await Promise.all(
      entrada.arquivos.map(async (a, i) => ({
        chave: `${a.documento}-${i}`,
        artefato: artefatoDe(a),
        sha256: await sha256Arquivo(a.arquivo),
        tamanho: a.arquivo.size,
      })),
    );
    const r = await requisitarApi<{
      entrada_id: string;
      envio?: { lote: string; url: string; passe?: string; situacao?: string };
    }>('/entradas', {
      metodo: 'POST',
      corpo: {
        origem: entrada.origem,
        cliente_id: entrada.clienteId,
        cliente: entrada.cliente ? montarPayloadCriacaoCliente(entrada.cliente) : undefined,
        servico: entrada.servico,
        venda: entrada.venda
          ? {
              produtos: entrada.venda.produtos,
              origem_lead: entrada.venda.origemLead,
              assinado_em: entrada.venda.assinadoEm,
              via_ia: entrada.venda.viaIa,
              observacoes: entrada.venda.observacoes.trim() || null,
            }
          : undefined,
        arquivos,
      },
    });
    const envio = r.envio;
    if (envio?.passe) {
      const recibo = await subirLote(
        { url: envio.url, lote: envio.lote, passe: envio.passe },
        entrada.arquivos.map((a, i) => ({ chave: arquivos[i].chave, arquivo: a.arquivo })),
        aoProgredir,
      );
      await requisitarApi(`/entradas/${encodeURIComponent(r.entrada_id)}/recibo`, { metodo: 'POST', corpo: { recibo } });
    }
    return { entradaId: r.entrada_id };
  },

  async enviarDocumentos(clienteId, documentos, aoProgredir) {
    // um por vez: o hash lê o arquivo inteiro na memória
    const arquivos = [];
    for (const d of documentos) {
      arquivos.push({
        tipo: d.tipo,
        ext: extensaoArquivo(d.arquivo.name),
        sha256: await sha256Arquivo(d.arquivo),
        tamanho: d.arquivo.size,
        subpasta: d.subpasta || undefined,
      });
    }
    const base = `/clientes/${encodeURIComponent(clienteId)}/documentos`;
    const envio = await requisitarApi<{ lote: string; url: string; passe: string; chaves: string[] }>(base, {
      metodo: 'POST',
      corpo: { arquivos },
    });
    const recibo = await subirLote(
      envio,
      documentos.map((d, i) => ({ chave: envio.chaves[i], arquivo: d.arquivo })),
      aoProgredir,
    );
    const r = await requisitarApi<{ documentos: string[] }>(`${base}/${encodeURIComponent(envio.lote)}/recibo`, {
      metodo: 'POST',
      corpo: { recibo },
    });
    return r.documentos;
  },

  async enviarFotoEnquadrada(cadastroId, foto) {
    const base = `/cadastros-app/${encodeURIComponent(cadastroId)}/foto`;
    const envio = await requisitarApi<{ lote: string; url: string; passe: string; chave: string }>(base, {
      metodo: 'POST',
      corpo: { sha256: await sha256Arquivo(foto), tamanho: foto.size },
    });
    const recibo = await subirLote(envio, [{ chave: envio.chave, arquivo: foto }]);
    const r = await requisitarApi<{ foto: string }>(`${base}/${encodeURIComponent(envio.lote)}/recibo`, { metodo: 'POST', corpo: { recibo } });
    return r.foto;
  },

  async abrirServico(clienteId, dados) {
    const r = await requisitarApi<{ servico_id: string }>(
      `/clientes/${encodeURIComponent(clienteId)}/servicos`,
      { metodo: 'POST', corpo: dados },
    );
    return r.servico_id;
  },

  async obterAcessoAcervo(origem) {
    const base = origem.tipo === 'cadastro' ? 'cadastros-app' : 'clientes';
    const r = await requisitarApi<{
      pasta: string;
      foto?: string;
      lista_url: string;
      arquivo_url: string;
      token: string;
      expira_em: string;
    }>(`/${base}/${encodeURIComponent(origem.id)}/acervo`);
    return {
      pasta: r.pasta,
      foto: r.foto,
      listaUrl: r.lista_url,
      arquivoUrl: r.arquivo_url,
      token: r.token,
      expiraEm: r.expira_em,
    };
  },
};

/** o documento no código que o servidor de arquivos usa para dar o nome (o mesmo do APP) */
function artefatoDe(a: ArquivoEntrada): string {
  if (a.documento === 'identificacao') {
    return { rg: 'IDENTITY_RG_PDF', cin: 'IDENTITY_CIN_PDF', cnh: 'IDENTITY_CNH_PDF' }[a.tipoIdentificacao ?? 'rg'];
  }
  if (a.documento === 'foto') return a.arquivo.name.toLowerCase().endsWith('.png') ? 'PHOTO_3X4_PNG' : 'PHOTO_3X4_JPG';
  return { video_aceite: 'ACCEPTANCE_VIDEO_MP4', contrato: 'SIGNED_CONTRACT_PDF' }[a.documento];
}

/** os arquivos vão direto para o servidor de arquivos, com a autorização que a API deu; devolve o recibo */
async function subirLote(
  envio: { url: string; lote: string; passe: string },
  arquivos: Array<{ chave: string; arquivo: File }>,
  aoProgredir?: (enviados: number, total: number) => void,
): Promise<string> {
  const cabecalho = { Authorization: `Bearer ${envio.passe}` };
  const base = `${envio.url}/lotes/${encodeURIComponent(envio.lote)}`;
  for (const [i, a] of arquivos.entries()) {
    aoProgredir?.(i, arquivos.length);
    const resp = await fetch(`${base}/arquivos/${encodeURIComponent(a.chave)}`, { method: 'PUT', headers: cabecalho, body: a.arquivo });
    if (!resp.ok) throw new ErroApi(resp.status, 'envio_arquivo', `Não foi possível enviar ${a.arquivo.name}.`);
  }
  aoProgredir?.(arquivos.length, arquivos.length);
  const conf = await fetch(`${base}/confirmar`, { method: 'POST', headers: cabecalho });
  if (!conf.ok) {
    const corpo = (await conf.json().catch(() => null)) as { erro?: { mensagem?: string } } | null;
    throw new ErroApi(conf.status, 'envio_arquivo', corpo?.erro?.mensagem ?? 'Não foi possível confirmar os arquivos.');
  }
  return ((await conf.json()) as { recibo: string }).recibo;
}

async function sha256Arquivo(f: File): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
