import { useState } from 'react';
import { Botao, Campo, Modal, Selecao, useAviso } from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { OPCOES_NIVEL_GOV, OPCOES_SITUACAO_GOV } from '../servicos/codigosClientes';
import { servicoClientes } from '../servicos/provedorClientes';
import { emitirMudancaClientes } from '../servicos/useClientes';
import type { NivelGov, SituacaoGov } from '../tipos';

export interface PropriedadesModalSenhaGov {
  clienteId: string;
  nivel: NivelGov;
  situacao: SituacaoGov;
  aoFechar: () => void;
  aoSalvar: () => void;
}

/** troca a Senha Gov do cliente, o nível e a situação da conta */
export function ModalSenhaGov({ clienteId, nivel, situacao, aoFechar, aoSalvar }: PropriedadesModalSenhaGov) {
  const { notificar } = useAviso();
  const escritorioId = useUsuarioAtual()?.escritorioId ?? '';
  const [senha, definirSenha] = useState('');
  const [novoNivel, definirNivel] = useState<NivelGov>(nivel);
  const [novaSituacao, definirSituacao] = useState<SituacaoGov>(situacao);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  async function salvar() {
    const mudou = {
      ...(senha.trim() && { senha: senha.trim() }),
      ...(novoNivel !== nivel && { nivel: novoNivel }),
      ...(novaSituacao !== situacao && { situacao: novaSituacao }),
    };
    if (!Object.keys(mudou).length) {
      aoFechar();
      return;
    }
    definirSalvando(true);
    definirErros({});
    try {
      await servicoClientes.atualizarSenhaGov(escritorioId, clienteId, mudou);
      emitirMudancaClientes();
      notificar({ tom: 'sucesso', titulo: 'Senha Gov atualizada' });
      aoSalvar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao atualizar Senha Gov' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto
      aoFechar={() => !salvando && aoFechar()}
      titulo="Editar Senha Gov"
      tamanho="sm"
      rodape={
        <Botao carregando={salvando} onClick={() => void salvar()}>
          Salvar
        </Botao>
      }
    >
      <div className="space-y-4">
        <Campo
          rotulo="Nova senha"
          tipo="senha"
          disabled={salvando}
          valor={senha}
          aoMudar={(v) => {
            definirSenha(v);
            definirErros((a) => ({ ...a, senha: '' }));
          }}
          placeholder="Deixe em branco para manter a atual"
          erro={erros.senha || undefined}
        />
        <Selecao rotulo="Nível" disabled={salvando} valor={novoNivel} aoMudar={(v) => definirNivel(v as NivelGov)} erro={erros.nivel} opcoes={OPCOES_NIVEL_GOV.map(({ valor, rotulo }) => ({ valor, rotulo }))} />
        <Selecao rotulo="Situação" disabled={salvando} valor={novaSituacao} aoMudar={(v) => definirSituacao(v as SituacaoGov)} erro={erros.situacao} opcoes={OPCOES_SITUACAO_GOV.map(({ valor, rotulo }) => ({ valor, rotulo }))} />
      </div>
    </Modal>
  );
}
