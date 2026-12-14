import { useEffect, useState } from 'react';
import { Botao, useAviso } from '../../../../design-system';
import { servicoClientes } from '../servicos/provedorClientes';
import type { CadastroApp } from '../tipos';

interface PropriedadesSenhaGovCadastro {
  cadastro: Pick<CadastroApp, 'id' | 'escritorioId' | 'temSenhaGov'>;
}

/** a Senha Gov do cadastro em validação: escondida até pedir (cada visualização fica no histórico) */
export function SenhaGovCadastro({ cadastro }: PropriedadesSenhaGovCadastro) {
  const { id: cadastroId, escritorioId, temSenhaGov: temSenha } = cadastro;
  const { notificar } = useAviso();
  const [senha, definirSenha] = useState<string | null>(null);
  const [revelando, definirRevelando] = useState(false);

  useEffect(() => definirSenha(null), [cadastroId]);

  if (temSenha === false) return <span className="text-texto-suave">Não informada</span>;

  async function alternar() {
    if (senha !== null) {
      definirSenha(null);
      return;
    }
    definirRevelando(true);
    try {
      definirSenha((await servicoClientes.revelarSenhaCadastroApp(escritorioId, cadastroId)).senhaGov);
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao revelar senha' });
    } finally {
      definirRevelando(false);
    }
  }

  async function copiar() {
    if (senha === null) return;
    try {
      await navigator.clipboard.writeText(senha);
      notificar({ tom: 'sucesso', titulo: 'Senha copiada' });
    } catch {
      notificar({ tom: 'perigo', titulo: 'Não foi possível copiar' });
    }
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="min-w-0 break-all font-mono">{senha ?? '••••••••'}</span>
      <Botao
        variante="fantasma"
        tamanho="sm"
        icone={senha === null ? 'eye' : 'eye-off'}
        apenasIcone
        aria-label={senha === null ? 'Mostrar senha' : 'Esconder senha'}
        carregando={revelando}
        onClick={() => void alternar()}
      />
      {senha !== null && (
        <Botao variante="fantasma" tamanho="sm" icone="copy" apenasIcone aria-label="Copiar senha" onClick={() => void copiar()} />
      )}
    </span>
  );
}
