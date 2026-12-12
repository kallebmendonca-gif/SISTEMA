import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  Icone,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../servicos/codigosClientes';
import { servicoClientes } from '../servicos/provedorClientes';
import type {
  AcessoAcervo,
  ArquivoAcervo,
  ListaAcervo,
  OrigemAcervo,
} from '../tipos';

const SERVIDOR = 'servidor-adv';

type FalhaAcervo = { tipo: 'indisponivel' } | { tipo: 'mensagem'; texto: string };

class TokenVencido extends Error {}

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

/** nome do documento no acervo ("RG 2.pdf" → "RG 2") para casar com os documentos da lista de validação */
function nomeSemExtensao(nome: string) {
  const i = nome.lastIndexOf('.');
  return (i > 0 ? nome.slice(0, i) : nome).toUpperCase();
}

async function lerLista(acesso: AcessoAcervo): Promise<ListaAcervo> {
  let resposta: Response;
  try {
    resposta = await fetch(acesso.listaUrl, {
      headers: { authorization: `Bearer ${acesso.token}` },
    });
  } catch {
    throw { tipo: 'indisponivel' } satisfies FalhaAcervo;
  }
  if (resposta.ok) return (await resposta.json()) as ListaAcervo;
  const corpo = (await resposta.json().catch(() => null)) as
    | { erro?: { codigo?: string; mensagem?: string } }
    | null;
  if (resposta.status === 401 && corpo?.erro?.codigo === 'token_vencido') throw new TokenVencido();
  if (corpo?.erro?.mensagem && resposta.status < 500) {
    throw { tipo: 'mensagem', texto: corpo.erro.mensagem } satisfies FalhaAcervo;
  }
  throw { tipo: 'indisponivel' } satisfies FalhaAcervo;
}

export interface PropriedadesAcervo {
  origem: OrigemAcervo;
  /** mostra só esta subpasta (o atalho "Ver arquivos" do serviço) */
  subpasta?: string | null;
  aoLimparSubpasta?: () => void;
  /** pede para selecionar o primeiro arquivo de um destes documentos (ex.: RG, CIN, CNH) */
  focar?: { documentos: string[]; pedido: number } | null;
}

/** Arquivos do cliente lidos direto do servidor de arquivos: lista à esquerda, visualizador à direita. */
export function Acervo({ origem, subpasta, aoLimparSubpasta, focar }: PropriedadesAcervo) {
  const { notificar } = useAviso();
  const [acesso, definirAcesso] = useState<AcessoAcervo | null>(null);
  const [lista, definirLista] = useState<ListaAcervo | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [falha, definirFalha] = useState<FalhaAcervo | null>(null);
  const [selecionado, definirSelecionado] = useState<string | null>(null);
  const [zoom, definirZoom] = useState(false);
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
    return subpasta ? todos.filter((a) => a.subpasta === subpasta || a.subpasta.startsWith(`${subpasta}/`)) : todos;
  }, [lista, subpasta]);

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

  useEffect(() => definirZoom(false), [selecionado]);

  const atual = ordem.find((a) => a.caminho === selecionado) ?? null;
  const urlDe = (a: ArquivoAcervo) =>
    acesso ? `${acesso.arquivoUrl}?caminho=${encodeURIComponent(a.caminho)}&t=${encodeURIComponent(acesso.token)}` : '';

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

  return (
    <div
      ref={raiz}
      tabIndex={0}
      onKeyDown={aoTeclar}
      className="rounded-padrao border border-borda bg-superficie outline-none focus-visible:ring-2 focus-visible:ring-primaria/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borda px-3 py-2">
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
        <div className="flex items-center gap-1">
          <Botao variante="fantasma" tamanho="sm" icone="copy" disabled={!pasta} onClick={() => void copiarCaminho()}>
            Copiar caminho
          </Botao>
          <Botao variante="fantasma" tamanho="sm" icone="refresh" carregando={carregando} onClick={() => void carregar()}>
            Atualizar
          </Botao>
        </div>
      </div>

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
        <div className="flex flex-col lg:h-[34rem] lg:flex-row">
          <ul className="max-h-64 shrink-0 overflow-y-auto border-b border-borda lg:max-h-none lg:w-72 lg:border-b-0 lg:border-r">
            {grupos.map(([grupo, itens]) => (
              <li key={grupo || '__raiz'}>
                <p className="sticky top-0 bg-superficie-elevada px-3 py-1 text-xs font-medium text-texto-suave">
                  {grupo || 'Pasta do cliente'}
                </p>
                <ul>
                  {itens.map((a) => {
                    const ativo = a.caminho === selecionado;
                    return (
                      <li key={a.caminho}>
                        <button
                          type="button"
                          onClick={() => definirSelecionado(a.caminho)}
                          className={`flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors ${
                            ativo ? 'bg-primaria/10 text-texto' : 'text-texto hover:bg-superficie-elevada'
                          }`}
                        >
                          <Icone nome={ICONE_TIPO[tipoVisual(a.tipo)]} tamanho={15} className="mt-0.5 shrink-0 text-texto-suave" />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate ${ativo ? 'font-medium' : ''}`}>{a.nome}</span>
                            <span className="block text-xs tabular-nums text-texto-suave">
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

          <div className="flex min-h-80 min-w-0 flex-1 flex-col">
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
                <Visualizador arquivo={atual} url={urlDe(atual)} zoom={zoom} aoAlternarZoom={() => definirZoom((z) => !z)} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Visualizador({
  arquivo,
  url,
  zoom,
  aoAlternarZoom,
}: {
  arquivo: ArquivoAcervo;
  url: string;
  zoom: boolean;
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
          className={zoom ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain'}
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
