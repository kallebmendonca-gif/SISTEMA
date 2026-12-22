import { Bloco } from '../../../design-system';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code de um link, para abrir no celular apontando a câmera para a tela. */
export function QrCodeLink({ link, tamanho = 176 }: { link: string; tamanho?: number }) {
  const [imagem, definirImagem] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    QRCode.toDataURL(link, {
      width: tamanho * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => ativo && definirImagem(url))
      .catch(() => ativo && definirImagem(null));
    return () => {
      ativo = false;
    };
  }, [link, tamanho]);

  if (!imagem) {
    return (
      <div className="rounded-padrao bg-superficie-elevada" style={{ width: tamanho, height: tamanho }} />
    );
  }
  return (
    <Bloco disposicao="livre" className="w-fit bg-papel p-1">
      <img
        src={imagem}
        width={tamanho}
        height={tamanho}
        alt={`QR code do link ${link}`}
      />
    </Bloco>
  );
}
