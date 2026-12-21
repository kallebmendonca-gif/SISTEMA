import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const RAIZES = ['modulos', 'nucleo'].map((p) => path.resolve(process.cwd(), 'src', p));
// grade com mais de uma coluna em tela larga, seguida de um cartão, um indicador ou uma pilha deles
const GRADE = /(?:sm|md|lg|xl|2xl):grid-cols-(?!1\b)/;
const CARTAO = /^<(?:Kpi|Cartao\w*|Grafico|Tabela)\b/;
const PILHA = /^<div className="[^"]*\bspace-y-[4-8]\b[^"]*">$/;

function telas(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? telas(p) : e.name.endsWith('.tsx') ? [p] : [];
  });
}

/** linhas em que um grid junta cartões: a linha do grid deixa vazio embaixo do mais baixo */
export function gradesDeCartoes(codigo: string): number[] {
  const linhas = codigo.split(/\r?\n/);
  const recuo = (l: string) => l.length - l.trimStart().length;
  return linhas.flatMap((l, i) => {
    if (!/<div\b/.test(l) || !GRADE.test(l)) return [];
    for (let j = i + 1; j < linhas.length && (!linhas[j].trim() || recuo(linhas[j]) > recuo(l)); j++) {
      const t = linhas[j].trim();
      if (recuo(linhas[j]) <= recuo(l) + 6 && CARTAO.test(t)) return [i + 1];
      if (recuo(linhas[j]) === recuo(l) + 2 && PILHA.test(t)) return [i + 1];
    }
    return [];
  });
}

describe('regra automática: nenhum vazio entre cartões', () => {
  it('reconhece a grade de cartões e deixa passar a de campos', () => {
    assert.deepEqual(gradesDeCartoes('<div className="grid lg:grid-cols-2">\n  <Cartao>\n  </Cartao>\n</div>'), [1]);
    assert.deepEqual(gradesDeCartoes('<div className="grid sm:grid-cols-3">\n  {x.map((k) => (\n    <Kpi />\n  ))}\n</div>'), [1]);
    assert.deepEqual(gradesDeCartoes('<div className="grid sm:grid-cols-2">\n  <Campo />\n</div>\n<Cartao>'), []);
  });

  it('cartões lado a lado usam Colunas e indicadores usam GradeKpis', () => {
    const violacoes = RAIZES.flatMap(telas).flatMap((f) =>
      gradesDeCartoes(fs.readFileSync(f, 'utf8')).map((n) => `${path.relative(process.cwd(), f)}:${n}`),
    );
    assert.deepEqual(violacoes, [], `Trocar o grid por Colunas ou GradeKpis:\n${violacoes.join('\n')}`);
  });
});
