import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const DIRETORIO_MODULOS = path.resolve(process.cwd(), 'src', 'modulos');
const REGEX_TAG_NATIVA = /<(input|textarea|select)\b/;

function coletarArquivosTsx(diretorio: string): string[] {
  const resultado: string[] = [];
  for (const entrada of fs.readdirSync(diretorio, { withFileTypes: true })) {
    const caminhoCompleto = path.join(diretorio, entrada.name);
    if (entrada.isDirectory()) {
      resultado.push(...coletarArquivosTsx(caminhoCompleto));
    } else if (entrada.isFile() && entrada.name.endsWith('.tsx')) {
      resultado.push(caminhoCompleto);
    }
  }
  return resultado;
}

describe('regra automática de primitivos do design system', () => {
  it('nenhum arquivo em src/modulos usa <input>, <textarea> ou <select> diretamente', () => {
    const arquivos = coletarArquivosTsx(DIRETORIO_MODULOS);
    assert.ok(arquivos.length > 0, 'Nenhum arquivo .tsx encontrado em src/modulos');

    const violacoes: string[] = [];

    for (const arquivo of arquivos) {
      const conteudo = fs.readFileSync(arquivo, 'utf8');
      const linhas = conteudo.split(/\r?\n/);
      linhas.forEach((linha, indice) => {
        if (REGEX_TAG_NATIVA.test(linha)) {
          const relativo = path.relative(process.cwd(), arquivo);
          violacoes.push(`${relativo}:${indice + 1}: ${linha.trim()}`);
        }
      });
    }

    assert.deepEqual(
      violacoes,
      [],
      `Tags HTML nativas proibidas encontradas em src/modulos:\n${violacoes.join('\n')}`,
    );
  });
});
