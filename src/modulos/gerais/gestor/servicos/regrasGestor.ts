import {
  formatarDataBr,
  formatarMoedaBrl,
  mascararCep,
  mascararCpf,
  mascararTelefone,
} from '../../../../design-system/utilitarios/mascaras';
import {
  chaveCorresponde,
  escopoCobre,
  normalizarEscopo,
  obterEscopoPermissao,
  usuarioPodeConcederPermissao,
} from '../../../../nucleo/acessos/avaliarPermissao';
import type {
  EscopoPermissao,
  ManifestoModulo,
  CargoApi,
  ConfigEscritorio,
  PermissaoPerfilApi,
  UsuarioAtual,
} from '../../../../nucleo/tipos';

export interface ItemCatalogoPermissao {
  chave: string;
  rotulo: string;
}

export interface GrupoCatalogoPermissoes {
  moduloId: string;
  moduloNome: string;
  /** a permissão que põe a seção na sidebar (a do item de menu); sem menu, a de "ver" ou a primeira */
  chaveEntrada: string;
  /** a seção aparece para todos: não há o que ligar ou desligar */
  paraTodos: boolean;
  permissoes: ItemCatalogoPermissao[];
}

export const OPCOES_ESCOPO_PERMISSAO: ReadonlyArray<{
  valor: EscopoPermissao;
  rotulo: string;
}> = [
  { valor: 'proprios', rotulo: 'Seus e da equipe' },
  { valor: 'minhas-unidades', rotulo: 'Das suas regiões' },
  { valor: 'todas', rotulo: 'Todas' },
];

export const ROTULO_ESCOPO_PERMISSAO: Record<EscopoPermissao, string> = {
  proprios: 'Seus e da equipe',
  'minhas-unidades': 'Das suas regiões',
  todas: 'Todas',
};

export const DESCRICAO_ESCOPO_PERMISSAO: Record<EscopoPermissao, string> = {
  proprios: 'O que a pessoa cadastrou ou indicou e o que é da equipe dela (pessoas ligadas a ela e agregados).',
  'minhas-unidades': 'Os da pessoa e da equipe, e tudo das regiões marcadas na ficha dela.',
  todas: 'Tudo do escritório, sem filtro de região.',
};

export const OPCOES_ENTIDADE_AUDITORIA: ReadonlyArray<{
  valor: string;
  rotulo: string;
}> = [
  { valor: 'pessoa', rotulo: 'Pessoa' },
  { valor: 'cargo', rotulo: 'Cargo' },
  { valor: 'regiao', rotulo: 'Região' },
  { valor: 'regime', rotulo: 'Regime' },
  { valor: 'cliente', rotulo: 'Cliente' },
  { valor: 'express', rotulo: 'Express' },
  { valor: 'cadastro_app', rotulo: 'Cadastro do APP' },
  { valor: 'localidade', rotulo: 'Localidade' },
  { valor: 'agregado', rotulo: 'Indicador agregado' },
  { valor: 'servico', rotulo: 'Serviço' },
  { valor: 'recurso', rotulo: 'Recurso ou acerto' },
  { valor: 'judicial', rotulo: 'Processo judicial' },
  { valor: 'fin_lancamento', rotulo: 'Lançamento financeiro' },
  { valor: 'fin_transferencia', rotulo: 'Transferência entre contas' },
  { valor: 'comissao_fechamento', rotulo: 'Fechamento de comissões' },
  { valor: 'dp_folha', rotulo: 'Folha de pagamento' },
  { valor: 'app_aviso', rotulo: 'Aviso do aplicativo' },
  { valor: 'escritorio', rotulo: 'Configuração' },
];

export const ROTULO_ENTIDADE_AUDITORIA: Record<string, string> =
  Object.fromEntries(OPCOES_ENTIDADE_AUDITORIA.map((o) => [o.valor, o.rotulo]));

export const ROTULO_ACAO_AUDITORIA: Record<string, string> = {
  criar: 'Criado',
  editar: 'Alterado',
  apagar: 'Apagado',
  editar_acesso: 'Regiões alteradas',
  editar_cargo: 'Cargo alterado',
  dar_acesso: 'Acesso criado',
  gerar_senha_provisoria: 'Nova senha provisória',
  trocar_senha: 'Senha criada pela pessoa',
  desativar_acesso: 'Acesso desativado',
  reativar_acesso: 'Acesso reativado',
  ver_senha_gov: 'Senha gov vista',
  revelar_senha: 'Senha gov vista',
  enviar_documentos: 'Documentos enviados',
  enquadrar_foto: 'Foto 3x4 enquadrada',
  editar_tipos_documento: 'Tipos de documento alterados',
  identificar_documento: 'Documento identificado',
  liberar_requerimento: 'Requerimento liberado com a pasta incompleta',
  editar_ged: 'Configuração do GED alterada',
  excluir: 'Excluído',
  editar_responsavel: 'Responsável alterado',
  editar_beneficios: 'Benefícios alterados',
  registrar_ferias: 'Férias registradas',
  registrar_afastamento: 'Afastamento registrado',
  excluir_ferias: 'Férias excluídas',
  excluir_afastamento: 'Afastamento excluído',
  trocar_senha_gov: 'Senha gov alterada',
  aprovar: 'Cadastro aprovado',
  enviar: 'Cadastro enviado',
  devolver: 'Cadastro devolvido',
  reprovar: 'Cadastro reprovado',
  desqualificar: 'Cadastro desqualificado',
  registrar_venda: 'Venda registrada',
  validar_pasta: 'Pasta liberada pela Controladoria',
  fechar_pasta: 'Pasta completa',
  devolver_pasta: 'Pasta devolvida pelo setor',
  reprovar_pasta: 'Pasta devolvida pela Controladoria',
  encaminhar_setor: 'Produto encaminhado a outro setor',
  retirar: 'Serviço retirado do setor',
  editar_caminho_venda: 'Caminho da venda alterado',
  anotar_pendencia: 'Pendência anotada',
  abrir_servico: 'Serviço aberto',
  encaminhar: 'Encaminhado',
  cancelar_encaminhamento: 'Encaminhamento cancelado',
  editar_rgp: 'RGP alterado',
  editar_requerimento: 'Requerimento alterado',
  editar_beneficio: 'Benefício alterado',
  editar_parcela: 'Parcela alterada',
  confirmar_pagamento: 'Pagamento confirmado',
  editar_notificacoes: 'Notificações alteradas',
  registrar_pagamento: 'Pagamento registrado',
  excluir_pagamento: 'Pagamento excluído',
  editar_pagador: 'Pagador alterado',
  criar_acordo: 'Acordo criado',
  cancelar_acordo: 'Acordo cancelado',
  criar_titulo: 'Cobrança criada',
  editar_titulo: 'Cobrança alterada',
  excluir_titulo: 'Cobrança excluída',
  importar_titulos: 'Cobranças importadas',
  descartar_importacao: 'Importação descartada',
  registrar_servico_anterior: 'Serviço anterior registrado',
  excluir_servico_anterior: 'Serviço anterior excluído',
  incluir_parcelas: 'Parcelas incluídas',
  incluir_item_titulo: 'Item incluído na cobrança',
  excluir_item_titulo: 'Item excluído da cobrança',
  gerar_boleto: 'Boleto gerado',
  vincular_boleto: 'Boleto vinculado',
  cancelar_boleto: 'Boleto cancelado',
  alterar_vencimento_boleto: 'Vencimento do boleto alterado',
  pedir_restricao: 'Restrição solicitada',
  desistir_restricao: 'Pedido de restrição cancelado',
  receber: 'Processo recebido',
  editar_exito: 'Êxito alterado',
  editar_honorarios: 'Honorários alterados',
  abrir: 'Aberto',
  fechar: 'Fechado',
  reabrir: 'Reaberto',
  editar_item: 'Pessoa alterada na folha',
  autorizar_fechamento: 'Fechamento autorizado',
  criar_aviso_app: 'Aviso criado',
  editar_aviso_app: 'Aviso alterado',
  excluir_aviso_app: 'Aviso excluído',
  incluir_provas: 'Provas incluídas',
  publicar_regras: 'Regras publicadas',
  importar_extrato: 'Extrato importado',
  trocar_link_painel: 'Link do painel de senhas alterado',
  editar_prazo_pos_venda: 'Prazo do pós-venda alterado',
  editar_cadastro_manual: 'Cadastro manual alterado',
  editar_motivos: 'Motivos alterados',
  editar_metas: 'Metas alteradas',
  editar_marcos: 'Marcos alterados',
  editar_produtos: 'Produtos alterados',
  editar_reserva_express: 'Prazo da reserva alterado',
  editar_versao_app: 'Versão do aplicativo alterada',
  editar_lista_validacao: 'Lista de validação alterada',
  editar_modulos: 'Módulos alterados',
  editar_integracao: 'Integração alterada',
  editar_config_defeso: 'Configuração do Defeso alterada',
  configurar_previdenciario: 'Configuração do Previdenciário alterada',
  configurar_recursos: 'Configuração de Recursos alterada',
  editar_config_cobranca: 'Configuração da Cobrança alterada',
  editar_judicial: 'Configuração do Judicial alterada',
  editar_comissoes: 'Configuração das Comissões alterada',
  editar_financeiro: 'Configuração do Financeiro alterada',
  editar_dp: 'Configuração da folha alterada',
  editar_atendimento: 'Configuração do Atendimento alterada',
  incluir_folha: 'Incluído na folha',
  editar_folha: 'Folha corrigida',
  promocao: 'Promoção',
};

export function montarCatalogoPermissoes(
  manifestos: ManifestoModulo[],
  config?: ConfigEscritorio,
): GrupoCatalogoPermissoes[] {
  return manifestos
    .filter((m) => Array.isArray(m.permissoes) && m.permissoes.length > 0)
    .map((m) => {
      const chaves = m.permissoes.map((p) => p.chave);
      const doMenu = config
        ? m.menu(config).map((i) => i.permissao).find((c): c is string => !!c && chaves.includes(c))
        : undefined;
      return {
        moduloId: m.id,
        moduloNome: m.nome,
        chaveEntrada: doMenu ?? chaves.find((c) => c.endsWith(':ver')) ?? chaves[0],
        paraTodos: Boolean(m.paraTodos),
        permissoes: m.permissoes.map((p) => ({
          chave: p.chave,
          rotulo: p.rotulo,
        })),
      };
    });
}

/** a seção aparece na sidebar quando a permissão de entrada está marcada */
export function secaoLigada(
  selecionadas: Record<string, EscopoPermissao>,
  grupo: GrupoCatalogoPermissoes,
): boolean {
  return Boolean(selecionadas[grupo.chaveEntrada]);
}

/** ligar marca a permissão de entrada; desligar desmarca todas as da seção */
export function alternarSecao(
  selecionadas: Record<string, EscopoPermissao>,
  grupo: GrupoCatalogoPermissoes,
  ligar: boolean,
  escopo: EscopoPermissao,
): Record<string, EscopoPermissao> {
  if (ligar) return { ...selecionadas, [grupo.chaveEntrada]: selecionadas[grupo.chaveEntrada] ?? escopo };
  const chaves = new Set(grupo.permissoes.map((p) => p.chave));
  return Object.fromEntries(Object.entries(selecionadas).filter(([c]) => !chaves.has(c)));
}

export function montarMapaRotulosPermissoes(
  catalogo: GrupoCatalogoPermissoes[],
): Map<string, string> {
  const mapa = new Map<string, string>();
  mapa.set('*', 'Acesso total');
  mapa.set('*:*:*', 'Acesso total');
  for (const grupo of catalogo) {
    mapa.set(`${grupo.moduloId}:*:*`, `${grupo.moduloNome} (todas)`);
    mapa.set(`${grupo.moduloId}:*`, `${grupo.moduloNome} (todas)`);
    for (const item of grupo.permissoes) {
      mapa.set(item.chave, item.rotulo);
    }
  }
  return mapa;
}

export function normalizarPermissoesPerfilApi(
  permissoes: CargoApi['permissoes'] | undefined,
): PermissaoPerfilApi[] {
  if (!Array.isArray(permissoes)) return [];
  return permissoes
    .map((item) => {
      if (typeof item === 'string') {
        const [chave, escopo] = item.split('@');
        return {
          chave: chave.trim(),
          escopo: normalizarEscopo(escopo),
        };
      }
      return {
        chave: item.chave.trim(),
        escopo: normalizarEscopo(item.escopo),
      };
    })
    .filter((p) => p.chave.length > 0);
}

export function expandirPermissoesPerfil(
  permissoes: CargoApi['permissoes'] | undefined,
  catalogo: GrupoCatalogoPermissoes[],
): Record<string, EscopoPermissao> {
  const normalizadas = normalizarPermissoesPerfilApi(permissoes);
  const selecionadas: Record<string, EscopoPermissao> = {};

  for (const grupo of catalogo) {
    for (const item of grupo.permissoes) {
      let melhor: EscopoPermissao | null = null;
      for (const entrada of normalizadas) {
        if (!chaveCorresponde(entrada.chave, item.chave)) continue;
        if (melhor === null || !escopoCobre(melhor, entrada.escopo)) {
          melhor = entrada.escopo;
        }
      }
      if (melhor) {
        selecionadas[item.chave] = melhor;
      }
    }
  }

  return selecionadas;
}

export function compactarPermissoesPerfil(
  selecionadas: Record<string, EscopoPermissao>,
  catalogo: GrupoCatalogoPermissoes[],
): PermissaoPerfilApi[] {
  const resultado: PermissaoPerfilApi[] = [];
  const chavesNoCatalogo = new Set<string>();

  for (const grupo of catalogo) {
    const itens = grupo.permissoes;
    itens.forEach((i) => chavesNoCatalogo.add(i.chave));

    const prefixoModulo = `${grupo.moduloId}:`;
    const itensDoModulo = itens.filter((i) => i.chave.startsWith(prefixoModulo));
    const itensExternos = itens.filter(
      (i) => !i.chave.startsWith(prefixoModulo),
    );

    const marcadasDoModulo = itensDoModulo
      .map((i) => ({ chave: i.chave, escopo: selecionadas[i.chave] }))
      .filter((x): x is PermissaoPerfilApi => Boolean(x.escopo));

    if (marcadasDoModulo.length > 0) {
      const primeiroEscopo = marcadasDoModulo[0].escopo;
      const todasMarcadasComMesmoEscopo =
        marcadasDoModulo.length === itensDoModulo.length &&
        marcadasDoModulo.every((m) => m.escopo === primeiroEscopo);

      if (todasMarcadasComMesmoEscopo) {
        resultado.push({
          chave: `${grupo.moduloId}:*:*`,
          escopo: primeiroEscopo,
        });
      } else {
        resultado.push(...marcadasDoModulo);
      }
    }

    for (const item of itensExternos) {
      const escopo = selecionadas[item.chave];
      if (escopo) {
        resultado.push({ chave: item.chave, escopo });
      }
    }
  }

  for (const [chave, escopo] of Object.entries(selecionadas)) {
    if (!chavesNoCatalogo.has(chave) && escopo) {
      resultado.push({ chave, escopo });
    }
  }

  return resultado;
}

export function permissoesPerfilIguais(
  a: PermissaoPerfilApi[],
  b: PermissaoPerfilApi[],
): boolean {
  if (a.length !== b.length) return false;
  const serializar = (lista: PermissaoPerfilApi[]) =>
    lista
      .map((p) => `${p.chave}@${normalizarEscopo(p.escopo)}`)
      .sort()
      .join('|');
  return serializar(a) === serializar(b);
}

export function escoposPermitidosParaUsuario(
  usuario: UsuarioAtual | null,
  chave: string,
): EscopoPermissao[] {
  return OPCOES_ESCOPO_PERMISSAO.map((o) => o.valor).filter((escopo) =>
    usuarioPodeConcederPermissao(usuario, chave, escopo),
  );
}

export function escopoPadraoPermitidoParaUsuario(
  usuario: UsuarioAtual | null,
  chave: string,
): EscopoPermissao {
  const escopoUsuario = obterEscopoPermissao(usuario, chave);
  return escopoUsuario ?? 'proprios';
}

/** o que ainda não tem nome próprio aparece por extenso, sem o sublinhado: "editar_algo" → "Editar algo" */
const semCodigo = (codigo: string) => {
  const texto = (codigo ?? '').replace(/_/g, ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

export function formatarRotuloAcaoAuditoria(acao: string): string {
  const chave = (acao ?? '').trim().toLowerCase();
  return ROTULO_ACAO_AUDITORIA[chave] ?? semCodigo(acao);
}

export function formatarRotuloEntidadeAuditoria(entidade: string): string {
  const chave = (entidade ?? '').trim().toLowerCase();
  return ROTULO_ENTIDADE_AUDITORIA[chave] ?? semCodigo(entidade);
}

const CHAVES_SENHA_REDIGIDAS = new Set([
  'senha',
  'senha_provisoria',
  'senha_gov',
  'nova',
  'atual',
  'password',
  'hash',
]);

const CAMPOS_SENSIVEIS_ALTERADO = new Set([
  'rg',
  'nascimento',
  'endereco',
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
  'chave_pix',
  'observacoes',
]);

const CAMPOS_MOEDA = new Set(['salario', 'bonificacao', 'gratificacao', 'valor', 'liquido']);
const CAMPOS_DATA = new Set(['admissao', 'desligamento', 'vigencia', 'vencimento', 'pago_em', 'pagamento', 'previsto_em', 'inicio', 'fim', 'data']);

const ROTULO_CAMPO_DETALHE: Record<string, string> = {
  nome: 'Nome',
  codigo: 'Código',
  telefone: 'Telefone',
  email: 'E-mail',
  rg: 'RG',
  nascimento: 'Data de nascimento',
  estado_civil: 'Estado civil',
  cep: 'CEP',
  logradouro: 'Logradouro',
  numero: 'Número',
  complemento: 'Complemento',
  bairro: 'Bairro',
  cidade: 'Cidade',
  uf: 'UF',
  endereco: 'Endereço',
  chave_pix: 'Chave Pix',
  observacoes: 'Observações',
  perfis: 'Perfis',
  regioes: 'Regiões',
  permissoes: 'Permissões',
  ativa: 'Ativa',
  ativo: 'Ativo',
  cargo: 'Cargo',
  cargo_id: 'Cargo',
  lotacao: 'Lotação',
  lotacao_id: 'Lotação',
  regime: 'Regime',
  regime_id: 'Regime',
  admissao: 'Admissão',
  desligamento: 'Desligamento',
  vigencia: 'Vigência',
  salario: 'Salário',
  bonificacao: 'Bonificação',
  gratificacao: 'Gratificação',
  tipo: 'Tipo',
  regiao: 'Região',
  regiao_id: 'Região',
  titulo: 'Cobrança',
  descricao: 'Descrição',
  pago_em: 'Pago em',
  previsto_em: 'Previsto para',
  situacao: 'Situação',
  servico: 'Serviço',
  mes: 'Mês',
  inicio: 'Início',
  liquido: 'Líquido',
};

function formatarItemPermissaoAuditoria(
  item: string,
  mapaRotulos: Map<string, string>,
): string {
  const [chaveBruta, escopoBruto] = item.split('@');
  const chave = chaveBruta.trim();
  const rotulo = mapaRotulos.get(chave) ?? chave;
  if (!escopoBruto) return rotulo;
  const escopo = normalizarEscopo(escopoBruto);
  return `${rotulo} (${ROTULO_ESCOPO_PERMISSAO[escopo]})`;
}

function formatarValorCampo(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (Array.isArray(valor)) {
    if (valor.length === 0) return '—';
    return (
      valor
        .map((item) => {
          if (item && typeof item === 'object' && 'nome' in item) {
            return String((item as { nome?: unknown }).nome ?? '');
          }
          return String(item);
        })
        .filter(Boolean)
        .join(', ') || '—'
    );
  }
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (CAMPOS_MOEDA.has(campo)) {
    const n = Number(valor);
    if (Number.isFinite(n)) return formatarMoedaBrl(n);
  }
  const texto = String(valor).trim();
  if (!texto) return '—';
  if (CAMPOS_DATA.has(campo) && /^\d{4}-\d{2}-\d{2}/.test(texto)) {
    return formatarDataBr(texto);
  }
  if (campo === 'telefone') return mascararTelefone(texto) || texto;
  if (campo === 'cpf') return mascararCpf(texto) || texto;
  if (campo === 'cep') return mascararCep(texto) || texto;
  return texto;
}

export function formatarDetalhesAuditoria(
  dados: Record<string, unknown> | null | undefined,
  mapaRotulosPermissoes: Map<string, string>,
): string[] {
  if (!dados || typeof dados !== 'object') return [];

  const mapa =
    dados.alteracoes &&
    typeof dados.alteracoes === 'object' &&
    !Array.isArray(dados.alteracoes)
      ? (dados.alteracoes as Record<string, unknown>)
      : dados.campos &&
          typeof dados.campos === 'object' &&
          !Array.isArray(dados.campos)
        ? (dados.campos as Record<string, unknown>)
        : dados;

  const linhas: string[] = [];

  if (Array.isArray(mapa.pos) || Array.isArray(mapa.tirou)) {
    if (Array.isArray(mapa.pos)) {
      for (const item of mapa.pos) {
        if (typeof item === 'string' && item.trim()) {
          linhas.push(
            `+ ${formatarItemPermissaoAuditoria(item, mapaRotulosPermissoes)}`,
          );
        }
      }
    }
    if (Array.isArray(mapa.tirou)) {
      for (const item of mapa.tirou) {
        if (typeof item === 'string' && item.trim()) {
          linhas.push(
            `− ${formatarItemPermissaoAuditoria(item, mapaRotulosPermissoes)}`,
          );
        }
      }
    }
  }

  for (const [chave, valor] of Object.entries(mapa)) {
    if (chave === 'pos' || chave === 'tirou') {
      continue;
    }

    const chaveNorm = chave.toLowerCase();
    if (
      CHAVES_SENHA_REDIGIDAS.has(chaveNorm) ||
      chaveNorm.includes('senha') ||
      chaveNorm.includes('password')
    ) {
      continue;
    }

    const rotulo = ROTULO_CAMPO_DETALHE[chave] ?? semCodigo(chave);

    if (
      chave === 'permissoes' &&
      valor &&
      typeof valor === 'object' &&
      !Array.isArray(valor)
    ) {
      const reg = valor as { pos?: unknown; tirou?: unknown };
      if (Array.isArray(reg.pos) || Array.isArray(reg.tirou)) {
        if (Array.isArray(reg.pos)) {
          for (const item of reg.pos) {
            if (typeof item === 'string' && item.trim()) {
              linhas.push(
                `+ ${formatarItemPermissaoAuditoria(item, mapaRotulosPermissoes)}`,
              );
            }
          }
        }
        if (Array.isArray(reg.tirou)) {
          for (const item of reg.tirou) {
            if (typeof item === 'string' && item.trim()) {
              linhas.push(
                `− ${formatarItemPermissaoAuditoria(item, mapaRotulosPermissoes)}`,
              );
            }
          }
        }
        continue;
      }
    }

    if (valor === 'alterado' || CAMPOS_SENSIVEIS_ALTERADO.has(chave)) {
      linhas.push(`${rotulo} alterado`);
      continue;
    }

    if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      const reg = valor as Record<string, unknown>;
      if ('de' in reg || 'para' in reg) {
        linhas.push(
          `${rotulo}: ${formatarValorCampo(chave, reg.de)} → ${formatarValorCampo(chave, reg.para)}`,
        );
        continue;
      }
      if ('antes' in reg || 'depois' in reg) {
        linhas.push(
          `${rotulo}: ${formatarValorCampo(chave, reg.antes)} → ${formatarValorCampo(chave, reg.depois)}`,
        );
        continue;
      }
    }

    if (
      typeof valor === 'string' ||
      typeof valor === 'number' ||
      typeof valor === 'boolean' ||
      Array.isArray(valor)
    ) {
      linhas.push(`${rotulo}: ${formatarValorCampo(chave, valor)}`);
    }
  }

  return linhas;
}
