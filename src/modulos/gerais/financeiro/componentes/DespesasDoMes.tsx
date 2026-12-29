import { useState } from 'react';
import { Chaves, Dinheiro, Flor, formatarMoedaBrl, Icone, Painel } from '../../../../design-system';
import { dentroDaPetala, petalasDe, variacao, type CorteGastos } from '../servicos/gastos';
import type { GastoMes } from '../tipos';

const nomeDoMes = (mes: string, menos = 0) => {
  const [ano, m] = mes.split('-').map(Number);
  return new Date(ano, m - 1 - menos, 1).toLocaleDateString('pt-BR', { month: 'long' });
};

/** o que se gastou no mês, em quê e onde, contra o mês anterior */
export function DespesasDoMes({ mes, itens }: { mes: string; itens: GastoMes[] }) {
  const [corte, definirCorte] = useState<CorteGastos>('grupo');
  const [ativa, definirAtiva] = useState('');
  const petalas = petalasDe(itens, corte);
  const escolhida = petalas.find((p) => p.id === ativa);
  const atual = petalas.reduce((s, p) => s + p.atual, 0);
  const anterior = petalas.reduce((s, p) => s + p.anterior, 0);
  const mudou = variacao(atual, anterior);
  const nomeAnterior = nomeDoMes(mes, 1);
  const linhas = escolhida ? dentroDaPetala(itens, corte, escolhida.id) : petalas;

  return (
    <Painel
      titulo={`Despesas de ${nomeDoMes(mes)}`}
      acoes={
        <Chaves
          rotulo="Dividir por"
          valor={corte}
          aoMudar={(c) => {
            definirCorte(c);
            definirAtiva('');
          }}
          opcoes={[
            { id: 'grupo', rotulo: 'Grupo' },
            { id: 'centro', rotulo: 'Centro de custo' },
          ]}
        />
      }
    >
      <div className="mt-1">
        <Dinheiro valor={atual} tamanho="md" />
        {mudou !== null && (
          <span className="ml-2 text-sm text-texto-suave">
            {mudou > 0 ? '+' : ''}
            {mudou}% sobre {nomeAnterior}
          </span>
        )}
      </div>
      {!petalas.length ? (
        <p className="nova-vazio">Nenhuma despesa</p>
      ) : (
        <div className="nova-despesas">
          <div>
            <Flor partes={petalas} ativa={ativa} aoEscolher={(id) => definirAtiva((a) => (a === id ? '' : id))} />
            <p>
              <i aria-hidden="true" />
              {nomeAnterior}
            </p>
          </div>
          <div>
            {escolhida && (
              <header>
                <span>
                  <strong>{escolhida.rotulo}</strong>
                  <small>
                    {formatarMoedaBrl(escolhida.atual)} · {nomeAnterior} {formatarMoedaBrl(escolhida.anterior)}
                  </small>
                </span>
                <button type="button" aria-label="Voltar a todas" onClick={() => definirAtiva('')}>
                  <Icone nome="x" tamanho={16} />
                </button>
              </header>
            )}
            <ul>
              {linhas.map((p, i) => (
                <li key={p.id}>
                  {escolhida ? (
                    <div>
                      <span>{p.rotulo}</span>
                      <b>{formatarMoedaBrl(p.atual)}</b>
                    </div>
                  ) : (
                    <button type="button" onClick={() => definirAtiva(p.id)}>
                      <i aria-hidden="true" data-petala={i} />
                      <span>{p.rotulo}</span>
                      <b>{formatarMoedaBrl(p.atual)}</b>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Painel>
  );
}
