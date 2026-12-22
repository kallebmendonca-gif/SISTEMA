import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { juntarClasses } from '../utilitarios/classes';

export type TipoGrafico = 'barras' | 'linhas' | 'rosca';

export interface SerieGrafico {
  chave: string;
  rotulo: string;
  /** neutra: linha de referência, não uma série a comparar */
  indiceCor: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 'neutra';
  /** linha tracejada, sem pontos: o que é previsto, não medido */
  tracejada?: boolean;
}

export interface PontoGrafico {
  rotulo: string;
  [chave: string]: string | number;
}

export interface PropriedadesGrafico {
  tipo: TipoGrafico;
  dados: PontoGrafico[];
  series: SerieGrafico[];
  titulo?: string;
  descricao?: string;
  alturaClasse?: string;
  className?: string;
}

function corDaSerie(indice: number | 'neutra'): string {
  if (indice === 'neutra') return 'var(--cor-texto-suave)';
  const normalizado = ((indice - 1) % 8) + 1;
  return `var(--serie-${normalizado})`;
}

const numero = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v ?? ''));

/** o texto da legenda na cor do texto; quem leva a cor da série é a marca ao lado */
const textoLegenda = (rotulo: string) => <span className="text-texto-suave">{rotulo}</span>;

export function Grafico({
  tipo,
  dados,
  series,
  titulo,
  descricao,
  alturaClasse = 'h-64',
  className,
}: PropriedadesGrafico) {
  const estiloTooltip = {
    backgroundColor: 'var(--cor-superficie)',
    borderColor: 'var(--cor-borda-forte)',
    borderRadius: 'var(--raio)',
    color: 'var(--cor-texto)',
    fontSize: '0.75rem',
  };

  return (
    <div
      className={juntarClasses(
        'rounded-lg border border-borda bg-superficie p-5',
        className,
      )}
    >
      {(titulo || descricao) && (
        <div className="mb-4">
          {titulo && (
            <h3 className="text-base font-semibold text-texto">{titulo}</h3>
          )}
          {descricao && (
            <p className="mt-0.5 text-xs text-texto-suave">{descricao}</p>
          )}
        </div>
      )}

      <div className={juntarClasses('w-full', alturaClasse)}>
        <ResponsiveContainer width="100%" height="100%">
          {tipo === 'barras' ? (
            <BarChart data={dados} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--cor-borda)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="rotulo"
                stroke="var(--cor-texto-suave)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--cor-texto-suave)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={numero}
              />
              <Tooltip contentStyle={estiloTooltip} formatter={numero} />
              {series.length > 1 && <Legend wrapperStyle={{ fontSize: '0.75rem' }} formatter={textoLegenda} />}
              {series.map((serie) => (
                <Bar
                  key={serie.chave}
                  dataKey={serie.chave}
                  name={serie.rotulo}
                  fill={corDaSerie(serie.indiceCor)}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          ) : tipo === 'linhas' ? (
            <LineChart data={dados} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--cor-borda)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="rotulo"
                interval="equidistantPreserveStart"
                minTickGap={16}
                stroke="var(--cor-texto-suave)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="var(--cor-texto-suave)"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={numero}
              />
              <Tooltip contentStyle={estiloTooltip} formatter={numero} />
              {series.length > 1 && <Legend wrapperStyle={{ fontSize: '0.75rem' }} formatter={textoLegenda} />}
              {series.map((serie) => (
                <Line
                  key={serie.chave}
                  type="monotone"
                  dataKey={serie.chave}
                  name={serie.rotulo}
                  stroke={corDaSerie(serie.indiceCor)}
                  strokeWidth={2}
                  strokeDasharray={serie.tracejada ? '6 4' : undefined}
                  dot={serie.tracejada ? false : { r: 3, fill: corDaSerie(serie.indiceCor) }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          ) : (
            <PieChart>
              <Tooltip contentStyle={estiloTooltip} />
              <Legend wrapperStyle={{ fontSize: '0.75rem' }} formatter={textoLegenda} />
              <Pie
                data={dados}
                dataKey={series[0]?.chave ?? 'valor'}
                nameKey="rotulo"
                innerRadius="58%"
                outerRadius="82%"
                paddingAngle={2}
                stroke="var(--cor-superficie)"
                strokeWidth={2}
              >
                {dados.map((item, indice) => (
                  <Cell
                    key={String(item.rotulo)}
                    fill={corDaSerie(indice + 1)}
                  />
                ))}
              </Pie>
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
