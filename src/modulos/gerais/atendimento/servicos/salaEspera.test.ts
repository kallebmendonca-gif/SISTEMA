import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABERTURA_ARCO, gomoArco, montarSala, type Sala } from './salaEspera';

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
function conferir({ disco, arco, lugares }: Sala, largura: number, altura: number) {
  lugares.forEach((p, i) => {
    assert.ok(p.x - p.r >= 0 && p.y - p.r >= 0 && p.x + p.r <= largura && p.y + p.r <= altura, 'dentro da sala');
    assert.ok(distancia(p, disco) >= p.r + disco.r, 'fora do disco');
    const graus = Math.abs((Math.atan2(p.y - disco.y, p.x - disco.x) * 180) / Math.PI);
    assert.ok(graus >= ABERTURA_ARCO || distancia(p, disco) - p.r >= arco.fora, 'fora do arco');
    for (const q of lugares.slice(i + 1)) assert.ok(distancia(p, q) >= p.r + q.r, 'ninguém por cima de ninguém');
  });
}

describe('sala de espera', () => {
  it('acomoda a fila sem sobrepor, com quem espera mais em bolha maior', () => {
    for (const [l, a] of [[1240, 560], [860, 520], [700, 480]]) {
      for (const n of [0, 1, 5, 12]) {
        const sala = montarSala(l, a, Array.from({ length: n }, (_, i) => 1 - i / n), true);
        assert.equal(sala.lugares.length, n, `${n} em ${l}`);
        conferir(sala, l, a);
      }
    }
    const [primeiro, ultimo] = montarSala(1240, 560, [1, 0], true).lugares;
    assert.ok(primeiro.r > ultimo.r);
  });

  it('fila que não cabe: mostra os primeiros, nunca sobrepõe', () => {
    const sala = montarSala(800, 480, Array(200).fill(1), true);
    assert.ok(sala.lugares.length > 8 && sala.lugares.length < 200);
    conferir(sala, 800, 480);
  });

  it('os gomos do arco vão de cima para baixo', () => {
    const [a, b, c] = [0, 1, 2].map((i) => gomoArco(i, 3, 200, 290).meio);
    assert.ok(a.y < b.y && b.y < c.y && Math.abs(b.y) < 0.01 && b.x > a.x);
  });
});
