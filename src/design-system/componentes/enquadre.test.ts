import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALTURA_3X4, ENQUADRE_INICIAL, ajustarEnquadre, marcarTamanhoImpresso, posicaoDaImagem, tamanhoGravado, type Enquadre } from './enquadre';

/** os quatro cantos da moldura caem dentro da imagem? */
function cobre(e: Enquadre, m: { largura: number; altura: number }) {
  const escala = parseFloat(posicaoDaImagem(e, m).width) / 100 / m.largura;
  const a = (-(e.giro + e.inclina) * Math.PI) / 180;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([h, v]) => {
    const x = h / 2 - e.x;
    const y = (v * ALTURA_3X4) / 2 - e.y;
    return (
      Math.abs(x * Math.cos(a) - y * Math.sin(a)) <= (escala * m.largura) / 2 + 1e-9 &&
      Math.abs(x * Math.sin(a) + y * Math.cos(a)) <= (escala * m.altura) / 2 + 1e-9
    );
  });
}

test('a foto sempre cobre a moldura, em pé, deitada, girada e inclinada', () => {
  for (const m of [{ largura: 3000, altura: 4000 }, { largura: 4000, altura: 2250 }, { largura: 500, altura: 500 }])
    for (const giro of [0, 90, 180, 270] as const)
      for (const inclina of [-15, 0, 7])
        for (const zoom of [0.2, 1, 2.5, 9])
          for (const [x, y] of [[0, 0], [5, -5], [-5, 5], [0.1, 0.2]])
            assert.ok(cobre(ajustarEnquadre({ giro, inclina, zoom, x, y }, m), m), JSON.stringify({ m, giro, inclina, zoom, x, y }));
});

test('a que já é 3x4 fica inteira; a gravada é sempre 3 por 4 e não cresce à toa', () => {
  const m = { largura: 600, altura: 800 };
  assert.deepEqual(ajustarEnquadre(ENQUADRE_INICIAL, m), ENQUADRE_INICIAL);
  assert.equal(posicaoDaImagem(ENQUADRE_INICIAL, m).width, '100%');
  assert.deepEqual(tamanhoGravado(ENQUADRE_INICIAL, m), { largura: 600, altura: 800 });
  assert.deepEqual(tamanhoGravado(ENQUADRE_INICIAL, { largura: 3000, altura: 4000 }), { largura: 900, altura: 1200 });
  assert.deepEqual(tamanhoGravado(ENQUADRE_INICIAL, { largura: 90, altura: 120 }), { largura: 354, altura: 472 });
});

test('o arquivo diz que mede 3 cm de largura', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  assert.deepEqual([...marcarTamanhoImpresso(jpeg, 900).slice(13, 18)], [2, 1, 44, 1, 44]);
  const outro = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 16]);
  assert.equal(marcarTamanhoImpresso(outro, 900), outro);
});
