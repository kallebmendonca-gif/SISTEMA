import { useCallback, useEffect, useState } from 'react';
import { Botao, Icone } from '../../../design-system';
import { QrCodeLink } from './QrCodeLink';
import { consultarAplicativoPublicado, linkBaixarApp, type AplicativoPublicado } from './servicoBaixarApp';

type Estado = { tipo: 'carregando' } | { tipo: 'erro' } | { tipo: 'pronto'; dados: AplicativoPublicado };

const PASSOS_INSTALACAO = [
  'Toque em "Baixar o aplicativo" e espere o download terminar.',
  'Abra o arquivo baixado (pela notificação ou na pasta Downloads).',
  'Se o celular pedir, permita instalar apps desta fonte e volte.',
  'Toque em Instalar. Depois é só abrir e entrar com seu usuário.',
];

function ehAndroid() {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
}

function ehIphone() {
  return typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Página pública (sem login) para baixar e instalar o aplicativo de campo. */
export function TelaBaixarApp() {
  const [estado, definirEstado] = useState<Estado>({ tipo: 'carregando' });

  useEffect(() => {
    const anterior = document.title;
    document.title = 'Baixar o aplicativo';
    return () => {
      document.title = anterior;
    };
  }, []);

  const carregar = useCallback(async (signal?: AbortSignal) => {
    definirEstado({ tipo: 'carregando' });
    try {
      const r = await consultarAplicativoPublicado(signal);
      if (signal?.aborted) return;
      definirEstado(r.tipo === 'sucesso' ? { tipo: 'pronto', dados: r.dados } : { tipo: 'erro' });
    } catch {
      // cancelado ao sair da página
    }
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    void carregar(controlador.signal);
    return () => controlador.abort();
  }, [carregar]);

  return (
    <div className="min-h-screen w-full bg-fundo text-texto flex flex-col justify-center px-4 py-6 sm:py-10">
      <main className="w-full max-w-[480px] mx-auto">
        <section className="rounded-lg border border-borda bg-superficie shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primaria/10 text-primaria">
              <Icone nome="smartphone" tamanho={22} />
            </div>
            <div className="min-w-0">
              <h1 className="font-titulo text-xl font-semibold tracking-tight">Aplicativo de campo</h1>
              <p className="text-sm text-texto-suave">
                {estado.tipo === 'pronto' && estado.dados.escritorio
                  ? estado.dados.escritorio
                  : 'Cadastro do Seguro-Defeso'}
              </p>
            </div>
          </div>

          {estado.tipo === 'carregando' && (
            <div role="status" aria-label="Carregando" className="space-y-3 animate-pulse">
              <div className="h-4 w-2/3 rounded-sm bg-superficie-elevada" />
              <div className="h-botao-lg w-full rounded-padrao bg-superficie-elevada" />
            </div>
          )}

          {estado.tipo === 'erro' && (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-texto-suave">
                Não foi possível carregar agora. Confira sua internet e tente novamente.
              </p>
              <Botao variante="secundaria" icone="refresh" onClick={() => void carregar()}>
                Tentar novamente
              </Botao>
            </div>
          )}

          {estado.tipo === 'pronto' && !estado.dados.apkUrl && (
            <p role="status" className="text-sm text-texto-suave">
              O aplicativo ainda não foi publicado. Fale com o escritório.
            </p>
          )}

          {estado.tipo === 'pronto' && estado.dados.apkUrl && <ConteudoDownload dados={estado.dados} />}
        </section>
      </main>
    </div>
  );
}

function ConteudoDownload({ dados }: { dados: AplicativoPublicado }) {
  const android = ehAndroid();
  const iphone = ehIphone();

  return (
    <div className="space-y-5">
      {dados.versaoNome && (
        <p className="text-sm text-texto-suave">
          Versão <span className="font-medium text-texto">{dados.versaoNome}</span> · para Android
        </p>
      )}

      {iphone && (
        <p role="alert" className="rounded-padrao bg-alerta-suave px-3 py-2 text-sm text-alerta">
          O aplicativo é só para celulares Android.
        </p>
      )}

      <a
        href={dados.apkUrl}
        className="flex h-botao-lg w-full items-center justify-center gap-2 rounded-padrao bg-primaria px-5 text-sm font-medium text-primaria-texto hover:bg-primaria-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primaria"
      >
        <Icone nome="download" tamanho={18} />
        Baixar o aplicativo
      </a>

      {dados.apkUrl32 && (
        <p className="-mt-2 text-center text-sm text-texto-suave">
          Celular mais antigo, ou apareceu "app não compatível"?{' '}
          <a href={dados.apkUrl32} className="font-medium text-primaria underline">
            Baixe a versão de 32 bits
          </a>
        </p>
      )}

      {!android && !iphone && (
        <div className="flex flex-col items-center gap-2 rounded-padrao border border-borda p-4 text-center">
          <QrCodeLink link={linkBaixarApp()} />
          <p className="text-sm text-texto-suave">Aponte a câmera do celular para abrir esta página nele.</p>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Como instalar</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-texto-suave">
          {PASSOS_INSTALACAO.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </div>

      {dados.novidades && (
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">Novidades</h2>
          <p className="text-sm text-texto-suave whitespace-pre-line">{dados.novidades}</p>
        </div>
      )}
    </div>
  );
}

export default TelaBaixarApp;
