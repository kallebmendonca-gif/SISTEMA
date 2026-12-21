import {
  EstadoVazio,
  Grafico,
  Kpi,
  Selo,
  Coluna,
  Colunas,
  GradeKpis,
} from '../../../../design-system';
import type { ItemAba } from '../../../../design-system';
import type { CicloDefesoConfig } from '../../../../nucleo/tipos';
import { rotuloCiclo } from '../servicos/codigosDefeso';

export const ABAS_CAMPANHA_DEFESO: ItemAba[] = [
  { id: 'campanha-metas', rotulo: 'Painel de metas', icone: 'target' },
  { id: 'campanha-lancamentos', rotulo: 'Lançamentos', icone: 'plus' },
  { id: 'campanha-validacao', rotulo: 'Fila de validação', icone: 'check-circle', contador: 18 },
  { id: 'campanha-unidades', rotulo: 'Metas por unidade', icone: 'building' },
  { id: 'campanha-ganho', rotulo: 'Ganho real', icone: 'trending-up' },
  { id: 'campanha-bonificacoes', rotulo: 'Bonificações', icone: 'award' },
  { id: 'campanha-coordenadores', rotulo: 'Coordenadores', icone: 'users' },
];

const DADOS_RITMO = [
  { rotulo: 'Sem 1', validados: 84, meta: 100 },
  { rotulo: 'Sem 2', validados: 112, meta: 100 },
  { rotulo: 'Sem 3', validados: 96, meta: 100 },
  { rotulo: 'Sem 4', validados: 134, meta: 110 },
];

const DADOS_UNIDADES = [
  { rotulo: 'Reg. 8', total: 142 },
  { rotulo: 'Reg. 5', total: 118 },
  { rotulo: 'Reg. 2', total: 97 },
  { rotulo: 'Reg. 1', total: 88 },
  { rotulo: 'Reg. 4', total: 74 },
];

export function ConteudoAbaCampanha({
  abaId,
  ciclo,
}: {
  abaId: string;
  ciclo: CicloDefesoConfig;
}) {
  if (abaId === 'campanha-metas') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-titulo text-base font-semibold text-texto">
            {rotuloCiclo(ciclo.id)}
          </h2>
          <Selo tom="marca" icone="target">
            {ciclo.campanha?.contaParaMeta === 'validados-no-prazo'
              ? 'Validados no prazo'
              : 'Total de clientes'}
          </Selo>
        </div>

        <GradeKpis>
          <Kpi
            rotulo="Ritmo semanal"
            valor="134"
            variacao="+21,8%"
            tom="sucesso"
            icone="trending-up"
          />
          <Kpi
            rotulo="Projeção do ciclo"
            valor="1.480"
            variacao="98,6%"
            tom="info"
            icone="target"
          />
          <Kpi
            rotulo="Fila de validação"
            valor="18"
            tom="alerta"
            icone="clock"
          />
          <Kpi
            rotulo="Líder do ranking"
            valor="Região 8"
            variacao="142"
            tom="marca"
            icone="award"
          />
        </GradeKpis>

        <Colunas aPartirDe="xl">
          <Coluna>
            <Grafico
              tipo="linhas"
              titulo="Ritmo semanal"
              dados={DADOS_RITMO}
              series={[
                { chave: 'validados', rotulo: 'Validados', indiceCor: 1 },
                { chave: 'meta', rotulo: 'Meta', indiceCor: 2 },
              ]}
            />
          </Coluna>
          <Coluna>
            <Grafico
              tipo="barras"
              titulo="Ranking por unidade"
              dados={DADOS_UNIDADES}
              series={[
                { chave: 'total', rotulo: 'Validados', indiceCor: 1 },
              ]}
            />
          </Coluna>
        </Colunas>
      </div>
    );
  }

  const titulos: Record<string, { titulo: string; icone: string }> = {
    'campanha-lancamentos': { titulo: 'Lançamentos', icone: 'plus' },
    'campanha-validacao': { titulo: 'Fila de validação', icone: 'check-circle' },
    'campanha-unidades': { titulo: 'Metas por unidade', icone: 'building' },
    'campanha-ganho': { titulo: 'Ganho real', icone: 'trending-up' },
    'campanha-bonificacoes': { titulo: 'Bonificações', icone: 'award' },
    'campanha-coordenadores': { titulo: 'Coordenadores', icone: 'users' },
  };

  const info = titulos[abaId] ?? { titulo: 'Campanha', icone: 'target' };

  return <EstadoVazio icone={info.icone} titulo={info.titulo} />;
}
