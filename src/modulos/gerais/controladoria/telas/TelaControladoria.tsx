import { useEffect, useState } from 'react';
import { ModeloLista, Tabela, type ColunaTabela } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { servicoVendasApi, type Venda } from '../../closer/servicos/servicoVendasApi';

/** A fila da Controladoria: pastas fechadas a validar; as devolvidas pelo setor vêm primeiro. */
export default function TelaControladoria() {
  const { irPara } = useNavegacao();
  const [vendas, definirVendas] = useState<Venda[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  async function carregar() {
    definirErro(null);
    try {
      definirVendas(await servicoVendasApi.controladoria());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  const colunas: ColunaTabela<Venda>[] = [
    {
      id: 'cliente',
      cabecalho: 'Cliente',
      renderizar: (v) => (
        <div className="min-w-0 space-y-0.5">
          <p className="truncate font-medium text-texto">{v.clienteNome}</p>
          <p className="truncate text-xs text-texto-suave">{v.produtos.map((p) => p.produtoNome).join(' · ')}</p>
        </div>
      ),
    },
    { id: 'closer', cabecalho: 'Closer', renderizar: (v) => <span className="text-sm text-texto">{v.closerNome ?? '—'}</span> },
    {
      id: 'pasta',
      cabecalho: 'Pasta fechada',
      renderizar: (v) => (
        <div className="space-y-0.5 text-sm">
          <p className="tabular-nums text-texto">{v.pastaFechadaEm ? formatarDataHoraBr(v.pastaFechadaEm) : '—'}</p>
          {v.pastaFechadaPor && <p className="text-xs text-texto-suave">{v.pastaFechadaPor}</p>}
        </div>
      ),
    },
  ];
  if (vendas?.some((v) => v.devolucao)) {
    colunas.push({
      id: 'devolucao',
      cabecalho: 'Devolvida',
      renderizar: (v) =>
        v.devolucao ? (
          <div className="max-w-xs space-y-0.5 text-sm">
            <p className="text-xs text-texto-suave">{v.devolucao.setor}</p>
            <p className="line-clamp-2 text-perigo">{v.devolucao.motivo}</p>
          </div>
        ) : null,
    });
  }

  return (
    <ModeloLista titulo="Controladoria" trilha={['Início', 'Controladoria']}>
      <Tabela
        dados={vendas ?? []}
        colunas={colunas}
        obterChave={(v) => v.id}
        carregando={!vendas && !erro}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        aoClicarLinha={(v) => irPara(`/controladoria/${v.id}`)}
        itensPorPagina={20}
        vazioTitulo="Nenhuma pasta a validar"
      />
    </ModeloLista>
  );
}
