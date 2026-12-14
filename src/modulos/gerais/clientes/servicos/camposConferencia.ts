import type { CadastroApp, ItemListaValidacao } from '../tipos';
import {
  ESTILO_NIVEL_GOV,
  formatarDataIsoBr,
  rotuloEscolaridade,
  rotuloEstadoCivil,
  rotuloSexo,
} from './codigosClientes';

/** campos do cadastro que um item da lista de validação compara com o documento */
export const CAMPOS_CONFERENCIA = [
  { id: 'nome', rotulo: 'Nome' },
  { id: 'cpf', rotulo: 'CPF' },
  { id: 'rg', rotulo: 'RG' },
  { id: 'nascimento', rotulo: 'Nascimento' },
  { id: 'sexo', rotulo: 'Sexo' },
  { id: 'estadoCivil', rotulo: 'Estado civil' },
  { id: 'naturalidade', rotulo: 'Naturalidade' },
  { id: 'nomeMae', rotulo: 'Mãe' },
  { id: 'nomePai', rotulo: 'Pai' },
  { id: 'escolaridade', rotulo: 'Escolaridade' },
  { id: 'telefone', rotulo: 'Telefone' },
  { id: 'email', rotulo: 'E-mail' },
  { id: 'endereco', rotulo: 'Endereço' },
  { id: 'localidade', rotulo: 'Localidade' },
  { id: 'govNivel', rotulo: 'Nível gov.br' },
  { id: 'govSenha', rotulo: 'Senha gov.br' },
] as const;

export type CampoConferencia = (typeof CAMPOS_CONFERENCIA)[number]['id'];

const ROTULOS = new Map<string, string>(CAMPOS_CONFERENCIA.map((c) => [c.id, c.rotulo]));
export const rotuloCampo = (id: string) => ROTULOS.get(id) ?? id;

const IDENTIFICACAO = ['RG', 'CIN', 'CNH'];

/** sem a escolha do gestor: o padrão pelo que o item confere */
export function camposPadrao(item: Pick<ItemListaValidacao, 'id' | 'rotulo' | 'documentos'>): CampoConferencia[] {
  const texto = `${item.id} ${item.rotulo}`.toLowerCase();
  const docs = item.documentos.map((d) => d.toUpperCase());
  if (/gov|n[ií]vel da conta/.test(texto)) return ['govNivel', 'govSenha'];
  if (/endere|resid|comprovante/.test(texto) || docs.some((d) => d.includes('COMPROVANTE'))) return ['endereco'];
  if (/dados|pessoa/.test(texto)) return ['nome', 'cpf', 'rg', 'nascimento', 'nomeMae', 'naturalidade'];
  if (/contrato|procura/.test(texto)) return ['nome', 'cpf'];
  if (docs.some((d) => IDENTIFICACAO.includes(d))) return ['nome', 'cpf'];
  return [];
}

export function camposDoItem(item: Pick<ItemListaValidacao, 'id' | 'rotulo' | 'documentos' | 'campos'>): string[] {
  return item.campos ?? camposPadrao(item);
}

/** o valor do campo como o cadastro chegou */
export function valorCampo(cadastro: CadastroApp, campo: string): string | undefined {
  switch (campo) {
    case 'nome':
      return cadastro.nome;
    case 'cpf':
      return cadastro.cpf;
    case 'rg':
      return cadastro.rg;
    case 'nascimento':
      return cadastro.nascimento ? formatarDataIsoBr(cadastro.nascimento) : undefined;
    case 'sexo':
      return rotuloSexo(cadastro.sexo);
    case 'estadoCivil':
      return rotuloEstadoCivil(cadastro.estadoCivil);
    case 'naturalidade':
      return cadastro.naturalidade;
    case 'nomeMae':
      return cadastro.nomeMae;
    case 'nomePai':
      return cadastro.nomePai;
    case 'escolaridade':
      return rotuloEscolaridade(cadastro.escolaridade);
    case 'telefone':
      return [cadastro.telefone, cadastro.telefone2].filter(Boolean).join(' · ') || undefined;
    case 'email':
      return cadastro.email;
    case 'endereco': {
      const e = cadastro.endereco;
      if (!e) return undefined;
      return [[e.logradouro, e.numero].filter(Boolean).join(', '), e.complemento, e.bairro, [e.cidade, e.uf].filter(Boolean).join('/'), e.cep]
        .filter(Boolean)
        .join(' · ');
    }
    case 'localidade':
      return cadastro.localidadeNome;
    case 'govNivel':
      return ESTILO_NIVEL_GOV[cadastro.govNivel]?.rotulo;
    case 'govSenha':
      return cadastro.temSenhaGov === undefined ? undefined : cadastro.temSenhaGov ? 'Informada' : 'Não informada';
    default:
      return undefined;
  }
}

/** motivo escrito a partir dos campos que não conferem ("Nascimento e Mãe divergem do documento") */
export function motivoDivergencia(campos: string[]): string {
  const nomes = campos.map(rotuloCampo);
  if (nomes.length === 0) return '';
  const lista = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  return `${lista} ${nomes.length === 1 ? 'diverge' : 'divergem'} do documento`;
}

/* ------------------------------------------------------------------------------------------------ */
/* conferência automática: o valor do cadastro procurado no texto do documento (PDF pesquisável)     */
/* ------------------------------------------------------------------------------------------------ */

/** o que o texto do documento diz sobre o campo: confere, não foi achado, ou não dá para conferir */
export type ConferenciaTexto = 'confere' | 'ausente';

/** campos que dá para procurar no texto de um documento de identificação */
export const CAMPOS_NO_TEXTO = ['nome', 'cpf', 'rg', 'nascimento', 'sexo', 'naturalidade', 'nomeMae', 'nomePai'] as const;

const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/** texto do documento preparado uma vez para várias buscas */
export function prepararTexto(texto: string) {
  const palavras = normalizar(texto);
  // CIN: a linha 2 da zona de leitura (MRZ) traz nascimento, sexo (M/F) e validade
  const mrz = /(?<![A-Z0-9])\d{6}[0-9O]([MF])\d{6}[0-9O][A-Z]{3}/.exec(texto.toUpperCase().replace(/ /g, ''))?.[1];
  return {
    palavras: ` ${palavras} `,
    digitos: texto.replace(/\D+/g, ''),
    juntos: palavras.replace(/ /g, ''),
    sexoMrz: mrz ? (mrz === 'F' ? 'feminino' : 'masculino') : null,
  };
}

export function conferirNoTexto(
  cadastro: CadastroApp,
  campo: string,
  doc: ReturnType<typeof prepararTexto>,
): ConferenciaTexto | null {
  const temPalavras = (v?: string | null) => {
    const n = v ? normalizar(v) : '';
    return n.length >= 3 ? (doc.palavras.includes(` ${n} `) ? 'confere' : 'ausente') : null;
  };
  switch (campo) {
    case 'nome':
      return temPalavras(cadastro.nome);
    case 'nomeMae':
      return temPalavras(cadastro.nomeMae);
    case 'nomePai':
      return temPalavras(cadastro.nomePai);
    case 'naturalidade':
      // "VIGIA/PA": basta a cidade (a UF vem separada de vários jeitos)
      return temPalavras(cadastro.naturalidade?.split(/[/-]/)[0]);
    case 'cpf': {
      const d = (cadastro.cpf ?? '').replace(/\D/g, '');
      return d.length === 11 ? (doc.digitos.includes(d) ? 'confere' : 'ausente') : null;
    }
    case 'rg': {
      const d = (cadastro.rg ?? '').replace(/\D/g, '');
      return d.length >= 5 ? (doc.digitos.includes(d) ? 'confere' : 'ausente') : null;
    }
    case 'nascimento': {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(cadastro.nascimento ?? '');
      if (!m) return null;
      const [, ano, mes, dia] = m;
      const formas = [`${dia}${mes}${ano}`, `${dia}${MESES[Number(mes) - 1]}${ano}`];
      return formas.some((f) => doc.juntos.includes(f)) ? 'confere' : 'ausente';
    }
    case 'sexo': {
      if (!cadastro.sexo) return null;
      // a MRZ da CIN; senão o rótulo, com o valor logo depois ou depois do CPF ("SEXO SEX 06722232280 M")
      const rotulo = /\bSEXO(?: SEX)?(?: \d{11})? (F|M|FEMININO|MASCULINO)\b/.exec(doc.palavras)?.[1];
      const lido = doc.sexoMrz ?? (rotulo ? (rotulo.startsWith('F') ? 'feminino' : 'masculino') : null);
      if (!lido) return null;
      return lido === cadastro.sexo ? 'confere' : 'ausente';
    }
    default:
      return null;
  }
}
