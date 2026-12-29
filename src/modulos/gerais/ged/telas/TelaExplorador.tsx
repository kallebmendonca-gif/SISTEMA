import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Botao, BotaoPilula, CabecalhoPagina, Campo, EstadoCarregando, EstadoErro, EstadoVazio, Icone, Modal, useAviso, useSubida } from '../../../../design-system';
import { useEscopoPermissao, useUsuarioAtual } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarTamanho } from '../../clientes/componentes/Acervo';
import { ModalEnviarDocumentos } from '../../clientes/componentes/ModalEnviarDocumentos';
import { lerListaAcervo } from '../../clientes/servicos/acervoRemoto';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { servicoClientes } from '../../clientes/servicos/provedorClientes';
import { formatarCpf } from '../../clientes/servicos/regrasClientes';
import { VisorArquivo } from '../componentes/VisorArquivo';
import { CATEGORIAS, comArquivos, itensDoLugar, noLugar, ordenar, partesDe, raiosPorParte, regioesDe, resumir, subpastasDe, type Categoria, type Item, type ItemArquivo, type Lugar, type Ordem, type Parte } from '../servicos/regrasExplorador';
import { tipoArquivo } from '../servicos/regrasGed';
import { servicoGed } from '../servicos/servicoGedApi';
import type { PastaExplorador } from '../tipos';

const POR_VEZ = 150;
const tamanho = (n: number) => formatarTamanho(n).replace('.', ',');
const conta = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** a última leitura, só na memória e só de quem leu: a tela abre com ela enquanto lê de novo */
let ultima: { de: string; pastas: PastaExplorador[] } | null = null;

/** as pastas dos clientes no servidor do escritório, por região: abre, baixa e envia; não apaga, não move e não renomeia */
export default function TelaExplorador() {
  const { irPara, buscaAtual } = useNavegacao();
  const { notificar } = useAviso();
  const usuario = useUsuarioAtual();
  const de = usuario?.pessoaId ?? '';
  const escopoEditar = useEscopoPermissao('clientes:cliente:editar');
  const [pastas, definirPastas] = useState<PastaExplorador[] | null>(() => (ultima && ultima.de === de ? ultima.pastas : null));
  const [erro, definirErro] = useState<string | null>(null);
  const [lendo, definirLendo] = useState(true);
  const [busca, definirBusca] = useState('');
  const [categoria, definirCategoria] = useState<Categoria | ''>('');
  const [ordem, definirOrdem] = useState<{ por: Ordem; inverso: boolean } | null>(null);
  const [limite, definirLimite] = useState(POR_VEZ);
  const [ampliado, definirAmpliado] = useState(false);
  // null: fechado; a lista traz o que foi solto na pasta
  const [envio, definirEnvio] = useState<File[] | null>(null);
  const [soltando, definirSoltando] = useState(false);
  const tela = useSubida<HTMLDivElement>('.conteudo');
  const lado = useRef<HTMLElement>(null);
  const linha = useRef<HTMLButtonElement>(null);

  const ler = useCallback(async () => {
    definirLendo(true);
    definirErro(null);
    try {
      const { pastas: lidas } = await servicoGed.explorador();
      ultima = { de, pastas: lidas };
      definirPastas(lidas);
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : 'Não foi possível ler as pastas';
      definirErro(mensagem);
      if (ultima?.de === de) notificar({ tom: 'perigo', titulo: 'Pastas não atualizadas', descricao: mensagem });
    } finally {
      definirLendo(false);
    }
  }, [de, notificar]);
  useEffect(() => void ler(), [ler]);

  // o lugar aberto fica no endereço: o Voltar do navegador sobe uma pasta
  const lugar = useMemo<Lugar>(() => {
    const q = new URLSearchParams(buscaAtual);
    const cliente = q.get('cliente') ?? '';
    return { cliente, regiao: pastas?.find((p) => p.cliente_id === cliente)?.regiao_id ?? q.get('regiao') ?? '', subpasta: cliente ? (q.get('subpasta') ?? '') : '' };
  }, [buscaAtual, pastas]);
  const ir = (l: Partial<Lugar>) => {
    const q = new URLSearchParams(Object.entries(l).filter(([, v]) => v) as string[][]).toString();
    irPara(`/ged/explorador${q ? `?${q}` : ''}`);
  };
  useEffect(() => {
    definirBusca('');
    definirCategoria('');
    definirOrdem(null);
    definirEnvio(null);
    definirSoltando(false);
  }, [lugar.regiao, lugar.cliente, lugar.subpasta]);
  useEffect(() => definirLimite(POR_VEZ), [lugar.regiao, lugar.cliente, lugar.subpasta, busca, categoria, ordem]);

  const regioes = useMemo(() => regioesDe(pastas ?? []), [pastas]);
  const dentro = useMemo(() => noLugar(pastas ?? [], lugar), [pastas, lugar]);
  // o arquivo aberto também fica no endereço: a volta da ficha encontra a tela como estava
  const pedido = new URLSearchParams(buscaAtual).get('arquivo') ?? '';
  const aberto = useMemo(() => (pedido ? (dentro.arquivos.find((a) => a.id === pedido) ?? null) : null), [dentro, pedido]);
  const definirAberto = (i: ItemArquivo | null) => {
    const q = new URLSearchParams(buscaAtual);
    if (i) q.set('arquivo', i.id);
    else q.delete('arquivo');
    irPara(`/ged/explorador${q.size ? `?${q}` : ''}`, { substituir: true });
  };
  const abertoId = aberto?.id;
  useEffect(() => {
    if (!abertoId) return;
    linha.current?.scrollIntoView({ block: 'nearest' });
    // o arquivo ocupa a altura da tela: leva até ele
    lado.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [abertoId]);
  const total = useMemo(() => resumir(dentro.arquivos), [dentro]);
  const partes = useMemo(() => partesDe(dentro.arquivos), [dentro]);
  const parteAtiva = partes.find((p) => p.categoria === categoria);
  const raiz = !lugar.regiao && !lugar.cliente;
  const recentes = raiz && !busca.trim() && !categoria;
  const ordemAtual = ordem ?? (recentes ? { por: 'modificado' as const, inverso: true } : categoria ? { por: 'tamanho' as const, inverso: true } : { por: 'nome' as const, inverso: false });
  const itens = useMemo(
    () => ordenar(itensDoLugar(pastas ?? [], lugar, busca, categoria), ordemAtual.por, ordemAtual.inverso),
    [pastas, lugar, busca, categoria, ordemAtual.por, ordemAtual.inverso],
  );

  const regiao = regioes.find((r) => r.id === lugar.regiao);
  const cliente = lugar.cliente ? pastas?.find((p) => p.cliente_id === lugar.cliente) : undefined;
  // quem decide é o servidor; aqui só não se oferece o que ele recusaria
  const podeEnviar = Boolean(cliente && !cliente.repetida && escopoEditar && (escopoEditar !== 'minhas-unidades' || usuario?.unidades.includes(cliente.regiao_id)));
  /** depois do envio, relê só a pasta que recebeu */
  const relerPasta = async (clienteId: string) => {
    try {
      const { arquivos } = await lerListaAcervo(await servicoClientes.obterAcessoAcervo({ tipo: 'cliente', id: clienteId }));
      const lidos = arquivos.map((a): [string, number, string] => [a.caminho, a.tamanho, a.modificado]);
      if (ultima?.de === de) ultima = { de, pastas: comArquivos(ultima.pastas, clienteId, lidos) };
      definirPastas((p) => p && comArquivos(p, clienteId, lidos));
    } catch {
      void ler();
    }
  };
  const comArquivo = (e: DragEvent) => podeEnviar && e.dataTransfer.types.includes('Files');
  const trechos = lugar.subpasta ? lugar.subpasta.split('/') : [];
  const caminho = [
    { nome: 'Todas as pastas', l: {} },
    ...(regiao ? [{ nome: regiao.nome, l: { regiao: regiao.id } }] : []),
    ...(cliente ? [{ nome: cliente.nome, l: { cliente: cliente.cliente_id } }] : []),
    ...trechos.map((nome, i) => ({ nome, l: { cliente: lugar.cliente, subpasta: trechos.slice(0, i + 1).join('/') } })),
  ];

  const abrir = (i: Item) => {
    if (i.especie === 'arquivo') definirAberto(i);
    else ir(i.especie === 'cliente' ? { cliente: i.id } : { cliente: lugar.cliente, subpasta: i.id });
  };
  const coluna = (por: Ordem, rotulo: string) => (
    <button
      type="button"
      className={por}
      aria-label={`Ordenar por ${rotulo.toLowerCase()}`}
      aria-pressed={ordemAtual.por === por}
      onClick={() => definirOrdem({ por, inverso: ordemAtual.por === por ? !ordemAtual.inverso : por !== 'nome' })}
    >
      {rotulo}
      {ordemAtual.por === por && <Icone nome={ordemAtual.inverso ? 'arrow-down' : 'arrow-up'} tamanho={14} />}
    </button>
  );

  return (
    <>
      <CabecalhoPagina
        titulo="Explorador"
        trilha={['Início', 'GED', 'Explorador']}
        seletores={<Botao variante="secundaria" apenasIcone icone="refresh" aria-label="Ler as pastas de novo" title="Ler as pastas de novo" carregando={lendo} onClick={() => void ler()} />}
      />
      {erro && !pastas ? (
        <EstadoErro mensagem={erro} aoTentarNovamente={() => void ler()} />
      ) : !pastas ? (
        <EstadoCarregando variante="cartoes" quantidade={6} />
      ) : !pastas.length ? (
        <EstadoVazio icone="folder" titulo="Nenhuma pasta nas suas regiões" />
      ) : (
        <div
          ref={tela}
          className="ged-explorador"
          // fora da pasta de um cliente não há onde guardar: sem isto o navegador abriria o arquivo no lugar da tela
          onDragOver={(e) => {
            if (e.defaultPrevented || !e.dataTransfer.types.includes('Files')) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'none';
          }}
          onDrop={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
        >
          <Gaveteiro ativa={lugar.regiao}>
            {regioes.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === lugar.regiao} onClick={() => ir(r.id === lugar.regiao && !lugar.cliente ? {} : { regiao: r.id })}>
                <i aria-hidden="true" />
                <i aria-hidden="true" />
                <span className="cartolina">
                  <strong>{r.nome}</strong>
                  <span>{conta(r.pastas, 'pasta', 'pastas')}</span>
                  <b>{tamanho(r.tamanho)}</b>
                </span>
              </button>
            ))}
          </Gaveteiro>

          <section
            className="conteudo"
            aria-label="Conteúdo da pasta"
            data-soltando={soltando || undefined}
            onDragOver={(e) => {
              if (!comArquivo(e)) return;
              e.preventDefault();
              definirSoltando(true);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && definirSoltando(false)}
            onDrop={(e) => {
              if (!comArquivo(e)) return;
              e.preventDefault();
              definirSoltando(false);
              // pasta solta vem sem tipo e sem conteúdo que se possa enviar
              const arquivos = [...e.dataTransfer.items].filter((i) => i.kind === 'file' && !i.webkitGetAsEntry()?.isDirectory).flatMap((i) => i.getAsFile() ?? []);
              if (arquivos.length) definirEnvio(arquivos);
              else notificar({ tom: 'alerta', titulo: 'Solte os arquivos, não a pasta' });
            }}
          >
            <header>
              <nav aria-label="Caminho">
                {caminho.map((c, i) => (
                  <span key={i}>
                    {i > 0 && <Icone nome="chevron-right" tamanho={14} />}
                    {i < caminho.length - 1 ? (
                      <button type="button" onClick={() => ir(c.l)}>
                        {c.nome}
                      </button>
                    ) : (
                      <strong aria-current="page">{c.nome}</strong>
                    )}
                  </span>
                ))}
              </nav>
              <Campo tipo="busca" caixa="livre" aria-label="Buscar" placeholder={cliente ? 'Nome do arquivo' : 'Cliente, CPF ou arquivo'} valor={busca} aoMudar={definirBusca} />
              {cliente && (
                <div className="acoes">
                  <Botao variante="secundaria" icone="user" onClick={() => irPara(`/clientes/${cliente.cliente_id}`, { origem: 'Explorador' })}>
                    Ficha
                  </Botao>
                  {podeEnviar && (
                    <Botao icone="upload" onClick={() => definirEnvio([])}>
                      Enviar
                    </Botao>
                  )}
                </div>
              )}
            </header>
            {cliente?.repetida ? (
              <EstadoVazio icone="alert" titulo="Mais de uma pasta com o mesmo CPF" />
            ) : !itens.length ? (
              <EstadoVazio icone="search" titulo={busca || categoria ? 'Nada encontrado aqui' : 'Pasta vazia'} />
            ) : (
              <>
                <div className="colunas">
                  {coluna('nome', recentes ? 'Modificados por último' : 'Nome')}
                  {coluna('modificado', 'Modificado')}
                  {coluna('tamanho', 'Tamanho')}
                </div>
                <ul>
                  {itens.slice(0, limite).map((i) => {
                    const arquivo = i.especie === 'arquivo';
                    const apoio = arquivo
                      ? lugar.cliente ? (busca || categoria) && i.caminho !== i.nome ? i.caminho.slice(0, -i.nome.length - 1) : '' : i.pasta.nome
                      : i.especie === 'cliente' && i.pasta.repetida ? 'Mais de uma pasta com o mesmo CPF' : conta(i.arquivos, 'arquivo', 'arquivos');
                    return (
                      <li key={`${i.especie}|${i.id}`}>
                        <button ref={arquivo && abertoId === i.id ? linha : undefined} type="button" aria-pressed={arquivo ? aberto?.id === i.id : undefined} onClick={() => abrir(i)}>
                          <span className="icone" data-tipo={arquivo ? i.categoria : 'pasta'}>
                            <Icone nome={arquivo ? CATEGORIAS[i.categoria].icone : 'folder'} tamanho={18} />
                          </span>
                          <span className="nome">
                            <strong>{i.nome}</strong>
                            {apoio && <small>{apoio}</small>}
                          </span>
                          <time dateTime={i.modificado}>{i.modificado ? formatarDataHoraBr(i.modificado) : '—'}</time>
                          <span className="peso">{tamanho(i.tamanho)}</span>
                        </button>
                      </li>
                    );
                  })}
                  {itens.length > limite && (
                    <li className="mais">
                      <Botao variante="secundaria" onClick={() => definirLimite((n) => n + POR_VEZ)}>
                        Mostrar mais {Math.min(POR_VEZ, itens.length - limite)} de {(itens.length - limite).toLocaleString('pt-BR')}
                      </Botao>
                    </li>
                  )}
                </ul>
              </>
            )}
          </section>

          <aside ref={lado} aria-label={aberto ? aberto.nome : 'Espaço por tipo'}>
            {aberto ? (
              <>
                <header>
                  <h2>{aberto.nome}</h2>
                  <div>
                    {/* o vídeo já tem a tela cheia */}
                    {!tipoArquivo(aberto.caminho).startsWith('video/') && (
                      <BotaoPilula tom="vidro" icone="expand" aria-label="Ampliar" title="Ampliar" onClick={() => definirAmpliado(true)} />
                    )}
                    <BotaoPilula tom="vidro" icone="x" aria-label="Fechar arquivo" title="Fechar" onClick={() => definirAberto(null)} />
                  </div>
                </header>
                <div className="previa">{!ampliado && <VisorArquivo clienteId={aberto.pasta.cliente_id} caminho={aberto.caminho} />}</div>
                {lugar.cliente !== aberto.pasta.cliente_id && (
                  <footer>
                    <BotaoPilula tom="vidro" icone="folder" onClick={() => ir({ cliente: aberto.pasta.cliente_id })}>
                      Abrir pasta
                    </BotaoPilula>
                  </footer>
                )}
              </>
            ) : (
              <>
                <header>
                  <p>{cliente ? formatarCpf(cliente.cpf) : conta(dentro.pastas.length, 'pasta', 'pastas')}</p>
                </header>
                <ArcoPontos partes={partes} ativa={categoria}>
                  <strong>{tamanho(parteAtiva?.tamanho ?? total.tamanho)}</strong>
                  <span>{conta(parteAtiva?.arquivos ?? total.arquivos, 'arquivo', 'arquivos')}</span>
                </ArcoPontos>
                <div className="legenda" role="group" aria-label="Tipo de arquivo">
                  {partes.map((p) => (
                    <button key={p.categoria} type="button" data-tipo={p.categoria} aria-pressed={p.categoria === categoria} onClick={() => definirCategoria((c) => (c === p.categoria ? '' : p.categoria))}>
                      <i aria-hidden="true">
                        <Icone nome={CATEGORIAS[p.categoria].icone} tamanho={16} />
                      </i>
                      <span>
                        <strong>{CATEGORIAS[p.categoria].rotulo}</strong>
                        <small>{conta(p.arquivos, 'arquivo', 'arquivos')}</small>
                      </span>
                      <b>{tamanho(p.tamanho)}</b>
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
      {envio && cliente && (
        <ModalEnviarDocumentos
          clienteId={cliente.cliente_id}
          subpastas={subpastasDe(cliente)}
          subpastaInicial={lugar.subpasta}
          arquivosIniciais={envio}
          aoFechar={() => definirEnvio(null)}
          aoEnviar={() => {
            definirEnvio(null);
            void relerPasta(cliente.cliente_id);
          }}
        />
      )}
      <Modal aberto={ampliado && aberto !== null} aoFechar={() => definirAmpliado(false)} tamanho="xl" titulo={aberto?.nome ?? ''}>
        {aberto && (
          <div className="ged-ampliado">
            <VisorArquivo clienteId={aberto.pasta.cliente_id} caminho={aberto.caminho} />
          </div>
        )}
      </Modal>
    </>
  );
}

/** as regiões em uma linha: quando não cabem, a barra embaixo ou a roda do mouse as fazem deslizar */
function Gaveteiro({ ativa, children }: { ativa: string; children: ReactNode }) {
  const trilho = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    let destino: number | null = null;
    const aoRolar = (e: WheelEvent) => {
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const fim = el.scrollWidth - el.clientWidth;
      const de = destino ?? el.scrollLeft;
      // no fim da linha a roda volta a ser da página
      if (fim < 2 || (e.deltaY > 0 ? de >= fim - 1 : de <= 1)) return;
      e.preventDefault();
      destino = Math.min(fim, Math.max(0, de + e.deltaY * (e.deltaMode === 1 ? 32 : 1) * 1.6));
      el.scrollTo({ left: destino, behavior: 'smooth' });
    };
    const parou = () => (destino = null);
    el.addEventListener('wheel', aoRolar, { passive: false });
    el.addEventListener('scrollend', parou);
    el.addEventListener('pointerdown', parou);
    return () => {
      el.removeEventListener('wheel', aoRolar);
      el.removeEventListener('scrollend', parou);
      el.removeEventListener('pointerdown', parou);
    };
  }, []);
  // a escolhida fica à vista rolando só a linha: scrollIntoView moveria a página junto
  useEffect(() => {
    const el = trilho.current;
    const pasta = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !pasta) return;
    const [a, p] = [el.getBoundingClientRect(), pasta.getBoundingClientRect()];
    if (p.left < a.left) el.scrollBy({ left: p.left - a.left - 16, behavior: 'smooth' });
    else if (p.right > a.right) el.scrollBy({ left: p.right - a.right + 16, behavior: 'smooth' });
  }, [ativa]);
  return (
    <div ref={trilho} className="gaveteiro" role="group" aria-label="Regiões">
      {children}
    </div>
  );
}

const RAIOS = 41;
/** o espaço em um arco de pontos: cada raio leva a cor do tipo que ocupa aquela fatia */
function ArcoPontos({ partes, ativa, children }: { partes: Parte[]; ativa: Categoria | ''; children: ReactNode }) {
  const donos = raiosPorParte(partes, RAIOS).flatMap((n, i) => Array<Categoria>(n).fill(partes[i].categoria));
  return (
    <div className="arco">
      <svg viewBox="0 0 208 108" aria-hidden="true">
        {Array.from({ length: RAIOS }, (_, k) => {
          const a = Math.PI * (1 + k / (RAIOS - 1));
          const dono = donos[k];
          return (
            <g key={k} data-tipo={dono} data-apagada={(ativa && ativa !== dono) || undefined}>
              {Array.from({ length: k % 5 ? 4 : 6 }, (_, n) => (
                <circle key={n} cx={104 + Math.cos(a) * (100 - n * 6.2)} cy={104 + Math.sin(a) * (100 - n * 6.2)} r={2.5 - n * 0.14} />
              ))}
            </g>
          );
        })}
      </svg>
      <p>{children}</p>
    </div>
  );
}
