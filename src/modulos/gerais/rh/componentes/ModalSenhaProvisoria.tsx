import { useEffect, useState } from 'react';
import { Botao, Icone, Modal, useAviso } from '../../../../design-system';
import {
  montarTextoAcesso,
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

  const acesso = dados
    ? {
        site: window.location.origin,
        cpf: dados.cpf,
        email: dados.email,
        senhaProvisoria: dados.senhaProvisoria,
        validaAte: dados.validaAte,
      }
    : null;
  const texto = acesso ? montarTextoAcesso(acesso) : '';
  const urlWhatsApp = acesso && dados ? montarUrlWhatsAppAcesso({ ...acesso, telefone: dados.telefone }) : null;

  async function copiarSenha() {
    if (!dados) return;
    try {
      await navigator.clipboard.writeText(texto);
      definirCopiado(true);
      notificar({ tom: 'sucesso', titulo: 'Acesso copiado' });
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
    >
      {dados && (
        <div className="space-y-4">
          <dl className="space-y-2 rounded-lg border border-borda-forte bg-superficie-elevada px-4 py-4 text-sm">
            {texto.split('\n').map((linha) => {
              const i = linha.indexOf(': ');
              const rotulo = linha.slice(0, i);
              const senha = rotulo === 'Senha provisória';
              return (
                <div key={rotulo} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <dt className="text-texto-suave">{rotulo}</dt>
                  <dd
                    data-testid={senha ? 'senha-provisoria-valor' : undefined}
                    className={
                      senha
                        ? 'font-mono text-lg font-semibold tracking-wider text-texto select-all break-all'
                        : 'text-texto tabular-nums break-all'
                    }
                  >
                    {linha.slice(i + 2)}
                  </dd>
                </div>
              );
            })}
          </dl>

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
