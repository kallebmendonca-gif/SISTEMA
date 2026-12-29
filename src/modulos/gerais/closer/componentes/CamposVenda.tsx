import { AreaTexto, Caixa, Campo, Selecao } from '../../../../design-system';
import { ORIGENS_LEAD, type DadosVenda } from '../servicos/codigosCloser';
import { ListaProdutos } from './ListaProdutos';

export interface PropriedadesCamposVenda {
  valor: DadosVenda;
  aoMudar: (v: DadosVenda) => void;
  erros: Record<string, string>;
  aoLimparErros: (chaves: string[]) => void;
  desabilitado?: boolean;
}

const hojeIso = () => new Date().toISOString().slice(0, 10);

/** O que o closer informa da venda, no cadastro do cliente: os produtos (com o serviço de cada um) e o contrato. O valor é o do cadastro. */
export function CamposVenda({ valor: v, aoMudar, erros, aoLimparErros, desabilitado }: PropriedadesCamposVenda) {
  const mudar = (parcial: Partial<DadosVenda>, chave: string) => {
    aoMudar({ ...v, ...parcial });
    aoLimparErros([chave]);
  };
  const horaDigitada = (t: string) => {
    const n = t.replace(/\D/g, '').slice(0, 4);
    return n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
  };

  return (
    <div className="space-y-5">
      <ListaProdutos
        valor={v.produtos}
        aoMudar={(produtos) => aoMudar({ ...v, produtos })}
        erros={erros}
        aoLimparErros={aoLimparErros}
        desabilitado={desabilitado}
      />

      <div className="grid grid-cols-1 gap-4 border-t border-borda pt-5 md:grid-cols-2">
        <Selecao
          rotulo="Origem do lead"
          obrigatorio
          placeholder="Escolha"
          disabled={desabilitado}
          valor={v.origemLead}
          aoMudar={(o) => mudar({ origemLead: o }, 'venda.origem_lead')}
          opcoes={ORIGENS_LEAD}
          erro={erros['venda.origem_lead']}
        />
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
          <Campo
            rotulo="Assinatura do contrato"
            obrigatorio
            tipo="data"
            max={hojeIso()}
            disabled={desabilitado}
            valor={v.assinadoData}
            aoMudar={(d) => mudar({ assinadoData: d }, 'venda.assinado_data')}
            erro={erros['venda.assinado_data']}
          />
          <Campo
            rotulo="Hora"
            obrigatorio
            caixa="livre"
            inputMode="numeric"
            placeholder="00:00"
            maxCaracteres={5}
            disabled={desabilitado}
            valor={v.assinadoHora}
            aoMudar={(h) => mudar({ assinadoHora: horaDigitada(h) }, 'venda.assinado_hora')}
            erro={erros['venda.assinado_hora']}
          />
        </div>
        <Caixa
          rotulo="Fechado via IA"
          marcado={v.viaIa}
          desabilitado={desabilitado}
          aoMudar={(m) => aoMudar({ ...v, viaIa: m })}
          className="md:col-span-2"
        />
        <AreaTexto
          rotulo="Observações"
          caixa="livre"
          linhas={3}
          maxCaracteres={2000}
          disabled={desabilitado}
          valor={v.observacoes}
          aoMudar={(o) => aoMudar({ ...v, observacoes: o })}
          className="md:col-span-2"
        />
      </div>
    </div>
  );
}
