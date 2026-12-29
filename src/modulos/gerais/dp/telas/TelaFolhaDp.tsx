import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Botao,
  BotaoPilula,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Dinheiro,
  EstadoCarregando,
  EstadoErro,
  formatarDataBr,
  formatarMoedaBrl,
  ListaCamposLeitura,
  Modal,
  Painel,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { ModalItemFolha } from '../componentes/ModalItemFolha';
import { tituloFolha } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { Folha, ItemFolha } from '../tipos';

export default function TelaFolhaDp() {
  const { folhaId } = useParametrosRota<{ folhaId: string }>();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditar = usePermissao('dp:folha:editar');
  const [folha, definirFolha] = useState<Folha | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [aberto, definirAberto] = useState<string | null>(null);
  const [acao, definirAcao] = useState<'fechar' | 'reabrir' | 'excluir' | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirFolha(await servicoDpApi.obterFolha(folhaId ?? ''));
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }, [folhaId]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const colunas = useMemo<ColunaTabela<ItemFolha>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Nome',
        renderizar: (i) => (
          <div>
            <p className="font-medium text-texto">{i.nome}</p>
            {i.cargo && <p className="text-xs text-texto-suave">{i.cargo}</p>}
          </div>
        ),
      },
      ...(folha?.tipo !== 'mensal'
        ? [{ id: 'avos', cabecalho: 'Avos', alinhamento: 'direita' as const, renderizar: (i: ItemFolha) => <span className="tabular-nums">{i.avos ?? 0}/12</span> }]
        : []),
      {
        id: 'proventos',
        cabecalho: 'Proventos',
        alinhamento: 'direita',
        renderizar: (i) => <span className="tabular-nums">{formatarMoedaBrl(i.totalProventos)}</span>,
      },
      {
        id: 'descontos',
        cabecalho: 'Descontos',
        alinhamento: 'direita',
        renderizar: (i) => <span className="tabular-nums">{formatarMoedaBrl(i.totalDescontos)}</span>,
      },
      {
        id: 'liquido',
        cabecalho: 'Líquido',
        alinhamento: 'direita',
        renderizar: (i) => <span className="tabular-nums font-medium">{formatarMoedaBrl(i.liquido)}</span>,
      },
    ],
    [folha?.tipo],
  );

  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={() => void carregar()} />;
  if (!folha) return <EstadoCarregando />;

  const aberta = folha.situacao === 'aberta';
  const titulo = tituloFolha(folha.tipo, folha.mes);

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo={titulo}
        trilha={['Início', 'Administrativo', 'Folha de pagamento', titulo]}
        aoVoltar={() => irPara('/administrativo/folha')}
      />

      <Painel
        heroi
        className="nova-folha"
        titulo={aberta ? 'Aberta' : `Paga em ${formatarDataBr(folha.pagamentoEm ?? '')}`}
        acoes={
          podeEditar && (
            <div className="flex flex-wrap justify-end gap-2">
              {aberta ? (
                <>
                  <BotaoPilula tom="vidro" icone="trash" onClick={() => definirAcao('excluir')}>
                    Excluir
                  </BotaoPilula>
                  <BotaoPilula tom="papel" icone="check" onClick={() => definirAcao('fechar')}>
                    Fechar folha
                  </BotaoPilula>
                </>
              ) : (
                <BotaoPilula tom="vidro" icone="rotate-ccw" onClick={() => definirAcao('reabrir')}>
                  Reabrir
                </BotaoPilula>
              )}
            </div>
          )
        }
      >
        <div>
          <p className="rotulo">Líquido</p>
          <Dinheiro valor={folha.totais.liquido} tamanho="xl" />
        </div>
        <dl>
          {[
            ['Pessoas', folha.totais.pessoas],
            ['Proventos', formatarMoedaBrl(folha.totais.proventos)],
            ['Descontos', formatarMoedaBrl(folha.totais.descontos)],
            ['INSS', formatarMoedaBrl(folha.totais.inss)],
            ['IRRF', formatarMoedaBrl(folha.totais.irrf)],
            ['FGTS', formatarMoedaBrl(folha.totais.fgts)],
          ].map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="rotulo">{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
        <p className="rotulo">{folha.calculo === 'contabilidade' ? 'INSS, IRRF e FGTS da contabilidade' : 'INSS, IRRF e FGTS calculados'}</p>
      </Painel>

      <Tabela
        compacta
        dados={folha.itens}
        colunas={colunas}
        obterChave={(i) => i.pessoaId}
        aoClicarLinha={(i) => definirAberto(i.pessoaId)}
        vazioTitulo="Ninguém nesta folha"
      />

      <ModalItemFolha
        folha={folha}
        item={folha.itens.find((i) => i.pessoaId === aberto) ?? null}
        podeEditar={podeEditar && aberta}
        aoFechar={() => definirAberto(null)}
        aoMudar={definirFolha}
      />
      <ModalAcaoFolha
        folha={folha}
        acao={acao}
        aoFechar={() => definirAcao(null)}
        aoConcluir={(f) => {
          definirAcao(null);
          if (f) definirFolha(f);
          else irPara('/administrativo/folha');
          notificar({ tom: 'sucesso', titulo: acao === 'fechar' ? 'Folha fechada' : acao === 'reabrir' ? 'Folha reaberta' : 'Folha excluída' });
        }}
      />
    </div>
  );
}

function ModalAcaoFolha({
  folha,
  acao,
  aoFechar,
  aoConcluir,
}: {
  folha: Folha;
  acao: 'fechar' | 'reabrir' | 'excluir' | null;
  aoFechar: () => void;
  aoConcluir: (f: Folha | null) => void;
}) {
  const { notificar } = useAviso();
  const [pagamento, definirPagamento] = useState(folha.pagamentoSugerido);
  const [erroData, definirErroData] = useState<string | undefined>();
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!acao) return;
    definirPagamento(folha.pagamentoSugerido);
    definirErroData(undefined);
  }, [acao, folha.pagamentoSugerido]);

  async function confirmar() {
    definirSalvando(true);
    try {
      if (acao === 'fechar') aoConcluir(await servicoDpApi.fecharFolha(folha.id, pagamento));
      else if (acao === 'reabrir') aoConcluir(await servicoDpApi.reabrirFolha(folha.id));
      else {
        await servicoDpApi.excluirFolha(folha.id);
        aoConcluir(null);
      }
    } catch (err) {
      if (err instanceof ErroApi && err.campos) definirErroData(err.campos.pagamentoEm);
      notificar({ tom: 'perigo', titulo: err instanceof Error ? err.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const titulos = { fechar: 'Fechar folha', reabrir: 'Reabrir folha', excluir: 'Excluir folha' };
  return (
    <Modal
      aberto={Boolean(acao)}
      aoFechar={aoFechar}
      titulo={acao ? titulos[acao] : ''}
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante={acao === 'excluir' ? 'perigo' : 'primaria'} carregando={salvando} onClick={() => void confirmar()}>
            {acao === 'fechar' ? 'Fechar' : acao === 'reabrir' ? 'Reabrir' : 'Excluir'}
          </Botao>
        </>
      }
    >
      {acao === 'fechar' ? (
        <div className="space-y-4">
          <Campo rotulo="Pagamento" tipo="data" obrigatorio valor={pagamento} aoMudar={definirPagamento} erro={erroData} />
          <ListaCamposLeitura colunas={2}>
            <CampoLeitura rotulo="Líquido a pagar" valor={formatarMoedaBrl(folha.totais.liquido)} tabular />
            <CampoLeitura rotulo="INSS" valor={formatarMoedaBrl(folha.totais.inss)} tabular />
            <CampoLeitura rotulo="IRRF" valor={formatarMoedaBrl(folha.totais.irrf)} tabular />
            <CampoLeitura rotulo="FGTS" valor={formatarMoedaBrl(folha.totais.fgts)} tabular />
          </ListaCamposLeitura>
        </div>
      ) : (
        <p className="text-sm">{tituloFolha(folha.tipo, folha.mes)}</p>
      )}
    </Modal>
  );
}
