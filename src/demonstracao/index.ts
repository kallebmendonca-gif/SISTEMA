/*
 * Modo demonstração: liga com ?demo=1 na URL e desliga com ?demo=0 (fica guardado na aba).
 * Só em desenvolvimento; não entra no build de produção.
 */
import { configurarAmbienteClienteApi, salvarSessaoArmazenada } from '../nucleo/servicos/api/clienteApi';
import { URL_BASE_DEMO, criarFetchDemo } from './servidor';
import type { Rota } from './servidor';
import { rotasSessao } from './modulos/sessao';

const modulos = import.meta.glob<Record<string, unknown>>('./modulos/*.ts', { eager: true });

function todasAsRotas(): Rota[] {
  const rotas: Rota[] = [];
  for (const mod of Object.values(modulos)) {
    for (const valor of Object.values(mod)) {
      if (Array.isArray(valor) && valor.every((r) => r && typeof r === 'object' && 'padrao' in r)) rotas.push(...(valor as Rota[]));
    }
  }
  return rotas.length ? rotas : rotasSessao;
}

export function instalarDemonstracao() {
  // o login do demo fica só nesta aba: o login real (localStorage) não é tocado
  configurarAmbienteClienteApi({ urlBase: URL_BASE_DEMO, fetch: criarFetchDemo(todasAsRotas()), storage: sessionStorage });
  // já entra como gestor
  salvarSessaoArmazenada({ access_token: 'demo-acesso', refresh_token: 'demo-renovacao', expira_em: Math.floor(Date.now() / 1000) + 12 * 3600 });
  (globalThis as { __modoDemonstracao?: boolean }).__modoDemonstracao = true;
}
