import { Botao, Selecao } from '../../../../design-system';
import type { usePainelGed } from '../servicos/usePainelGed';

/** quais clientes entram na leitura; vai no alto da página */
export function SeletorRecorte({ painel, comTodos }: { painel: ReturnType<typeof usePainelGed>; comTodos?: boolean }) {
  return (
    <>
      <Selecao
        aria-label="Clientes"
        className="w-60"
        valor={painel.recorte}
        aoMudar={(v) => painel.mudarRecorte(v as typeof painel.recorte)}
        opcoes={[
          { valor: 'preparacao', rotulo: 'Antes do requerimento' },
          { valor: 'abertos', rotulo: 'Serviços abertos' },
          ...(comTodos ? [{ valor: 'todos', rotulo: 'Todos os clientes' }] : []),
        ]}
      />
      <Botao variante="secundaria" apenasIcone icone="refresh" aria-label="Ler as pastas de novo" title="Ler as pastas de novo" carregando={painel.lendo} onClick={() => void painel.recarregar()} />
    </>
  );
}
