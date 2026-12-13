import { useEffect, useState } from 'react';
import { Botao, Modal } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoClientes } from '../servicos/provedorClientes';
import {
  CamposServico,
  SERVICO_VAZIO,
  corpoServico,
  faltasServico,
  useSetores,
  type DadosServico,
} from './CamposServico';

export interface PropriedadesModalNovoServico {
  aberto: boolean;
  clienteId: string;
  aoFechar: () => void;
  /** enviado para a fila de validação */
  aoEnviar: () => void;
}

/** Quem já é cliente entra em outro setor ou ciclo: passa pela validação antes de abrir o serviço. */
export function ModalNovoServico({ aberto, clienteId, aoFechar, aoEnviar }: PropriedadesModalNovoServico) {
  const { config } = useConfiguracao();
  const { setores } = useSetores();
  const [servico, definirServico] = useState<DadosServico>(SERVICO_VAZIO);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    definirServico({ ...SERVICO_VAZIO, setor: setores.length === 1 ? setores[0] : '' });
    definirErros({});
    definirErroGeral(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  async function enviar() {
    const faltando = faltasServico(servico, config.defeso.portarias);
    definirErros(faltando);
    if (Object.keys(faltando).length) return;
    definirSalvando(true);
    definirErroGeral(null);
    try {
      await servicoClientes.enviarEntrada({ origem: 'ficha', clienteId, servico: corpoServico(servico), arquivos: [] });
      aoEnviar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      definirErroGeral(e instanceof Error ? e.message : 'Erro ao enviar');
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Novo serviço"
      tamanho="sm"
      rodape={
        <>
          <Botao variante="secundaria" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Botao>
          <Botao onClick={() => void enviar()} disabled={!servico.setor || salvando} carregando={salvando}>
            Enviar para validação
          </Botao>
        </>
      }
    >
      <div className="space-y-4">
        <CamposServico
          valor={servico}
          aoMudar={definirServico}
          erros={erros}
          aoLimparErros={(chaves) =>
            definirErros((a) => Object.fromEntries(Object.entries(a).filter(([k]) => !chaves.includes(k))))
          }
          desabilitado={salvando}
        />
        {erroGeral && <p className="text-sm text-perigo">{erroGeral}</p>}
      </div>
    </Modal>
  );
}
