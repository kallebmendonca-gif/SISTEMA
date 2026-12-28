import { useEffect, useState } from 'react';
import { Icone } from './Icone';

export interface PropriedadesRetrato {
  /** endereços da foto, na ordem de tentativa; vazio enquanto não se sabe */
  enderecos: string[];
  nome: string;
  aoAbrir: () => void;
}

/** foto 3x4 de quem é a ficha; o lugar fica reservado, para o nome não se mexer quando ela chega */
export function Retrato({ enderecos, nome, aoAbrir }: PropriedadesRetrato) {
  const [tentativa, definirTentativa] = useState(0);
  const [pronta, definirPronta] = useState(false);
  const chave = enderecos.join('|');

  useEffect(() => {
    definirTentativa(0);
    definirPronta(false);
  }, [chave]);

  const endereco = enderecos[tentativa];
  return (
    <button
      type="button"
      onClick={aoAbrir}
      disabled={!pronta}
      aria-label={pronta ? `Abrir a foto de ${nome}` : 'Sem foto'}
      className="retrato relative flex h-24 w-18 shrink-0 items-center justify-center overflow-hidden rounded-padrao bg-superficie text-texto-suave enabled:cursor-pointer"
    >
      {!pronta && <Icone nome="user" tamanho={28} />}
      {endereco && (
        <img
          key={endereco}
          src={endereco}
          alt=""
          onLoad={() => definirPronta(true)}
          onError={() => definirTentativa((t) => t + 1)}
          className={pronta ? 'absolute inset-0 h-full w-full object-cover' : 'absolute opacity-0'}
        />
      )}
    </button>
  );
}
