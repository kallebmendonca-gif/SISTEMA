import { useEffect, useState } from 'react';
import {
  Botao,
  EstadoVazio,
  Modal,
  Selecao,
  mascararCpf,
  useAviso,
} from '../../../../design-system';
import { formatarDataIsoBr } from '../../clientes/servicos/codigosClientes';
import { ROTULO_VERTICAL_RECURSO } from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type { ModuloRecurso, PagamentoRecursoPendente } from '../tipos';

export interface PropriedadesModalPagamentosRecursos {
  aberto: boolean;
  aoFechar: () => void;
  moduloPadrao: ModuloRecurso;
  itens: PagamentoRecursoPendente[];
  podeConfirmar: boolean;
  aoConfirmado: (modulo: ModuloRecurso, recursoId: string) => void;
}

const OPCOES_MODULO = [
  { valor: 'defeso', rotulo: ROTULO_VERTICAL_RECURSO.defeso },
  { valor: 'previdenciario', rotulo: ROTULO_VERTICAL_RECURSO.previdenciario },
];

export function ModalPagamentosRecursos({
  aberto,
  aoFechar,
  moduloPadrao,
  itens,
  podeConfirmar,
  aoConfirmado,
}: PropriedadesModalPagamentosRecursos) {
  const { notificar } = useAviso();
  const [modulosPorServico, definirModulosPorServico] = useState<
    Record<string, ModuloRecurso>
  >({});
  const [confirmandoId, definirConfirmandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const inicial: Record<string, ModuloRecurso> = {};
    for (const item of itens) {
      inicial[item.servicoId] = moduloPadrao;
    }
    definirModulosPorServico(inicial);
  }, [aberto, itens, moduloPadrao]);

  async function confirmar(item: PagamentoRecursoPendente) {
    const moduloEscolhido = modulosPorServico[item.servicoId] ?? moduloPadrao;
    definirConfirmandoId(item.servicoId);
    try {
      const { recursoId } = await servicoRecursosApi.confirmarPagamento(
        item.servicoId,
        moduloEscolhido,
      );
      notificar({ tom: 'sucesso', titulo: 'Pagamento confirmado' });
      aoFechar();
      aoConfirmado(moduloEscolhido, recursoId);
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao confirmar pagamento',
      });
    } finally {
      definirConfirmandoId(null);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={confirmandoId ? () => {} : aoFechar}
      titulo="Pagamentos"
      tamanho="lg"
    >
      {itens.length === 0 ? (
        <EstadoVazio icone="wallet" titulo="Nenhum pagamento pendente" />
      ) : (
        <div className="divide-y divide-borda">
          {itens.map((item) => {
            const moduloAtual = modulosPorServico[item.servicoId] ?? moduloPadrao;
            const regiaoTexto = item.regiaoCodigo
              ? `${item.regiaoCodigo} - ${item.regiaoNome}`
              : item.regiaoNome || '—';

            return (
              <div
                key={item.servicoId}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-medium text-texto">
                    {item.nome}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-texto-suave">
                    <span className="tabular-nums">{mascararCpf(item.cpf)}</span>
                    <span>·</span>
                    <span>{regiaoTexto}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {formatarDataIsoBr(item.abertoEm)}
                    </span>
                  </div>
                </div>

                {podeConfirmar && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <div className="w-40">
                      <Selecao
                        aria-label={`Vertical para ${item.nome}`}
                        disabled={confirmandoId !== null}
                        valor={moduloAtual}
                        aoMudar={(v) =>
                          definirModulosPorServico((atual) => ({
                            ...atual,
                            [item.servicoId]: v as ModuloRecurso,
                          }))
                        }
                        opcoes={OPCOES_MODULO}
                      />
                    </div>
                    <Botao
                      variante="primaria"
                      tamanho="sm"
                      icone="check"
                      carregando={confirmandoId === item.servicoId}
                      disabled={confirmandoId !== null}
                      onClick={() => void confirmar(item)}
                    >
                      Confirmar pagamento
                    </Botao>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
