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
import { GRUPOS_PLANO, NATUREZAS } from '../servicos/codigosFinanceiro';
import type { ConfiguracaoFinanceiro, GrupoFinanceiro, NaturezaFinanceiro } from '../tipos';

export interface PropriedadesPlanoDeContas {
  cfg: ConfiguracaoFinanceiro;
  editando: boolean;
  salvando: boolean;
  erros: Record<string, string | undefined>;
  classeCartao?: string;
  atualizar: (f: (a: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void;
  limparErro: (chave: string) => void;
  chaveNova: (prefixo: string) => string;
}

const tipoDoGrupo = (g: GrupoFinanceiro) => (g === 'receita' ? 'receita' : 'despesa');

/** o plano de contas: um cartão por grupo, com as classes e as categorias de cada uma */
export function PlanoDeContas({ cfg, editando, salvando, erros: e, classeCartao, atualizar, limparErro, chaveNova }: PropriedadesPlanoDeContas) {
  const grupoDe = (classe: string) => cfg.classes.find((k) => k.chave === classe)?.grupo ?? 'despesa';
  const mudarClasse = (i: number, mudanca: Partial<ConfiguracaoFinanceiro['classes'][number]>) =>
    atualizar((a) => ({ ...a, classes: a.classes.map((x, idx) => (idx === i ? { ...x, ...mudanca } : x)) }));
  const mudarCategoria = (i: number, mudanca: Partial<ConfiguracaoFinanceiro['categorias'][number]>) =>
    atualizar((a) => ({ ...a, categorias: a.categorias.map((x, idx) => (idx === i ? { ...x, ...mudanca } : x)) }));

  return (
    <>
      {(Object.keys(GRUPOS_PLANO) as GrupoFinanceiro[]).map((grupo) => {
        const classes = cfg.classes.map((k, i) => ({ k, i })).filter(({ k }) => k.grupo === grupo);
        // a categoria muda para outra classe do mesmo tipo
        const destinos = cfg.classes
          .filter((k) => tipoDoGrupo(k.grupo) === tipoDoGrupo(grupo))
          .map((k) => ({ valor: k.chave, rotulo: `${GRUPOS_PLANO[k.grupo]} · ${k.rotulo || '—'}` }));
        return (
          <Cartao key={grupo} className={classeCartao}>
            <CabecalhoCartao
              titulo={GRUPOS_PLANO[grupo]}
              acoes={
                editando ? (
                  <Botao
                    variante="secundaria"
                    tamanho="sm"
                    icone="plus"
                    disabled={salvando}
                    onClick={() =>
                      atualizar((a) => ({ ...a, classes: [...a.classes, { chave: chaveNova('classe'), rotulo: '', grupo, ativo: true }] }))
                    }
                  >
                    Classe
                  </Botao>
                ) : undefined
              }
            />
            <CorpoCartao className="space-y-4">
              {classes.length === 0 && <p className="text-sm text-texto-suave">Nenhuma classe</p>}
              {classes.map(({ k, i }) => {
                const categorias = cfg.categorias.map((c, ci) => ({ c, ci })).filter(({ c }) => c.classe === k.chave);
                return (
                  <div key={k.chave} className="space-y-2">
                    {editando ? (
                      <LinhaListaEditavel
                        item={{ ...k, emUso: categorias.length > 0 }}
                        rotuloItem="Classe"
                        genero="f"
                        placeholder="Nome da classe"
                        salvando={salvando}
                        erro={e[`classes.${i}.rotulo`]}
                        aoMudarRotulo={(rotulo) => {
                          mudarClasse(i, { rotulo });
                          limparErro(`classes.${i}.rotulo`);
                        }}
                        aoMudarAtivo={(ativo) => mudarClasse(i, { ativo })}
                        aoRemover={() => atualizar((a) => ({ ...a, classes: a.classes.filter((_, idx) => idx !== i) }))}
                      />
                    ) : (
                      <p className={`text-sm font-semibold ${k.ativo ? 'text-texto' : 'text-texto-suave'}`}>{k.rotulo}</p>
                    )}
                    <ul className="space-y-2 border-l border-borda pl-4">
                      {categorias.map(({ c, ci }) =>
                        editando ? (
                          <li key={c.chave}>
                            <LinhaListaEditavel
                              item={c}
                              rotuloItem="Categoria"
                              genero="f"
                              placeholder="Nome da categoria"
                              salvando={salvando}
                              erro={e[`categorias.${ci}.rotulo`] ?? e[`categorias.${ci}.classe`]}
                              aoMudarRotulo={(rotulo) => {
                                mudarCategoria(ci, { rotulo });
                                limparErro(`categorias.${ci}.rotulo`);
                              }}
                              aoMudarAtivo={(ativo) => mudarCategoria(ci, { ativo })}
                              aoRemover={() => atualizar((a) => ({ ...a, categorias: a.categorias.filter((_, idx) => idx !== ci) }))}
                              extras={
                                <>
                                  <Selecao
                                    aria-label={`Natureza de ${c.rotulo || 'categoria'}`}
                                    className="w-32"
                                    valor={c.natureza}
                                    disabled={salvando}
                                    aoMudar={(v) => mudarCategoria(ci, { natureza: v as NaturezaFinanceiro })}
                                    opcoes={Object.entries(NATUREZAS).map(([valor, rotulo]) => ({ valor, rotulo }))}
                                  />
                                  {destinos.length > 1 && (
                                    <Selecao
                                      aria-label={`Classe de ${c.rotulo || 'categoria'}`}
                                      className="w-56"
                                      valor={c.classe}
                                      disabled={salvando}
                                      aoMudar={(v) => {
                                        mudarCategoria(ci, { classe: v, tipo: tipoDoGrupo(grupoDe(v)) });
                                        limparErro(`categorias.${ci}.classe`);
                                      }}
                                      opcoes={destinos}
                                    />
                                  )}
                                </>
                              }
                            />
                          </li>
                        ) : (
                          <LinhaListaLeitura
                            key={c.chave}
                            item={c}
                            genero="f"
                            extras={<span className="text-xs text-texto-suave">{NATUREZAS[c.natureza]}</span>}
                          />
                        ),
                      )}
                      {editando && (
                        <li>
                          <Botao
                            variante="fantasma"
                            tamanho="sm"
                            icone="plus"
                            disabled={salvando}
                            onClick={() =>
                              atualizar((a) => ({
                                ...a,
                                categorias: [
                                  ...a.categorias,
                                  {
                                    chave: chaveNova('cat'),
                                    rotulo: '',
                                    classe: k.chave,
                                    tipo: tipoDoGrupo(grupo),
                                    natureza: 'variavel',
                                    ativo: true,
                                    emUso: false,
                                  },
                                ],
                              }))
                            }
                          >
                            Categoria
                          </Botao>
                        </li>
                      )}
                    </ul>
                  </div>
                );
              })}
            </CorpoCartao>
            {grupo === 'despesa' && e.categorias && (
              <RodapeCartao>
                <p role="alert" className="text-sm text-perigo">
                  {e.categorias}
                </p>
              </RodapeCartao>
            )}
          </Cartao>
        );
      })}
    </>
  );
}
