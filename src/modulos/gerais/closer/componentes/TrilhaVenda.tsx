import { Fragment } from 'react';
import { Icone } from '../../../../design-system';
import { ICONE_SETOR_PRODUTO, ROTULO_SETOR_PRODUTO } from '../servicos/servicoProdutosApi';
import type { SetorProduto } from '../../../../nucleo/tipos';
import type { ProdutoVenda } from '../servicos/servicoVendasApi';

const ORDEM = ['venda', 'pasta', 'controladoria', 'setor'] as const;

/** o caminho de um produto: assinatura, pasta, Controladoria e o setor dele */
export function TrilhaVenda({ produto: p, saiu }: { produto: Pick<ProdutoVenda, 'etapa' | 'setor' | 'retorno' | 'dispensada'>; saiu?: boolean }) {
  // fora do caminho: a alternativa que espera e o que não foi possível
  if (p.etapa === 'reserva') return <span className="closer-fora">{p.dispensada ? 'Não utilizada' : 'Alternativa'}</span>;
  if (p.etapa === 'inviavel') return <span className="closer-fora">Não foi possível</span>;
  const atual = ORDEM.indexOf(p.etapa);
  const setor = ROTULO_SETOR_PRODUTO[p.setor as SetorProduto] ?? p.setor;
  const passos = [
    { icone: 'handshake', nome: 'Venda assinada' },
    { icone: 'folder', nome: 'Pasta' },
    { icone: 'shield-check', nome: 'Controladoria' },
    { icone: ICONE_SETOR_PRODUTO[p.setor as SetorProduto] ?? 'briefcase', nome: setor },
  ];
  const onde = saiu ? 'Desqualificada' : p.etapa === 'pasta' ? 'Pasta a completar' : p.etapa === 'controladoria' ? 'Na Controladoria' : `No setor: ${setor}`;
  return (
    <span className="closer-trilha" role="img" aria-label={p.retorno && !saiu ? `${onde}, devolvida` : onde} data-saiu={saiu || undefined}>
      {passos.map((passo, i) => (
        <Fragment key={passo.nome}>
          {i > 0 && <b data-feito={(!saiu && i <= atual) || undefined} />}
          <i title={passo.nome} data-feito={(i === 0 || (!saiu && i < atual)) || undefined} data-atual={(!saiu && i === atual) || undefined} data-voltou={(!saiu && i === atual && Boolean(p.retorno)) || undefined}>
            <Icone nome={passo.icone} tamanho={14} />
          </i>
        </Fragment>
      ))}
    </span>
  );
}
