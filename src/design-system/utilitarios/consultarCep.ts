import { mascararCep } from './mascaras';
import { CONJUNTO_UFS_BRASIL, normalizarTexto, soDigitos } from './regrasCampo';

export interface ResultadoCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

interface RespostaViaCep {
  erro?: boolean;
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
}

export async function consultarCep(
  cep: string,
  buscar: typeof fetch = fetch,
): Promise<ResultadoCep | null> {
  const digitos = soDigitos(cep);
  if (digitos.length !== 8) return null;

  try {
    const resposta = await buscar(`https://viacep.com.br/ws/${digitos}/json/`);
    if (!resposta.ok) return null;
    const dados = (await resposta.json()) as RespostaViaCep;
    if (dados.erro) return null;

    const ufBruta = (dados.uf ?? '').trim().toUpperCase();
    return {
      cep: mascararCep(dados.cep ?? digitos),
      logradouro: dados.logradouro ? normalizarTexto(dados.logradouro) : '',
      bairro: dados.bairro ? normalizarTexto(dados.bairro) : '',
      cidade: dados.localidade ? normalizarTexto(dados.localidade) : '',
      uf: CONJUNTO_UFS_BRASIL.has(ufBruta) ? ufBruta : '',
    };
  } catch {
    return null;
  }
}
