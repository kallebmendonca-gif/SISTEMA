import { useLocation, useNavigate, useParams } from 'react-router';

// Adaptador unico de navegacao: na migracao para Next.js, apenas este arquivo muda.
export function useNavegacao() {
  const navegar = useNavigate();
  const localizacao = useLocation();

  return {
    caminhoAtual: localizacao.pathname,
    buscaAtual: localizacao.search,
    irPara: (caminho: string, opcoes?: { substituir?: boolean }) =>
      navegar(caminho, { replace: opcoes?.substituir }),
    voltar: () => navegar(-1),
  };
}

export function useParametrosRota<
  T extends Record<string, string | undefined> = Record<string, string | undefined>,
>(): Partial<T> {
  return useParams() as Partial<T>;
}
