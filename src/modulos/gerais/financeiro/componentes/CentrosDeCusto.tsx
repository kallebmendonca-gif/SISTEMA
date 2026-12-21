import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  LinhaListaEditavel,
  LinhaListaLeitura,
  RodapeCartao,
  Selecao,
} from '../../../../design-system';
import type { CentroCusto, ConfiguracaoFinanceiro } from '../tipos';
import type { PropriedadesPlanoDeContas } from './PlanoDeContas';

/** os centros de custo dos gastos; o ligado a uma região recebe os gastos automáticos dela */
export function CentrosDeCusto({ cfg, editando, salvando, erros: e, classeCartao, atualizar, limparErro, chaveNova }: PropriedadesPlanoDeContas) {
  const mudar = (i: number, mudanca: Partial<CentroCusto>) =>
    atualizar((a: ConfiguracaoFinanceiro) => ({ ...a, centros: a.centros.map((x, idx) => (idx === i ? { ...x, ...mudanca } : x)) }));
  // a região já ligada a outro centro não aparece
  const regioesLivres = (c: CentroCusto) => cfg.regioes.filter((r) => r.id === c.regiao || !cfg.centros.some((x) => x.regiao === r.id));

  return (
    <Cartao className={classeCartao}>
      <CabecalhoCartao
        titulo="Centros de custo"
        acoes={
          editando ? (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={salvando}
              onClick={() =>
                atualizar((a) => ({
                  ...a,
                  centros: [...a.centros, { chave: chaveNova('centro'), rotulo: '', regiao: null, ativo: true, emUso: false }],
                }))
              }
            >
              Centro
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao>
        {cfg.centros.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum centro</p>
        ) : (
          <ul className="space-y-2">
            {cfg.centros.map((c, i) =>
              editando ? (
                <li key={c.chave}>
                  <LinhaListaEditavel
                    item={c}
                    rotuloItem="Centro de custo"
                    placeholder="Nome do centro"
                    salvando={salvando}
                    erro={e[`centros.${i}.rotulo`]}
                    aoMudarRotulo={(rotulo) => {
                      mudar(i, { rotulo });
                      limparErro(`centros.${i}.rotulo`);
                    }}
                    aoMudarAtivo={(ativo) => mudar(i, { ativo })}
                    aoRemover={() => atualizar((a) => ({ ...a, centros: a.centros.filter((_, idx) => idx !== i) }))}
                    extras={
                      <Selecao
                        aria-label={`Região de ${c.rotulo || 'centro'}`}
                        className="w-52"
                        valor={c.regiao ?? ''}
                        disabled={salvando}
                        aoMudar={(v) => {
                          mudar(i, { regiao: v || null });
                          limparErro(`centros.${i}.regiao`);
                        }}
                        opcoes={[{ valor: '', rotulo: 'Sem região' }, ...regioesLivres(c).map((r) => ({ valor: r.id, rotulo: r.nome }))]}
                        erro={e[`centros.${i}.regiao`]}
                      />
                    }
                  />
                </li>
              ) : (
                <LinhaListaLeitura
                  key={c.chave}
                  item={c}
                  extras={
                    c.regiao ? (
                      <span className="text-xs text-texto-suave">{cfg.regioes.find((r) => r.id === c.regiao)?.nome ?? '—'}</span>
                    ) : undefined
                  }
                />
              ),
            )}
          </ul>
        )}
      </CorpoCartao>
      {e.centros && (
        <RodapeCartao>
          <p role="alert" className="text-sm text-perigo">
            {e.centros}
          </p>
        </RodapeCartao>
      )}
    </Cartao>
  );
}
