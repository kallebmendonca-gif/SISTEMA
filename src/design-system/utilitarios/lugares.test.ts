import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parecidas, pontosDe, sugerirBairros, sugerirCeps, sugerirLugares, sugerirRuas } from './lugares';
import type { ArquivoEnderecos } from './lugares';
import { PASSO_SETORES, abrirAneis, acharLugar, nomeDeArquivo, pontoDoLugar } from './mapa';
import type { Malha, PontoLugar } from './mapa';

const ler = (p: string) => JSON.parse(readFileSync(`public/mapas/${p}.json`, 'utf8'));
const malha = (nome: string): Malha => {
  const m = ler(`setores/${nomeDeArquivo(nome)}`);
  return { ...m, nome, setores: abrirAneis(m.setores, PASSO_SETORES), pontos: pontosDe(ler(`lugares/${nomeDeArquivo(nome)}`)) };
};

test('todo município do índice tem os três arquivos', () => {
  for (const nome of ler('lugares/indice')) {
    const m = malha(nome);
    assert.ok(m.setores.length && m.pontos!.length, nome);
    assert.ok(ler(`enderecos/${nomeDeArquivo(nome)}`).lugares.length, nome);
  }
});

test('o ponto completa o que a malha não conhece, sem trocar o que ela já acha', () => {
  const m = malha('Bragança');
  const achado = acharLugar('ACARAJO GRANDE', [m])!;
  assert.ok(achado.ponto && achado.setores.length);
  assert.equal(acharLugar('VILA QUE ERA', [m])?.osm, true);
  assert.equal(acharLugar('TAMATATEUA', [m])?.ponto, undefined);
  assert.equal(acharLugar('ASSUREMACATA', [m]), null);
});

test('na dúvida entre dois pontos, nenhum', () => {
  const com = (pontos: PontoLugar[], nome = 'A'): Malha => ({ nome, lugares: [], setores: [], pontos });
  const p = (x: number | null, y: number | null = 0): PontoLugar => ({ nome: 'Santa Rosa', x, y });
  assert.deepEqual(pontoDoLugar(acharLugar('SANTA ROSA', [com([p(0), p(10)])])!), [0, 0]);
  assert.equal(acharLugar('SANTA ROSA', [com([p(0), p(90)])]), null);
  assert.equal(acharLugar('SANTA ROSA', [com([p(null, null)])]), null);
  assert.equal(acharLugar('SANTA ROSA', [com([p(0)]), com([p(1)], 'B')]), null);
});

test('sugere só o que a lista do escritório não tem e avisa do nome parecido', () => {
  const fontes = [{ municipio: 'Bragança', lugares: { ibge: [['Vila do Treme', 1, 1, 50], ['Tremembé', 1, 1, 9]] as Array<[string, number, number, number]>, osm: [['Treme', 1, 1]] as Array<[string, number, number]> } }];
  assert.deepEqual(sugerirLugares('trem', fontes, []).map((s) => s.nome), ['VILA DO TREME', 'TREMEMBÉ']);
  assert.deepEqual(sugerirLugares('trem', fontes, ['TREME']).map((s) => s.nome), ['TREMEMBÉ']);
  assert.deepEqual(sugerirLugares('t', fontes, []), []);
  assert.deepEqual(parecidas('VILA DO TREME', [{ nome: 'TREME' }, { nome: 'TIJOCA' }]), [{ nome: 'TREME' }]);
});

test('ruas e CEP seguem o bairro; sem ele, a localidade', () => {
  const a: ArquivoEnderecos = { ceps: ['1', '2'], ruas: ['RUA A', 'RUA B', 'AVENIDA BOA'], lugares: [['Treme', [0], [0]], ['Tijoca', [1, 0], [1]]] };
  assert.deepEqual(sugerirCeps(a, 'TIJOCA', 'TREME'), ['2', '1']);
  assert.deepEqual(sugerirCeps(a, 'ZONA RURAL', 'TREME'), ['1']);
  assert.deepEqual(sugerirRuas(a, '', undefined, 'TREME'), ['RUA A']);
  assert.deepEqual(sugerirRuas(a, '', undefined, undefined), []);
  assert.deepEqual(sugerirRuas(a, 'bo', 'TREME'), ['AVENIDA BOA']);
  assert.deepEqual(sugerirRuas(a, 'RUA A', 'TREME'), []);
  assert.deepEqual(sugerirBairros(a, '', 'TREME'), ['TREME']);
  assert.deepEqual(sugerirBairros(a, 'tij'), ['TIJOCA']);
});
