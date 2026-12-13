import { useEffect, useState } from 'react';
import { Botao, Campo, Modal } from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { validarDeferimentoRecurso } from '../servicos/codigosRecursos';

export interface PropriedadesModalDeferirRecurso {
  aberto: boolean;
  aoFechar: () => void;
  aoConfirmar: (deferidoEm: string) => Promise<void>;
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

export function ModalDeferirRecurso({
  aberto,
  aoFechar,
  aoConfirmar,
}: PropriedadesModalDeferirRecurso) {
  const [deferidoEm, definirDeferidoEm] = useState(hojeIso);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirDeferidoEm(hojeIso());
    definirErros({});
    definirErroGeral(null);
  }, [aberto]);

  async function confirmar() {
    const errosLocais = validarDeferimentoRecurso(deferidoEm);
    if (Object.keys(errosLocais).length > 0) {
      definirErros(errosLocais);
      return;
    }

    definirSalvando(true);
    definirErroGeral(null);
    try {
      await aoConfirmar(deferidoEm);
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) definirErros(e.campos);
        if (e.mensagem && (!e.campos || !e.campos.deferido_em)) {
          definirErroGeral(e.mensagem);
        }
      } else {
        definirErroGeral(
          e instanceof Error ? e.message : 'Erro ao confirmar deferimento',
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
      titulo="Confirmar deferimento"
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" disabled={salvando} onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primaria"
            icone="check-circle-2"
            carregando={salvando}
            disabled={salvando}
            onClick={() => void confirmar()}
          >
            Confirmar deferimento
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <Campo
          tipo="data"
          rotulo="Data do deferimento"
          obrigatorio
          disabled={salvando}
          valor={deferidoEm}
          aoMudar={(v) => {
            definirDeferidoEm(v);
            definirErros({});
            definirErroGeral(null);
          }}
          erro={erros.deferido_em}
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
