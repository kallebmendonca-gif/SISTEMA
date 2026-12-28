import type { ReactNode } from 'react';
import { CabecalhoCartao, Cartao, CorpoCartao, Icone, PrazoDestaque } from '../../../../design-system';
import { diasAtePrazo, pendenciasPreparacao, textoDias } from '../servicos/codigosDefeso';
import type { RequerimentoDefeso } from '../tipos';

/** O próximo passo do requerimento e até quando; `ligado` mostra a seta que vem do que aconteceu. */
export function CartaoOQueFazer({ requerimento: r, ligado, acao }: { requerimento: RequerimentoDefeso; ligado: boolean; acao?: ReactNode }) {
  const faltas = pendenciasPreparacao(r);
  const prazo = r.situacao === 'notificado' && r.prazoNotificacao ? r.prazoNotificacao : null;

  let passo: string | null = null;
  if (r.situacao === 'em_preparacao') passo = faltas.length ? `Resolver ${faltas.join(' e ')}` : 'Preparar o requerimento';
  else if (r.situacao === 'preparado') passo = 'Protocolar o requerimento';
  else if (r.situacao === 'em_analise') passo = 'Aguardar a resposta';

  return (
    <Cartao className="relative">
      {ligado && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 -left-7 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-texto text-fundo lg:flex"
        >
          <Icone nome="arrow-right" tamanho={16} />
        </span>
      )}
      <CabecalhoCartao titulo="O que fazer" />
      <CorpoCartao className="space-y-4">
        {passo && <p className="text-lg leading-snug text-texto">{passo}</p>}
        {r.situacao === 'em_analise' && r.requerimentoEm && (
          <p className="text-sm text-texto-suave tabular-nums">Há {textoDias(-diasAtePrazo(r.requerimentoEm))}</p>
        )}
        {prazo && <PrazoDestaque prazo={prazo} desde={r.notificadoEm} />}
        {acao}
      </CorpoCartao>
    </Cartao>
  );
}
