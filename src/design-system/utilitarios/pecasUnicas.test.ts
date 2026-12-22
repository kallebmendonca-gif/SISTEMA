import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseSync } from 'vite';

const RAIZ = path.resolve(process.cwd(), 'src');
// só as próprias peças podem desenhar borda, tabela e lista; o resto do sistema usa as peças
const PECAS = 'design-system/componentes/';

/** exceções conscientes: arquivo e trecho da classe, com o motivo */
const EXCECOES: Array<{ arquivo: string; trecho: string; motivo: string }> = [
  { arquivo: 'nucleo/casca/NavegacaoLateral.tsx', trecho: 'absolute -right-3 top-16', motivo: 'alça redonda na borda do menu' },
  { arquivo: 'nucleo/casca/BarraSuperior.tsx', trecho: 'absolute right-0 top-full', motivo: 'painel do usuário, único no sistema' },
];

const ENFEITES: Array<[RegExp, string]> = [
  [/(?<![\w-])bg-(?:gradient|linear|radial|conic)\b|(?<![\w-])bg-clip-text\b/, 'degradê: usar cor sólida do tema'],
  [/(?<![\w-])border-[lrtbse]-(?:[2-9]|\[)/, 'faixa lateral: usar Mensagem ou Selo'],
  [/(?<![\w-])uppercase\b|(?<![\w-])tracking-wid/, 'título em maiúsculas: usar TituloSecao'],
  [/(?<![\w-])animate-(?:bounce|ping)\b/, 'animação decorativa'],
  [/hover:-?(?:scale|translate|rotate)-/, 'elemento que se mexe ao passar o mouse: mudar só a cor'],
  [/(?<![\w-])text-\[\d+(?:\.\d+)?px\]/, 'texto fora da escala: usar text-xs ou maior'],
];

const CAIXA = /(?=.*(?<![\w:-])rounded-(?:lg|padrao)(?![\w-]))(?=.*(?<![\w:-])border(?![\w-]))(?=.*(?<![\w:-])border-borda)/;
const AVISO = /(?<![\w:-])border-(perigo|alerta|sucesso|info)\/\d+(?=.*(?<![\w:-])bg-\1-suave)|(?<![\w:-])bg-(perigo|alerta|sucesso|info)-suave(?=.*(?<![\w:-])border-\2\/)/;
const BOTAO = /(?=.*(?<![\w:-])rounded-)(?=.*(?<![\w:-])(?:border|bg-primaria)(?![\w-]))/;

type Achado = { linha: number; trecho: string; motivo: string; enfeite?: boolean };
// árvore do Vite (ESTree): só os campos que interessam aqui
type No = { type: string; start: number; [campo: string]: unknown };

const ehNo = (v: unknown): v is No => typeof v === 'object' && v !== null && typeof (v as No).type === 'string';
const filhos = (no: No): No[] => Object.values(no).flatMap((v) => (Array.isArray(v) ? v.filter(ehNo) : ehNo(v) ? [v] : []));

/** todo o texto fixo de dentro de um nó (a classe pode vir de template, condição ou juntarClasses) */
function textoFixo(no: No): string {
  if (no.type === 'Literal') return typeof no.value === 'string' ? no.value : '';
  if (no.type === 'TemplateElement') return (no.value as { raw: string }).raw;
  return filhos(no).map(textoFixo).join(' ');
}

const nomeTag = (abertura: No) => String((abertura.name as No).name ?? '');

function temBotao(no: No): boolean {
  return (no.type === 'JSXOpeningElement' && nomeTag(no) === 'Botao') || filhos(no).some(temBotao);
}

export function desvios(codigo: string, dentroDasPecas = false): Achado[] {
  const { program, errors } = parseSync('x.tsx', codigo);
  assert.deepEqual(errors, [], 'código que não dá para ler');
  const achados: Achado[] = [];
  const anotar = (no: No, trecho: string, motivo: string, enfeite?: boolean) =>
    achados.push({ linha: codigo.slice(0, no.start).split('\n').length, trecho: trecho.trim(), motivo, enfeite });

  // as abas preenchem a linha: numa caixa flex, algo ficaria ao lado delas
  const conferirAbas = (no: No) => {
    if (no.type !== 'JSXElement') return;
    const classe = filhos(no.openingElement as No).find((a) => a.type === 'JSXAttribute' && String((a.name as No).name) === 'className');
    const texto = classe ? ` ${textoFixo(classe)} ` : '';
    if (!/\sflex\s/.test(texto) || /\sflex-col\s/.test(texto)) return;
    const temAbas = (n: No): boolean =>
      n.type === 'JSXElement' ? nomeTag(n.openingElement as No) === 'Abas' : filhos(n).some(temAbas);
    if ((no.children as No[]).some(temAbas)) anotar(no, texto, 'abas preenchem a linha: nenhum botão ao lado');
  };

  const conferirClasse = (no: No, texto: string) => {
    for (const [regex, motivo] of ENFEITES) if (regex.test(texto)) anotar(no, texto, motivo, true);
    if (dentroDasPecas) return;
    if (/(?<![\w:-])shadow-flutuante\b/.test(texto)) anotar(no, texto, 'usar ListaFlutuante, MenuAcoes, Modal ou Gaveta');
    else if (CAIXA.test(texto)) anotar(no, texto, 'usar Cartao (no fundo da página) ou Bloco (dentro de um cartão)');
    if (AVISO.test(texto)) anotar(no, texto, 'usar Mensagem');
  };

  const conferirElemento = (elemento: No) => {
    const abertura = elemento.openingElement as No;
    const tag = nomeTag(abertura);
    if (tag === 'table') anotar(abertura, '<table>', 'usar Tabela (lista de registros) ou TabelaLivre (matriz, edição, totais)');
    if (['input', 'select', 'textarea'].includes(tag)) anotar(abertura, `<${tag}>`, 'usar Campo, Selecao, AreaTexto, Caixa ou Alternador');
    if (tag === 'a' && (elemento.children as No[]).some(temBotao)) anotar(abertura, '<a> com Botao dentro', 'usar BotaoLink');
    for (const a of abertura.attributes as No[]) {
      if (a.type !== 'JSXAttribute' || !ehNo(a.value)) continue;
      const nome = (a.name as No).name;
      const texto = textoFixo(a.value).replace(/\s+/g, ' ');
      if (nome === 'role' && /\b(?:listbox|option)\b/.test(texto)) anotar(a, `role="${texto}"`, 'usar ListaFlutuante e OpcaoFlutuante');
      if (nome === 'className' && (tag === 'button' || tag === 'a') && BOTAO.test(texto)) anotar(a, texto, 'usar Botao, BotaoLink ou Opcao');
    }
  };

  const visitar = (no: No) => {
    if (no.type === 'ImportDeclaration') return;
    if (!dentroDasPecas && no.type === 'JSXElement') conferirElemento(no);
    conferirAbas(no);
    const inteira = no.type === 'JSXAttribute' && (no.name as No).name === 'className';
    if (inteira || no.type === 'TemplateLiteral' || no.type === 'Literal') {
      conferirClasse(no, textoFixo(no).replace(/\s+/g, ' '));
      // a classe é conferida inteira: juntar os pedaços pega a cópia dividida em várias partes
      if (inteira) return;
    }
    filhos(no).forEach(visitar);
  };
  visitar(program as unknown as No);
  return achados;
}

function arquivosTsx(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? arquivosTsx(p) : e.name.endsWith('.tsx') ? [p] : [];
  });
}

const daRaiz = (f: string) => path.relative(RAIZ, f).split(path.sep).join('/');
// a exceção vale para a peça desenhada à mão, nunca para um enfeite
const excecao = (arquivo: string, a: Achado) =>
  a.enfeite ? undefined : EXCECOES.find((x) => x.arquivo === arquivo && a.trecho.includes(x.trecho));

describe('regra automática: uma peça para cada coisa, sem enfeite', () => {
  const barra = (jsx: string, motivo: RegExp, dentro = false) => {
    const a = desvios(`const x = ${jsx};`, dentro);
    assert.ok(a.some((x) => motivo.test(x.motivo)), `deixou passar: ${jsx}`);
  };
  const passa = (jsx: string, dentro = false) => assert.deepEqual(desvios(`const x = ${jsx};`, dentro), [], jsx);

  it('barra os enfeites, também dentro das peças', () => {
    for (const dentro of [false, true]) {
      barra('<div className="bg-gradient-to-r from-primaria" />', /degradê/, dentro);
      barra('<div className="bg-linear-to-r" />', /degradê/, dentro);
      barra('<div className="border-l-4 px-3" />', /faixa/, dentro);
      barra('<p className="text-xs uppercase" />', /maiúsculas/, dentro);
      barra('<p className="tracking-wider" />', /maiúsculas/, dentro);
      barra('<i className="animate-ping" />', /decorativa/, dentro);
      barra('<div className="hover:-translate-y-1" />', /mexe/, dentro);
      barra('<p className="text-[11px]" />', /escala/, dentro);
    }
  });

  it('barra a cópia de cada peça', () => {
    barra('<div className="rounded-lg border border-borda p-3" />', /Bloco/);
    barra('<div className={juntarClasses("rounded-padrao border\\n border-borda", a && "p-3")} />', /Bloco/);
    barra('<div className={`border border-borda ${a ? "x" : ""} rounded-lg`} />', /Bloco/);
    barra('<p className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3" />', /Mensagem/);
    barra('<p className="bg-alerta-suave border border-alerta/40" />', /Mensagem/);
    barra('<table />', /TabelaLivre/);
    barra('<input />', /Campo/);
    barra('<ul role="listbox" />', /ListaFlutuante/);
    barra('<div className="absolute shadow-flutuante" />', /ListaFlutuante/);
    barra('<button className={`rounded-full border ${a ? "border-primaria" : "border-borda"}`} />', /Opcao/);
    barra('<a className="rounded-padrao bg-primaria px-5" />', /BotaoLink/);
    barra('<a href="x">{a && <Botao>Abrir</Botao>}</a>', /BotaoLink/);
  });

  it('barra botão na linha das abas', () => {
    barra('<div className="flex justify-between"><Abas /><Botao>Novo</Botao></div>', /abas/);
    barra('<div className="flex gap-2">{a && <Abas />}{b}</div>', /abas/);
    passa('<div className="space-y-4"><Abas /><Filtros /></div>');
  });

  it('deixa passar o que é legítimo', () => {
    passa('<div className="border-b border-borda px-3 py-2" />');
    passa('<div className="rounded-padrao bg-superficie-elevada" />');
    passa('<span className="bg-perigo-suave text-perigo rounded-full" />');
    passa('<button className="cursor-pointer text-primaria hover:underline" />');
    passa('<a className="text-primaria underline" href="x">Abrir</a>');
    passa('<p className="text-[2vh] tracking-tight" />');
    passa('"<table><tr></tr></table>"');
    passa('<div className="rounded-lg border border-borda" />', true);
  });

  const todos = arquivosTsx(RAIZ).map((f) => {
    const arquivo = daRaiz(f);
    return { arquivo, achados: desvios(fs.readFileSync(f, 'utf8'), arquivo.startsWith(PECAS)) };
  });

  it('nenhuma tela recria uma peça ou enfeita', () => {
    const violacoes = todos.flatMap(({ arquivo, achados }) =>
      achados.filter((a) => !excecao(arquivo, a)).map((a) => `src/${arquivo}:${a.linha}: ${a.motivo}\n    ${a.trecho}`),
    );
    assert.deepEqual(violacoes, [], `\n${violacoes.join('\n')}\n`);
  });

  it('toda exceção ainda é usada', () => {
    const sobrando = EXCECOES.filter((x) => !todos.some((t) => t.achados.some((a) => excecao(t.arquivo, a) === x)));
    assert.deepEqual(sobrando, [], 'Tirar da lista de exceções');
  });

  it('as folhas de estilo não têm degradê, maiúsculas nem sombra solta', () => {
    const violacoes = ['index.css', 'design-system/tokens/semanticos.css'].flatMap((f) =>
      fs
        .readFileSync(path.join(RAIZ, f), 'utf8')
        .split(/\r?\n/)
        .flatMap((l, i) =>
          /-gradient\(|text-transform:\s*uppercase|(?<![\w-])box-shadow:(?!\s*(?:none|var\())/.test(l) ? [`src/${f}:${i + 1}: ${l.trim()}`] : [],
        ),
    );
    assert.deepEqual(violacoes, [], violacoes.join('\n'));
  });
});
