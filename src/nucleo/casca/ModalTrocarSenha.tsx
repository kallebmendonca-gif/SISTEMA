import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Botao, Campo, Modal, useAviso } from '../../design-system';
import { useAcessos } from '../acessos';
import { validarNovaSenha } from '../acessos/regrasSenha';
import { ErroApi } from '../servicos/api/clienteApi';

interface PropriedadesModalTrocarSenha {
  aberto: boolean;
  aoFechar: () => void;
}

export function ModalTrocarSenha({
  aberto,
  aoFechar,
}: PropriedadesModalTrocarSenha) {
  const { alterarPropriaSenha } = useAcessos();
  const { notificar } = useAviso();

  const [senhaAtual, definirSenhaAtual] = useState('');
  const [novaSenha, definirNovaSenha] = useState('');
  const [confirmacao, definirConfirmacao] = useState('');
  const [erroAtual, definirErroAtual] = useState<string | undefined>();
  const [erroNova, definirErroNova] = useState<string | undefined>();
  const [erroConfirmacao, definirErroConfirmacao] = useState<
    string | undefined
  >();
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) {
      definirSenhaAtual('');
      definirNovaSenha('');
      definirConfirmacao('');
      definirErroAtual(undefined);
      definirErroNova(undefined);
      definirErroConfirmacao(undefined);
      definirErroGeral(null);
    }
  }, [aberto]);

  async function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const erroSenhaAtual = senhaAtual ? undefined : 'Informe a senha atual.';
    const validacao = validarNovaSenha(novaSenha, confirmacao);

    definirErroAtual(erroSenhaAtual);
    definirErroNova(validacao.erroNova);
    definirErroConfirmacao(validacao.erroConfirmacao);

    if (erroSenhaAtual || validacao.erroNova || validacao.erroConfirmacao) {
      return;
    }

    definirSalvando(true);
    try {
      await alterarPropriaSenha(senhaAtual, novaSenha);
      notificar({ tom: 'sucesso', titulo: 'Senha alterada' });
      aoFechar();
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos?.atual) definirErroAtual(e.campos.atual);
        if (e.campos?.nova) definirErroNova(e.campos.nova);
        if (!e.campos?.atual && !e.campos?.nova) {
          definirErroGeral(e.mensagem);
        }
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível alterar a senha.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Trocar senha"
      tamanho="sm"
      rodape={
        <>
          <Botao
            variante="secundaria"
            onClick={aoFechar}
            disabled={salvando}
          >
            Cancelar
          </Botao>
          <Botao
            type="submit"
            form="form-trocar-propria-senha"
            variante="primaria"
            carregando={salvando}
          >
            Salvar
          </Botao>
        </>
      }
    >
      <form
        id="form-trocar-propria-senha"
        onSubmit={(e) => void aoSalvar(e)}
        noValidate
        className="space-y-4"
      >
        <Campo
          rotulo="Senha atual"
          tipo="senha"
          obrigatorio
          autoComplete="current-password"
          valor={senhaAtual}
          aoMudar={(v) => {
            definirSenhaAtual(v);
            if (erroAtual) definirErroAtual(undefined);
            if (erroGeral) definirErroGeral(null);
          }}
          erro={erroAtual}
          placeholder="Digite sua senha atual"
        />

        <Campo
          rotulo="Nova senha"
          tipo="senha"
          obrigatorio
          autoComplete="new-password"
          valor={novaSenha}
          aoMudar={(v) => {
            definirNovaSenha(v);
            if (erroNova) definirErroNova(undefined);
            if (erroGeral) definirErroGeral(null);
          }}
          erro={erroNova}
          placeholder="8 a 72 caracteres, letras e números"
        />

        <Campo
          rotulo="Confirmar nova senha"
          tipo="senha"
          obrigatorio
          autoComplete="new-password"
          valor={confirmacao}
          aoMudar={(v) => {
            definirConfirmacao(v);
            if (erroConfirmacao) definirErroConfirmacao(undefined);
            if (erroGeral) definirErroGeral(null);
          }}
          erro={erroConfirmacao}
          placeholder="Repita a nova senha"
        />

        {erroGeral && (
          <p
            role="alert"
            className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
          >
            {erroGeral}
          </p>
        )}
      </form>
    </Modal>
  );
}
