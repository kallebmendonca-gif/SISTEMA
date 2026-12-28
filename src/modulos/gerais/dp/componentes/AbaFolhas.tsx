import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Cartao,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  Modal,
  Selecao,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { mesAtual, opcoesMeses } from '../../financeiro/servicos/codigosFinanceiro';
import { tituloFolha, TIPOS_FOLHA } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ResumoFolha, TipoFolha } from '../tipos';

/** as folhas abertas e fechadas, da mais recente para a mais antiga */
export function AbaFolhas({ podeEditar }: { podeEditar: boolean }) {
  const { irPara } = useNavegacao();
  const [itens, definirItens] = useState<ResumoFolha[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [abrindo, definirAbrindo] = useState(false);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirItens((await servicoDpApi.listarFolhas()).itens);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<ResumoFolha>[]>(
    () => [
      { id: 'folha', cabecalho: 'Folha', renderizar: (f) => <span className="font-medium text-texto">{tituloFolha(f.tipo, f.mes)}</span> },
      { id: 'pessoas', cabecalho: 'Pessoas', alinhamento: 'direita', renderizar: (f) => <span className="tabular-nums">{f.totais.pessoas}</span> },
      {
        id: 'proventos',
        cabecalho: 'Proventos',
        alinhamento: 'direita',
        renderizar: (f) => <span className="tabular-nums">{formatarMoedaBrl(f.totais.proventos)}</span>,
      },
      {
        id: 'descontos',
        cabecalho: 'Descontos',
        alinhamento: 'direita',
        renderizar: (f) => <span className="tabular-nums">{formatarMoedaBrl(f.totais.descontos)}</span>,
      },
      {
        id: 'liquido',
        cabecalho: 'Líquido',
        alinhamento: 'direita',
        renderizar: (f) => <span className="tabular-nums font-medium">{formatarMoedaBrl(f.totais.liquido)}</span>,
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        renderizar: (f) =>
          f.situacao === 'aberta' ? (
            <Selo tom="alerta">
              Aberta
            </Selo>
          ) : (
            <span className="text-sm text-texto-suave">Paga em {formatarDataBr(f.pagamentoEm ?? '')}</span>
          ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      {erro ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />
      ) : !itens ? (
        <EstadoCarregando />
      ) : (
        <Cartao>
          <CabecalhoCartao
            titulo="Folhas"
            acoes={
              podeEditar && (
                <Botao icone="plus" onClick={() => definirAbrindo(true)}>
                  Abrir folha
                </Botao>
              )
            }
          />
          <Tabela
            compacta
            dados={itens}
            colunas={colunas}
            obterChave={(f) => f.id}
            aoClicarLinha={(f) => irPara(`/dp/folhas/${f.id}`)}
            vazioTitulo="Nenhuma folha"
          />
        </Cartao>
      )}
      <ModalAbrirFolha aberto={abrindo} aoFechar={() => definirAbrindo(false)} aoAbrir={(id) => irPara(`/dp/folhas/${id}`)} />
    </div>
  );
}

function ModalAbrirFolha({ aberto, aoFechar, aoAbrir }: { aberto: boolean; aoFechar: () => void; aoAbrir: (id: string) => void }) {
  const { notificar } = useAviso();
  const [tipo, definirTipo] = useState<TipoFolha>('mensal');
  const [mes, definirMes] = useState(mesAtual());
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirTipo('mensal');
    definirMes(mesAtual());
    definirErros({});
  }, [aberto]);

  // o 13º: a 1ª parcela em novembro, a 2ª em dezembro do ano escolhido
  const ano = new Date().getFullYear();
  const anos = [ano + 1, ano, ano - 1].map((a) => ({ valor: String(a), rotulo: String(a) }));

  async function abrir() {
    definirSalvando(true);
    definirErros({});
    try {
      const f = await servicoDpApi.abrirFolha(mes, tipo);
      notificar({ tom: 'sucesso', titulo: 'Folha aberta' });
      aoAbrir(f.id);
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErros(err.campos);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao abrir' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Abrir folha"
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao carregando={salvando} onClick={() => void abrir()}>
            Abrir
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <Selecao
          rotulo="Tipo"
          valor={tipo}
          aoMudar={(v) => {
            const t = v as TipoFolha;
            definirTipo(t);
            definirMes(t === 'mensal' ? mesAtual() : `${mes.slice(0, 4)}-${t === 'decimo_1' ? '11' : '12'}`);
          }}
          opcoes={(Object.keys(TIPOS_FOLHA) as TipoFolha[]).map((t) => ({ valor: t, rotulo: TIPOS_FOLHA[t] }))}
          erro={erros.tipo}
        />
        {tipo === 'mensal' ? (
          <Selecao rotulo="Mês" valor={mes} aoMudar={definirMes} opcoes={opcoesMeses()} erro={erros.mes} />
        ) : (
          <Selecao
            rotulo="Ano"
            valor={mes.slice(0, 4)}
            aoMudar={(a) => definirMes(`${a}-${tipo === 'decimo_1' ? '11' : '12'}`)}
            opcoes={anos}
            erro={erros.mes}
          />
        )}
      </div>
    </Modal>
  );
}
