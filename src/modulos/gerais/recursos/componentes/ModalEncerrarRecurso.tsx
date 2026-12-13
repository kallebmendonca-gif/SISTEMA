import { useEffect, useState } from 'react';
import { AreaTexto, Botao, Modal, Selecao } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  LIMITE_OBSERVACAO_RECURSO,
  ORDEM_DESTINOS_ENCAMINHAMENTO,
  ROTULO_DESTINO_ENCAMINHAMENTO,
  validarEncerramentoRecurso,
} from '../servicos/codigosRecursos';
import type { DestinoEncaminhamentoRecurso } from '../tipos';

export interface PropriedadesModalEncerrarRecurso {
  aberto: boolean;
  aoFechar: () => void;
  aoConfirmar: (dados: {
    destino: DestinoEncaminhamentoRecurso | null;
    observacao: string;
  }) => Promise<void>;
}

const OPCOES_DESTINO = [
  { valor: '', rotulo: 'Só encerrar' },
  ...ORDEM_DESTINOS_ENCAMINHAMENTO.map((d) => ({
    valor: d,
    rotulo: ROTULO_DESTINO_ENCAMINHAMENTO[d],
  })),
];

export function ModalEncerrarRecurso({
  aberto,
  aoFechar,
  aoConfirmar,
}: PropriedadesModalEncerrarRecurso) {
  const [destino, definirDestino] = useState<DestinoEncaminhamentoRecurso | ''>('');
  const [observacao, definirObservacao] = useState('');
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirDestino('');
    definirObservacao('');
    definirErros({});
    definirErroGeral(null);
  }, [aberto]);

  async function confirmar() {
    const errosLocais = validarEncerramentoRecurso({ destino, observacao });
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      return;
    }

    definirSalvando(true);
    definirErroGeral(null);
    try {
      await aoConfirmar({
        destino: destino || null,
        observacao: observacao.trim(),
      });
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) {
        definirErros(e.campos);
      } else {
        definirErroGeral(
          e instanceof Error ? e.message : 'Erro ao encerrar caso',
        );
      }
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={salvando ? () => {} : aoFechar}
      titulo="Encerrar"
      tamanho="md"
      rodape={
        <>
          <Botao variante="secundaria" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primaria"
            carregando={salvando}
            disabled={salvando}
            onClick={() => void confirmar()}
          >
            Encerrar
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <Selecao
          rotulo="Destino"
          disabled={salvando}
          valor={destino}
          aoMudar={(v) => {
            definirDestino(v as DestinoEncaminhamentoRecurso | '');
            definirErroGeral(null);
            definirErros((a) => {
              const { destino: _d, ...resto } = a;
              return resto;
            });
          }}
          opcoes={OPCOES_DESTINO}
          erro={erros.destino}
        />

        <AreaTexto
          rotulo="Observação"
          obrigatorio
          caixa="livre"
          linhas={4}
          maxCaracteres={LIMITE_OBSERVACAO_RECURSO}
          disabled={salvando}
          valor={observacao}
          aoMudar={(v) => {
            definirObservacao(v);
            definirErroGeral(null);
            definirErros((a) => {
              const { observacao: _o, ...resto } = a;
              return resto;
            });
          }}
          erro={erros.observacao}
        />

        {erroGeral && (
          <p
            role="alert"
            className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
          >
            {erroGeral}
          </p>
        )}
      </div>
    </Modal>
  );
}
