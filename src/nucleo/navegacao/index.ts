import { useLocation, useNavigate, useParams } from 'react-router';
import { useGuardaEdicao } from '../../design-system';

// Adaptador unico de navegacao: na migracao para Next.js, apenas este arquivo muda.
export function useNavegacao() {
  const navegar = useNavigate();
  const localizacao = useLocation();
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();

  return {
    caminhoAtual: localizacao.pathname,
    buscaAtual: localizacao.search,
    irPara: (caminho: string, opcoes?: { substituir?: boolean }) =>
      confirmarSaidaSeAlterado(() =>
        navegar(caminho, { replace: opcoes?.substituir }),
      ),
    voltar: () => confirmarSaidaSeAlterado(() => navegar(-1)),
  };
}

export function useParametrosRota<
  T extends Record<string, string | undefined> = Record<string, string | undefined>,
>(): Partial<T> {
  return useParams() as Partial<T>;
}
