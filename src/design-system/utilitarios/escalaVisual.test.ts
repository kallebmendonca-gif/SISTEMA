import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const RAIZ = path.resolve(process.cwd(), 'src');
// o tema zera as escalas do Tailwind: fora destes nomes a classe não gera CSS e some sem aviso
const RAIOS = new Set(['sm', 'padrao', 'lg', 'painel', 'full', 'none']);
const SOMBRAS = new Set(['flutuante', 'none']);
const CLASSE_RAIO = /(?<![\w-])rounded(?:-(?:tl|tr|bl|br|ss|se|es|ee|t|b|l|r|s|e))?(?:-(\[[^\]]*\]|[a-z0-9]+))?(?![\w-])/g;
const CLASSE_SOMBRA = /(?<![\w-])shadow(?:-(\[[^\]]*\]|[a-z0-9]+))?(?![\w-])/g;
const COR_CRUA =
  /(?<![\w-])(?:bg|text|border|ring|fill|stroke|from|via|to|divide|outline)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)(?![\w-])/g;

function arquivosTsx(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? arquivosTsx(p) : e.name.endsWith('.tsx') ? [p] : [];
  });
}

export function foraDaEscala(codigo: string): string[] {
  const fora = (regex: RegExp, aceitos: Set<string>) =>
    [...codigo.matchAll(regex)].filter((m) => !aceitos.has(m[1] ?? '')).map((m) => m[0]);
  return [...fora(CLASSE_RAIO, RAIOS), ...fora(CLASSE_SOMBRA, SOMBRAS), ...[...codigo.matchAll(COR_CRUA)].map((m) => m[0])];
}

describe('regra automática: raios, sombras e cores só da escala do tema', () => {
  it('reconhece o que está fora e deixa passar o que está na escala', () => {
    assert.deepEqual(
      foraDaEscala('"rounded-xl md:rounded-tl-[1.75rem] after:rounded-2xl rounded shadow-md hover:bg-white/10 text-red-500"'),
      ['rounded-xl', 'rounded-tl-[1.75rem]', 'rounded-2xl', 'rounded', 'shadow-md', 'bg-white', 'text-red-500'],
    );
    assert.deepEqual(
      foraDaEscala('"rounded-lg rounded-t-lg rounded-l-full md:rounded-tl-painel shadow-flutuante bg-papel text-texto bg-neutro-suave"'),
      [],
    );
  });

  it('nenhuma tela ou componente sai da escala', () => {
    const violacoes = arquivosTsx(RAIZ).flatMap((f) =>
      fs
        .readFileSync(f, 'utf8')
        .split(/\r?\n/)
        .flatMap((l, i) => foraDaEscala(l).map((c) => `${path.relative(process.cwd(), f)}:${i + 1}: ${c}`)),
    );
    assert.deepEqual(violacoes, [], `Trocar pela escala do tema (src/index.css):\n${violacoes.join('\n')}`);
  });
});
