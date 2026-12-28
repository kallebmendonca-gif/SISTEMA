import { Botao, ID_TOPO_SELETORES, ID_TOPO_TITULO } from '../../design-system';
import { usePermissao } from '../acessos';
import { useNavegacao } from '../navegacao';
import { BuscaCliente } from './BuscaCliente';

export interface PropriedadesBarraSuperior {
  aoAbrirMenuMobile: () => void;
}

/** o alto da página: o título com o que ele recorta (ciclo, mês) e a busca de cliente. Sem cor própria: a do escritório é da lateral */
export function BarraSuperior({ aoAbrirMenuMobile }: PropriedadesBarraSuperior) {
  const { caminhoAtual } = useNavegacao();
  // na lista de clientes a busca da própria lista já faz isso: não repetir
  const podeVerClientes = usePermissao('clientes:cliente:ver') && caminhoAtual !== '/clientes';

  return (
    <header className="sticky top-0 z-30 bg-fundo px-4 lg:px-8">
      <div className="flex flex-wrap items-center gap-x-3 md:h-topo md:flex-nowrap md:gap-x-4">
        <Botao
          variante="fantasma"
          tamanho="sm"
          apenasIcone
          icone="menu"
          aria-label="Abrir menu"
          onClick={aoAbrirMenuMobile}
          className="-ml-2 md:hidden"
        />

        {/* a página põe aqui a trilha e o título (CabecalhoPagina) */}
        <div id={ID_TOPO_TITULO} className="flex h-topo min-w-0 items-center" />

        {/* e aqui os seletores da página (mês, ciclo), junto do título que eles recortam */}
        <div id={ID_TOPO_SELETORES} className="flex max-w-full shrink-0 items-center gap-2 empty:hidden max-md:ml-auto" />

        {podeVerClientes && (
          <div className="flex min-w-0 max-md:basis-full max-md:pb-3 md:flex-1 md:justify-end">
            <div className="w-full max-w-md">
              <BuscaCliente />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
