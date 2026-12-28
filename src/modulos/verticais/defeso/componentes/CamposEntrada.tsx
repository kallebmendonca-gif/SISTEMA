import { Selecao } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { ROTULO_TIPO_CLIENTE, rotuloCiclo, rotuloPortaria } from '../servicos/codigosDefeso';
import { mudarCiclo } from '../servicos/entradaDefeso';
import type { EntradaDefeso } from '../tipos';

export interface PropriedadesCamposEntrada {
  valor: EntradaDefeso;
  aoMudar: (mudanca: Partial<EntradaDefeso>, chavesErro: string[]) => void;
  erros: Record<string, string>;
  desabilitado: boolean;
}

/** a entrada no ciclo (ciclo, classificação, portaria e 1º recebimento): corrige-se até o requerimento sair */
export function CamposEntrada({ valor, aoMudar, erros, desabilitado }: PropriedadesCamposEntrada) {
  const { config } = useConfiguracao();
  const portarias = config.defeso.portarias.filter((p) => p.ativa && p.inicio && p.fim);
  const periodos = portarias.find((p) => p.id === valor.portaria)?.periodos ?? [];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Selecao
        rotulo="Ciclo"
        disabled={desabilitado}
        valor={valor.ciclo}
        aoMudar={(ciclo) => aoMudar(mudarCiclo(valor, ciclo, periodos), ['ciclo', 'primeiro_recebimento'])}
        opcoes={config.defeso.ciclos.map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))}
        erro={erros.ciclo}
      />
      <Selecao
        rotulo="Classificação"
        disabled={desabilitado}
        valor={valor.tipoCliente}
        aoMudar={(tipoCliente) => aoMudar({ tipoCliente }, ['tipo_cliente'])}
        opcoes={Object.entries(ROTULO_TIPO_CLIENTE).map(([v, rotulo]) => ({ valor: v, rotulo }))}
        erro={erros.tipo_cliente}
      />
      <Selecao
        rotulo="Portaria"
        disabled={desabilitado}
        valor={valor.portaria}
        aoMudar={(p) => {
          // o período escolhido só fica se a nova portaria também o tiver
          const nova = portarias.find((x) => x.id === p);
          aoMudar(
            { portaria: p, primeiroRecebimento: nova?.periodos.includes(valor.primeiroRecebimento) ? valor.primeiroRecebimento : '' },
            ['portaria', 'primeiro_recebimento'],
          );
        }}
        opcoes={portarias.map((p) => ({ valor: p.id, rotulo: rotuloPortaria(p) }))}
        erro={erros.portaria}
      />
      <Selecao
        rotulo="1º recebimento"
        disabled={desabilitado || periodos.length === 0}
        valor={valor.primeiroRecebimento}
        aoMudar={(primeiroRecebimento) => aoMudar({ primeiroRecebimento }, ['primeiro_recebimento'])}
        opcoes={periodos.map((p) => ({ valor: p, rotulo: p }))}
        erro={erros.primeiro_recebimento}
      />
    </div>
  );
}
