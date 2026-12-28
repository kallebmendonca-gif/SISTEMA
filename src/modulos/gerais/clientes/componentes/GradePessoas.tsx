import { useEffect, useState } from 'react';
import { Botao, CartaoPessoa, EstadoCarregando, EstadoErro, EstadoVazio } from '../../../../design-system';
import type { PropriedadesCartaoPessoa } from '../../../../design-system';
import { useFotoCliente } from '../servicos/useFotoCliente';
import type { OrigemAcervo } from '../tipos';

type Pessoa = Omit<PropriedadesCartaoPessoa, 'foto' | 'aoAbrir'> & { foto?: OrigemAcervo };

const POR_PAGINA = 20;

/** quem espera uma decisão, um cartão por pessoa, em páginas */
export function GradePessoas<T extends { id: string }>({
  itens,
  pessoa,
  aoAbrir,
  carregando,
  erro,
  aoTentarNovamente,
  contagem,
  vazioTitulo,
}: {
  itens: T[];
  pessoa: (item: T) => Pessoa;
  aoAbrir: (item: T) => void;
  carregando: boolean;
  erro: string | null;
  aoTentarNovamente: () => void;
  /** com filtro, diz quantos foram encontrados */
  contagem?: boolean;
  vazioTitulo: string;
}) {
  const [pagina, definirPagina] = useState(1);
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  // a lista encolheu com um filtro: volta para uma página que existe
  useEffect(() => {
    if (pagina > paginas) definirPagina(paginas);
  }, [pagina, paginas]);

  if (carregando) return <EstadoCarregando variante="cartoes" quantidade={4} />;
  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={aoTentarNovamente} />;
  if (itens.length === 0) return <EstadoVazio titulo={vazioTitulo} />;

  const inicio = (Math.min(pagina, paginas) - 1) * POR_PAGINA;
  const visiveis = itens.slice(inicio, inicio + POR_PAGINA);
  return (
    <div className="space-y-4">
      <div className="nova-pessoas">
        {visiveis.map((item) => (
          <Cartao key={item.id} {...pessoa(item)} aoAbrir={() => aoAbrir(item)} />
        ))}
      </div>
      {(contagem || paginas > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-sm tabular-nums text-texto-suave">
          <span>
            {inicio + 1}–{inicio + visiveis.length} de {itens.length}
          </span>
          {paginas > 1 && (
            <div className="flex items-center gap-1.5">
              <Botao variante="secundaria" tamanho="sm" icone="chevron-left" disabled={pagina <= 1} onClick={() => definirPagina((p) => p - 1)}>
                Anterior
              </Botao>
              <span className="px-2 font-medium text-texto">
                {pagina} / {paginas}
              </span>
              <Botao variante="secundaria" tamanho="sm" iconeDireita="chevron-right" disabled={pagina >= paginas} onClick={() => definirPagina((p) => p + 1)}>
                Próxima
              </Botao>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Cartao({ foto, ...dados }: Pessoa & { aoAbrir: () => void }) {
  const enderecos = useFotoCliente(foto, 0);
  return <CartaoPessoa {...dados} foto={enderecos} />;
}
