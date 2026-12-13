import { Campo, Selecao } from '../../../../design-system';
import type { TipoAcaoConfig } from '../tipos';

export const VALOR_OUTRO_TIPO_ACAO = '__outro__';

export interface PropriedadesSeletorTipoAcao {
  tipos: TipoAcaoConfig[];
  tipoAcaoId: string;
  novoRotulo: string;
  aoMudarTipo: (id: string) => void;
  aoMudarNovoRotulo: (rotulo: string) => void;
  desabilitado?: boolean;
  erro?: string;
}

export function SeletorTipoAcao({
  tipos,
  tipoAcaoId,
  novoRotulo,
  aoMudarTipo,
  aoMudarNovoRotulo,
  desabilitado = false,
  erro,
}: PropriedadesSeletorTipoAcao) {
  const opcoes = [
    ...tipos
      .filter((t) => (t.ativo || t.id === tipoAcaoId) && t.id)
      .map((t) => ({ valor: t.id!, rotulo: t.rotulo })),
    { valor: VALOR_OUTRO_TIPO_ACAO, rotulo: 'Outros' },
  ];

  return (
    <div className="space-y-2">
      <Selecao
        rotulo="Tipo de ação"
        obrigatorio
        placeholder="Escolha"
        disabled={desabilitado}
        valor={tipoAcaoId}
        aoMudar={(v) => {
          aoMudarTipo(v);
          if (v !== VALOR_OUTRO_TIPO_ACAO) aoMudarNovoRotulo('');
        }}
        opcoes={opcoes}
        erro={tipoAcaoId !== VALOR_OUTRO_TIPO_ACAO ? erro : undefined}
      />
      {tipoAcaoId === VALOR_OUTRO_TIPO_ACAO && (
        <Campo
          rotulo="Novo tipo de ação"
          obrigatorio
          caixa="livre"
          maxCaracteres={80}
          placeholder="Informe o tipo de ação"
          disabled={desabilitado}
          valor={novoRotulo}
          aoMudar={aoMudarNovoRotulo}
          erro={erro}
        />
      )}
    </div>
  );
}
