import { UFS_BRASIL } from '../utilitarios/regrasCampo';
import { Selecao } from './Selecao';
import type { OpcaoSelecao, PropriedadesSelecao } from './Selecao';

export interface PropriedadesSelecaoUf
  extends Omit<PropriedadesSelecao, 'opcoes'> {
  rotulo?: string;
}

const OPCOES_UF: OpcaoSelecao[] = UFS_BRASIL.map((item) => ({
  valor: item.valor,
  rotulo: item.rotulo,
}));

export function SelecaoUf({
  rotulo = 'UF',
  placeholder = 'Selecione',
  ...resto
}: PropriedadesSelecaoUf) {
  return (
    <Selecao
      rotulo={rotulo}
      placeholder={placeholder}
      opcoes={OPCOES_UF}
      {...resto}
    />
  );
}
