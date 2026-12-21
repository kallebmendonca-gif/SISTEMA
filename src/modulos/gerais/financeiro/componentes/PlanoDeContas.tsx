import { useState } from 'react';
import {
  Abas,
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  LinhaListaEditavel,
  LinhaListaLeitura,
  RodapeCartao,
  Selecao,
  Selo,
} from '../../../../design-system';
import { CLASSIFICACOES, GRUPOS_PLANO, nomeConta, TIPOS_LANCAMENTO } from '../servicos/codigosFinanceiro';
import type { CategoriaFinanceiro, ClasseFinanceiro, ClassificacaoContabil, ConfiguracaoFinanceiro, GrupoFinanceiro, TipoLancamento } from '../tipos';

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

/** o plano de contas: receitas, gastos e operações especiais; cada grupo abre as suas contas */
export function PlanoDeContas({ cfg, editando, salvando, erros: e, classeCartao, atualizar, limparErro, chaveNova }: PropriedadesPlanoDeContas) {
  const [aba, definirAba] = useState<GrupoFinanceiro>('receita');
  const [abertos, definirAbertos] = useState<Record<string, boolean>>({});

  const mudarClasse = (i: number, mudanca: Partial<ClasseFinanceiro>) =>
    atualizar((a) => ({ ...a, classes: a.classes.map((x, idx) => (idx === i ? { ...x, ...mudanca } : x)) }));
  const mudarCategoria = (i: number, mudanca: Partial<CategoriaFinanceiro>) =>
    atualizar((a) => ({ ...a, categorias: a.categorias.map((x, idx) => (idx === i ? { ...x, ...mudanca } : x)) }));

  const erroDaCategoria = (i: number) => e[`categorias.${i}.rotulo`] ?? e[`categorias.${i}.classe`];
  const temErro = (k: ClasseFinanceiro, i: number) =>
    Boolean(e[`classes.${i}.rotulo`]) ||
    cfg.categorias.some((c, ci) => c.classe === k.chave && (erroDaCategoria(ci) || e[`categorias.${ci}.classificacao`]));
  const classes = cfg.classes.map((k, i) => ({ k, i })).filter(({ k }) => k.grupo === aba);
  // a conta muda para outro grupo da mesma aba
  const destinos = classes.map(({ k }) => ({ valor: k.chave, rotulo: nomeConta(k) || '—' }));

  const incluirClasse = () => {
    const chave = chaveNova('classe');
    definirAbertos((x) => ({ ...x, [chave]: true }));
    atualizar((a) => ({ ...a, classes: [...a.classes, { chave, codigo: '', rotulo: '', grupo: aba, ativo: true }] }));
  };
  const incluirCategoria = (classe: string) =>
    atualizar((a) => ({
      ...a,
      categorias: [
        ...a.categorias,
        {
          chave: chaveNova('cat'),
          codigo: '',
          rotulo: '',
          classe,
          tipo: aba === 'receita' ? 'receita' : 'despesa',
          classificacao: null,
          resultado: aba !== 'especial',
          ativo: true,
          emUso: false,
        },
      ],
    }));

  const extrasEdicao = (c: CategoriaFinanceiro, ci: number) => (
    <>
      {aba === 'especial' && !c.emUso && (
        <Selecao
          aria-label={`Tipo de ${c.rotulo || 'conta'}`}
          className="w-32"
          valor={c.tipo}
          disabled={salvando}
          aoMudar={(v) => mudarCategoria(ci, { tipo: v as TipoLancamento, ...(v === 'receita' ? { classificacao: null } : {}) })}
          opcoes={Object.entries(TIPOS_LANCAMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))}
        />
      )}
      {c.tipo === 'despesa' && (
        <Selecao
          aria-label={`Classificação contábil de ${c.rotulo || 'conta'}`}
          className="w-44"
          valor={c.classificacao ?? ''}
          disabled={salvando}
          aoMudar={(v) => {
            mudarCategoria(ci, { classificacao: (v || null) as ClassificacaoContabil | null });
            limparErro(`categorias.${ci}.classificacao`);
          }}
          opcoes={[{ valor: '', rotulo: 'Sem classificação' }, ...Object.entries(CLASSIFICACOES).map(([valor, rotulo]) => ({ valor, rotulo }))]}
          erro={e[`categorias.${ci}.classificacao`]}
        />
      )}
      <Selecao
        aria-label={`Resultado de ${c.rotulo || 'conta'}`}
        className="w-44"
        valor={c.resultado ? 'sim' : 'nao'}
        disabled={salvando}
        aoMudar={(v) => mudarCategoria(ci, { resultado: v === 'sim' })}
        opcoes={[
          { valor: 'sim', rotulo: 'Entra no resultado' },
          { valor: 'nao', rotulo: 'Fora do resultado' },
        ]}
      />
      {destinos.length > 1 && (
        <Selecao
          aria-label={`Grupo de ${c.rotulo || 'conta'}`}
          className="w-52"
          valor={c.classe}
          disabled={salvando}
          aoMudar={(v) => {
            mudarCategoria(ci, { classe: v });
            limparErro(`categorias.${ci}.classe`);
          }}
          opcoes={destinos}
        />
      )}
    </>
  );

  return (
    <Cartao className={classeCartao}>
      <CabecalhoCartao
        titulo="Plano de contas"
        acoes={
          editando ? (
            <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={salvando} onClick={incluirClasse}>
              Grupo
            </Botao>
          ) : undefined
        }
      />
      <CorpoCartao className="space-y-4">
        <Abas
          itens={(Object.keys(GRUPOS_PLANO) as GrupoFinanceiro[]).map((id) => ({
            id,
            rotulo: GRUPOS_PLANO[id],
            contador: cfg.categorias.filter((c) => cfg.classes.find((k) => k.chave === c.classe)?.grupo === id).length,
          }))}
          ativa={aba}
          aoSelecionar={(id) => definirAba(id as GrupoFinanceiro)}
        />
        {classes.length === 0 && <p className="text-sm text-texto-suave">Nenhum grupo</p>}
        <ul className="space-y-2">
          {classes.map(({ k, i }) => {
            const categorias = cfg.categorias.map((c, ci) => ({ c, ci })).filter(({ c }) => c.classe === k.chave);
            const aberto = Boolean(abertos[k.chave]) || temErro(k, i);
            return (
              <li key={k.chave} className="space-y-2">
                <Botao
                  variante="fantasma"
                  className="w-full justify-start"
                  icone={aberto ? 'chevron-down' : 'chevron-right'}
                  aria-expanded={aberto}
                  onClick={() => definirAbertos((x) => ({ ...x, [k.chave]: !aberto }))}
                >
                  <span className={`truncate ${k.ativo ? 'text-texto' : 'text-texto-suave'}`}>{nomeConta(k) || 'Grupo novo'}</span>
                  <span className="ml-2 text-xs font-normal tabular-nums text-texto-suave">{categorias.length}</span>
                </Botao>
                {aberto && (
                  <div className="space-y-2 pl-4">
                    {editando && (
                      <LinhaListaEditavel
                        item={{ ...k, emUso: categorias.length > 0 }}
                        rotuloItem="Grupo"
                        placeholder="Nome do grupo"
                        salvando={salvando}
                        erro={e[`classes.${i}.rotulo`]}
                        aoMudarRotulo={(rotulo) => {
                          mudarClasse(i, { rotulo });
                          limparErro(`classes.${i}.rotulo`);
                        }}
                        aoMudarAtivo={(ativo) => mudarClasse(i, { ativo })}
                        aoRemover={() => atualizar((a) => ({ ...a, classes: a.classes.filter((_, idx) => idx !== i) }))}
                      />
                    )}
                    <ul className="space-y-2 border-l border-borda pl-4">
                      {categorias.map(({ c, ci }) =>
                        editando ? (
                          <li key={c.chave}>
                            <LinhaListaEditavel
                              item={c}
                              rotuloItem="Conta"
                              genero="f"
                              placeholder="Nome da conta"
                              salvando={salvando}
                              erro={erroDaCategoria(ci)}
                              aoMudarRotulo={(rotulo) => {
                                mudarCategoria(ci, { rotulo });
                                limparErro(`categorias.${ci}.rotulo`);
                              }}
                              aoMudarAtivo={(ativo) => mudarCategoria(ci, { ativo })}
                              aoRemover={() => atualizar((a) => ({ ...a, categorias: a.categorias.filter((_, idx) => idx !== ci) }))}
                              extras={extrasEdicao(c, ci)}
                            />
                          </li>
                        ) : (
                          <LinhaListaLeitura
                            key={c.chave}
                            item={{ ...c, rotulo: nomeConta(c) }}
                            genero="f"
                            extras={
                              <>
                                {aba === 'especial' && <span className="text-xs text-texto-suave">{TIPOS_LANCAMENTO[c.tipo]}</span>}
                                {c.classificacao && <span className="text-xs text-texto-suave">{CLASSIFICACOES[c.classificacao]}</span>}
                                {!c.resultado && (
                                  <Selo tom="info" semIcone>
                                    Fora do resultado
                                  </Selo>
                                )}
                              </>
                            }
                          />
                        ),
                      )}
                      {editando && (
                        <li>
                          <Botao variante="fantasma" tamanho="sm" icone="plus" disabled={salvando} onClick={() => incluirCategoria(k.chave)}>
                            Conta
                          </Botao>
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CorpoCartao>
      {e.categorias && (
        <RodapeCartao>
          <p role="alert" className="text-sm text-perigo">
            {e.categorias}
          </p>
        </RodapeCartao>
      )}
    </Cartao>
  );
}
