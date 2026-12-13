import type { CadastroApp, ItemListaValidacao } from '../tipos';
import {
  ESTILO_NIVEL_GOV,
  ESTILO_SITUACAO_GOV,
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
  { id: 'govSituacao', rotulo: 'Conta gov.br' },
] as const;

export type CampoConferencia = (typeof CAMPOS_CONFERENCIA)[number]['id'];

const ROTULOS = new Map<string, string>(CAMPOS_CONFERENCIA.map((c) => [c.id, c.rotulo]));
export const rotuloCampo = (id: string) => ROTULOS.get(id) ?? id;

const IDENTIFICACAO = ['RG', 'CIN', 'CNH'];

/** sem a escolha do gestor: o padrão pelo que o item confere */
export function camposPadrao(item: Pick<ItemListaValidacao, 'id' | 'rotulo' | 'documentos'>): CampoConferencia[] {
  const texto = `${item.id} ${item.rotulo}`.toLowerCase();
  const docs = item.documentos.map((d) => d.toUpperCase());
  if (/gov/.test(texto)) return ['govNivel', 'govSituacao'];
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
    case 'govSituacao':
      return ESTILO_SITUACAO_GOV[cadastro.govSituacao]?.rotulo;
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
