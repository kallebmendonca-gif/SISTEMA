import { useState } from 'react';
import { Botao, CabecalhoCartao, Cartao, CorpoCartao, formatarDataBr, formatarMoedaBrl, Selo, Tabela, useAviso } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import {
  ROTULO_MOTIVO_IMPORTACAO,
  servicoCobrancaApi,
  type FichaCobranca,
  type ImportacaoPendente,
} from '../servicos/servicoCobrancaApi';

const COLUNAS: ColunaTabela<ImportacaoPendente>[] = [
  { id: 'descricao', cabecalho: 'Lançamento', renderizar: (i) => <span className="text-xs text-texto">{i.descricao}</span> },
  {
    id: 'vencimento',
    cabecalho: 'Vencimento',
    renderizar: (i) => (
      <span className="whitespace-nowrap tabular-nums">
        {formatarDataBr(i.vencimento)}
        {i.pagoEm && <span className="block text-xs text-texto-suave">Pago {formatarDataBr(i.pagoEm)}</span>}
      </span>
    ),
  },
  { id: 'valor', cabecalho: 'Valor', alinhamento: 'direita', renderizar: (i) => <span className="tabular-nums">{formatarMoedaBrl(i.valor)}</span> },
  {
    id: 'motivo',
    cabecalho: 'Pendência',
    alinhamento: 'direita',
    renderizar: (i) => (i.motivo ? <Selo tom="alerta">{ROTULO_MOTIVO_IMPORTACAO[i.motivo]}</Selo> : '—'),
  },
];

/** O que veio do ADVBOX sem prova: vira título quando quem cobra confirma, ou sai da lista. */
export function CartaoImportacoes({ ficha, aoMudar }: { ficha: FichaCobranca; aoMudar: (ficha: FichaCobranca) => void }) {
  const { notificar } = useAviso();
  const [selecionados, definirSelecionados] = useState<string[]>([]);
  const [salvando, definirSalvando] = useState<'confirmar' | 'descartar' | null>(null);
  const marcados = ficha.importacoes.filter((i) => selecionados.includes(i.id));

  async function decidir(acao: 'confirmar' | 'descartar') {
    definirSalvando(acao);
    try {
      aoMudar(await servicoCobrancaApi.decidirImportacoes(ficha.cliente.id, acao, marcados.map((i) => i.id)));
      definirSelecionados([]);
      notificar({ tom: 'sucesso', titulo: acao === 'confirmar' ? 'Parcelas incluídas' : 'Lançamentos descartados' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(null);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="A confirmar"
        acoes={
          ficha.podeBaixar ? (
            <div className="flex flex-wrap items-center gap-2">
              <Botao
                variante="secundaria"
                tamanho="sm"
                disabled={!marcados.length || salvando !== null}
                carregando={salvando === 'descartar'}
                onClick={() => void decidir('descartar')}
              >
                Descartar
              </Botao>
              <Botao
                tamanho="sm"
                icone="check"
                disabled={!marcados.length || marcados.some((i) => !i.podeConfirmar) || salvando !== null}
                carregando={salvando === 'confirmar'}
                onClick={() => void decidir('confirmar')}
              >
                Confirmar
              </Botao>
            </div>
          ) : undefined
        }
      />
      <CorpoCartao>
        <Tabela
          dados={ficha.importacoes}
          colunas={COLUNAS}
          obterChave={(i) => i.id}
          selecionavel={ficha.podeBaixar}
          selecionados={selecionados}
          aoMudarSelecao={definirSelecionados}
        />
      </CorpoCartao>
    </Cartao>
  );
}
