import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoPagina,
  Campo,
  CartaoEditavel,
  converterMoedaBrl,
  Dica,
  EstadoCarregando,
  EstadoErro,
  formatarMoedaBrl,
  Selo,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
  Bloco,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { CentrosDeCusto } from '../componentes/CentrosDeCusto';
import { LancamentosAutomaticos } from '../componentes/LancamentosAutomaticos';
import { PlanoDeContas } from '../componentes/PlanoDeContas';
import { servicoFinanceiroApi } from '../servicos/servicoFinanceiroApi';
import type { ConfiguracaoFinanceiro } from '../tipos';

const VAZIA: ConfiguracaoFinanceiro = {
  contas: [],
  classes: [],
  categorias: [],
  centros: [],
  centroSede: null,
  regioes: [],
  modulos: [],
  produtos: [],
  ciclos: [],
  contaPorForma: {},
  categoriaPorModulo: {},
  categoriaPorParte: {},
  categoriaComissoes: null,
  categoriaPorFolha: {},
  modulosRecebimento: [],
  partesRecebimento: [],
  partesFolha: [],
};

const CARTOES = {
  contas: { titulo: 'Contas', erros: /^contas/ },
  plano: { titulo: 'Plano de contas', erros: /^(classes|categorias)/ },
  centros: { titulo: 'Centros de custo', erros: /^centros/ },
  entra: { titulo: 'Quando o cliente paga', erros: /^(contaPorForma|categoriaPorModulo|categoriaPorParte)/ },
  sai: { titulo: 'Quando o escritório paga a equipe', erros: /^(categoriaComissoes|categoriaPorFolha|centroSede)/ },
};

export default function TelaConfiguracaoFinanceiro() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('financeiro:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ConfiguracaoFinanceiro | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? VAZIA);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: salvar });
  const seq = useRef(0);

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoFinanceiroApi.obterConfiguracao());
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!original) return <EstadoCarregando />;

  const cfg = edicao.editando ? edicao.rascunho : original;
  const e = edicao.erros;
  const chaveNova = (prefixo: string) => {
    seq.current += 1;
    return `${prefixo}-novo-${seq.current}`;
  };

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const salvo = await servicoFinanceiroApi.salvarConfiguracao(rascunho);
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });
  }

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Financeiro', 'Configuração']}
        aoVoltar={() => irPara('/financeiro')}
      />

      <CartaoEditavel
        {...cartao('contas')}
        titulo="Contas"
        acoesCabecalho={
          cartao('contas').editando ? (
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={edicao.salvando}
              onClick={() =>
                edicao.atualizar((a) => ({
                  ...a,
                  contas: [...a.contas, { chave: chaveNova('conta'), rotulo: '', saldoInicial: 0, ativo: true, emUso: false }],
                }))
              }
            >
              Conta
            </Botao>
          ) : undefined
        }
        classNameCorpo="space-y-2.5"
      >
        {cfg.contas.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhuma conta</p>
        ) : cartao('contas').editando ? (
          cfg.contas.map((c, i) => (
            <Bloco key={c.chave} className="flex flex-wrap items-start gap-3">
              <Campo
                aria-label={`Nome da conta ${i + 1}`}
                maxCaracteres={80}
                placeholder="Nome da conta"
                className="min-w-48 flex-1"
                disabled={edicao.salvando}
                valor={c.rotulo}
                aoMudar={(v) => {
                  edicao.atualizar((a) => ({ ...a, contas: a.contas.map((x, idx) => (idx === i ? { ...x, rotulo: v } : x)) }));
                  edicao.limparErro(`contas.${i}.rotulo`);
                }}
                erro={e[`contas.${i}.rotulo`]}
              />
              <Campo
                aria-label={`Saldo inicial da conta ${i + 1}`}
                tipo="moeda"
                className="w-44"
                disabled={edicao.salvando}
                valor={formatarMoedaBrl(c.saldoInicial)}
                aoMudar={(v) =>
                  edicao.atualizar((a) => ({
                    ...a,
                    contas: a.contas.map((x, idx) => (idx === i ? { ...x, saldoInicial: converterMoedaBrl(v) ?? 0 } : x)),
                  }))
                }
                erro={e[`contas.${i}.saldoInicial`]}
              />
              <div className="flex h-10 items-center gap-3">
                <Alternador
                  ariaLabel={`Conta ativa ${c.rotulo || i + 1}`}
                  ligado={c.ativo}
                  desabilitado={edicao.salvando}
                  aoMudar={(v) =>
                    edicao.atualizar((a) => ({ ...a, contas: a.contas.map((x, idx) => (idx === i ? { ...x, ativo: v } : x)) }))
                  }
                />
                <div className="flex h-8 w-8 items-center justify-center">
                  {c.emUso ? (
                    <Dica rotulo="Em uso">Em uso</Dica>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label={`Remover conta ${c.rotulo || i + 1}`}
                      disabled={edicao.salvando}
                      onClick={() => edicao.atualizar((a) => ({ ...a, contas: a.contas.filter((_, idx) => idx !== i) }))}
                    />
                  )}
                </div>
              </div>
            </Bloco>
          ))
        ) : (
          <ul className="space-y-2">
            {cfg.contas.map((c) => (
              <Bloco key={c.chave}
                como="li" disposicao="linha" inativo={!c.ativo}
>
                <span className="font-medium">{c.rotulo}</span>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-texto-suave">{formatarMoedaBrl(c.saldoInicial)}</span>
                  {!c.ativo && <Selo tom="neutro">Inativa</Selo>}
                </div>
              </Bloco>
            ))}
          </ul>
        )}
        {e.contas && (
        <p role="alert" className="text-sm text-perigo">
            {e.contas}
          </p>
        )}
      </CartaoEditavel>

      <PlanoDeContas
        cfg={cfg}
        cartao={cartao('plano')}
        erros={e}
        atualizar={edicao.atualizar}
        limparErro={edicao.limparErro}
        chaveNova={chaveNova}
      />

      <CentrosDeCusto
        cfg={cfg}
        cartao={cartao('centros')}
        erros={e}
        atualizar={edicao.atualizar}
        limparErro={edicao.limparErro}
        chaveNova={chaveNova}
      />

      <LancamentosAutomaticos
        cfg={cfg}
        entra={cartao('entra')}
        sai={cartao('sai')}
        erros={e}
        atualizar={edicao.atualizar}
        limparErro={edicao.limparErro}
      />
    </div>
  );
}
