import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  Campo,
  LogoEscritorio,
  LogoTracado,
  juntarClasses,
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
    // moldura da marca: painel com o logo à esquerda (no celular, faixa no alto) e a folha do formulário
    <div className="sobre-marca flex min-h-screen flex-col bg-lateral md:flex-row">
      <section className="relative flex shrink-0 items-center justify-center overflow-hidden px-8 py-10 md:flex-1 md:py-0">
        {/* emblema grande, vazando do canto */}
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-32 hidden opacity-[0.07] md:block">
          <LogoEscritorio logo={tema.logo} className="block h-[30rem] w-[30rem]" />
        </div>
        {tema.logo.tracado && tema.logo.urlNome ? (
          // emblema desenhado a traço; o nome sobe depois
          <div className="relative flex flex-col items-center gap-5 md:gap-8">
            <LogoTracado tracado={tema.logo.tracado} alt={tema.logo.alt} className="h-20 w-20 md:h-44 md:w-44" />
            <span className="entrada-apos-tracado block" aria-hidden>
              <LogoEscritorio
                logo={{ ...tema.logo, url: tema.logo.urlNome }}
                className="block h-[2.4rem] w-64 md:h-[3.9rem] md:w-[26rem]"
              />
            </span>
          </div>
        ) : (
          <LogoEscritorio
            logo={tema.logo}
            completo={!!tema.logo.urlCompleto}
            className={juntarClasses(
              'relative block',
              tema.logo.urlCompleto ? 'h-20 w-64 md:h-36 md:w-[26rem]' : 'h-16 w-16 md:h-28 md:w-28',
            )}
          />
        )}
      </section>

      <main className="fora-da-marca relative flex flex-1 flex-col rounded-t-[1.75rem] bg-fundo md:max-w-[34rem] md:rounded-t-none md:rounded-l-[2.5rem]">
        <div className="flex justify-end p-4">
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone={modo === 'escuro' ? 'sun' : 'moon'}
            aria-label="Alternar tema"
            onClick={alternarModo}
          />
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-16 sm:px-12">
          <form onSubmit={(e) => void aoEnviar(e)} noValidate className="w-full max-w-sm space-y-5">
            <h1 className="font-titulo text-3xl font-semibold tracking-tight text-texto">Entrar</h1>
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
        </div>
      </main>
    </div>
  );
}
