import { Campo, Selecao } from '../../../../design-system';
import {
  ROTULO_SITUACAO_RGP,
  ROTULO_TIPO_RGP,
  rgpPedeTipoEData,
  type DadosRgp,
  type SituacaoRgp,
  type TipoRgp,
} from '../servicos/codigosDefeso';

export interface PropriedadesCamposRgp {
  valor: DadosRgp;
  aoMudar: (v: DadosRgp) => void;
  erros: Record<string, string>;
  aoLimparErro: (chave: string) => void;
  desabilitado?: boolean;
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** Situação do RGP ao entrar no Defeso; ativo e em rascunho pedem tipo e data. */
export function CamposRgp({ valor, aoMudar, erros, aoLimparErro, desabilitado }: PropriedadesCamposRgp) {
  const pede = rgpPedeTipoEData(valor.situacao);
  return (
    <>
      <Selecao
        rotulo="Situação do RGP"
        obrigatorio
        placeholder="Escolha"
        disabled={desabilitado}
        valor={valor.situacao}
        aoMudar={(v) => {
          aoMudar({ situacao: v as SituacaoRgp | '', tipo: '', data: '' });
          aoLimparErro('rgp.situacao');
          aoLimparErro('rgp.tipo');
          aoLimparErro('rgp.data');
        }}
        opcoes={(Object.keys(ROTULO_SITUACAO_RGP) as SituacaoRgp[]).map((s) => ({ valor: s, rotulo: ROTULO_SITUACAO_RGP[s] }))}
        erro={erros['rgp.situacao']}
      />
      {pede && (
        <div className="grid grid-cols-2 gap-3">
          <Selecao
            rotulo="Tipo"
            obrigatorio
            placeholder="Escolha"
            disabled={desabilitado}
            valor={valor.tipo}
            aoMudar={(v) => {
              aoMudar({ ...valor, tipo: v as TipoRgp | '' });
              aoLimparErro('rgp.tipo');
            }}
            opcoes={(Object.keys(ROTULO_TIPO_RGP) as TipoRgp[]).map((t) => ({ valor: t, rotulo: ROTULO_TIPO_RGP[t] }))}
            erro={erros['rgp.tipo']}
          />
          <Campo
            rotulo={valor.situacao === 'ativo' ? 'Data do RGP' : 'Data da solicitação'}
            obrigatorio
            tipo="data"
            max={hojeIso()}
            disabled={desabilitado}
            valor={valor.data}
            aoMudar={(v) => {
              aoMudar({ ...valor, data: v });
              aoLimparErro('rgp.data');
            }}
            erro={erros['rgp.data']}
          />
        </div>
      )}
    </>
  );
}
