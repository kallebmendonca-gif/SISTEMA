const CHAVE = 'sistema_demonstracao';
// por aba (sessionStorage): o demo ligado numa aba não muda as outras, que seguem na produção com o login real

// fora do Vite (testes em Node) import.meta.env não existe
const DEV = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

/** lê ?demo=1 / ?demo=0 e devolve se o modo demonstração está ligado */
export function demonstracaoLigada(): boolean {
  if (!DEV) return false;
  const url = new URL(window.location.href);
  const pedido = url.searchParams.get('demo');
  if (pedido !== null) {
    if (pedido === '1') sessionStorage.setItem(CHAVE, '1');
    else sessionStorage.removeItem(CHAVE);
    url.searchParams.delete('demo');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
  return sessionStorage.getItem(CHAVE) === '1';
}

export function emDemonstracao(): boolean {
  return Boolean((globalThis as { __modoDemonstracao?: boolean }).__modoDemonstracao);
}

/** só lê o que está guardado (sem efeito na URL): serve para escolher serviços na carga dos módulos */
export function demonstracaoGuardada(): boolean {
  if (!DEV || typeof window === 'undefined') return false;
  // os módulos carregam antes de main.tsx ler ?demo=1, então a URL também conta
  const pedido = new URL(window.location.href).searchParams.get('demo');
  if (pedido !== null) return pedido === '1';
  return sessionStorage.getItem(CHAVE) === '1';
}
