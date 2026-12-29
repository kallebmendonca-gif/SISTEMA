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
  Mensagem,
  Bloco,
  BotaoLink,
  Opcao,
  Video,
  EnquadrarFoto,
  ENQUADRE_INICIAL,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { formatarDataHoraBr } from '../servicos/codigosClientes';
import { servicoClientes } from '../servicos/provedorClientes';
import { DOCUMENTO_FOTO } from '../servicos/useFotoCliente';
import type { FotoEnquadrada } from '../servicos/rascunhoConferencia';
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

/** o visualizador destes já traz o botão de baixar */
const visualizadorBaixa = (a: ArquivoAcervo) => ['pdf', 'video', 'outro'].includes(tipoVisual(a.tipo));

const ICONE_TIPO = { imagem: 'image', video: 'video', audio: 'volume', pdf: 'file-text', outro: 'file' } as const;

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
  /** na conferência: a foto 3x4 enquadrada, que só vai para a pasta na aprovação */
  enquadre?: { foto: FotoEnquadrada | null; aoMudar?: (foto: FotoEnquadrada | null) => void };
  /** documentos novos na pasta */
  aoEnviar?: () => void;
}

/** Arquivos do cliente lidos direto do servidor de arquivos: lista à esquerda, visualizador à direita. */
export function Acervo({ origem, subpasta, aoLimparSubpasta, focar, documentos, enxuto, enquadre, envio, aoEnviar }: PropriedadesAcervo) {
  const { notificar } = useAviso();
  const [acesso, definirAcesso] = useState<AcessoAcervo | null>(null);
  const [lista, definirLista] = useState<ListaAcervo | null>(null);
  const [carregando, definirCarregando] = useState(true);
  const [falha, definirFalha] = useState<FalhaAcervo | null>(null);
  const [selecionado, definirSelecionado] = useState<string | null>(null);
  const [zoom, definirZoom] = useState(false);
  const [giro, definirGiro] = useState(0);
  const [enquadrando, definirEnquadrando] = useState(false);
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
  }, [focar?.pedido, lista]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    definirZoom(false);
    definirGiro(0);
    definirEnquadrando(false);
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

  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await raiz.current?.requestFullscreen();
    } catch {
      notificar({ tom: 'alerta', titulo: 'Tela cheia indisponível' });
    }
  }

  // o diálogo abre fora da tela cheia, que o esconderia
  async function abrirEnvio() {
    if (document.fullscreenElement) await document.exitFullscreen();
    definirEnviando(true);
  }

  const pasta = lista?.pasta ?? acesso?.pasta;

  // conferência de um item: os arquivos dele em etiquetas, o visualizador grande e nada da pasta
  if (enxuto) {
    const filtrando = Boolean(documentos) && !verPasta;
    const ehImagem = atual ? tipoVisual(atual.tipo) === 'imagem' : false;
    const passosDaFoto = (atual && enquadre?.foto?.caminho === atual.caminho && enquadre.foto.passos) || [];
    const comEnquadre = enquadrando || passosDaFoto.length > 0;
    const podeEnquadrar = ehImagem && !comEnquadre && Boolean(enquadre?.aoMudar) && nomeSemExtensao(atual!.nome).startsWith(DOCUMENTO_FOTO);
    return (
      <Bloco
        ref={raiz}
        disposicao="livre"
        tabIndex={0}
        onKeyDown={aoTeclar}
        className="flex min-w-0 flex-col overflow-hidden bg-superficie outline-none focus-visible:ring-2 focus-visible:ring-primaria/40"
      >
        <div className={juntarClasses('flex flex-wrap items-center gap-1.5 px-2.5 py-2', !documentos && ordem.length === 0 && 'hidden')}>
          {ordem.map((a) => {
            const ativo = a.caminho === selecionado;
            return (
              <Opcao
                key={a.caminho}
                forma="pilula"
                selecionada={ativo}
                onClick={() => definirSelecionado(a.caminho)}
                className="flex max-w-[14rem] items-center gap-1.5"
              >
                <Icone nome={ICONE_TIPO[tipoVisual(a.tipo)]} tamanho={14} className="shrink-0 opacity-70" />
                <span className="truncate">{a.nome}</span>
              </Opcao>
            );
          })}
          {documentos && (
            <Botao variante="fantasma" tamanho="sm" icone={filtrando ? 'folder' : 'x'} onClick={() => definirVerPasta((v) => !v)}>
              {filtrando ? 'Pasta' : 'Só do item'}
            </Botao>
          )}
          <span className="ml-auto flex items-center gap-0.5">
            {podeEnquadrar && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="crop"
                onClick={() => {
                  enquadre!.aoMudar!({ caminho: atual!.caminho, passos: [ENQUADRE_INICIAL] });
                  definirEnquadrando(true);
                }}
              >
                Enquadrar 3x4
              </Botao>
            )}
            {ehImagem && !comEnquadre && (
              <Botao variante="fantasma" tamanho="sm" icone="rotate-cw" apenasIcone aria-label="Girar" onClick={() => definirGiro((g) => (g + 90) % 360)} />
            )}
            {atual && !visualizadorBaixa(atual) && (
              <BotaoLink href={urlDe(atual)} download={atual.nome} externo variante="fantasma" tamanho="sm" icone="download" apenasIcone aria-label="Baixar" />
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
            <>
              {comEnquadre && (
                <EnquadrarFoto
                  key={atual.caminho}
                  url={urlDe(atual)}
                  nome={atual.nome}
                  passos={passosDaFoto}
                  aoMudar={(passos) => enquadre?.aoMudar?.(passos.length > 0 ? { caminho: atual.caminho, passos } : null)}
                  editando={enquadrando}
                  aoEditar={definirEnquadrando}
                  desabilitado={!enquadre?.aoMudar}
                />
              )}
              {/* fica montado, para os arquivos já abertos não baixarem de novo */}
              <div className={comEnquadre ? 'hidden' : 'contents'}>
                <PilhaVisualizador atual={atual} url={urlDe(atual)} zoom={zoom} giro={giro} aoAlternarZoom={() => definirZoom((z) => !z)} />
              </div>
            </>
          )}
        </div>
      </Bloco>
    );
  }

  const comArquivos = Boolean(lista?.existe) && !falha && ordem.length > 0;
  const recorte = (
    <>
      {subpasta && <Selo tom="info">{subpasta}</Selo>}
      {subpasta && aoLimparSubpasta && (
        <Botao variante="fantasma" tamanho="sm" icone="x" onClick={aoLimparSubpasta}>
          Todas
        </Botao>
      )}
      {lista?.cortado && <Selo tom="alerta">Lista parcial</Selo>}
    </>
  );

  // a lista já diz qual arquivo está aberto: o documento ocupa o resto, sem cabeçalho próprio
  return (
    <div
      ref={raiz}
      tabIndex={0}
      onKeyDown={aoTeclar}
      className="acervo @container rounded-lg bg-superficie outline-none focus-visible:ring-2 focus-visible:ring-primaria/40 [&:fullscreen>div]:h-dvh! [&:fullscreen>div]:rounded-none"
    >
      {envio && enviando && (
        <ModalEnviarDocumentos
          clienteId={envio.clienteId}
          subpastas={lista?.subpastas ? [...envio.subpastas, ...lista.subpastas] : null}
          subpastaInicial={subpasta ?? ''}
          aoFechar={() => definirEnviando(false)}
          aoEnviar={() => {
            definirEnviando(false);
            void carregar();
            aoEnviar?.();
          }}
        />
      )}
      <div
        className={juntarClasses(
          'flex flex-col overflow-hidden rounded-lg @2xl:flex-row',
          comArquivos && '@2xl:h-[max(32rem,calc(100dvh-var(--spacing-topo)-2rem))]',
        )}
      >
        <div className="flex shrink-0 flex-col gap-2 p-3 @2xl:w-72">
          <div className="flex items-center gap-1">
            {envio && (
              <Botao tamanho="sm" icone="upload" className="flex-1" disabled={!lista || Boolean(falha)} onClick={() => void abrirEnvio()}>
                Enviar
              </Botao>
            )}
            <Botao variante="fantasma" tamanho="sm" icone="copy" apenasIcone aria-label="Copiar caminho da pasta" title="Copiar caminho da pasta" disabled={!pasta} onClick={() => void copiarCaminho()} />
            <Botao variante="fantasma" tamanho="sm" icone="refresh" apenasIcone aria-label="Atualizar" title="Atualizar" carregando={carregando} onClick={() => void carregar()} />
            {comArquivos && (
              <Botao variante="fantasma" tamanho="sm" icone="expand" apenasIcone aria-label="Tela cheia" title="Tela cheia" onClick={() => void alternarTelaCheia()} />
            )}
          </div>
          {(subpasta || lista?.cortado) && <div className="flex flex-wrap items-center gap-1.5">{recorte}</div>}
          {comArquivos && (
            <div className="flex min-h-0 flex-1 flex-col gap-3 @2xl:overflow-y-auto">
              {grupos.map(([grupo, itens]) => (
                <div key={grupo || '__raiz'}>
                  {grupo && grupo !== subpasta && <p className="px-3 pb-1 text-xs font-medium text-texto-suave">{grupo}</p>}
                  <ul className="flex flex-wrap gap-1.5 @2xl:flex-col @2xl:gap-0.5">
                    {itens.map((a) => (
                      <li key={a.caminho} className="max-w-full">
                        <Opcao
                          forma="pilula"
                          selecionada={a.caminho === atual?.caminho}
                          onClick={() => definirSelecionado(a.caminho)}
                          title={a.nome}
                          className="flex max-w-full items-center gap-2 text-left @2xl:w-full @2xl:rounded-padrao @2xl:border-0 @2xl:px-3 @2xl:py-2 @2xl:text-sm"
                        >
                          <Icone nome={ICONE_TIPO[tipoVisual(a.tipo)]} tamanho={16} className="shrink-0 opacity-70" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{a.nome.replace(/\.[^.]+$/, '')}</span>
                            <span className="hidden text-xs tabular-nums opacity-70 @2xl:block">{formatarTamanho(a.tamanho)} · {formatarDataHoraBr(a.modificado)}</span>
                          </span>
                        </Opcao>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={juntarClasses('relative flex min-w-0 flex-1 flex-col', comArquivos && 'h-[75dvh] bg-superficie-elevada @2xl:h-auto')}>
          {carregando && !lista ? (
            <div className="p-4">
              <EstadoCarregando variante="linhas" quantidade={4} />
            </div>
          ) : falha ? (
            <div className="p-4">
              {falha.tipo === 'indisponivel' ? (
                <EstadoErro mensagem="Servidor de arquivos indisponível" aoTentarNovamente={() => void carregar()} />
              ) : (
                <Mensagem tom="perigo">{falha.texto}</Mensagem>
              )}
            </div>
          ) : !lista?.existe ? (
            <EstadoVazio icone="folder" titulo="Pasta não encontrada no servidor" />
          ) : !atual ? (
            <EstadoVazio icone="folder" titulo="Pasta vazia" />
          ) : (
            <>
              <PilhaVisualizador atual={atual} url={urlDe(atual)} zoom={zoom} giro={giro} aoAlternarZoom={() => definirZoom((z) => !z)} />
              {/* PDF já tem estes botões no visualizador do navegador */}
              {!visualizadorBaixa(atual) && (
                <div className="absolute top-3 right-3 flex gap-1 rounded-padrao bg-superficie p-1">
                  {tipoVisual(atual.tipo) === 'imagem' && (
                    <Botao variante="fantasma" tamanho="sm" icone="rotate-cw" apenasIcone aria-label="Girar" title="Girar" onClick={() => definirGiro((g) => (g + 90) % 360)} />
                  )}
                  <BotaoLink href={urlDe(atual)} download={atual.nome} externo variante="fantasma" tamanho="sm" icone="download" apenasIcone aria-label="Baixar" />
                </div>
              )}
            </>
          )}
        </div>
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

export function Visualizador({
  arquivo,
  url,
  zoom,
  giro = 0,
  aoAlternarZoom,
  chave,
}: {
  arquivo: ArquivoAcervo;
  url: string;
  /** com ela, o vídeo aberto em outro lugar continua de onde parou */
  chave?: string;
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
      <Video key={arquivo.caminho} url={url} nome={arquivo.nome} chave={chave} />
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
    return <iframe key={url} src={`${url}#view=FitH&navpanes=0`} title={arquivo.nome} className="min-h-80 w-full flex-1 bg-papel" />;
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
