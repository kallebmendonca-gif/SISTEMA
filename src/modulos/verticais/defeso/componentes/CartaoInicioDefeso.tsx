import { Fragment } from 'react';
import { Cartao, Icone } from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { ORDEM_SITUACOES, SITUACOES_DEFESO } from '../servicos/codigosDefeso';
import { useCicloDefeso } from '../servicos/useCicloDefeso';
import { rotuloCiclo } from '../servicos/codigosDefeso';

const COR_BARRA: Record<TomSemantico, string> = {
  neutro: 'bg-texto-suave/50',
  marca: 'bg-marca',
  info: 'bg-info',
  sucesso: 'bg-sucesso',
  alerta: 'bg-alerta',
  perigo: 'bg-perigo',
};

// ciclo aberto do Defeso no Início: uma linha por situação, do preparo ao resultado
export default function CartaoInicioDefeso() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const ids = config.defeso.ciclos.map((c) => c.id);
  const guardado = lerCicloAtualDefeso();
  const ciclo = (guardado && ids.includes(guardado) ? guardado : null) ?? [...ids].sort((a, b) => b.localeCompare(a))[0] ?? '';
  const { contagem, carregando } = useCicloDefeso({ ciclo, situacao: '', busca: '', pagina: 1 });

  if (!ciclo) return null;
  const totais = ORDEM_SITUACOES.map((s) => contagem[s] ?? 0);
  const total = totais.reduce((a, b) => a + b, 0);
  const maior = Math.max(1, ...totais);

  return (
    <Cartao aoClicar={() => irPara(`/defeso/${ciclo}`)} className="flex flex-col justify-between gap-4 p-5">
      <span className="flex items-start justify-between gap-3">
        <span>
          <span className="block text-sm font-medium text-texto-suave">{rotuloCiclo(ciclo)}</span>
          <span className="block font-titulo text-3xl font-semibold tracking-tight tabular-nums text-texto">
            {carregando ? '—' : total.toLocaleString('pt-BR')}
          </span>
        </span>
        <Icone nome="arrow-right" tamanho={16} className="text-texto-suave" />
      </span>
      <span className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-xs">
        {ORDEM_SITUACOES.map((s, i) => (
          <Fragment key={s}>
            <span className="text-texto-suave">{SITUACOES_DEFESO[s].rotulo}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-superficie-elevada">
              <span
                className={`block h-full rounded-full ${COR_BARRA[SITUACOES_DEFESO[s].tom]}`}
                style={{ width: `${(totais[i] / maior) * 100}%` }}
              />
            </span>
            <span className="text-right font-medium tabular-nums text-texto">{totais[i].toLocaleString('pt-BR')}</span>
          </Fragment>
        ))}
      </span>
    </Cartao>
  );
}
