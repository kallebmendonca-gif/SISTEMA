import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Botao, BotaoPilula, CabecalhoPagina, Campo, EstadoCarregando, EstadoErro, EstadoVazio, Icone, Modal } from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { formatarTamanho } from '../../clientes/componentes/Acervo';
import { formatarDataHoraBr } from '../../clientes/servicos/codigosClientes';
import { formatarCpf } from '../../clientes/servicos/regrasClientes';
import { VisorArquivo } from '../componentes/VisorArquivo';
import { CATEGORIAS, circulos, itensDoLugar, noLugar, ordenar, regioesDe, resumir, type Categoria, type Item, type ItemArquivo, type Lugar, type Ordem } from '../servicos/regrasExplorador';
import { servicoGed } from '../servicos/servicoGedApi';
import type { PastaExplorador } from '../tipos';

const POR_VEZ = 150;
const tamanho = (n: number) => formatarTamanho(n).replace('.', ',');
const conta = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

/** as pastas dos clientes no servidor do escritório, por região; só leitura */
export default function TelaExplorador() {
  const { irPara, buscaAtual } = useNavegacao();
  const [pastas, definirPastas] = useState<PastaExplorador[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [lendo, definirLendo] = useState(true);
  const [busca, definirBusca] = useState('');
  const [categoria, definirCategoria] = useState<Categoria | ''>('');
  const [ordem, definirOrdem] = useState<{ por: Ordem; inverso: boolean } | null>(null);
  const [limite, definirLimite] = useState(POR_VEZ);
  const [aberto, definirAberto] = useState<ItemArquivo | null>(null);
  const [ampliado, definirAmpliado] = useState(false);
  const lado = useRef<HTMLElement>(null);
  // em tela estreita o arquivo abre abaixo da lista: leva até ele
  useEffect(() => {
    if (aberto && window.matchMedia('(max-width: 1100px)').matches) lado.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [aberto]);

  const ler = useCallback(async () => {
    definirLendo(true);
    definirErro(null);
    try {
      definirPastas((await servicoGed.explorador()).pastas);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Não foi possível ler as pastas');
    } finally {
      definirLendo(false);
    }
  }, []);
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
    definirAberto(null);
  }, [lugar.regiao, lugar.cliente, lugar.subpasta]);
  useEffect(() => definirLimite(POR_VEZ), [lugar, busca, categoria, ordem]);

  const regioes = useMemo(() => regioesDe(pastas ?? []), [pastas]);
  const dentro = useMemo(() => noLugar(pastas ?? [], lugar), [pastas, lugar]);
  const total = useMemo(() => resumir(dentro.arquivos), [dentro]);
  const partes = useMemo(() => circulos(dentro.arquivos), [dentro]);
  const raiz = !lugar.regiao && !lugar.cliente;
  const recentes = raiz && !busca.trim() && !categoria;
  const ordemAtual = ordem ?? (recentes ? { por: 'modificado' as const, inverso: true } : categoria ? { por: 'tamanho' as const, inverso: true } : { por: 'nome' as const, inverso: false });
  const itens = useMemo(
    () => ordenar(itensDoLugar(pastas ?? [], lugar, busca, categoria), ordemAtual.por, ordemAtual.inverso),
    [pastas, lugar, busca, categoria, ordemAtual.por, ordemAtual.inverso],
  );

  const regiao = regioes.find((r) => r.id === lugar.regiao);
  const cliente = lugar.cliente ? pastas?.find((p) => p.cliente_id === lugar.cliente) : undefined;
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
        <div className="ged-explorador">
          <div className="gaveteiro" role="group" aria-label="Regiões">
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
          </div>

          <section className="conteudo" aria-label="Conteúdo da pasta">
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
                        <button type="button" aria-pressed={arquivo ? aberto?.id === i.id : undefined} onClick={() => abrir(i)}>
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
                  <div>
                    <h2>{aberto.nome}</h2>
                    <p>{aberto.pasta.nome}</p>
                  </div>
                  <BotaoPilula tom="vidro" icone="x" aria-label="Fechar arquivo" onClick={() => definirAberto(null)} />
                </header>
                <div className="previa">{!ampliado && <VisorArquivo clienteId={aberto.pasta.cliente_id} caminho={aberto.caminho} />}</div>
                <footer>
                  <BotaoPilula tom="papel" icone="expand" onClick={() => definirAmpliado(true)}>
                    Ampliar
                  </BotaoPilula>
                  {lugar.cliente !== aberto.pasta.cliente_id && (
                    <BotaoPilula tom="vidro" icone="folder" onClick={() => ir({ cliente: aberto.pasta.cliente_id })}>
                      Abrir pasta
                    </BotaoPilula>
                  )}
                  <BotaoPilula tom="vidro" icone="user" onClick={() => irPara(`/clientes/${aberto.pasta.cliente_id}`)}>
                    Ficha
                  </BotaoPilula>
                </footer>
              </>
            ) : (
              <>
                <header>
                  <div>
                    <p>{cliente ? formatarCpf(cliente.cpf) : conta(dentro.pastas.length, 'pasta', 'pastas')}</p>
                    <p className="total">{tamanho(total.tamanho)}</p>
                    <p>{conta(total.arquivos, 'arquivo', 'arquivos')}</p>
                  </div>
                  {cliente && <BotaoPilula tom="vidro" icone="user" onClick={() => irPara(`/clientes/${cliente.cliente_id}`)}>Ficha</BotaoPilula>}
                </header>
                {partes.length > 0 && <Bolhas partes={partes} ativa={categoria} />}
                <div className="legenda" role="group" aria-label="Tipo de arquivo">
                  {partes.map((p) => (
                    <button key={p.categoria} type="button" data-tipo={p.categoria} aria-pressed={p.categoria === categoria} onClick={() => definirCategoria((c) => (c === p.categoria ? '' : p.categoria))}>
                      <i aria-hidden="true" />
                      <strong>{CATEGORIAS[p.categoria].rotulo}</strong>
                      <span>{p.arquivos.toLocaleString('pt-BR')}</span>
                      <b>{tamanho(p.tamanho)}</b>
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
      <Modal aberto={ampliado && aberto !== null} aoFechar={() => definirAmpliado(false)} tamanho="xl" titulo={aberto?.nome ?? ''} descricao={aberto?.pasta.nome}>
        {aberto && (
          <div className="ged-ampliado">
            <VisorArquivo clienteId={aberto.pasta.cliente_id} caminho={aberto.caminho} />
          </div>
        )}
      </Modal>
    </>
  );
}

function Bolhas({ partes, ativa }: { partes: ReturnType<typeof circulos>; ativa: Categoria | '' }) {
  const x0 = Math.min(...partes.map((p) => p.x - p.r)) - 1;
  const y0 = Math.min(...partes.map((p) => p.y - p.r)) - 1;
  const x1 = Math.max(...partes.map((p) => p.x + p.r)) + 1;
  const y1 = Math.max(...partes.map((p) => p.y + p.r)) + 1;
  return (
    <svg className="bolhas" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} aria-hidden="true">
      {partes.map((p) => (
        <g key={p.categoria} data-tipo={p.categoria} data-apagada={(ativa && ativa !== p.categoria) || undefined}>
          <circle cx={p.x} cy={p.y} r={p.r} />
          {p.r >= 20 && (
            <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(11, p.r / 2.9)}>
              {tamanho(p.tamanho)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
