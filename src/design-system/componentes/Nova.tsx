import { useEffect, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { juntarClasses } from '../utilitarios/classes';
import { iniciais } from '../utilitarios/iniciais';
import { formatarMoedaBrl } from '../utilitarios/mascaras';
import { Icone } from './Icone';

/* As peças da identidade nova (design-system/nova/nova.css). */

export interface PropriedadesPainel {
  titulo?: ReactNode;
  /** quantos, ao lado do título */
  quantos?: number;
  acoes?: ReactNode;
  /** o painel de destaque, na cor do escritório */
  heroi?: boolean;
  aoClicar?: () => void;
  className?: string;
  children?: ReactNode;
}

export function Painel({ titulo, quantos, acoes, heroi, aoClicar, className, children }: PropriedadesPainel) {
  const classe = juntarClasses('nova-painel', heroi && 'heroi', className);
  const conteudo = (
    <>
      {(titulo || acoes) && (
        <header>
          <h2>
            {titulo}
            {quantos !== undefined && <small> ({quantos.toLocaleString('pt-BR')})</small>}
          </h2>
          {acoes}
        </header>
      )}
      {children}
    </>
  );
  return aoClicar ? (
    <button type="button" className={classe} onClick={aoClicar}>
      {conteudo}
    </button>
  ) : (
    <section className={classe}>{conteudo}</section>
  );
}

/** o valor grande, com a moeda e os centavos apagados; sem valor conhecido, um traço, nunca zero */
export function Dinheiro({ valor, tamanho = 'md' }: { valor: number | null; tamanho?: 'md' | 'lg' | 'xl' }) {
  if (valor === null) return <span className={`nova-dinheiro t-${tamanho}`}>—</span>;
  const [inteiro, centavos] = Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(',');
  return (
    <span className={`nova-dinheiro t-${tamanho}`}>
      <small>R$</small>
      {valor < 0 && '−'}
      {inteiro}
      <small>,{centavos}</small>
    </span>
  );
}

/** o número grande que não é dinheiro; sem valor conhecido, um traço, nunca zero */
export function Numero({ valor, tamanho = 'md' }: { valor: number | null; tamanho?: 'md' | 'lg' | 'xl' }) {
  return <span className={`nova-dinheiro t-${tamanho}`}>{valor === null ? '—' : valor.toLocaleString('pt-BR')}</span>;
}

export function Progresso({ parte, rotulo }: { parte: number; rotulo: string }) {
  const cem = Math.round(Math.min(1, Math.max(0, parte)) * 100);
  return (
    <div className="nova-barra" role="progressbar" aria-label={rotulo} aria-valuenow={cem} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${cem}%` }} />
    </div>
  );
}

export function BotaoPilula({
  tom = 'clara',
  icone,
  children,
  ...resto
}: { tom?: 'clara' | 'escura' | 'vidro' | 'papel'; icone?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...resto} className={juntarClasses('nova-pilula', tom, resto.className)}>
      {icone && <Icone nome={icone} tamanho={16} />}
      {children}
    </button>
  );
}

export function Seta({ rotulo, aoClicar }: { rotulo: string; aoClicar: () => void }) {
  return (
    <button type="button" className="nova-seta" aria-label={rotulo} title={rotulo} onClick={aoClicar}>
      <Icone nome="arrow-right" tamanho={15} className="-rotate-45" />
    </button>
  );
}

export function Chaves<T extends string>({ rotulo, opcoes, valor, aoMudar }: { rotulo: string; opcoes: Array<{ id: T; rotulo: string }>; valor: T; aoMudar: (id: T) => void }) {
  return (
    <div className="nova-chaves" role="group" aria-label={rotulo}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === valor} onClick={() => aoMudar(o.id)}>
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

export interface PropriedadesLinhaItem {
  icone?: string;
  /** no lugar da bola (ex.: DiaMarcado) */
  marca?: ReactNode;
  titulo: string;
  apoio?: string;
  valor?: ReactNode;
  valorApoio?: ReactNode;
  tom?: 'cheia' | 'alerta';
  aoClicar?: () => void;
}

/** a linha das listas: a bola com o ícone (ou as iniciais), quem é e quanto */
export function LinhaItem({ icone, marca, titulo, apoio, valor, valorApoio, tom, aoClicar }: PropriedadesLinhaItem) {
  const conteudo = (
    <>
      {marca ?? (
        <span className={juntarClasses('nova-bola', tom)} aria-hidden="true">
          {icone ? <Icone nome={icone} tamanho={16} /> : iniciais(titulo)}
        </span>
      )}
      <span className="meio">
        <strong>{titulo}</strong>
        {apoio && <small>{apoio}</small>}
      </span>
      {(valor || valorApoio) && (
        <span className="fim">
          {valor && <strong>{valor}</strong>}
          {valorApoio && <small>{valorApoio}</small>}
        </span>
      )}
    </>
  );
  return aoClicar ? (
    <button type="button" className="nova-linha" onClick={aoClicar}>
      {conteudo}
    </button>
  ) : (
    <div className="nova-linha">{conteudo}</div>
  );
}

export interface ParteMedidor {
  rotulo: string;
  valor: number;
  cor: string;
}

/** o meio círculo repartido, com o total no meio e a legenda embaixo */
export function Medidor({ partes, rotulo }: { partes: ParteMedidor[]; rotulo: string }) {
  const total = partes.reduce((s, p) => s + p.valor, 0);
  const vivas = partes.filter((p) => p.valor > 0);
  const raio = 88;
  const folga = 7;
  const util = 180 - folga * Math.max(0, vivas.length - 1);
  const ponto = (graus: number) => {
    const r = ((180 + graus) * Math.PI) / 180;
    return `${(100 + raio * Math.cos(r)).toFixed(2)} ${(98 + raio * Math.sin(r)).toFixed(2)}`;
  };
  let onde = 0;
  return (
    <>
      <div className="relative mx-auto mt-3 w-full max-w-64">
        <svg viewBox="0 0 200 104" aria-hidden="true" className="block w-full">
          {!vivas.length && <path d={`M${ponto(0)}A${raio} ${raio} 0 0 1 ${ponto(180)}`} fill="none" stroke="var(--nova-leve)" strokeWidth="7" strokeLinecap="round" />}
          {vivas.map((p) => {
            const de = onde;
            const ate = de + Math.max(1, (p.valor / total) * util);
            onde = ate + folga;
            return <path key={p.rotulo} d={`M${ponto(de)}A${raio} ${raio} 0 0 1 ${ponto(Math.min(ate, 180))}`} fill="none" stroke={p.cor} strokeWidth="7" strokeLinecap="round" />;
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <Dinheiro valor={total} tamanho="md" />
          <p className="mt-1 text-xs text-texto-suave">{rotulo}</p>
        </div>
      </div>
      <ul className="nova-legenda mt-5">
        {partes.map((p) => (
          <li key={p.rotulo}>
            <i style={{ background: p.cor }} />
            <span>{p.rotulo}</span>
            <span>{formatarMoedaBrl(p.valor)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

const curto = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR'));
const EIXO = { stroke: 'var(--cor-texto-suave)', fontSize: 12, tickLine: false, axisLine: false } as const;

interface PropriedadesDica {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{ value?: unknown; name?: unknown }>;
}
function DicaGrafico({ active, payload, label }: PropriedadesDica) {
  if (!active || !payload?.length) return null;
  return (
    <div className="nova-dica">
      {payload.map((p) => (
        <p key={String(p.name)}>
          <span>{String(p.name)}</span>
          <b>{formatarMoedaBrl(Number(p.value))}</b>
        </p>
      ))}
      <span>{label}</span>
    </div>
  );
}

/** o que aconteceu, cheio, e o que se espera, tracejado */
export function GraficoRitmo({ dados, rotulos, className }: { dados: Array<{ rotulo: string; feito: number; previsto: number }>; rotulos: { feito: string; previsto: string }; className?: string }) {
  return (
    <div className={className ?? 'mt-4 min-h-52 flex-1'}>
      <ResponsiveContainer width="100%" height="100%" minHeight={208}>
        <AreaChart data={dados} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="nova-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--nova-forte)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--nova-forte)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--cor-borda)" vertical={false} />
          <XAxis dataKey="rotulo" {...EIXO} minTickGap={36} />
          <YAxis {...EIXO} width={62} tickFormatter={curto} tickCount={4} />
          <Tooltip content={<DicaGrafico />} cursor={{ stroke: 'var(--nova-meio)', strokeDasharray: '4 4' }} />
          <Area type="monotone" dataKey="previsto" name={rotulos.previsto} stroke="var(--nova-meio)" strokeWidth={1.5} strokeDasharray="5 5" fill="none" />
          <Area type="monotone" dataKey="feito" name={rotulos.feito} stroke="var(--nova-forte)" strokeWidth={2} fill="url(#nova-area)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** colunas largas e claras, com a que importa na cor cheia */
export function GraficoColunas({ dados, nome, destaque, className }: { dados: Array<{ rotulo: string; valor: number }>; nome: string; destaque?: number; className?: string }) {
  return (
    <div className={className ?? 'mt-4 min-h-52 flex-1'}>
      <ResponsiveContainer width="100%" height="100%" minHeight={208}>
        <BarChart data={dados} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="16%">
          <defs>
            <linearGradient id="nova-coluna" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--nova-forte)" />
              <stop offset="100%" stopColor="var(--nova-forte)" stopOpacity={0.45} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--cor-borda)" vertical={false} />
          <XAxis dataKey="rotulo" {...EIXO} interval="equidistantPreserveStart" minTickGap={6} />
          <YAxis {...EIXO} width={62} tickFormatter={curto} tickCount={4} />
          <Tooltip content={<DicaGrafico />} cursor={{ fill: 'var(--nova-toque)', radius: 12 }} />
          <Bar dataKey="valor" name={nome} radius={[10, 10, 10, 10]} maxBarSize={72} activeBar={{ fill: 'url(#nova-coluna)' }}>
            {dados.map((d, i) => (
              <Cell key={d.rotulo} fill={i === destaque ? 'url(#nova-coluna)' : 'var(--nova-leve)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** a conta como cartão de banco: na cor do escritório quando tem saldo */
export function CartaoConta({ nome, saldo, falta, icone = 'landmark' }: { nome: string; saldo: number; falta?: boolean; icone?: string }) {
  return (
    <div className={juntarClasses('nova-conta', falta ? 'falta' : saldo !== 0 && 'com-saldo')}>
      <div>
        {nome}
        <Icone nome={icone} tamanho={17} className="opacity-60" />
      </div>
      <Dinheiro valor={saldo} tamanho="md" />
    </div>
  );
}

export interface NumeroRecorte {
  id: string;
  rotulo: string;
  /** nulo enquanto não se sabe: traço, nunca zero */
  valor: number | null;
}

/** os números da tela, soltos no fundo: cada um mostra a lista só com os registros dele */
export function NumerosRecorte({ itens, ativo, rotulo, aoEscolher }: { itens: NumeroRecorte[]; ativo: string; rotulo: string; aoEscolher: (id: string) => void }) {
  return (
    <ul className="nova-numeros" aria-label={rotulo}>
      {itens.map((n) => (
        <li key={n.id}>
          <button type="button" aria-pressed={n.id === ativo} onClick={() => aoEscolher(n.id)}>
            <Numero valor={n.valor} tamanho="lg" />
            <span>{n.rotulo}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export interface PropriedadesCartaoPessoa {
  nome: string;
  apoio?: ReactNode;
  /** endereços da foto, na ordem de tentativa; sem foto, as iniciais */
  foto?: string[];
  /** sobre a foto: há quanto tempo espera */
  tempo?: ReactNode;
  selos?: ReactNode;
  dados: Array<{ rotulo: string; valor: ReactNode }>;
  aoAbrir: () => void;
}

/** alguém que espera uma decisão: o rosto, quem é e o que se sabe dele; o cartão inteiro abre */
export function CartaoPessoa({ nome, apoio, foto = [], tempo, selos, dados, aoAbrir }: PropriedadesCartaoPessoa) {
  const [tentativa, definirTentativa] = useState(0);
  const chave = foto.join('|');
  useEffect(() => definirTentativa(0), [chave]);
  const endereco = foto[tentativa];
  return (
    <article className="nova-pessoa">
      <div className="rosto">
        <span aria-hidden="true">{iniciais(nome)}</span>
        {endereco && <img key={endereco} src={endereco} alt="" loading="lazy" onError={() => definirTentativa((t) => t + 1)} />}
        <i aria-hidden="true">
          <Icone nome="arrow-up-right" tamanho={16} />
        </i>
        {tempo && <em>{tempo}</em>}
      </div>
      <div className="quem">
        <h3>
          <button type="button" onClick={aoAbrir}>
            {nome}
          </button>
        </h3>
        {apoio && <p>{apoio}</p>}
        {selos && <div className="mt-2 flex flex-wrap gap-1 empty:hidden">{selos}</div>}
      </div>
      <dl>
        {dados.map((d) => (
          <div key={d.rotulo}>
            <dt>{d.rotulo}</dt>
            <dd>{d.valor || '—'}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** a folhinha do calendário: o dia e o mês (AAAA-MM-DD) */
export function DiaMarcado({ data, alerta }: { data: string; alerta?: boolean }) {
  return (
    <span className={juntarClasses('nova-dia', alerta && 'alerta')} aria-hidden="true">
      <b>{data.slice(8, 10)}</b>
      {MESES_CURTOS[Number(data.slice(5, 7)) - 1]}
    </span>
  );
}

/** o meio círculo em gomos: quanto do caminho já foi, com o número no meio */
export function MedidorGomos({ parte, children, rotulo }: { parte: number | null; children: ReactNode; rotulo: string }) {
  const gomos = 23;
  const cheios = parte === null ? 0 : Math.round(Math.min(1, Math.max(0, parte)) * gomos);
  return (
    <div className="relative mx-auto w-full max-w-72" role="img" aria-label={rotulo}>
      <svg viewBox="0 0 200 108" aria-hidden="true" className="block w-full">
        {Array.from({ length: gomos }, (_, i) => (
          <rect
            key={i}
            x="4"
            y="96.5"
            width="25"
            height="7"
            rx="3.5"
            transform={`rotate(${(i * 180) / (gomos - 1)} 100 100)`}
            fill={i < cheios ? 'var(--nova-forte)' : 'var(--nova-leve)'}
          />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  );
}

export interface BarraFina {
  rotulo: string;
  /** o que já foi: barra cheia */
  feito?: number;
  /** o que se espera: barra translúcida */
  previsto?: number;
  /** onde se chega no ritmo de agora: a parte acesa da barra translúcida */
  ritmo?: number;
}

/** barras finas para dentro do painel de destaque: o que foi, cheio; o que falta, translúcido */
export function BarrasFinas({ dados, nomes, marcada, rotuloMarcada }: { dados: BarraFina[]; nomes: { feito: string; previsto?: string; ritmo?: string }; marcada?: number; rotuloMarcada?: string }) {
  const teto = Math.max(1, ...dados.map((d) => Math.max(d.feito ?? 0, d.previsto ?? 0, d.ritmo ?? 0)));
  const alto = (v: number) => `${Math.max(2, (v / teto) * 100)}%`;
  const temRitmo = dados.some((d) => d.feito === undefined && d.ritmo !== undefined);
  return (
    <div className="nova-finas">
      <ul>
        {dados.map((d, i) => (
          <li key={`${d.rotulo}-${i}`} data-marcada={i === marcada || undefined} data-lado={i < dados.length / 2 ? 'esq' : 'dir'}>
            {d.feito !== undefined ? (
              <i className="cheia" style={{ height: alto(d.feito) }} />
            ) : (
              <>
                <i style={{ height: alto(d.previsto ?? 0) }} />
                {d.ritmo !== undefined && <i className="ritmo" style={{ height: alto(d.ritmo) }} />}
              </>
            )}
            <span className="nova-dica">
              {d.feito !== undefined ? (
                <>
                  <span>{nomes.feito}</span>
                  <b>{d.feito.toLocaleString('pt-BR')}</b>
                </>
              ) : (
                <>
                  <span>{nomes.previsto}</span>
                  <b>{(d.previsto ?? 0).toLocaleString('pt-BR')}</b>
                  {d.ritmo !== undefined && (
                    <>
                      <span>{nomes.ritmo}</span>
                      <b>{d.ritmo.toLocaleString('pt-BR')}</b>
                    </>
                  )}
                </>
              )}
              <span>{d.rotulo}</span>
            </span>
          </li>
        ))}
      </ul>
      <p aria-hidden="true">
        <span>{dados[0]?.rotulo}</span>
        {marcada !== undefined && marcada > 0 && marcada < dados.length - 1 && (
          <span style={{ position: 'absolute', left: `${((marcada + 0.5) / dados.length) * 100}%`, transform: 'translateX(-50%)' }}>{rotuloMarcada}</span>
        )}
        <span>{dados.length > 1 && dados.at(-1)?.rotulo}</span>
      </p>
      {nomes.previsto && (
        <div className="legenda">
          <span>
            <i className="cheia" />
            {nomes.feito}
          </span>
          <span>
            <i />
            {nomes.previsto}
          </span>
          {temRitmo && (
            <span>
              <i className="ritmo" />
              {nomes.ritmo}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export interface PassoFluxo {
  id: string;
  rotulo: string;
  valor: number | null;
  cor: string;
  apoio?: ReactNode;
}

/** as etapas de um caminho, uma levando à outra */
export function Fluxo({ passos, rotulo, aoAbrir }: { passos: PassoFluxo[]; rotulo: string; aoAbrir: (id: string) => void }) {
  const comApoio = passos.some((p) => p.apoio);
  return (
    <ol className="nova-fluxo" aria-label={rotulo}>
      {passos.map((p) => (
        <li key={p.id}>
          <button type="button" data-vazio={p.valor === 0 || undefined} onClick={() => aoAbrir(p.id)}>
            <span className="nome">
              <i style={{ background: p.cor }} />
              {p.rotulo}
            </span>
            <Numero valor={p.valor} tamanho="lg" />
            {comApoio && <small>{p.apoio ?? '\u00a0'}</small>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** quanto de quanto: o nome, "319 / 700", a barra e o que mais importa */
export function CartaoMedida({ titulo, selo, feito, de, dados }: { titulo: string; selo?: ReactNode; feito: number; de: number | null; dados?: Array<{ rotulo: string; valor: ReactNode }> }) {
  return (
    <article className="nova-painel nova-medida">
      <header>
        <h3>{titulo}</h3>
        {selo}
      </header>
      <p className="quanto">
        <Numero valor={feito} tamanho="md" />
        {de !== null && <span>/ {de.toLocaleString('pt-BR')}</span>}
        {de !== null && de > 0 && <b>{((feito / de) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b>}
      </p>
      {de !== null && de > 0 && (
        <div className="text-[color:var(--nova-forte)]">
          <Progresso parte={feito / de} rotulo={`${titulo}: alcançado`} />
        </div>
      )}
      {dados && dados.length > 0 && (
        <dl>
          {dados.map((d) => (
            <div key={d.rotulo}>
              <dt>{d.rotulo}</dt>
              <dd>{d.valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

/** onde o registro está no caminho, em pontos ligados */
export function PontosCaminho({ total, feitos, tom, rotulo }: { total: number; feitos: number; tom?: 'alerta' | 'perigo' | 'sucesso'; rotulo: string }) {
  return (
    <span className={juntarClasses('nova-pontos', tom)} role="img" aria-label={rotulo}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-feito={i < feitos || undefined} data-atual={i === feitos - 1 || undefined} />
      ))}
    </span>
  );
}

export interface PassoCaminho {
  icone: string;
  nome: string;
  /** parou: o caminho terminou aqui */
  estado: 'feito' | 'atual' | 'falta' | 'parou';
  /** quando e quem, no caminho com nomes */
  apoio?: ReactNode;
}

/** o caminho em ícones ligados; com nomes, cada passo diz quando foi e quem o deu */
export function CaminhoPassos({ passos, comNomes }: { passos: PassoCaminho[]; comNomes?: boolean }) {
  const ate = passos.filter((p) => p.estado === 'feito' || p.estado === 'parou').at(-1)?.nome;
  return (
    <ol className={juntarClasses('nova-passos', comNomes && 'com-nomes')} aria-label={ate && `Caminho: ${ate}`}>
      {passos.map((p, i) => (
        <li key={p.nome} data-estado={p.estado} data-segue={(passos[i + 1] && ['feito', 'parou'].includes(passos[i + 1].estado)) || undefined} title={comNomes ? undefined : p.nome}>
          <i aria-hidden="true">
            <Icone nome={p.icone} tamanho={13} />
          </i>
          {comNomes && (
            <span>
              <b>{p.nome}</b>
              <small>{p.apoio}</small>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export interface ParteArco {
  id: string;
  nome: string;
  /** de 0 a 1 */
  parte: number;
}

/** arco de pontos dividido em partes iguais, cada uma enchendo pela sua própria medida: só se completa quando todas se completam */
export function ArcoPartes({ partes, ativa, aoApontar, rotulo, children }: { partes: ParteArco[]; ativa: string | null; aoApontar: (id: string | null) => void; rotulo: string; children: ReactNode }) {
  const folga = 5;
  const largura = (180 - folga * (partes.length - 1)) / Math.max(1, partes.length);
  const colunas = Math.max(2, Math.round(largura / 2.4));
  const ponto = (graus: number, raio: number) => {
    const a = (graus * Math.PI) / 180;
    return { x: 310 - Math.cos(a) * raio, y: 212 - Math.sin(a) * raio };
  };
  return (
    <div className="nova-arco">
      <svg viewBox="0 0 620 220" role="img" aria-label={rotulo}>
        {partes.map((p, i) => {
          const inicio = i * (largura + folga);
          const cheios = p.parte >= 1 ? colunas : Math.min(colunas - 1, Math.ceil(Math.max(0, p.parte) * colunas));
          const meio = inicio + largura / 2;
          const nome = ponto(meio, 196);
          const de = ponto(inicio, 165);
          const ate = ponto(inicio + largura, 165);
          return (
            <g key={p.id} data-ativa={p.id === ativa || undefined} data-completa={p.parte >= 1 || undefined} onMouseEnter={() => aoApontar(p.id)} onMouseLeave={() => aoApontar(null)}>
              <path d={`M${de.x} ${de.y} A165 165 0 0 1 ${ate.x} ${ate.y}`} />
              {[150, 160, 170, 180].map((raio) =>
                Array.from({ length: colunas }, (_, c) => {
                  const { x, y } = ponto(inicio + (largura * (c + 0.5)) / colunas, raio);
                  return <circle key={`${raio}-${c}`} cx={x} cy={y} r="2.7" className={c < cheios ? 'cheio' : undefined} />;
                }),
              )}
              {p.nome && (
                <text x={nome.x} y={nome.y + 3} textAnchor={Math.abs(meio - 90) < 1 ? 'middle' : meio < 90 ? 'end' : 'start'}>
                  {p.nome}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div>{children}</div>
    </div>
  );
}

/** quanto de quanto numa trilha de pontos */
export function TrilhaPontos({ parte, rotulo }: { parte: number; rotulo: string }) {
  const p = Math.min(1, Math.max(0, parte));
  return (
    <div className="nova-trilha" role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      <span style={{ width: `${p * 100}%` }} />
    </div>
  );
}

export interface PontoOnda {
  id: string;
  rotulo: string;
  /** o nome por extenso, para quem ouve a tela */
  nome: string;
  valor: number;
}

const ALTURA_ONDA = 200;
/** a onda de um ponto: sobe em sino e se mistura com as vizinhas */
function sino(centro: number, passo: number, altura: number) {
  const pontos = Array.from({ length: 33 }, (_, i) => {
    const t = (i - 16) / 16;
    return `${(centro + t * passo * 1.25).toFixed(1)},${(ALTURA_ONDA - altura * Math.exp(-7 * t * t)).toFixed(1)}`;
  });
  return `M${pontos.join('L')}`;
}

/** ondas de luz ao longo do tempo: a altura é a quantidade; escolher uma filtra, escolher de novo desfaz */
export function Ondas({ pontos, ativo, rotulo, aoEscolher }: { pontos: PontoOnda[]; ativo: string; rotulo: string; aoEscolher: (id: string) => void }) {
  const maior = Math.max(1, ...pontos.map((p) => p.valor));
  const passo = 1000 / Math.max(1, pontos.length);
  const altura = (valor: number) => (valor / maior) * (ALTURA_ONDA - 16);
  return (
    <div className="nova-ondas" role="group" aria-label={rotulo} data-escolhida={ativo ? true : undefined} style={{ gridTemplateColumns: `repeat(${pontos.length}, minmax(0, 1fr))` }}>
      <svg viewBox={`0 0 1000 ${ALTURA_ONDA}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="nova-onda" x1="0" y1="0" x2="0" y2={ALTURA_ONDA} gradientUnits="userSpaceOnUse">
            <stop offset="0" className="alto" />
            <stop offset="1" className="baixo" />
          </linearGradient>
          <linearGradient id="nova-onda-fio" x1="0" y1={ALTURA_ONDA * 0.72} x2="0" y2={ALTURA_ONDA - 1} gradientUnits="userSpaceOnUse">
            <stop offset="0" className="fio" />
            <stop offset="1" className="sem-fio" />
          </linearGradient>
        </defs>
        {pontos.map((p, i) => p.valor > 0 && <path key={p.id} d={sino((i + 0.5) * passo, passo, altura(p.valor))} data-ativa={p.id === ativo || undefined} />)}
      </svg>
      {pontos.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === ativo}
          aria-label={`${p.nome}: ${p.valor.toLocaleString('pt-BR')}`}
          disabled={p.valor === 0}
          onClick={() => aoEscolher(p.id === ativo ? '' : p.id)}
        >
          <i style={{ bottom: `calc(var(--pe) + ${(altura(p.valor) / ALTURA_ONDA).toFixed(4)} * 9rem)` }} />
          <span>
            <b>{p.valor.toLocaleString('pt-BR')}</b>
            {p.rotulo}
          </span>
        </button>
      ))}
    </div>
  );
}

export interface ColunaVidro {
  id: string;
  nome: string;
  /** nulo: ainda não chegou */
  valor: number | null;
  apoio: string;
  /** o que enche a coluna */
  conteudo: 'feixes' | 'liquido';
}

/* o prisma: a face de cima é um losango de 92 x 28; a base fica 132 abaixo */
const PRISMA = { e: 4, c: 50, d: 96, meio: 14, base: 160, alto: 132 };
const losango = (y: number) => `${PRISMA.e},${y} ${PRISMA.c},${y + PRISMA.meio} ${PRISMA.d},${y} ${PRISMA.c},${y - PRISMA.meio}`;
const faces = (y: number) => [
  `${PRISMA.e},${y} ${PRISMA.c},${y + PRISMA.meio} ${PRISMA.c},${PRISMA.base + PRISMA.meio} ${PRISMA.e},${PRISMA.base}`,
  `${PRISMA.c},${y + PRISMA.meio} ${PRISMA.d},${y} ${PRISMA.d},${PRISMA.base} ${PRISMA.c},${PRISMA.base + PRISMA.meio}`,
];
/** os feixes: sempre no mesmo lugar, cada um com a sua altura */
const FEIXES = Array.from({ length: 34 }, (_, i) => {
  const x = 7 + (i * 86) / 33;
  const fundo = ((i * 7) % 11) / 11;
  const folga = PRISMA.meio * (1 - Math.abs(x - PRISMA.c) / 46);
  return { x, pe: PRISMA.base + folga * (1 - 2 * fundo), parte: 0.62 + (((i * 5) % 13) / 12) * 0.38 };
});

/** colunas de vidro que se enchem com a parte de cada uma; escolher uma filtra, escolher de novo desfaz */
export function ColunasVidro({ colunas, ativo, rotulo, aoEscolher }: { colunas: ColunaVidro[]; ativo: string; rotulo: string; aoEscolher: (id: string) => void }) {
  const total = colunas.reduce((n, c) => n + (c.valor ?? 0), 0);
  return (
    <div className="nova-vidros" role="group" aria-label={rotulo} data-escolhida={ativo ? true : undefined}>
      {colunas.map((c) => {
        const parte = total > 0 && c.valor ? c.valor / total : 0;
        const altura = parte && Math.max(6, parte * (PRISMA.alto - 10));
        const y = PRISMA.base - altura;
        return (
          <button key={c.id} type="button" aria-pressed={c.id === ativo} data-conteudo={c.conteudo} onClick={() => aoEscolher(c.id === ativo ? '' : c.id)}>
            <svg viewBox="0 0 100 190" aria-hidden="true">
              <defs>
                <linearGradient id={`vidro-${c.id}`} x1="0" y1={y} x2="0" y2={PRISMA.base + PRISMA.meio} gradientUnits="userSpaceOnUse">
                  <stop offset="0" className="topo" />
                  <stop offset="1" className="fundo" />
                </linearGradient>
              </defs>
              <ellipse className="chao" cx="50" cy="172" rx="48" ry="13" />
              <g className="vidro">
                <polygon points={losango(PRISMA.base)} />
                {faces(PRISMA.base - PRISMA.alto).map((p) => (
                  <polygon key={p} points={p} />
                ))}
              </g>
              {altura > 0 && (
                <g key={altura} className="cheio" fill={`url(#vidro-${c.id})`} stroke={`url(#vidro-${c.id})`}>
                  {c.conteudo === 'feixes' ? (
                    FEIXES.map((f) => <line key={f.x} x1={f.x} x2={f.x} y1={f.pe} y2={f.pe - altura * f.parte} />)
                  ) : (
                    <>
                      {faces(y).map((p) => (
                        <polygon key={p} points={p} />
                      ))}
                      <polygon className="tona" points={losango(y)} />
                    </>
                  )}
                </g>
              )}
              <g className="aresta">
                <polygon points={losango(PRISMA.base - PRISMA.alto)} />
                <line x1="50" x2="50" y1={PRISMA.base - PRISMA.alto + PRISMA.meio} y2={PRISMA.base + PRISMA.meio} />
              </g>
            </svg>
            <span>
              <b>{total > 0 ? `${Math.round(parte * 100)}%` : c.valor === null ? '—' : '0%'}</b>
              <strong>{c.nome}</strong>
              <Dinheiro valor={c.valor} />
              <small>{c.valor === null ? ' ' : c.apoio}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface PontoMalha {
  id: string;
  rotulo: string;
  /** o ano, onde ele começa */
  grupo?: string;
  /** o que o leitor de tela e a dica dizem */
  nome: string;
  valor: number;
}
const LINHAS_MALHA = 9;

/** a malha de pontos ao longo do tempo: acendem de baixo para cima; escolher um mês filtra, escolher de novo desfaz */
export function MalhaPontos({ pontos, ativo, rotulo, aoEscolher }: { pontos: PontoMalha[]; ativo: string; rotulo: string; aoEscolher: (id: string) => void }) {
  const maior = Math.max(1, ...pontos.map((p) => p.valor));
  return (
    <div className="nova-malha" role="group" aria-label={rotulo} data-escolhida={ativo ? true : undefined}>
      {pontos.map((p) => {
        const acesos = p.valor > 0 ? Math.max(1, Math.round((p.valor / maior) * LINHAS_MALHA)) : 0;
        return (
          <button key={p.id} type="button" aria-pressed={p.id === ativo} aria-label={p.nome} title={p.nome} disabled={!p.valor} onClick={() => aoEscolher(p.id === ativo ? '' : p.id)}>
            {Array.from({ length: LINHAS_MALHA }, (_, i) => (
              <i key={i} data-aceso={LINHAS_MALHA - i <= acesos || undefined} data-ponta={LINHAS_MALHA - i === acesos || undefined} />
            ))}
            <span>
              {p.rotulo}
              <small>{p.grupo ?? ' '}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface ParteFlor {
  id: string;
  rotulo: string;
  atual: number;
  anterior: number;
}

/** uma pétala por parte, com a área no valor de agora e a linha pontilhada no de antes */
export function Flor({ partes, ativa, aoEscolher }: { partes: ParteFlor[]; ativa: string; aoEscolher: (id: string) => void }) {
  const MIOLO = 17;
  const BORDA = 96;
  const maior = Math.max(1, ...partes.flatMap((p) => [p.atual, p.anterior]));
  const raio = (v: number) => Math.sqrt(MIOLO ** 2 + (BORDA ** 2 - MIOLO ** 2) * (v / maior));
  const vao = (2 * Math.PI) / Math.max(1, partes.length);
  const ponto = (r: number, a: number) => `${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
  // a volta quase inteira: um arco de 360° não se desenha
  const [folga, volta] = partes.length > 1 ? [1.6, vao] : [0, vao - 0.001];
  // o vão entre pétalas tem a mesma largura do miolo à ponta
  const canto = (r: number) => Math.min(folga / r, vao / 3);
  const arco = (r: number, de: number, ate: number, sentido = 1) => `A${r} ${r} 0 ${volta > Math.PI ? 1 : 0} ${sentido} ${ponto(r, sentido ? ate : de)}`;
  return (
    <svg className="nova-flor" viewBox="0 0 200 200" aria-hidden="true" data-escolhida={partes.some((p) => p.id === ativa) || undefined}>
      {[1, 0.5].map((v) => (
        <circle key={v} className="guia" cx="100" cy="100" r={raio(maior * v)} />
      ))}
      {partes.map((p, i) => {
        const a = i * vao;
        const [r, antes] = [raio(p.atual), raio(p.anterior)];
        const [dentro, fora, linha] = [canto(MIOLO), canto(r), canto(antes)];
        return (
          <g key={p.id} data-petala={i} data-ativa={p.id === ativa || undefined} onClick={() => aoEscolher(p.id)}>
            <title>{p.rotulo}</title>
            <path className="alvo" d={`M100 100 L${ponto(BORDA, a)} ${arco(BORDA, a, a + volta)} Z`} />
            {p.atual > 0 && <path className="petala" d={`M${ponto(MIOLO, a + dentro)} L${ponto(r, a + fora)} ${arco(r, a + fora, a + volta - fora)} L${ponto(MIOLO, a + volta - dentro)} ${arco(MIOLO, a + dentro, a + volta - dentro, 0)} Z`} />}
            {p.anterior > 0 && <path className="antes" d={`M${ponto(antes, a + linha)} ${arco(antes, a + linha, a + volta - linha)}`} />}
          </g>
        );
      })}
    </svg>
  );
}

export interface CorredorPista {
  id: string;
  nome: string;
  iniciais: string;
  /** % da meta; sem meta: null */
  percentual: number | null;
  valor: string;
  apoio: string;
}

/** uma pista por pessoa, da maior para a menor, todas na mesma escala: quem está na frente e em que marco */
export function Pista({ corredores, marcos, ativo, rotulo, aoEscolher }: { corredores: CorredorPista[]; marcos: number[]; ativo: string; rotulo: string; aoEscolher: (id: string) => void }) {
  const [FORA, DENTRO, X, Y] = [178, 84, 200, 194];
  const teto = Math.max(100, ...marcos, ...corredores.map((c) => c.percentual ?? 0));
  const passo = Math.min(22, (FORA - DENTRO) / Math.max(1, corredores.length));
  const grossura = Math.max(3, passo * 0.56);
  const ponto = (r: number, parte: number) => {
    const a = Math.PI * (1 - Math.min(1, parte));
    return [X + r * Math.cos(a), Y - r * Math.sin(a)].map((n) => n.toFixed(2)).join(' ');
  };
  const arco = (r: number, parte: number) => `M${ponto(r, 0)} A${r} ${r} 0 0 1 ${ponto(r, parte)}`;
  const atual = corredores.find((c) => c.id === ativo) ?? corredores[0];
  const riscos = [...new Set([...marcos, 100])].filter((m) => m <= teto).sort((a, b) => a - b);
  return (
    <div className="nova-pista" role="group" aria-label={rotulo}>
      <div className="palco">
        <svg viewBox="0 0 400 200" aria-hidden="true">
          {riscos.map((m) => {
            const [de, ate, letra] = [ponto(DENTRO - 8, m / teto), ponto(FORA + 5, m / teto), ponto(FORA + 13, m / teto).split(' ')];
            return (
              <g key={m} className="marco">
                <path d={`M${de} L${ate}`} />
                <text x={letra[0]} y={letra[1]} textAnchor={m / teto > 0.55 ? 'start' : m / teto < 0.45 ? 'end' : 'middle'}>
                  {m}%
                </text>
              </g>
            );
          })}
          {corredores.map((c, i) => {
            const r = FORA - passo * (i + 0.5);
            const parte = (c.percentual ?? 0) / teto;
            const [x, y] = ponto(r, parte).split(' ');
            return (
              <g key={c.id} data-ativo={c.id === atual?.id || undefined} data-sem-meta={c.percentual === null || undefined} onClick={() => aoEscolher(c.id)}>
                <title>{c.nome}</title>
                <path className="trilho" d={arco(r, 1)} strokeWidth={grossura} />
                {parte > 0 && <path className="feito" d={arco(r, parte)} strokeWidth={grossura} />}
                <circle cx={x} cy={y} r={Math.max(6, passo * 0.52)} />
                <text x={x} y={y} fontSize={Math.max(5.5, passo * 0.4)} textAnchor="middle" dominantBaseline="central">
                  {c.iniciais}
                </text>
              </g>
            );
          })}
        </svg>
        {atual && (
          <p>
            <strong>{atual.valor}</strong>
            {atual.apoio}
          </p>
        )}
      </div>
      <ul>
        {corredores.map((c) => (
          <li key={c.id}>
            <button type="button" aria-pressed={c.id === atual?.id} aria-label={`${c.nome}: ${c.valor}, ${c.apoio}`} onClick={() => aoEscolher(c.id)}>
              {c.nome}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
