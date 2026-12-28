import { useEffect, useState } from 'react';
import { ClienteFila, COLUNA_CLIENTE_FILA, COLUNA_FILA, ModeloLista, PrazoFila, Tabela, diaLocal, type ColunaTabela } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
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
      classeCelula: COLUNA_CLIENTE_FILA,
      renderizar: (v) => (
        <ClienteFila
          nome={v.clienteNome}
          apoio={v.produtos.map((p) => p.produtoNome).join(' · ')}
          noCelular={v.pastaFechadaEm && <PrazoFila data={diaLocal(v.pastaFechadaEm)} tipo="espera" curto />}
        />
      ),
    },
    {
      id: 'espera',
      cabecalho: 'Espera',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) => <PrazoFila data={v.pastaFechadaEm && diaLocal(v.pastaFechadaEm)} tipo="espera" />,
    },
    {
      id: 'pasta',
      cabecalho: 'Closer',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) => (
        <div className="space-y-0.5 text-sm">
          <p className="text-texto">{v.closerNome ?? v.pastaFechadaPor ?? '—'}</p>
          {v.closerNome && v.pastaFechadaPor && v.closerNome !== v.pastaFechadaPor && (
            <p className="text-xs text-texto-suave">Pasta fechada por {v.pastaFechadaPor}</p>
          )}
        </div>
      ),
    },
  ];
  if (vendas?.some((v) => v.devolucao)) {
    colunas.push({
      id: 'devolucao',
      cabecalho: 'O que falta',
      classeCabecalho: COLUNA_FILA,
      classeCelula: COLUNA_FILA,
      renderizar: (v) =>
        v.devolucao ? (
          <div className="max-w-xs space-y-0.5 text-sm">
            <p className="text-xs text-texto-suave">{v.devolucao.setor}</p>
            <p className="line-clamp-2 text-texto">{v.devolucao.motivo}</p>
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
