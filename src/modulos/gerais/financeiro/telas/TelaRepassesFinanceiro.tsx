import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Abas,
  AreaTexto,
  Botao,
  Dica,
  Modal,
  Selo,
  Tabela,
  useAviso,
} from '../../../../design-system';
import type { ColunaTabela, ItemAba } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import {
  diasDesde,
  formatarCpfBr,
  formatarHaDias,
  hojeIsoLocal,
} from '../../judicial/servicos/codigosJudicial';
import { NavegacaoFinanceiro } from '../componentes/NavegacaoFinanceiro';
import { ORIGENS_REPASSE } from '../servicos/codigosFinanceiro';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { AbaRepasse, ItemRepasseFinanceiro } from '../tipos';

export default function TelaRepassesFinanceiro() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditar = usePermissao('financeiro:custos:editar');

  const [aba, definirAba] = useState<AbaRepasse>('aguardando');
  const [itens, definirItens] = useState<ItemRepasseFinanceiro[]>([]);
  const [contagem, definirContagem] = useState({ aguardando: 0, recebidos: 0 });
  const [carregando, definirCarregando] = useState(true);
  const [erro, definirErro] = useState<string | null>(null);

  const [alvoReceber, definirAlvoReceber] =
    useState<ItemRepasseFinanceiro | null>(null);
  const [observacao, definirObservacao] = useState('');
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirErro(null);
    try {
      const res = await servicoFinanceiroApi.listarRepasses(aba);
      definirItens(res.itens);
      definirContagem(res.contagem);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar repasses');
    } finally {
      definirCarregando(false);
    }
  }, [aba]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function confirmarReceber() {
    if (!alvoReceber) return;
    definirSalvando(true);
    try {
      await servicoFinanceiroApi.receberRepasse(alvoReceber.id, observacao);
      notificar({ tom: 'sucesso', titulo: 'Repasse recebido' });
      definirAlvoReceber(null);
      definirObservacao('');
      await carregar();
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao receber repasse',
      });
    } finally {
      definirSalvando(false);
    }
  }

  const hoje = hojeIsoLocal();

  const subAbas = useMemo<ItemAba[]>(
    () => [
      { id: 'aguardando', rotulo: 'Aguardando', contador: contagem.aguardando },
      { id: 'recebidos', rotulo: 'Recebidos', contador: contagem.recebidos },
    ],
    [contagem],
  );

  const colunas = useMemo<ColunaTabela<ItemRepasseFinanceiro>[]>(
    () => [
      {
        id: 'cliente',
        cabecalho: 'Cliente',
        renderizar: (item) => (
          <div className="min-w-0 space-y-0.5">
            <button
              type="button"
              onClick={() => irPara('/cobranca')}
              className="truncate text-left font-medium text-primaria hover:underline cursor-pointer"
            >
              {item.clienteNome}
            </button>
            <p className="text-xs tabular-nums text-texto-suave">
              {formatarCpfBr(item.clienteCpf)}
            </p>
          </div>
        ),
      },
      {
        id: 'regiao',
        cabecalho: 'Região',
        renderizar: (item) => (
          <span className="text-sm text-texto">{item.regiaoNome}</span>
        ),
      },
      {
        id: 'origem',
        cabecalho: 'Origem',
        renderizar: (item) => {
          const meta = ORIGENS_REPASSE[item.origem];
          return (
            <div className="inline-flex items-center gap-1.5">
              <Selo tom={meta.tom} semIcone>
                {meta.rotulo}
              </Selo>
              {item.observacaoOrigem && (
                <Dica rotulo="Observação da origem">
                  {item.observacaoOrigem}
                </Dica>
              )}
            </div>
          );
        },
      },
      {
        id: 'criterios',
        cabecalho: 'Critérios',
        renderizar: (item) => (
          <div className="flex flex-wrap gap-1">
            {item.criterios.map((c) => (
              <Selo key={c} tom="alerta" semIcone>
                {c}
              </Selo>
            ))}
          </div>
        ),
      },
      {
        id: 'data',
        cabecalho: aba === 'aguardando' ? 'Encaminhado há' : 'Recebido em',
        renderizar: (item) =>
          aba === 'aguardando' ? (
            <span className="text-sm tabular-nums text-texto-suave">
              {formatarHaDias(diasDesde(item.encaminhadoEm, hoje))}
            </span>
          ) : (
            <span className="text-sm tabular-nums text-texto-suave">
              {item.recebidoEm ? formatarDataIsoBr(item.recebidoEm) : '—'}
            </span>
          ),
      },
      {
        id: 'acao',
        cabecalho: '',
        alinhamento: 'direita',
        renderizar: (item) =>
          aba === 'aguardando' ? (
            podeEditar ? (
              <Botao
                variante="primaria"
                tamanho="sm"
                onClick={() => {
                  definirAlvoReceber(item);
                  definirObservacao('');
                }}
              >
                Receber
              </Botao>
            ) : null
          ) : item.observacaoFinanceiro ? (
            <Dica rotulo="Observação do Financeiro">
              {item.observacaoFinanceiro}
            </Dica>
          ) : null,
      },
    ],
    [aba, hoje, irPara, podeEditar],
  );

  return (
    <div className="space-y-4">
      <NavegacaoFinanceiro ativa="repasses" />

      <Abas
        itens={subAbas}
        ativa={aba}
        aoSelecionar={(id) => definirAba(id as AbaRepasse)}
      />

      <Tabela
        contagem={false}
        compacta
        dados={itens}
        colunas={colunas}
        obterChave={(i) => i.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={() => void carregar()}
        vazioTitulo="Nenhum repasse"
      />

      <Modal
        aberto={Boolean(alvoReceber)}
        aoFechar={() => definirAlvoReceber(null)}
        titulo="Receber repasse"
        tamanho="md"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirAlvoReceber(null)}
            >
              Cancelar
            </Botao>
            <Botao
              variante="primaria"
              carregando={salvando}
              onClick={() => void confirmarReceber()}
            >
              Confirmar recebimento
            </Botao>
          </>
        }
      >
        {alvoReceber && (
          <div className="space-y-4">
            <div className="rounded-lg border border-borda bg-superficie-elevada/40 p-3 space-y-1">
              <p className="text-sm font-medium text-texto">
                {alvoReceber.clienteNome}
              </p>
              <p className="text-xs text-texto-suave">
                {alvoReceber.observacaoOrigem || 'Sem observação da origem.'}
              </p>
            </div>
            <AreaTexto
              rotulo="Observação do Financeiro"
              caixa="livre"
              linhas={3}
              maxCaracteres={600}
              placeholder="Anotação do recebimento"
              valor={observacao}
              aoMudar={definirObservacao}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
