import { useEffect, useState } from 'react';
import {
  CabecalhoPagina,
  CartaoQuadro,
  EstadoCarregando,
  EstadoErro,
  Quadro,
  Selo,
  type ColunaQuadro,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarMoedaSimples } from '../../clientes/servicos/codigosClientes';
import { servicoVendasApi, type QuadroPosVenda, type SituacaoVenda, type Venda } from '../servicos/servicoVendasApi';

const COLUNAS: Array<{ id: SituacaoVenda; titulo: string }> = [
  { id: 'pasta', titulo: 'Pasta aberta' },
  { id: 'controladoria', titulo: 'Na Controladoria' },
  { id: 'setor', titulo: 'No setor no mês' },
];

/** dias corridos desde a assinatura (horário de Brasília) */
function diasDesde(assinadoEm: string): number {
  const dia = Date.parse(`${assinadoEm.slice(0, 10)}T00:00:00-03:00`);
  return Number.isNaN(dia) ? 0 : Math.max(0, Math.floor((Date.now() - dia) / 86_400_000));
}

/** O pós-venda do Canal Closer: a pasta com o Fechador, a validação da Controladoria e o que já está no setor. */
export default function TelaPosVendaCloser() {
  const { irPara } = useNavegacao();
  const [quadro, definirQuadro] = useState<QuadroPosVenda | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  async function carregar() {
    definirErro(null);
    try {
      definirQuadro(await servicoVendasApi.quadro());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!quadro) return <EstadoCarregando variante="ficha" />;

  const cartao = (v: Venda) => {
    const dias = diasDesde(v.assinadoEm);
    const andando = v.situacao !== 'setor';
    const atrasada = andando && dias > quadro.prazoDias;
    return (
      <CartaoQuadro
        key={v.id}
        titulo={v.clienteNome}
        aoClicar={() => irPara(`/closer/vendas/${v.id}`)}
        rodape={
          <>
            <span className="text-xs text-texto-suave">{v.closerNome ?? '—'}</span>
            {andando ? (
              <Selo tom={atrasada ? 'perigo' : dias > quadro.prazoDias * 0.75 ? 'alerta' : 'neutro'}>
                {dias} de {quadro.prazoDias} dias
              </Selo>
            ) : (
              v.valor !== null && <span className="text-xs font-semibold tabular-nums text-texto">{formatarMoedaSimples(v.valor)}</span>
            )}
          </>
        }
      >
        {v.produtos.map((p) => (
          <p key={p.produto} className="truncate">
            {p.produtoNome}
          </p>
        ))}
        {v.devolucao && <p className="line-clamp-2 text-perigo">{v.devolucao.setor}: {v.devolucao.motivo}</p>}
        {andando && v.pendencia && <p className="line-clamp-2 text-alerta">{v.pendencia}</p>}
      </CartaoQuadro>
    );
  };

  const colunas: ColunaQuadro[] = COLUNAS.map((c) => ({
    id: c.id,
    titulo: c.titulo,
    itens: quadro.vendas.filter((v) => v.situacao === c.id).map(cartao),
    vazio: 'Nenhuma venda',
  }));

  return (
    <div className="space-y-4">
      <CabecalhoPagina titulo="Pós-venda" trilha={['Início', 'Canal Closer', 'Pós-venda']} />
      <Quadro colunas={colunas} />
    </div>
  );
}
