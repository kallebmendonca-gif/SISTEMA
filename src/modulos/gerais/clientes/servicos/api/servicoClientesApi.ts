import {
  ErroApi,
  requisitarApi,
} from '../../../../../nucleo/servicos/api/clienteApi';
import type {
  CadastroApp,
  Cliente,
  ConfiguracaoClientesApi,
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
  RespostaCep,
  RespostaListaClientes,
  ResultadoAprovacaoLote,
  ServicoClienteApiItem,
  SexoCliente,
  SituacaoCadastroApp,
  SituacaoGov,
  TipoPendenciaCliente,
  VerificacaoCpfResposta,
} from '../../tipos';
import {
  formatarEventoHistorico,
  type EventoHistoricoBruto,
} from '../codigosClientes';
import {
  formatarCep,
  formatarCpf,
  formatarTelefone,
  limparCpf,
} from '../regrasClientes';
import type { ServicoClientes } from '../ServicoClientes';

interface ServicoClienteDto {
  id: string;
  modulo: string;
  tipo?: string | null;
  titulo: string;
  situacao: string;
  saldo_remanescente?: number | null;
  aberto_em?: string | null;
  encerrado_em?: string | null;
}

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
  saldo_remanescente?: number | null;
  servicos?: ServicoClienteDto[];
}

interface ClienteDetalheApiDto extends ClienteListaApiDto {
  rg?: string | null;
  sexo?: string | null;
  nascimento?: string | null;
  estado_civil?: string | null;
  naturalidade?: string | null;
  nome_mae?: string | null;
  nome_pai?: string | null;
  escolaridade?: string | null;
  alfabetizado?: boolean | null;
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
  atualizado_em?: string | null;
}

interface LocalidadeApiDto {
  id: string;
  nome: string;
  regiao_id?: string | null;
  ativa?: boolean;
  clientes?: number | null;
}

interface CadastroAppListaApiDto {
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

interface CadastroAppDetalheApiDto extends CadastroAppListaApiDto {
  dados?: Record<string, unknown> | null;
  checklist?: Array<{ item: string; ok: boolean }> | null;
  checklist_modelo?: string[] | null;
  pasta_final?: string | null;
  arquivos_finais?: Array<{
    chave?: string;
    nome: string;
    sha256?: string;
    tamanho?: number;
  }> | null;
  tem_senha_gov?: boolean;
  analisado_em?: string | null;
  analisado_por_nome?: string | null;
  anteriores?: Array<{
    versao: number;
    situacao: string;
    devolutiva?: string | null;
    analisado_em?: string | null;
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
  return lista.map((s) => ({
    id: s.id,
    modulo: s.modulo,
    tipo: s.tipo ?? undefined,
    titulo: s.titulo,
    situacao: s.situacao,
    saldoRemanescente:
      typeof s.saldo_remanescente === 'number'
        ? s.saldo_remanescente
        : undefined,
    abertoEm: s.aberto_em ?? undefined,
    encerradoEm: s.encerrado_em ?? null,
  }));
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
    saldoRemanescente:
      typeof dto.saldo_remanescente === 'number'
        ? dto.saldo_remanescente
        : undefined,
    servicos: mapearServicos(dto.servicos),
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
  const alfabetizadoValor =
    typeof dto.alfabetizado === 'boolean'
      ? dto.alfabetizado
      : typeof extras.alfabetizado === 'boolean'
        ? extras.alfabetizado
        : undefined;

  return {
    ...base,
    rg: lerTexto(dto.rg, extras.rg),
    nascimento: lerTexto(dto.nascimento, extras.nascimento),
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
    alfabetizado: alfabetizadoValor,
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
    podeVerSenha:
      typeof dto.pode_ver_senha === 'boolean' ? dto.pode_ver_senha : undefined,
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
    ? dto.checklist_modelo
    : [];
  const existentes = new Map<string, boolean>();
  if (Array.isArray(dto.checklist)) {
    for (const item of dto.checklist) {
      existentes.set(item.item, Boolean(item.ok));
    }
  }

  const checklist =
    modelo.length > 0
      ? modelo.map((texto, idx) => ({
          id: `chk-${idx}`,
          rotulo: texto,
          marcado: existentes.get(texto) ?? false,
        }))
      : Array.isArray(dto.checklist)
        ? dto.checklist.map((c, idx) => ({
            id: `chk-${idx}`,
            rotulo: c.item,
            marcado: Boolean(c.ok),
          }))
        : [];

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
    alfabetizado:
      typeof dados.alfabetizado === 'boolean' ? dados.alfabetizado : undefined,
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
    analisadoPorNome: dto.analisado_por_nome ?? null,
    anteriores: Array.isArray(dto.anteriores)
      ? dto.anteriores.map((ant) => ({
          versao: ant.versao,
          situacao: ant.situacao,
          devolutiva: ant.devolutiva ?? null,
          analisadoEm: ant.analisado_em ?? null,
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
    alfabetizado: Boolean(dados.alfabetizado),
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

  payload.senha_gov = {
    senha: dados.senhaGovTexto ?? '',
    nivel: dados.senhaGovNivel ?? 'nao_identificado',
    situacao: dados.senhaGovSituacao ?? 'aguardando',
  };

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

  if (Boolean(dados.alfabetizado) !== Boolean(anterior.alfabetizado)) {
    alteracoes.alfabetizado = Boolean(dados.alfabetizado);
  }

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
      return { cliente: null };
    }
    const resposta = await requisitarApi<VerificacaoCpfResposta>(
      `/clientes/cpf/${encodeURIComponent(digitos)}`,
    );
    return {
      cliente: resposta?.cliente ?? null,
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
    await requisitarApi(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/checklist`,
      {
        metodo: 'PATCH',
        corpo: { checklist },
      },
    );
  },

  async aprovar(_escritorioId, cadastroId, opcoes) {
    const corpo: Record<string, string> = {};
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

  async aprovarLote(_escritorioId, ids) {
    const resposta = await requisitarApi<{
      aprovados?: Array<{ id: string; cliente_id: string }>;
      recusados?: Array<{ id: string; codigo: string; mensagem: string }>;
    }>('/cadastros-app/aprovar-lote', {
      metodo: 'POST',
      corpo: { ids },
    });
    return {
      aprovados: Array.isArray(resposta?.aprovados)
        ? resposta.aprovados.map((a) => ({
            id: a.id,
            clienteId: a.cliente_id,
          }))
        : [],
      recusados: Array.isArray(resposta?.recusados)
        ? resposta.recusados.map((r) => ({
            id: r.id,
            codigo: r.codigo,
            mensagem: r.mensagem,
          }))
        : [],
    };
  },

  async devolver(_escritorioId, cadastroId, texto) {
    return requisitarApi<{ situacao: string }>(
      `/cadastros-app/${encodeURIComponent(cadastroId)}/devolver`,
      {
        metodo: 'POST',
        corpo: { texto },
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

  async obterConfiguracao(_escritorioId) {
    const resposta = await requisitarApi<{ checklist_app?: string[] }>(
      '/configuracao/clientes',
    );
    return {
      checklistApp: Array.isArray(resposta?.checklist_app)
        ? resposta.checklist_app
        : [],
    };
  },

  async salvarConfiguracao(_escritorioId, checklistApp) {
    const resposta = await requisitarApi<{ checklist_app?: string[] }>(
      '/configuracao/clientes',
      {
        metodo: 'PUT',
        corpo: { checklist_app: checklistApp },
      },
    );
    return {
      checklistApp: Array.isArray(resposta?.checklist_app)
        ? resposta.checklist_app
        : checklistApp,
    };
  },

  async consultarCep(cep) {
    const digitos = cep.replace(/\D/g, '');
    if (digitos.length !== 8) return null;
    try {
      const resposta = await fetch(
        `https://viacep.com.br/ws/${digitos}/json/`,
      );
      if (!resposta.ok) return null;
      const dados = (await resposta.json()) as {
        erro?: boolean;
        cep?: string;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (dados.erro) return null;
      return {
        cep: formatarCep(dados.cep ?? digitos),
        logradouro: dados.logradouro ?? '',
        bairro: dados.bairro ?? '',
        cidade: dados.localidade ?? '',
        uf: dados.uf ?? '',
      };
    } catch {
      return null;
    }
  },
};
