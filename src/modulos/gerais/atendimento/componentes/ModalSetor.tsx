import { useState } from 'react';
import { Botao, Modal, Selecao } from '../../../../design-system';
import type { ItemConfiguracao, SenhaAtendimento } from '../tipos';

/** escolhe o setor para onde a senha vai */
export function ModalSetor({
  senha,
  titulo,
  setores,
  ocupado,
  aoFechar,
  aoConfirmar,
}: {
  senha: SenhaAtendimento;
  titulo: string;
  setores: ItemConfiguracao[];
  ocupado: boolean;
  aoFechar: () => void;
  aoConfirmar: (setor: string) => void;
}) {
  const [setor, definirSetor] = useState('');
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`${titulo} · ${senha.codigo}`}
      tamanho="sm"
      rodape={
        <Botao icone="send" disabled={!setor} carregando={ocupado} onClick={() => aoConfirmar(setor)}>
          {titulo}
        </Botao>
      }
    >
      <Selecao
        rotulo="Setor"
        placeholder="Escolha"
        valor={setor}
        aoMudar={definirSetor}
        opcoes={setores.filter((s) => s.ativo && s.id !== senha.setor).map((s) => ({ valor: s.id, rotulo: s.rotulo }))}
      />
    </Modal>
  );
}
