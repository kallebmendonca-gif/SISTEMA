import { useEffect, useRef, type ReactNode } from 'react';
import { juntarClasses } from '../utilitarios/classes';
import { Botao } from './Botao';
import { useGuardaEdicao } from './ModoEdicao';

export interface ItemLinhaFuncoes {
  id: string;
  rotulo: string;
  contador?: ReactNode;
}

export interface PropriedadesLinhaFuncoes {
  /** nome do módulo, para o leitor de tela */
  rotulo: string;
  itens: ItemLinhaFuncoes[];
  ativa: string;
  aoSelecionar: (id: string) => void;
  /** a Configuração, no fim da linha */
  engrenagem?: { rotulo: string; ativa: boolean; aoClicar: () => void };
}

/**
 * Funções de um módulo no alto da página: texto com um traço na aberta. Não é Abas (pasta que
 * encosta no cartão e filtra o conteúdo): aqui se troca de página.
 */
export function LinhaFuncoes({ rotulo, itens, ativa, aoSelecionar, engrenagem }: PropriedadesLinhaFuncoes) {
  const trilho = useRef<HTMLDivElement>(null);
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();

  // no celular a linha rola: a aberta fica à vista
  useEffect(() => {
    const aberta = trilho.current?.querySelector<HTMLElement>('[aria-current]');
    if (trilho.current && aberta) {
      trilho.current.scrollLeft = aberta.offsetLeft - (trilho.current.clientWidth - aberta.offsetWidth) / 2;
    }
  }, [ativa]);

  return (
    <nav aria-label={rotulo} className="mb-5 flex items-center gap-2 border-b border-borda">
      <div
        ref={trilho}
        className="relative -mb-px flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {itens.map((item) => {
          const aberta = item.id === ativa;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={aberta ? 'page' : undefined}
              onClick={() => !aberta && confirmarSaidaSeAlterado(() => aoSelecionar(item.id))}
              className={juntarClasses(
                'relative inline-flex shrink-0 items-center gap-1.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer',
                aberta ? 'text-texto' : 'text-texto-suave hover:text-texto',
              )}
            >
              {item.rotulo}
              {item.contador}
              {aberta && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-primaria" />}
            </button>
          );
        })}
      </div>
      {engrenagem && (
        <Botao
          variante={engrenagem.ativa ? 'secundaria' : 'fantasma'}
          tamanho="sm"
          apenasIcone
          icone="settings"
          aria-label={engrenagem.rotulo}
          aria-current={engrenagem.ativa ? 'page' : undefined}
          title={engrenagem.rotulo}
          onClick={() => !engrenagem.ativa && confirmarSaidaSeAlterado(engrenagem.aoClicar)}
        />
      )}
    </nav>
  );
}
