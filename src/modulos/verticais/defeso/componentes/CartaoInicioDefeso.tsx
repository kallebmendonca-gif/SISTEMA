import { Icone } from '../../../../design-system';
import type { TomSemantico } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { lerCicloAtualDefeso } from '../servicos/cicloAtualDefeso';
import { ORDEM_SITUACOES, SITUACOES_DEFESO } from '../servicos/codigosDefeso';
import { useCicloDefeso } from '../servicos/useCicloDefeso';

const COR_BARRA: Record<TomSemantico, string> = {
  neutro: 'bg-texto-suave/50',
  marca: 'bg-marca',
  info: 'bg-info',
  sucesso: 'bg-sucesso',
  alerta: 'bg-alerta',
  perigo: 'bg-perigo',
};

// ciclo aberto do Defeso no Início: uma barra por situação, do preparo ao resultado
export default function CartaoInicioDefeso() {
  const { config } = useConfiguracao();
  const { irPara } = useNavegacao();
  const ids = config.defeso.ciclos.map((c) => c.id);
  const guardado = lerCicloAtualDefeso();
  const ciclo = (guardado && ids.includes(guardado) ? guardado : null) ?? [...ids].sort((a, b) => b.localeCompare(a))[0] ?? '';
  const rotuloCiclo = config.defeso.ciclos.find((c) => c.id === ciclo)?.rotulo ?? ciclo;
  const { contagem, carregando } = useCicloDefeso({ ciclo, situacao: '', busca: '', pagina: 1 });

  if (!ciclo) return null;
  const totais = ORDEM_SITUACOES.map((s) => contagem[s] ?? 0);
  const total = totais.reduce((a, b) => a + b, 0);
  const maior = Math.max(1, ...totais);

  return (
    <button
      type="button"
      onClick={() => irPara(`/defeso/${ciclo}`)}
      className="group flex flex-col gap-5 rounded-[1.5rem] border border-borda bg-superficie p-5 text-left shadow-sm transition-shadow duration-200 hover:shadow-md cursor-pointer"
    >
      <span className="flex items-start justify-between gap-3">
        <span>
          <span className="block text-sm font-medium text-texto-suave">{rotuloCiclo}</span>
          <span className="block font-titulo text-3xl font-semibold tracking-tight tabular-nums text-texto">
            {carregando ? '—' : total.toLocaleString('pt-BR')}
          </span>
        </span>
        <Icone nome="arrow-right" tamanho={16} className="text-texto-suave transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="grid h-36 grid-cols-6 items-end gap-2 sm:gap-3">
        {ORDEM_SITUACOES.map((s, i) => (
          <span key={s} className="flex h-full flex-col items-center justify-end gap-1.5">
            <span className="text-xs font-semibold tabular-nums text-texto">{totais[i]}</span>
            <span
              className={`w-full max-w-10 rounded-t-lg rounded-b-sm transition-[height] duration-500 ${COR_BARRA[SITUACOES_DEFESO[s].tom]}`}
              style={{ height: `${Math.max(4, (totais[i] / maior) * 100)}%`, opacity: totais[i] ? 1 : 0.35 }}
            />
          </span>
        ))}
      </span>
      <span className="-mt-3 grid grid-cols-6 gap-2 sm:gap-3">
        {ORDEM_SITUACOES.map((s) => (
          <span key={s} className="truncate text-center text-[11px] text-texto-suave" title={SITUACOES_DEFESO[s].rotulo}>
            {SITUACOES_DEFESO[s].rotulo}
          </span>
        ))}
      </span>
    </button>
  );
}
