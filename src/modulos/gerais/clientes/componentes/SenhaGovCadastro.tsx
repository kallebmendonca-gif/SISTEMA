import { useEffect, useState } from 'react';
import { Botao, useAviso } from '../../../../design-system';
import { useUsuarioAtual } from '../../../../nucleo/acessos';
import { servicoClientes } from '../servicos/provedorClientes';
import type { CadastroApp } from '../tipos';

type PropriedadesSenhaGovCadastro =
  | { cadastro: Pick<CadastroApp, 'id' | 'escritorioId' | 'temSenhaGov'>; cliente?: undefined }
  /** o id de quem já é cliente */
  | { cliente: string; cadastro?: undefined };

/** a Senha Gov do cadastro em validação, ou do cliente: escondida até pedir (cada visualização fica no histórico) */
export function SenhaGovCadastro({ cadastro, cliente }: PropriedadesSenhaGovCadastro) {
  const escritorioId = useUsuarioAtual()?.escritorioId ?? '';
  const dono = cadastro?.id ?? cliente;
  const { notificar } = useAviso();
  const [senha, definirSenha] = useState<string | null>(null);
  const [revelando, definirRevelando] = useState(false);

  useEffect(() => definirSenha(null), [dono]);

  if (cadastro?.temSenhaGov === false) return <span className="text-texto-suave">Não informada</span>;

  async function alternar() {
    if (senha !== null) {
      definirSenha(null);
      return;
    }
    definirRevelando(true);
    try {
      definirSenha(
        cadastro
          ? (await servicoClientes.revelarSenhaCadastroApp(cadastro.escritorioId, cadastro.id)).senhaGov
          : (await servicoClientes.revelarSenhaGov(escritorioId, cliente)).senha,
      );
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
