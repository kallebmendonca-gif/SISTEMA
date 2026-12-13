import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
} from '../../../../design-system';
import { formatarReais } from '../servicos/codigosFinanceiro';
import type { ComparativoRegional, PontoEvolucaoMensal } from '../tipos';

export interface PropriedadesGraficosResultado {
  evolucao12Meses: PontoEvolucaoMensal[];
  comparativoRegioes: ComparativoRegional[];
  exibirComparativoRegional: boolean;
}

function formatarEixoCurto(valor: number): string {
  const abs = Math.abs(valor);
  if (abs >= 1000) {
    return `${valor < 0 ? '-' : ''}${(abs / 1000).toFixed(0)}k`;
  }
  return String(valor);
}

export function GraficosResultadoFinanceiro({
  evolucao12Meses,
  comparativoRegioes,
  exibirComparativoRegional,
}: PropriedadesGraficosResultado) {
  return (
    <div className="space-y-4">
      <Cartao>
        <CabecalhoCartao titulo="Evolução nos últimos 12 meses" />
        <CorpoCartao>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={evolucao12Meses}
                margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="rotuloMes"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <YAxis
                  tickFormatter={formatarEixoCurto}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  width={54}
                />
                <Tooltip
                  formatter={(value: unknown) =>
                    formatarReais(Number(value ?? 0))
                  }
                />
                <Legend />
                <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="receita"
                  name="Receita"
                  stroke="#03bb85"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="saidas"
                  name="Saídas"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="resultado"
                  name="Resultado"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CorpoCartao>
      </Cartao>

      {exibirComparativoRegional && comparativoRegioes.length > 0 && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Cartao>
            <CabecalhoCartao titulo="Resultado por região" />
            <CorpoCartao>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparativoRegioes}
                    margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="nome"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                    />
                    <YAxis
                      tickFormatter={formatarEixoCurto}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      width={54}
                    />
                    <Tooltip
                      formatter={(value: unknown) =>
                        formatarReais(Number(value ?? 0))
                      }
                    />
                    <ReferenceLine y={0} stroke="#94a3b8" />
                    <Bar
                      dataKey="resultado"
                      name="Resultado"
                      fill="#03bb85"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CorpoCartao>
          </Cartao>

          <Cartao>
            <CabecalhoCartao titulo="Receita × Ponto de equilíbrio" />
            <CorpoCartao>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparativoRegioes}
                    margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="nome"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                    />
                    <YAxis
                      tickFormatter={formatarEixoCurto}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      width={54}
                    />
                    <Tooltip
                      formatter={(value: unknown) =>
                        formatarReais(Number(value ?? 0))
                      }
                    />
                    <Legend />
                    <Bar
                      dataKey="receita"
                      name="Receita"
                      fill="#03bb85"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="pontoEquilibrio"
                      name="Ponto de equilíbrio"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CorpoCartao>
          </Cartao>
        </div>
      )}
    </div>
  );
}
