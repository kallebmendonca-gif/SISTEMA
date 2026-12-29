import { useEffect, useState } from 'react';
import type { ArquivoEnderecos, ArquivoLugares } from './lugares';
import { mesmoLugar, municipiosDaRegiao, nomeDeArquivo } from './mapa';

const guardados = new Map<string, Promise<unknown>>();

/** cada arquivo é baixado uma vez; se falhar, a próxima vez tenta de novo */
export function baixarMapa<T>(caminho: string): Promise<T | null> {
  let p = guardados.get(caminho) as Promise<T | null> | undefined;
  if (!p) {
    p = fetch(`/mapas/${caminho}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .catch(() => {
        guardados.delete(caminho);
        return null;
      });
    guardados.set(caminho, p);
  }
  return p;
}

const municipiosCobertos = async () => (await baixarMapa<string[]>('lugares/indice')) ?? [];

export interface LugaresDoMunicipio {
  municipio: string;
  lugares: ArquivoLugares;
}

/** os lugares conhecidos dos municípios que o nome da região cita */
export function useLugaresDaRegiao(regiao: string | undefined): LugaresDoMunicipio[] {
  const [estado, definir] = useState<{ regiao?: string; fontes: LugaresDoMunicipio[] }>({ fontes: [] });
  useEffect(() => {
    if (!regiao) return;
    let cancelado = false;
    void municipiosCobertos()
      .then((nomes) => Promise.all(municipiosDaRegiao(regiao, nomes.map((nome) => ({ nome }))).map(async ({ nome }) => ({ municipio: nome, lugares: await baixarMapa<ArquivoLugares>(`lugares/${nomeDeArquivo(nome)}`) }))))
      .then((l) => !cancelado && definir({ regiao, fontes: l.filter((x): x is LugaresDoMunicipio => x.lugares !== null) }));
    return () => {
      cancelado = true;
    };
  }, [regiao]);
  return estado.regiao === regiao ? estado.fontes : [];
}

/** as ruas e os CEP do município do endereço; nulo enquanto não chega ou quando o município não está coberto */
export function useEnderecosDoMunicipio(cidade: string, uf: string): ArquivoEnderecos | null {
  const [estado, definir] = useState<{ chave: string; conteudo: ArquivoEnderecos | null } | null>(null);
  const chave = `${uf}|${cidade}`;
  useEffect(() => {
    if (!cidade.trim()) return;
    let cancelado = false;
    void municipiosCobertos()
      .then((nomes) => nomes.find((n) => mesmoLugar(n, cidade)))
      .then((nome) => (nome ? baixarMapa<ArquivoEnderecos>(`enderecos/${nomeDeArquivo(nome)}`) : null))
      .then((conteudo) => !cancelado && definir({ chave, conteudo }));
    return () => {
      cancelado = true;
    };
  }, [cidade, chave]);
  return estado?.chave === chave ? estado.conteudo : null;
}
