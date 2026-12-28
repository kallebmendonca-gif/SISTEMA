import { useState } from 'react';
import { Alternador, Botao, Campo, CampoLeitura, Chaves, DetalheMesa, ListaMesa, Selecao, useItemMesa } from '../../../../design-system';
import { CLASSIFICACOES, GRUPOS_PLANO, nomeConta, TIPOS_LANCAMENTO } from '../servicos/codigosFinanceiro';
import type { CategoriaFinanceiro, ClasseFinanceiro, ClassificacaoContabil, GrupoFinanceiro, TipoLancamento } from '../tipos';
import { CampoUsos, type PropriedadesListaConfiguracao } from './ContasConfiguracao';

/** o plano de contas: receitas, gastos e operações especiais; o grupo escolhido abre as suas contas */
export function PlanoDeContas({ cfg, cartao, erros: e, atualizar, limparErro, chaveNova, remover }: PropriedadesListaConfiguracao) {
  const { podeEditar, salvando } = cartao;
  const [aba, definirAba] = useState<GrupoFinanceiro>('receita');

  const classes = cfg.classes.filter((k) => k.grupo === aba);
  const daClasse = (k: ClasseFinanceiro) => cfg.categorias.filter((c) => c.classe === k.chave);
  const linhas = classes.flatMap((k) => [k, ...daClasse(k)]);
  const mesa = useItemMesa<ClasseFinanceiro | CategoriaFinanceiro>(linhas, cartao.aoEditar);

  const chave = mesa.escolhido?.chave;
  const ki = cfg.classes.findIndex((k) => k.chave === chave);
  const ci = cfg.categorias.findIndex((c) => c.chave === chave);
  const classe = ki >= 0 ? cfg.classes[ki] : undefined;
  const conta = ci >= 0 ? cfg.categorias[ci] : undefined;
  const grupoAtual = classe ?? cfg.classes.find((k) => k.chave === conta?.classe);
  // a conta muda para outro grupo da mesma aba
  const destinos = classes.map((k) => ({ valor: k.chave, rotulo: nomeConta(k) || '—' }));

  const mudarClasse = (mudanca: Partial<ClasseFinanceiro>) =>
    atualizar((a) => ({ ...a, classes: a.classes.map((x) => (x.chave === chave ? { ...x, ...mudanca } : x)) }));
  const mudarConta = (mudanca: Partial<CategoriaFinanceiro>) =>
    atualizar((a) => ({ ...a, categorias: a.categorias.map((x) => (x.chave === chave ? { ...x, ...mudanca } : x)) }));

  const incluirClasse = () => {
    const nova = chaveNova('classe');
    mesa.incluir(nova, () => atualizar((a) => ({ ...a, classes: [...a.classes, { chave: nova, codigo: '', rotulo: '', grupo: aba, ativo: true }] })));
  };
  const incluirConta = (naClasse: string) => {
    const nova = chaveNova('cat');
    mesa.incluir(nova, () =>
      atualizar((a) => ({
        ...a,
        categorias: [
          ...a.categorias,
          {
            chave: nova,
            codigo: '',
            rotulo: '',
            classe: naClasse,
            tipo: aba === 'receita' ? 'receita' : 'despesa',
            classificacao: null,
            resultado: aba !== 'especial',
            ativo: true,
            emUso: false,
          },
        ],
      })),
    );
  };

  return (
    <ListaMesa
      key={aba}
      titulo="Plano de contas"
      quantos={cfg.categorias.length}
      escolhido={chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio="Nenhum grupo"
      itens={classes.flatMap((k) => {
        const contas = daClasse(k);
        return [
          { chave: k.chave, titulo: k.rotulo, marca: k.codigo, icone: 'folder', inativo: !k.ativo, filhos: contas.length },
          ...contas.map((c) => ({
            chave: c.chave,
            titulo: c.rotulo,
            marca: c.codigo,
            icone: 'plus',
            pai: k.chave,
            inativo: !c.ativo,
            apoio: !c.resultado ? 'Fora do resultado' : c.classificacao ? CLASSIFICACOES[c.classificacao] : undefined,
          })),
        ];
      })}
      acoes={
        podeEditar && (
          <>
            <Botao variante="secundaria" icone="plus" onClick={incluirClasse}>
              Grupo
            </Botao>
            {grupoAtual?.id && (
              <Botao icone="plus" onClick={() => incluirConta(grupoAtual.chave)}>
                Conta
              </Botao>
            )}
          </>
        )
      }
      filtro={
        <Chaves
          rotulo="Parte do plano"
          valor={aba}
          aoMudar={(id) => id !== aba && mesa.limpar(() => definirAba(id))}
          opcoes={(Object.keys(GRUPOS_PLANO) as GrupoFinanceiro[]).map((id) => ({
            id,
            rotulo: `${GRUPOS_PLANO[id]} ${cfg.categorias.filter((c) => cfg.classes.find((k) => k.chave === c.classe)?.grupo === id).length}`,
          }))}
        />
      }
    >
      {classe && (
        <DetalheMesa
          key={classe.chave}
          {...cartao}
          tipo={classe.codigo ? `Grupo ${classe.codigo}` : 'Grupo'}
          titulo={classe.rotulo}
          emUso={daClasse(classe).length > 0}
          aoRemover={classe.id ? () => remover((a) => ({ ...a, classes: a.classes.filter((x) => x.chave !== classe.chave) })) : undefined}
          aoFechar={mesa.fechar}
          leitura={
            <>
              <CampoLeitura rotulo="Contas" valor={String(daClasse(classe).length)} tabular />
              <CampoLeitura rotulo="Situação" valor={classe.ativo ? 'Ativo' : 'Desativado'} />
            </>
          }
          edicao={
            <>
              <Campo
                rotulo="Nome"
                maxCaracteres={80}
                autoFocus
                disabled={salvando}
                valor={classe.rotulo}
                aoMudar={(rotulo) => {
                  mudarClasse({ rotulo });
                  limparErro(`classes.${ki}.rotulo`);
                }}
                erro={e[`classes.${ki}.rotulo`]}
              />
              <Alternador rotulo="Ativo" ligado={classe.ativo} desabilitado={salvando} aoMudar={(ativo) => mudarClasse({ ativo })} />
            </>
          }
        />
      )}
      {conta && (
        <DetalheMesa
          key={conta.chave}
          {...cartao}
          tipo={conta.codigo ? `Conta ${conta.codigo}` : 'Conta'}
          titulo={conta.rotulo}
          erroGeral={e.categorias ?? cartao.erroGeral}
          emUso={conta.emUso}
          aoRemover={conta.id ? () => remover((a) => ({ ...a, categorias: a.categorias.filter((x) => x.chave !== conta.chave) })) : undefined}
          aoFechar={mesa.fechar}
          leitura={
            <>
              <CampoLeitura rotulo="Grupo" valor={grupoAtual && nomeConta(grupoAtual)} />
              {aba === 'especial' && <CampoLeitura rotulo="Tipo" valor={TIPOS_LANCAMENTO[conta.tipo]} />}
              {conta.tipo === 'despesa' && (
                <CampoLeitura rotulo="Classificação contábil" valor={conta.classificacao ? CLASSIFICACOES[conta.classificacao] : 'Sem classificação'} />
              )}
              <CampoLeitura rotulo="Resultado" valor={conta.resultado ? 'Entra no resultado' : 'Fora do resultado'} />
              <CampoLeitura rotulo="Situação" valor={conta.ativo ? 'Ativa' : 'Desativada'} />
              <CampoUsos cfg={cfg} id={conta.id} />
            </>
          }
          edicao={
            <>
              <Campo
                rotulo="Nome"
                maxCaracteres={80}
                autoFocus
                disabled={salvando}
                valor={conta.rotulo}
                aoMudar={(rotulo) => {
                  mudarConta({ rotulo });
                  limparErro(`categorias.${ci}.rotulo`);
                }}
                erro={e[`categorias.${ci}.rotulo`]}
              />
              {destinos.length > 1 && (
                <Selecao
                  rotulo="Grupo"
                  valor={conta.classe}
                  disabled={salvando}
                  aoMudar={(v) => {
                    mudarConta({ classe: v });
                    limparErro(`categorias.${ci}.classe`);
                  }}
                  opcoes={destinos}
                  erro={e[`categorias.${ci}.classe`]}
                />
              )}
              {aba === 'especial' && !conta.emUso && (
                <Selecao
                  rotulo="Tipo"
                  valor={conta.tipo}
                  disabled={salvando}
                  aoMudar={(v) => mudarConta({ tipo: v as TipoLancamento, ...(v === 'receita' ? { classificacao: null } : {}) })}
                  opcoes={Object.entries(TIPOS_LANCAMENTO).map(([valor, rotulo]) => ({ valor, rotulo }))}
                />
              )}
              {conta.tipo === 'despesa' && (
                <Selecao
                  rotulo="Classificação contábil"
                  valor={conta.classificacao ?? ''}
                  disabled={salvando}
                  aoMudar={(v) => {
                    mudarConta({ classificacao: (v || null) as ClassificacaoContabil | null });
                    limparErro(`categorias.${ci}.classificacao`);
                  }}
                  opcoes={[{ valor: '', rotulo: 'Sem classificação' }, ...Object.entries(CLASSIFICACOES).map(([valor, rotulo]) => ({ valor, rotulo }))]}
                  erro={e[`categorias.${ci}.classificacao`]}
                />
              )}
              <Alternador rotulo="Entra no resultado" ligado={conta.resultado} desabilitado={salvando} aoMudar={(resultado) => mudarConta({ resultado })} />
              <Alternador rotulo="Ativa" ligado={conta.ativo} desabilitado={salvando} aoMudar={(ativo) => mudarConta({ ativo })} />
            </>
          }
        />
      )}
    </ListaMesa>
  );
}
