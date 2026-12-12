import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  LogoEscritorio,
  useAviso,
} from '../../design-system';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';

export function TelaLogin() {
  const { tema, modo, alternarModo } = useConfiguracao();
  const { entrar } = useAcessos();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [email, definirEmail] = useState('');
  const [senha, definirSenha] = useState('');
  const [enviando, definirEnviando] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    const emailLimpo = email.trim();
    if (!emailLimpo || !senha) {
      definirErro('Informe e-mail e senha.');
      return;
    }

    definirEnviando(true);
    definirErro(null);
    try {
      await entrar(emailLimpo, senha);
      irPara('/');
    } catch (e) {
      const mensagem =
        e instanceof Error ? e.message : 'Não foi possível entrar.';
      definirErro(mensagem);
      notificar({ tom: 'perigo', titulo: mensagem });
    } finally {
      definirEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-fundo text-texto flex flex-col">
      <header className="flex h-topo items-center justify-between border-b border-borda bg-superficie px-6">
        <div className="flex items-center gap-2.5">
          <LogoEscritorio logo={tema.logo} className="h-8 w-8" />
          <span className="font-titulo text-sm font-semibold text-texto">
            {tema.sigla}
          </span>
        </div>

        <Botao
          variante="fantasma"
          tamanho="sm"
          apenasIcone
          icone={modo === 'escuro' ? 'sun' : 'moon'}
          aria-label="Alternar tema"
          onClick={alternarModo}
        />
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Cartao>
            <CabecalhoCartao titulo="Entrar" />
            <CorpoCartao>
              <form onSubmit={(e) => void aoEnviar(e)} className="space-y-4">
                <Campo
                  rotulo="E-mail"
                  tipo="email"
                  obrigatorio
                  autoComplete="email"
                  valor={email}
                  aoMudar={(v) => {
                    definirEmail(v);
                    if (erro) definirErro(null);
                  }}
                  placeholder="nome@escritorio.com.br"
                />

                <Campo
                  rotulo="Senha"
                  tipo="senha"
                  obrigatorio
                  autoComplete="current-password"
                  valor={senha}
                  aoMudar={(v) => {
                    definirSenha(v);
                    if (erro) definirErro(null);
                  }}
                  placeholder="Digite sua senha"
                />

                {erro && (
                  <p
                    role="alert"
                    className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
                  >
                    {erro}
                  </p>
                )}

                <Botao
                  type="submit"
                  variante="primaria"
                  className="w-full"
                  carregando={enviando}
                >
                  Entrar
                </Botao>
              </form>
            </CorpoCartao>
          </Cartao>
        </div>
      </main>
    </div>
  );
}
