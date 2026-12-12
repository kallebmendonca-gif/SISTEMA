import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useParams } from 'react-router';
import { Botao, Campo, Icone, juntarClasses } from '../../../../design-system';
import {
  LIMITE_NOME_EXPRESS,
  LIMITE_OBS_EXPRESS,
  montarPayloadExpress,
  normalizarNomeMaiusculo,
  primeiroCampoComErro,
  validarCampoExpress,
  validarFormularioExpress,
} from '../servicos/regrasCadastroExpress';
import {
  consultarCadastroExpress,
  enviarCadastroExpress,
} from '../servicos/servicoCadastroExpress';
import type {
  CampoFormularioExpress,
  ErrosFormularioExpress,
  ValoresFormularioExpress,
} from '../tipos';

type EstadoTelaExpress =
  | 'carregando'
  | 'aguardando'
  | 'respondido'
  | 'vencido'
  | 'invalido'
  | 'enviado'
  | 'erro_carga';

const MENSAGEM_ERRO_TEMPORARIO =
  'Não foi possível enviar agora. Confira sua internet e tente novamente.';

const VALORES_INICIAIS: ValoresFormularioExpress = {
  nome: '',
  cpf: '',
  senha_gov: '',
  telefone: '',
  obs: '',
};

export function TelaCadastroExpress() {
  const { token = '' } = useParams<{ token: string }>();
  const idObs = useId();
  const idObsErro = `${idObs}-erro`;

  const [estado, definirEstado] = useState<EstadoTelaExpress>('carregando');
  const [nomeEscritorio, definirNomeEscritorio] = useState('');
  const [valores, definirValores] =
    useState<ValoresFormularioExpress>(VALORES_INICIAIS);
  const [erros, definirErros] = useState<ErrosFormularioExpress>({});
  const [erroTemporario, definirErroTemporario] = useState<string | null>(null);
  const [enviando, definirEnviando] = useState(false);

  const refNome = useRef<HTMLInputElement>(null);
  const refCpf = useRef<HTMLInputElement>(null);
  const refSenha = useRef<HTMLInputElement>(null);
  const refTelefone = useRef<HTMLInputElement>(null);
  const refObs = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = 'Cadastro Seguro-Defeso';

    const eraEscuro = document.documentElement.classList.contains('escuro');
    if (eraEscuro) {
      document.documentElement.classList.remove('escuro');
    }

    const restaurarMetas: Array<() => void> = [];
    const metasDesejadas = [
      { name: 'robots', content: 'noindex,nofollow' },
      { name: 'referrer', content: 'no-referrer' },
    ];

    for (const { name, content } of metasDesejadas) {
      const existente = document.head.querySelector<HTMLMetaElement>(
        `meta[name="${name}"]`,
      );
      if (existente) {
        const anterior = existente.getAttribute('content');
        existente.setAttribute('content', content);
        restaurarMetas.push(() => {
          if (anterior === null) {
            existente.removeAttribute('content');
          } else {
            existente.setAttribute('content', anterior);
          }
        });
      } else {
        const meta = document.createElement('meta');
        meta.setAttribute('name', name);
        meta.setAttribute('content', content);
        document.head.appendChild(meta);
        restaurarMetas.push(() => {
          meta.remove();
        });
      }
    }

    return () => {
      document.title = tituloAnterior;
      if (eraEscuro) {
        document.documentElement.classList.add('escuro');
      }
      restaurarMetas.forEach((restaurar) => restaurar());
    };
  }, []);

  const carregarLink = useCallback(
    async (signal?: AbortSignal) => {
      definirEstado('carregando');
      definirErroTemporario(null);

      try {
        const resultado = await consultarCadastroExpress(token, signal);
        if (signal?.aborted) return;

        if (resultado.tipo === 'invalido') {
          definirEstado('invalido');
          return;
        }

        if (resultado.tipo === 'erro_temporario') {
          definirEstado('erro_carga');
          return;
        }

        definirNomeEscritorio(resultado.dados.escritorio.nome);
        definirEstado(resultado.dados.situacao);
      } catch (erro) {
        if (erro instanceof Error && erro.name === 'AbortError') return;
        definirEstado('erro_carga');
      }
    },
    [token],
  );

  useEffect(() => {
    const controlador = new AbortController();
    void carregarLink(controlador.signal);
    return () => {
      controlador.abort();
    };
  }, [carregarLink]);

  function focarCampo(campo: CampoFormularioExpress | null) {
    if (!campo) return;
    const mapaRefs: Record<
      CampoFormularioExpress,
      HTMLInputElement | HTMLTextAreaElement | null
    > = {
      nome: refNome.current,
      cpf: refCpf.current,
      senha_gov: refSenha.current,
      telefone: refTelefone.current,
      obs: refObs.current,
    };
    const elemento = mapaRefs[campo];
    if (elemento) {
      elemento.focus();
      elemento.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function atualizarCampo(campo: CampoFormularioExpress, novoValor: string) {
    definirValores((anterior) => ({ ...anterior, [campo]: novoValor }));
    if (erros[campo]) {
      definirErros((anterior) => {
        const proximo = { ...anterior };
        delete proximo[campo];
        return proximo;
      });
    }
    if (erroTemporario) {
      definirErroTemporario(null);
    }
  }

  function validarAoSair(campo: CampoFormularioExpress) {
    const mensagem = validarCampoExpress(campo, valores[campo]);
    definirErros((anterior) => {
      if (!mensagem) {
        if (!anterior[campo]) return anterior;
        const proximo = { ...anterior };
        delete proximo[campo];
        return proximo;
      }
      return { ...anterior, [campo]: mensagem };
    });
  }

  async function lidarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;

    definirErroTemporario(null);

    const { erros: errosLocais, primeiroCampoErro } =
      validarFormularioExpress(valores);

    if (primeiroCampoErro) {
      definirErros(errosLocais);
      focarCampo(primeiroCampoErro);
      return;
    }

    definirErros({});
    definirEnviando(true);

    try {
      const payload = montarPayloadExpress(valores);
      const resultado = await enviarCadastroExpress(token, payload);

      if (resultado.tipo === 'sucesso') {
        definirValores((anterior) => ({ ...anterior, senha_gov: '' }));
        definirEstado('enviado');
        return;
      }

      if (resultado.tipo === 'erro_campos') {
        definirErros(resultado.campos);
        const primeiroErroApi = primeiroCampoComErro(resultado.campos);
        if (primeiroErroApi) {
          focarCampo(primeiroErroApi);
        } else if (resultado.mensagem) {
          definirErroTemporario(resultado.mensagem);
        }
        return;
      }

      if (resultado.tipo === 'invalido') {
        definirValores((anterior) => ({ ...anterior, senha_gov: '' }));
        definirEstado('invalido');
        return;
      }

      if (resultado.tipo === 'respondido') {
        definirValores((anterior) => ({ ...anterior, senha_gov: '' }));
        definirEstado('respondido');
        return;
      }

      if (resultado.tipo === 'vencido') {
        definirValores((anterior) => ({ ...anterior, senha_gov: '' }));
        definirEstado('vencido');
        return;
      }

      definirErroTemporario(MENSAGEM_ERRO_TEMPORARIO);
    } finally {
      definirEnviando(false);
    }
  }

  const rotuloEscritorio = nomeEscritorio || 'o escritório';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-fundo text-texto flex flex-col justify-center px-4 py-6 sm:py-10">
      <main className="w-full max-w-[480px] mx-auto">
        {estado === 'carregando' && <EsqueletoCartaoExpress />}

        {estado === 'invalido' && (
          <CartaoStatusExpress
            icone="alert"
            tom="perigo"
            role="alert"
            titulo="Link inválido"
            mensagem="Este link não é válido. Peça um novo link a quem enviou."
          />
        )}

        {estado === 'respondido' && (
          <CartaoStatusExpress
            icone="check-circle"
            tom="info"
            role="status"
            titulo="Dados já recebidos"
            mensagem={`Seus dados já foram recebidos. Se precisar corrigir algo, fale com ${rotuloEscritorio}.`}
          />
        )}

        {estado === 'vencido' && (
          <CartaoStatusExpress
            icone="clock"
            tom="alerta"
            role="status"
            titulo="Link vencido"
            mensagem={`Este link venceu. Peça um novo link a ${rotuloEscritorio}.`}
          />
        )}

        {estado === 'enviado' && (
          <CartaoStatusExpress
            icone="check-circle"
            tom="sucesso"
            role="status"
            titulo="Dados enviados!"
            mensagem={`${rotuloEscritorio} vai entrar em contato para continuar o seu cadastro.`}
          />
        )}

        {estado === 'erro_carga' && (
          <CartaoStatusExpress
            icone="alert"
            tom="perigo"
            role="alert"
            titulo="Não foi possível carregar"
            mensagem="Não foi possível carregar agora. Confira sua internet e tente novamente."
            acao={
              <Botao
                variante="secundaria"
                icone="refresh"
                onClick={() => void carregarLink()}
              >
                Tentar novamente
              </Botao>
            }
          />
        )}

        {estado === 'aguardando' && (
          <section className="rounded-lg border border-borda bg-superficie shadow-sm p-5 sm:p-6">
            <header className="mb-5 space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-padrao bg-primaria-suave text-primaria">
                  <Icone nome="waves" tamanho={18} />
                </div>
                <h1 className="font-titulo text-xl sm:text-2xl font-semibold tracking-tight text-texto">
                  Cadastro Seguro-Defeso
                </h1>
              </div>
              <p className="text-sm text-texto-suave">
                Preencha seus dados para {rotuloEscritorio} iniciar o seu
                cadastro.
              </p>
            </header>

            {erroTemporario && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-padrao border border-perigo/30 bg-perigo-suave px-3.5 py-3 text-sm text-perigo"
              >
                <Icone nome="alert" tamanho={16} className="mt-0.5 shrink-0" />
                <span>{erroTemporario}</span>
              </div>
            )}

            <form noValidate onSubmit={(e) => void lidarEnvio(e)} className="space-y-4">
              <Campo
                inputRef={refNome}
                rotulo="Nome completo"
                obrigatorio
                valor={valores.nome}
                aoMudar={(v) => atualizarCampo('nome', normalizarNomeMaiusculo(v))}
                onBlur={() => validarAoSair('nome')}
                erro={erros.nome}
                maxLength={LIMITE_NOME_EXPRESS}
                autoComplete="name"
                autoCapitalize="characters"
                placeholder="Nome e sobrenome"
                disabled={enviando}
              />

              <Campo
                inputRef={refCpf}
                rotulo="CPF"
                tipo="cpf"
                obrigatorio
                valor={valores.cpf}
                aoMudar={(v) => atualizarCampo('cpf', v)}
                onBlur={() => validarAoSair('cpf')}
                erro={erros.cpf}
                inputMode="numeric"
                autoComplete="off"
                disabled={enviando}
              />

              <Campo
                inputRef={refSenha}
                rotulo="Senha do gov.br"
                tipo="senha"
                obrigatorio
                valor={valores.senha_gov}
                aoMudar={(v) => atualizarCampo('senha_gov', v)}
                onBlur={() => validarAoSair('senha_gov')}
                erro={erros.senha_gov}
                ajuda="A mesma senha que você usa para entrar no gov.br."
                autoComplete="off"
                placeholder="Digite sua senha do gov.br"
                disabled={enviando}
              />

              <Campo
                inputRef={refTelefone}
                rotulo="Telefone (opcional)"
                tipo="telefone"
                valor={valores.telefone}
                aoMudar={(v) => atualizarCampo('telefone', v)}
                onBlur={() => validarAoSair('telefone')}
                erro={erros.telefone}
                inputMode="numeric"
                autoComplete="tel"
                disabled={enviando}
              />

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={idObs}
                    className="text-sm font-medium text-texto"
                  >
                    Observações (opcional)
                  </label>
                  <span
                    className="text-xs text-texto-suave tabular-nums"
                    aria-live="polite"
                  >
                    {valores.obs.length}/{LIMITE_OBS_EXPRESS}
                  </span>
                </div>
                <textarea
                  ref={refObs}
                  id={idObs}
                  rows={3}
                  maxLength={LIMITE_OBS_EXPRESS}
                  value={valores.obs}
                  onChange={(e) =>
                    atualizarCampo(
                      'obs',
                      e.target.value.slice(0, LIMITE_OBS_EXPRESS),
                    )
                  }
                  onBlur={() => validarAoSair('obs')}
                  disabled={enviando}
                  aria-invalid={erros.obs ? true : undefined}
                  aria-describedby={erros.obs ? idObsErro : undefined}
                  placeholder="Alguma informação adicional, se quiser"
                  className={juntarClasses(
                    'w-full rounded-padrao bg-superficie px-3 py-2 text-sm text-texto placeholder:text-texto-suave',
                    'border transition-colors duration-150 resize-y min-h-[84px]',
                    erros.obs
                      ? 'border-perigo'
                      : 'border-borda-forte hover:border-primaria/60',
                    'focus:border-primaria focus:outline-none',
                    'disabled:bg-superficie-elevada disabled:opacity-60 disabled:cursor-not-allowed',
                  )}
                />
                {erros.obs && (
                  <p id={idObsErro} role="alert" className="text-xs text-perigo">
                    {erros.obs}
                  </p>
                )}
              </div>

              <div className="pt-1">
                <Botao
                  type="submit"
                  variante="primaria"
                  tamanho="lg"
                  carregando={enviando}
                  className="w-full"
                >
                  {enviando ? 'Enviando…' : 'Enviar'}
                </Botao>
              </div>
            </form>

            <footer className="mt-5 pt-4 border-t border-borda">
              <p className="text-center text-xs text-texto-suave">
                Seus dados são usados somente para o seu cadastro do
                Seguro-Defeso.
              </p>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}

function EsqueletoCartaoExpress() {
  return (
    <div
      role="status"
      aria-label="Carregando formulário"
      className="rounded-lg border border-borda bg-superficie shadow-sm p-5 sm:p-6 space-y-5 animate-pulse"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-padrao bg-superficie-elevada shrink-0" />
          <div className="h-6 w-52 rounded-sm bg-superficie-elevada" />
        </div>
        <div className="h-4 w-full rounded-sm bg-superficie-elevada" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-4 w-28 rounded-sm bg-superficie-elevada" />
            <div className="h-campo w-full rounded-padrao bg-superficie-elevada" />
          </div>
        ))}
        <div className="space-y-1.5">
          <div className="h-4 w-36 rounded-sm bg-superficie-elevada" />
          <div className="h-20 w-full rounded-padrao bg-superficie-elevada" />
        </div>
      </div>

      <div className="h-botao-lg w-full rounded-padrao bg-superficie-elevada" />
    </div>
  );
}

const ESTILO_TOM_STATUS = {
  sucesso: 'bg-sucesso-suave text-sucesso',
  info: 'bg-info-suave text-info',
  alerta: 'bg-alerta-suave text-alerta',
  perigo: 'bg-perigo-suave text-perigo',
} as const;

function CartaoStatusExpress({
  icone,
  tom,
  role,
  titulo,
  mensagem,
  acao,
}: {
  icone: string;
  tom: keyof typeof ESTILO_TOM_STATUS;
  role: 'status' | 'alert';
  titulo: string;
  mensagem: string;
  acao?: React.ReactNode;
}) {
  return (
    <section
      role={role}
      className="rounded-lg border border-borda bg-superficie shadow-sm p-6 sm:p-8 text-center space-y-4"
    >
      <div
        className={juntarClasses(
          'mx-auto flex h-12 w-12 items-center justify-center rounded-full',
          ESTILO_TOM_STATUS[tom],
        )}
      >
        <Icone nome={icone} tamanho={24} />
      </div>
      <div className="space-y-1.5">
        <h1 className="font-titulo text-xl font-semibold tracking-tight text-texto">
          {titulo}
        </h1>
        <p className="text-sm text-texto-suave">{mensagem}</p>
      </div>
      {acao && <div className="pt-1 flex justify-center">{acao}</div>}
    </section>
  );
}

export default TelaCadastroExpress;
