/** Onde a imagem fica dentro da moldura 3x4. As distâncias são em larguras da moldura: valem em qualquer tamanho de tela. */
export interface Enquadre {
  /** quartos de volta */
  giro: 0 | 90 | 180 | 270;
  /** o ajuste fino do prumo, em graus */
  inclina: number;
  /** 1 = a imagem cobre a moldura no menor tamanho possível */
  zoom: number;
  x: number;
  y: number;
}

export interface Medidas {
  largura: number;
  altura: number;
}

/** altura da moldura, em larguras */
export const ALTURA_3X4 = 4 / 3;
export const ZOOM_MAXIMO = 4;
export const INCLINA_MAXIMA = 15;
/** a largura gravada vai do 3x4 em 300 pontos por polegada até o dobro e pouco; nunca além do que a foto tem */
const LARGURA_MINIMA = 354;
const LARGURA_MAXIMA = 900;

export const ENQUADRE_INICIAL: Enquadre = { giro: 0, inclina: 0, zoom: 1, x: 0, y: 0 };

const limitar = (v: number, max: number) => Math.min(Math.max(v, -max), max);

function geometria(e: Enquadre, m: Medidas) {
  const angulo = ((e.giro + e.inclina) * Math.PI) / 180;
  const cos = Math.cos(angulo);
  const sen = Math.sin(angulo);
  // meia moldura vista pelos eixos da imagem
  const meiaL = (Math.abs(cos) + Math.abs(sen) * ALTURA_3X4) / 2;
  const meiaA = (Math.abs(sen) + Math.abs(cos) * ALTURA_3X4) / 2;
  /** larguras da moldura por pixel da imagem */
  const escala = e.zoom * Math.max((2 * meiaL) / m.largura, (2 * meiaA) / m.altura);
  return { angulo, cos, sen, meiaL, meiaA, escala };
}

/** o mesmo enquadre, com a imagem cobrindo a moldura inteira: nunca sobra canto vazio */
export function ajustarEnquadre(e: Enquadre, m: Medidas): Enquadre {
  const certo = { ...e, zoom: Math.min(Math.max(e.zoom, 1), ZOOM_MAXIMO), inclina: limitar(e.inclina, INCLINA_MAXIMA) };
  const { cos, sen, meiaL, meiaA, escala } = geometria(certo, m);
  const dentroX = limitar(e.x * cos + e.y * sen, Math.max((escala * m.largura) / 2 - meiaL, 0));
  const dentroY = limitar(-e.x * sen + e.y * cos, Math.max((escala * m.altura) / 2 - meiaA, 0));
  return { ...certo, x: dentroX * cos - dentroY * sen, y: dentroX * sen + dentroY * cos };
}

/** a posição da imagem em relação à moldura, para o CSS */
export function posicaoDaImagem(e: Enquadre, m: Medidas) {
  const { escala } = geometria(e, m);
  return {
    width: `${escala * m.largura * 100}%`,
    left: `${50 + e.x * 100}%`,
    top: `${50 + (e.y / ALTURA_3X4) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${e.giro + e.inclina}deg)`,
  };
}

/** o tamanho da foto gravada, sempre 3 por 4 */
export function tamanhoGravado(e: Enquadre, m: Medidas): Medidas {
  const nativa = 1 / geometria(e, m).escala;
  const largura = Math.round(Math.min(Math.max(nativa, LARGURA_MINIMA), LARGURA_MAXIMA) / 3) * 3;
  return { largura, altura: (largura / 3) * 4 };
}

/** diz no arquivo que ele mede 3 cm de largura: impresso, sai no tamanho de documento */
export function marcarTamanhoImpresso(jpeg: Uint8Array, largura: number): Uint8Array {
  const jfif = jpeg[2] === 0xff && jpeg[3] === 0xe0 && jpeg[6] === 0x4a && jpeg[7] === 0x46 && jpeg[8] === 0x49 && jpeg[9] === 0x46;
  if (!jfif) return jpeg;
  const saida = jpeg.slice();
  const porCm = Math.round(largura / 3);
  saida.set([2, porCm >> 8, porCm & 255, porCm >> 8, porCm & 255], 13);
  return saida;
}

/** recorta a imagem pelo enquadre e devolve o JPEG 3x4 */
export async function recortar3x4(imagem: CanvasImageSource, m: Medidas, e: Enquadre): Promise<Blob> {
  const { largura, altura } = tamanhoGravado(e, m);
  const { angulo, escala } = geometria(e, m);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const c = tela.getContext('2d');
  if (!c) throw new Error('Não foi possível preparar a foto.');
  c.imageSmoothingQuality = 'high';
  c.translate(largura / 2 + e.x * largura, altura / 2 + e.y * largura);
  c.rotate(angulo);
  c.scale(escala * largura, escala * largura);
  c.drawImage(imagem, -m.largura / 2, -m.altura / 2, m.largura, m.altura);
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Não foi possível preparar a foto.');
  const bytes = marcarTamanhoImpresso(new Uint8Array(await blob.arrayBuffer()), largura);
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
}
