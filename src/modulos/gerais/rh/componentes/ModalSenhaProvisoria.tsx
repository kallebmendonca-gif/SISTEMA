import { useEffect, useState } from 'react';
import { Botao, Icone, Modal, useAviso } from '../../../../design-system';
import {
  formatarDataHoraCompletaBr,
  montarUrlWhatsAppAcesso,
} from '../servicos/regrasEquipe';

export interface DadosSenhaProvisoriaModal {
  senhaProvisoria: string;
  validaAte: string;
  telefone?: string;
  cpf?: string;
  email?: string;
}

interface PropriedadesModalSenhaProvisoria {
  dados: DadosSenhaProvisoriaModal | null;
  aoFechar: () => void;
}

export function ModalSenhaProvisoria({
  dados,
  aoFechar,
}: PropriedadesModalSenhaProvisoria) {
  const { notificar } = useAviso();
  const [copiado, definirCopiado] = useState(false);

  useEffect(() => {
    definirCopiado(false);
  }, [dados]);

  const urlWhatsApp = dados
    ? montarUrlWhatsAppAcesso({
        telefone: dados.telefone,
        cpf: dados.cpf,
        email: dados.email,
        senhaProvisoria: dados.senhaProvisoria,
        validaAte: dados.validaAte,
      })
    : null;

  async function copiarSenha() {
    if (!dados) return;
    try {
      await navigator.clipboard.writeText(dados.senhaProvisoria);
      definirCopiado(true);
      notificar({ tom: 'sucesso', titulo: 'Senha copiada' });
    } catch {
      notificar({ tom: 'perigo', titulo: 'Não foi possível copiar' });
    }
  }

  return (
    <Modal
      aberto={Boolean(dados)}
      aoFechar={aoFechar}
      titulo="Senha provisória"
      tamanho="md"
      rodape={
        <Botao variante="primaria" onClick={aoFechar}>
          Fechar
        </Botao>
      }
    >
      {dados && (
        <div className="space-y-4">
          <div className="rounded-lg border border-borda-forte bg-superficie-elevada px-4 py-5 text-center">
            <p
              data-testid="senha-provisoria-valor"
              className="font-mono text-2xl font-semibold tracking-wider text-texto select-all break-all"
            >
              {dados.senhaProvisoria}
            </p>
            <p className="mt-2 text-xs text-texto-suave tabular-nums">
              Válida até {formatarDataHoraCompletaBr(dados.validaAte)}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Botao
              variante="secundaria"
              icone={copiado ? 'check' : 'copy'}
              className="flex-1 whitespace-nowrap"
              onClick={() => void copiarSenha()}
            >
              {copiado ? 'Copiado' : 'Copiar'}
            </Botao>

            {urlWhatsApp && (
              <a
                href={urlWhatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap h-9 px-3.5 text-sm font-medium rounded-padrao border border-borda-forte bg-superficie text-texto hover:bg-superficie-elevada transition-colors duration-150 cursor-pointer"
              >
                <Icone nome="message-circle" tamanho={15} />
                <span>Enviar pelo WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
