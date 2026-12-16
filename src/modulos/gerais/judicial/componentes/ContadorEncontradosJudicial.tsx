import { useEffect, useState } from 'react';
import { useNavegacao } from '../../../../nucleo/navegacao';
import type { PropriedadesContador } from '../../../../nucleo/tipos';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';

// quantos processos das publicações ainda não estão cadastrados, ao lado de "Encontrados" no menu
export function ContadorEncontradosJudicial({ exibir }: PropriedadesContador) {
  const { caminhoAtual } = useNavegacao();
  const [total, definirTotal] = useState(0);
  useEffect(() => {
    let ativo = true;
    servicoJudicialApi
      .contarEncontrados()
      .then((n) => ativo && definirTotal(n))
      .catch(() => ativo && definirTotal(0));
    return () => {
      ativo = false;
    };
  }, [caminhoAtual]);
  if (!total) return null;
  if (exibir) return <>{exibir(total)}</>;
  return <span className="text-xs font-semibold tabular-nums text-lateral-ativo">{total}</span>;
}
