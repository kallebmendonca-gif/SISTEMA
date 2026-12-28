import { useEffect, useState } from "react";
import { Abas } from "../../../../design-system";
import { useNavegacao } from "../../../../nucleo/navegacao";
import { AbaExpressRespostas } from "./AbaExpressRespostas";
import { AbaValidacaoApp } from "./AbaValidacaoApp";

interface PropriedadesAbaValidacao {
  emAnalise: number;
  reservado: number;
}

export function AbaValidacao({
  emAnalise,
  reservado,
}: PropriedadesAbaValidacao) {
  const { buscaAtual } = useNavegacao();
  const [subAba, definirSubAba] = useState<"formulario" | "express">(
    "formulario",
  );

  useEffect(() => {
    const cadastroParam = new URLSearchParams(buscaAtual).get("cadastro");
    if (cadastroParam) {
      definirSubAba("formulario");
    }
  }, [buscaAtual]);

  const abas = (
    <Abas
      variante="internas"
      ativa={subAba}
      aoSelecionar={(id) => definirSubAba(id as "formulario" | "express")}
      itens={[
        {
          id: "formulario",
          rotulo: "Formulário",
          icone: "file-text",
          contador: emAnalise,
        },
        {
          id: "express",
          rotulo: "Express",
          icone: "link",
          contador: reservado,
        },
      ]}
    />
  );

  // no Formulário as abas ficam no alto do bloco da marca, junto da fila
  if (subAba === "formulario") return <AbaValidacaoApp abas={abas} />;

  return <AbaExpressRespostas abas={abas} />;
}
