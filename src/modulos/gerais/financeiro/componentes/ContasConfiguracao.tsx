import { Alternador, Botao, Campo, CampoLeitura, converterMoedaBrl, DetalheMesa, Dinheiro, formatarMoedaBrl, ListaMesa, useItemMesa } from '../../../../design-system';
import type { EdicaoCartao } from '../../../../design-system';
import { usosAutomaticos } from '../servicos/codigosFinanceiro';
import type { ConfiguracaoFinanceiro, ContaFinanceiro } from '../tipos';

export interface PropriedadesListaConfiguracao {
  cfg: ConfiguracaoFinanceiro;
  cartao: EdicaoCartao;
  erros: Record<string, string | undefined>;
  atualizar: (f: (a: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void;
  limparErro: (chave: string) => void;
  chaveNova: (prefixo: string) => string;
  /** tira o item e salva */
  remover: (f: (a: ConfiguracaoFinanceiro) => ConfiguracaoFinanceiro) => void;
}

/** o que é destinado ao item; sem nada, não aparece */
export function CampoUsos({ cfg, id }: { cfg: ConfiguracaoFinanceiro; id?: string }) {
  const usos = usosAutomaticos(cfg, id);
  return usos.length ? <CampoLeitura rotulo="Recebe os lançamentos de" valor={usos.join('\n')} preLinha /> : null;
}

/** as contas do escritório: bancos, caixa e a transitória */
export function ContasConfiguracao({ cfg, cartao, erros: e, atualizar, limparErro, chaveNova, remover }: PropriedadesListaConfiguracao) {
  const mesa = useItemMesa(cfg.contas, cartao.aoEditar);
  const c = mesa.escolhido;
  const i = c ? cfg.contas.indexOf(c) : -1;
  const mudar = (mudanca: Partial<ContaFinanceiro>) =>
    atualizar((a) => ({ ...a, contas: a.contas.map((x) => (x.chave === c?.chave ? { ...x, ...mudanca } : x)) }));

  return (
    <ListaMesa
      titulo="Contas"
      quantos={cfg.contas.length}
      escolhido={c?.chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio="Nenhuma conta"
      itens={cfg.contas.map((x) => ({ chave: x.chave, titulo: x.rotulo, icone: 'landmark', apoio: formatarMoedaBrl(x.saldoInicial), inativo: !x.ativo }))}
      acoes={
        cartao.podeEditar && (
          <Botao
            icone="plus"
            onClick={() => {
              const chave = chaveNova('conta');
              mesa.incluir(chave, () =>
                atualizar((a) => ({ ...a, contas: [...a.contas, { chave, rotulo: '', saldoInicial: 0, ativo: true, emUso: false }] })),
              );
            }}
          >
            Conta
          </Botao>
        )
      }
    >
      {c && (
        <DetalheMesa
          key={c.chave}
          {...cartao}
          tipo="Conta"
          titulo={c.rotulo}
          erroGeral={e.contas ?? cartao.erroGeral}
          destaque={
            <div className="mt-2">
              <p className="rotulo">Saldo inicial</p>
              <Dinheiro valor={c.saldoInicial} />
            </div>
          }
          emUso={c.emUso}
          aoRemover={c.id ? () => remover((a) => ({ ...a, contas: a.contas.filter((x) => x.chave !== c.chave) })) : undefined}
          aoFechar={mesa.fechar}
          leitura={
            <>
              <CampoLeitura rotulo="Situação" valor={c.ativo ? 'Ativa' : 'Desativada'} />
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
                  limparErro(`contas.${i}.rotulo`);
                }}
                erro={e[`contas.${i}.rotulo`]}
              />
              <Campo
                rotulo="Saldo inicial"
                tipo="moeda"
                disabled={cartao.salvando}
                valor={formatarMoedaBrl(c.saldoInicial)}
                aoMudar={(v) => mudar({ saldoInicial: converterMoedaBrl(v) ?? 0 })}
                erro={e[`contas.${i}.saldoInicial`]}
              />
              <Alternador rotulo="Ativa" ligado={c.ativo} desabilitado={cartao.salvando} aoMudar={(ativo) => mudar({ ativo })} />
            </>
          }
        />
      )}
    </ListaMesa>
  );
}
