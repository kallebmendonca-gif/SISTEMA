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
import { ErroApi } from '../servicos/api/clienteApi';

export function TelaLogin() {
  const { tema, modo, alternarModo } = useConfiguracao();
  const { entrar } = useAcessos();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [login, definirLogin] = useState('');
  const [senha, definirSenha] = useState('');
  const [enviando, definirEnviando] = useState(false);
  const [erro, definirErro] = useState<string | null>(null);
  const [errosCampos, definirErrosCampos] = useState<Record<string, string>>(
    {},
  );

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    const loginLimpo = login.trim();
    if (!loginLimpo || !senha) {
      definirErro('Informe e-mail ou CPF e senha.');
      return;
    }

    definirEnviando(true);
    definirErro(null);
    definirErrosCampos({});
    try {
      const resultado = await entrar(loginLimpo, senha);
      if (!resultado.trocarSenha) {
        irPara('/');
      }
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos) {
          definirErrosCampos(e.campos);
        }
        definirErro(e.mensagem);
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const mensagem =
          e instanceof Error ? e.message : 'Não foi possível entrar.';
        definirErro(mensagem);
        notificar({ tom: 'perigo', titulo: mensagem });
      }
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
          {tema.logo.urlCompleto && (
            <LogoEscritorio logo={tema.logo} completo className="mx-auto mb-8 block h-24 w-full" />
          )}
          <Cartao>
            <CabecalhoCartao titulo="Entrar" />
            <CorpoCartao>
              <form
                onSubmit={(e) => void aoEnviar(e)}
                noValidate
                className="space-y-4"
              >
                <Campo
                  rotulo="E-mail ou CPF"
                  tipo="texto"
                  caixa="livre"
                  removerEspacos
                  obrigatorio
                  autoComplete="username"
                  valor={login}
                  aoMudar={(v) => {
                    definirLogin(v);
                    if (erro) definirErro(null);
                    if (errosCampos.login) {
                      definirErrosCampos((atual) => ({ ...atual, login: '' }));
                    }
                  }}
                  erro={errosCampos.login}
                  placeholder="nome@escritorio.com.br ou 000.000.000-00"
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
                    if (errosCampos.senha) {
                      definirErrosCampos((atual) => ({ ...atual, senha: '' }));
                    }
                  }}
                  erro={errosCampos.senha}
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
