import { Alternador, Botao, Campo, CampoLeitura, DetalheMesa, ListaMesa, Selecao, useItemMesa } from '../../../../design-system';
import type { CentroCusto } from '../tipos';
import { CampoUsos, type PropriedadesListaConfiguracao } from './ContasConfiguracao';

/** os centros de custo dos gastos; o ligado a uma região recebe os gastos automáticos dela */
export function CentrosDeCusto({ cfg, cartao, erros: e, atualizar, limparErro, chaveNova, remover }: PropriedadesListaConfiguracao) {
  const mesa = useItemMesa(cfg.centros, cartao.aoEditar);
  const c = mesa.escolhido;
  const i = c ? cfg.centros.indexOf(c) : -1;
  const mudar = (mudanca: Partial<CentroCusto>) =>
    atualizar((a) => ({ ...a, centros: a.centros.map((x) => (x.chave === c?.chave ? { ...x, ...mudanca } : x)) }));
  const nomeRegiao = (x: CentroCusto) => (x.regiao ? (cfg.regioes.find((r) => r.id === x.regiao)?.nome ?? '—') : 'Sem região');
  // a região já ligada a outro centro não aparece
  const regioesLivres = cfg.regioes.filter((r) => r.id === c?.regiao || !cfg.centros.some((x) => x.regiao === r.id));

  return (
    <ListaMesa
      titulo="Centros de custo"
      quantos={cfg.centros.length}
      escolhido={c?.chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio="Nenhum centro"
      itens={cfg.centros.map((x) => ({
        chave: x.chave,
        titulo: x.rotulo,
        // a região de mesmo nome não se repete na linha
        apoio: nomeRegiao(x) === x.rotulo ? undefined : nomeRegiao(x),
        inativo: !x.ativo,
      }))}
      acoes={
        cartao.podeEditar && (
          <Botao
            icone="plus"
            onClick={() => {
              const chave = chaveNova('centro');
              mesa.incluir(chave, () => atualizar((a) => ({ ...a, centros: [...a.centros, { chave, rotulo: '', regiao: null, ativo: true, emUso: false }] })));
            }}
          >
            Centro
          </Botao>
        )
      }
    >
      {c && (
        <DetalheMesa
          key={c.chave}
          {...cartao}
          tipo="Centro de custo"
          titulo={c.rotulo}
          erroGeral={e.centros ?? cartao.erroGeral}
          emUso={c.emUso}
          aoRemover={c.id ? () => remover((a) => ({ ...a, centros: a.centros.filter((x) => x.chave !== c.chave) })) : undefined}
          aoFechar={mesa.fechar}
          leitura={
            <>
              <CampoLeitura rotulo="Região" valor={nomeRegiao(c)} />
              <CampoLeitura rotulo="Situação" valor={c.ativo ? 'Ativo' : 'Desativado'} />
              <CampoUsos cfg={cfg} id={c.id} />
            </>
          }
          edicao={
            <>
              <Campo
                rotulo="Nome"
                maxCaracteres={80}
                autoFocus
                disabled={cartao.salvando}
                valor={c.rotulo}
                aoMudar={(rotulo) => {
                  mudar({ rotulo });
                  limparErro(`centros.${i}.rotulo`);
                }}
                erro={e[`centros.${i}.rotulo`]}
              />
              <Selecao
                rotulo="Região"
                valor={c.regiao ?? ''}
                disabled={cartao.salvando}
                aoMudar={(v) => {
                  mudar({ regiao: v || null });
                  limparErro(`centros.${i}.regiao`);
                }}
                opcoes={[{ valor: '', rotulo: 'Sem região' }, ...regioesLivres.map((r) => ({ valor: r.id, rotulo: r.nome }))]}
                erro={e[`centros.${i}.regiao`]}
              />
              <Alternador rotulo="Ativo" ligado={c.ativo} desabilitado={cartao.salvando} aoMudar={(ativo) => mudar({ ativo })} />
            </>
          }
        />
      )}
    </ListaMesa>
  );
}
