import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  juntarClasses,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../servicos/codigosClientes';
import { servicoClientes } from '../servicos/provedorClientes';
import { ModalEnviarDocumentos } from './ModalEnviarDocumentos';
import {
  TokenVencido,
  lerListaAcervo as lerLista,
  nomeSemExtensao,
  urlArquivoAcervo,
  type FalhaAcervo,
} from '../servicos/acervoRemoto';
import type {
  AcessoAcervo,
  ArquivoAcervo,
  ListaAcervo,
  OrigemAcervo,
} from '../tipos';

const SERVIDOR = 'servidor-adv';

export function formatarTamanho(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

function tipoVisual(tipo: string): 'imagem' | 'video' | 'audio' | 'pdf' | 'outro' {
  if (tipo.startsWith('image/')) return 'imagem';
  if (tipo.startsWith('video/')) return 'video';
  if (tipo.startsWith('audio/')) return 'audio';
  if (tipo === 'application/pdf') return 'pdf';
  return 'outro';
}

const ICONE_TIPO = { imagem: 'file', video: 'video', audio: 'volume', pdf: 'file-text', outro: 'file' } as const;

export interface PropriedadesAcervo {
  origem: OrigemAcervo;
  /** mostra só esta subpasta (o atalho "Ver arquivos" do serviço) */
  subpasta?: string | null;
  aoLimparSubpasta?: () => void;
  /** pede para selecionar o primeiro arquivo de um destes documentos (ex.: RG, CIN, CNH) */
  focar?: { documentos: string[]; pedido: number } | null;
  /** só os arquivos destes documentos (a conferência de um item); sem nenhum, oferece a pasta toda */
  documentos?: string[] | null;
  /** só na ficha do cliente: enviar documentos para a pasta, com as subpastas dos serviços dele */
  envio?: { clienteId: string; subpastas: string[] };
  /** sem a barra da pasta: os arquivos em etiquetas e o visualizador alto */
  enxuto?: boolean;
}

/** Arquivos do cliente lidos direto do servidor de arquivos: lista à esquerda, visualizador à direita. */
export function Acervo({ origem, subpasta, aoLimparSubpasta, focar, documentos, enxuto, envio }: PropriedadesAcervo) {
  const { notificar } = useAviso();
  const [acesso, definirAcesso] = useState<AcessoAcervo | null>(null);
  const [lista, definirLista] = useState<ListaAcervo | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [falha, definirFalha] = useState<FalhaAcervo | null>(null);
  const [selecionado, definirSelecionado] = useState<string | null>(null);
  const [zoom, definirZoom] = useState(false);
  const [giro, definirGiro] = useState(0);
  const [verPasta, definirVerPasta] = useState(false);
  const [enviando, definirEnviando] = useState(false);
  const chaveDocs = (documentos ?? []).join('|');
  useEffect(() => definirVerPasta(false), [chaveDocs]);
  const raiz = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    definirCarregando(true);
    definirFalha(null);
    try {
      let novoAcesso = await servicoClientes.obterAcessoAcervo(origem);
      let novaLista: ListaAcervo;
      try {
        novaLista = await lerLista(novoAcesso);
      } catch (e) {
        if (!(e instanceof TokenVencido)) throw e;
        novoAcesso = await servicoClientes.obterAcessoAcervo(origem);
        novaLista = await lerLista(novoAcesso);
      }
      definirAcesso(novoAcesso);
      definirLista(novaLista);
    } catch (e) {
      if (e instanceof ErroApi) {
        definirFalha(
          e.codigo === 'acervo_indisponivel' || e.status >= 500
            ? { tipo: 'indisponivel' }
            : { tipo: 'mensagem', texto: e.mensagem },
        );
      } else if (e && typeof e === 'object' && 'tipo' in e) {
        definirFalha(e as FalhaAcervo);
      } else {
        definirFalha({ tipo: 'indisponivel' });
      }
    } finally {
      definirCarregando(false);
    }
  }, [origem.tipo, origem.id]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  // renova a autorização um pouco antes de vencer, para vídeo e PDF continuarem abrindo
  useEffect(() => {
    if (!acesso) return;
    const falta = new Date(acesso.expiraEm).getTime() - Date.now() - 60_000;
    const t = window.setTimeout(() => {
      servicoClientes
        .obterAcessoAcervo(origem)
        .then(definirAcesso)
        .catch(() => undefined);
    }, Math.max(falta, 5_000));
    return () => window.clearTimeout(t);
  }, [acesso, origem.tipo, origem.id]);

  const arquivos = useMemo(() => {
    const todos = lista?.arquivos ?? [];
    const daSubpasta = subpasta ? todos.filter((a) => a.subpasta === subpasta || a.subpasta.startsWith(`${subpasta}/`)) : todos;
    if (!documentos || verPasta) return daSubpasta;
    return daSubpasta.filter((a) => documentos.some((d) => nomeSemExtensao(a.nome).startsWith(d.toUpperCase())));
  }, [lista, subpasta, chaveDocs, verPasta]); // eslint-disable-line react-hooks/exhaustive-deps

  const grupos = useMemo(() => {
    const mapa = new Map<string, ArquivoAcervo[]>();
    for (const a of arquivos) {
      const g = mapa.get(a.subpasta) ?? [];
      g.push(a);
      mapa.set(a.subpasta, g);
    }
    return [...mapa.entries()].sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'pt-BR')));
  }, [arquivos]);

  // a ordem de navegação (← →) é a da lista agrupada
  const ordem = useMemo(() => grupos.flatMap(([, g]) => g), [grupos]);

  useEffect(() => {
    if (!ordem.some((a) => a.caminho === selecionado)) definirSelecionado(ordem[0]?.caminho ?? null);
  }, [ordem, selecionado]);

  useEffect(() => {
    if (!focar || focar.documentos.length === 0) return;
    const alvo = ordem.find((a) => focar.documentos.some((d) => nomeSemExtensao(a.nome).startsWith(d)));
    if (alvo) definirSelecionado(alvo.caminho);
  }, [focar?.pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    definirZoom(false);
    definirGiro(0);
  }, [selecionado]);

  // sem esperar o efeito que acerta a seleção: um quadro sem arquivo desmontaria os já abertos
  const atual = ordem.find((a) => a.caminho === selecionado) ?? ordem[0] ?? null;
  const urlDe = (a: ArquivoAcervo) => (acesso ? urlArquivoAcervo(acesso, a.caminho) : '');

  function mover(passo: number) {
    if (!atual) return;
    const i = ordem.indexOf(atual);
    const prox = ordem[i + passo];
    if (prox) definirSelecionado(prox.caminho);
  }

  function aoTeclar(e: KeyboardEvent) {
    const alvo = e.target as HTMLElement;
    if (alvo.closest('textarea, input, select, video, audio')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      mover(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      mover(-1);
    }
  }

  async function copiarCaminho() {
    const pasta = lista?.pasta ?? acesso?.pasta ?? '';
    const caminho = `\\\\${SERVIDOR}\\CLIENTES\\${pasta}${subpasta ? `\\${subpasta.replace(/\//g, '\\')}` : ''}`;
    try {
      await navigator.clipboard.writeText(caminho);
      notificar({ tom: 'sucesso', titulo: 'Caminho copiado' });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  const pasta = lista?.pasta ?? acesso?.pasta;

  // conferência de um item: os arquivos dele em etiquetas, o visualizador grande e nada da pasta
  if (enxuto) {
    const filtrando = Boolean(documentos) && !verPasta;
    const ehImagem = atual ? tipoVisual(atual.tipo) === 'imagem' : false;
    return (
      <div
        ref={raiz}
        tabIndex={0}
        onKeyDown={aoTeclar}
        className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-borda bg-superficie outline-none focus-visible:ring-2 focus-visible:ring-primaria/40"
      >
        <div className="flex flex-wrap items-center gap-1.5 border-b border-borda px-2.5 py-2">
          {ordem.map((a) => {
            const ativo = a.caminho === selecionado;
            return (
              <button
                key={a.caminho}
                type="button"
                onClick={() => definirSelecionado(a.caminho)}
                className={`flex max-w-[14rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  ativo ? 'border-primaria bg-primaria/10 font-medium text-texto' : 'border-borda text-texto hover:bg-superficie-elevada'
                }`}
              >
                <Icone nome={ICONE_TIPO[tipoVisual(a.tipo)]} tamanho={14} className="shrink-0 text-texto-suave" />
                <span className="truncate">{a.nome}</span>
              </button>
            );
          })}
          {documentos && (
            <Botao variante="fantasma" tamanho="sm" icone={filtrando ? 'folder' : 'x'} onClick={() => definirVerPasta((v) => !v)}>
              {filtrando ? 'Pasta' : 'Só do item'}
            </Botao>
          )}
          <span className="ml-auto flex items-center gap-0.5">
            {ehImagem && (
              <Botao variante="fantasma" tamanho="sm" icone="rotate-cw" apenasIcone aria-label="Girar" onClick={() => definirGiro((g) => (g + 90) % 360)} />
            )}
            {atual && (
              <a
                href={urlDe(atual)}
                download={atual.nome}
                target="_blank"
                rel="noreferrer"
                aria-label="Baixar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-padrao text-texto-suave hover:bg-superficie-elevada hover:text-texto"
              >
                <Icone nome="download" tamanho={15} />
              </a>
            )}
          </span>
        </div>
        <div className={juntarClasses('flex min-w-0 flex-col', !falha && 'h-[clamp(26rem,calc(100dvh-15rem),60rem)]')}>
          {carregando && !lista ? (
            <div className="p-4">
              <EstadoCarregando variante="linhas" quantidade={4} />
            </div>
          ) : falha ? (
            // sem o arquivo, uma linha só: o motivo e tentar de novo
            <div role="alert" className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-texto-suave">
                <Icone nome="alert-triangle" tamanho={16} className="shrink-0 text-alerta" />
                <span className="truncate">{falha.tipo === 'indisponivel' ? 'Servidor de arquivos indisponível' : falha.texto}</span>
              </span>
              <Botao variante="fantasma" tamanho="sm" icone="refresh" onClick={() => void carregar()}>
                Tentar de novo
              </Botao>
            </div>
          ) : !lista?.existe ? (
            <EstadoVazio icone="folder" titulo="Pasta não encontrada no servidor" className="m-3 flex-1" />
          ) : !atual ? (
            <EstadoVazio
              icone="file"
              titulo={filtrando ? `Sem ${(documentos ?? []).join(', ')} na pasta` : 'Pasta vazia'}
              className="m-3 flex-1"
            />
          ) : (
            <PilhaVisualizador atual={atual} url={urlDe(atual)} zoom={zoom} giro={giro} aoAlternarZoom={() => definirZoom((z) => !z)} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Botao variante="secundaria" tamanho="sm" icone="copy" disabled={!pasta} onClick={() => void copiarCaminho()}>
          Copiar caminho
        </Botao>
        <Botao variante="secundaria" tamanho="sm" icone="refresh" carregando={carregando} onClick={() => void carregar()}>
          Atualizar
        </Botao>
        {envio && (
          <Botao tamanho="sm" icone="upload" disabled={!lista || Boolean(falha)} onClick={() => definirEnviando(true)}>
            Enviar documentos
          </Botao>
        )}
      </div>
      <div
        ref={raiz}
        tabIndex={0}
        onKeyDown={aoTeclar}
        className="@container rounded-padrao border border-borda bg-superficie outline-none focus-visible:ring-2 focus-visible:ring-primaria/40"
      >
        <div className="border-b border-borda px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Icone nome="folder" tamanho={16} className="text-texto-suave" />
            <span className="truncate font-mono text-xs text-texto">{pasta ?? '—'}</span>
            {subpasta && (
              <Selo tom="info" semIcone>
                {subpasta}
              </Selo>
            )}
            {subpasta && aoLimparSubpasta && (
              <Botao variante="fantasma" tamanho="sm" icone="x" onClick={aoLimparSubpasta}>
                Todas
              </Botao>
            )}
            {lista?.cortado && <Selo tom="alerta">Lista parcial</Selo>}
          </div>
        </div>

        {envio && enviando && (
          <ModalEnviarDocumentos
            clienteId={envio.clienteId}
            subpastas={lista?.subpastas ? [...envio.subpastas, ...lista.subpastas] : null}
            subpastaInicial={subpasta ?? ''}
            aoFechar={() => definirEnviando(false)}
            aoEnviar={() => {
              definirEnviando(false);
              void carregar();
            }}
          />
        )}

        {carregando && !lista ? (
          <div className="p-4">
            <EstadoCarregando variante="linhas" quantidade={4} />
          </div>
        ) : falha ? (
          <div className="p-4">
            {falha.tipo === 'indisponivel' ? (
              <EstadoErro mensagem="Servidor de arquivos indisponível" aoTentarNovamente={() => void carregar()} />
            ) : (
              <p role="alert" className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo">
                {falha.texto}
              </p>
            )}
          </div>
        ) : !lista?.existe ? (
          <EstadoVazio icone="folder" titulo="Pasta não encontrada no servidor" />
        ) : ordem.length === 0 ? (
          <EstadoVazio icone="folder" titulo="Pasta vazia" />
        ) : (
          <div className="flex flex-col @2xl:h-[34rem] @2xl:flex-row">
            <ul className="shrink-0 space-y-1 border-b border-borda p-2 @2xl:w-64 @2xl:space-y-0 @2xl:overflow-y-auto @2xl:border-b-0 @2xl:border-r @2xl:p-0">
              {grupos.map(([grupo, itens]) => (
                <li key={grupo || '__raiz'}>
                  <p className="px-1 py-0.5 text-[11px] font-medium text-texto-suave @2xl:sticky @2xl:top-0 @2xl:bg-superficie-elevada @2xl:px-3 @2xl:py-1 @2xl:text-xs">
                    {grupo || 'Pasta do cliente'}
                  </p>
                  <ul className="flex flex-wrap gap-1.5 @2xl:block">
                    {itens.map((a) => {
                      const ativo = a.caminho === selecionado;
                      return (
                        <li key={a.caminho}>
                          <button
                            type="button"
                            onClick={() => definirSelecionado(a.caminho)}
                            className={`flex max-w-[14rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-left text-xs transition-colors @2xl:w-full @2xl:max-w-none @2xl:items-start @2xl:gap-2 @2xl:rounded-none @2xl:border-0 @2xl:px-3 @2xl:py-2 @2xl:text-sm ${
                              ativo ? 'border-primaria bg-primaria/10 text-texto' : 'border-borda text-texto hover:bg-superficie-elevada'
                            }`}
                          >
                            <Icone nome={ICONE_TIPO[tipoVisual(a.tipo)]} tamanho={15} className="mt-0.5 shrink-0 text-texto-suave" />
                            <span className="min-w-0 flex-1">
                              <span className={`block truncate ${ativo ? 'font-medium' : ''}`}>{a.nome}</span>
                              <span className="hidden text-xs tabular-nums text-texto-suave @2xl:block">
                                {formatarTamanho(a.tamanho)} · {formatarDataHoraBr(a.modificado)}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>

            <div className="flex min-h-[26rem] min-w-0 flex-1 flex-col">
              {atual && (
                <>
                  <div className="flex items-center justify-between gap-2 border-b border-borda px-3 py-1.5">
                    <span className="truncate text-xs text-texto-suave">{atual.caminho}</span>
                    <div className="flex items-center gap-1">
                      <Botao variante="fantasma" tamanho="sm" icone="chevron-left" apenasIcone aria-label="Anterior" disabled={ordem.indexOf(atual) === 0} onClick={() => mover(-1)} />
                      <Botao variante="fantasma" tamanho="sm" icone="chevron-right" apenasIcone aria-label="Seguinte" disabled={ordem.indexOf(atual) === ordem.length - 1} onClick={() => mover(1)} />
                      <a
                        href={urlDe(atual)}
                        download={atual.nome}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-padrao px-2 py-1 text-xs text-texto-suave hover:bg-superficie-elevada hover:text-texto"
                      >
                        <Icone nome="download" tamanho={14} /> Baixar
                      </a>
                    </div>
                  </div>
                  <PilhaVisualizador atual={atual} url={urlDe(atual)} zoom={zoom} aoAlternarZoom={() => definirZoom((z) => !z)} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** quantos arquivos abertos ficam guardados (o mais antigo sai) */
const MAX_ABERTOS = 8;

/**
 * Os arquivos já abertos ficam montados e escondidos: voltar a um deles não baixa de novo.
 * A ordem no DOM não muda (mover um iframe o recarrega); PDF e imagem guardam a URL da primeira vez.
 */
function PilhaVisualizador({
  atual,
  url,
  zoom,
  giro = 0,
  aoAlternarZoom,
}: {
  atual: ArquivoAcervo;
  url: string;
  zoom: boolean;
  giro?: number;
  aoAlternarZoom: () => void;
}) {
  const [abertos, definirAbertos] = useState<{ arquivo: ArquivoAcervo; url: string; usado: number }[]>([]);
  const raiz = useRef<HTMLDivElement>(null);
  const continuo = (a: ArquivoAcervo) => ['video', 'audio'].includes(tipoVisual(a.tipo));

  useEffect(() => {
    definirAbertos((lista) => {
      const agora = Date.now();
      const i = lista.findIndex((a) => a.arquivo.caminho === atual.caminho);
      if (i >= 0) {
        // vídeo e áudio seguem pedindo trechos: usam a autorização em vigor
        return lista.map((a, j) => (j === i ? { ...a, usado: agora, url: continuo(atual) ? url : a.url } : a));
      }
      const nova = [...lista, { arquivo: atual, url, usado: agora }];
      if (nova.length <= MAX_ABERTOS) return nova;
      const antigo = nova.reduce((m, a) => (a.usado < m.usado ? a : m));
      return nova.filter((a) => a !== antigo);
    });
  }, [atual.caminho, url]); // eslint-disable-line react-hooks/exhaustive-deps

  // o que fica escondido para de tocar
  useEffect(() => {
    raiz.current?.querySelectorAll<HTMLMediaElement>('[data-oculto] video, [data-oculto] audio').forEach((m) => m.pause());
  }, [atual.caminho]);

  const lista = abertos.some((a) => a.arquivo.caminho === atual.caminho) ? abertos : [...abertos, { arquivo: atual, url, usado: 0 }];
  return (
    <div ref={raiz} className="flex min-h-0 min-w-0 flex-1 flex-col">
      {lista.map((a) => {
        const visivel = a.arquivo.caminho === atual.caminho;
        return (
          <div key={a.arquivo.caminho} data-oculto={visivel ? undefined : ''} className={visivel ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'hidden'}>
            <Visualizador arquivo={a.arquivo} url={a.url} zoom={visivel && zoom} giro={visivel ? giro : 0} aoAlternarZoom={aoAlternarZoom} />
          </div>
        );
      })}
    </div>
  );
}

function Visualizador({
  arquivo,
  url,
  zoom,
  giro = 0,
  aoAlternarZoom,
}: {
  arquivo: ArquivoAcervo;
  url: string;
  zoom: boolean;
  giro?: number;
  aoAlternarZoom: () => void;
}) {
  const tipo = tipoVisual(arquivo.tipo);
  if (tipo === 'imagem') {
    return (
      <div className={`flex-1 bg-superficie-elevada/50 ${zoom ? 'overflow-auto' : 'flex items-center justify-center overflow-hidden'}`}>
        <img
          key={url}
          src={url}
          alt={arquivo.nome}
          onClick={aoAlternarZoom}
          style={giro ? { transform: `rotate(${giro}deg)` } : undefined}
          className={`transition-transform ${zoom ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain'}`}
        />
      </div>
    );
  }
  if (tipo === 'video') {
    return (
      <div className="flex flex-1 items-center justify-center bg-black">
        <video key={url} src={url} controls preload="metadata" className="max-h-full max-w-full" />
      </div>
    );
  }
  if (tipo === 'audio') {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <audio key={url} src={url} controls className="w-full max-w-md" />
      </div>
    );
  }
  if (tipo === 'pdf') {
    return <iframe key={url} src={url} title={arquivo.nome} className="min-h-80 w-full flex-1 bg-white" />;
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-texto-suave">
      <Icone nome="file" tamanho={28} />
      <span className="text-texto">{arquivo.nome}</span>
      <a href={url} download={arquivo.nome} className="inline-flex items-center gap-1 text-primaria hover:underline">
        <Icone nome="download" tamanho={14} /> Baixar
      </a>
    </div>
  );
}
