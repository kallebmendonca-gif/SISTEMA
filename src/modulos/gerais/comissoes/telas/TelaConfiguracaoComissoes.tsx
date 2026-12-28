import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  MesaFormulario,
  Selecao,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { formatarNumeroParaCampoMoeda, parsearMoedaBrl } from '../../rh/servicos/regrasEquipe';
import {
  BASES,
  GATILHOS,
  RECEBE,
  servicoComissoesApi,
  type BaseMeta,
  type ConfigComissoes,
  type ConfiguracaoComissoes,
  type GatilhoComissao,
  type RecebeComissao,
} from '../servicos/servicoComissoesApi';

interface RegraEditavel {
  chave: string;
  cargoId: string;
  /** '' = todos os produtos */
  produto: string;
  gatilho: GatilhoComissao | '';
  recebe: RecebeComissao;
  tipo: 'valor' | 'percentual';
  valor: string;
  ativo: boolean;
}
interface FaixaEditavel {
  percentual: string;
  valor: string;
}
interface MetaEditavel {
  chave: string;
  cargoId: string;
  base: BaseMeta | '';
  meta: string;
  faixas: FaixaEditavel[];
  soComFaixa: boolean;
}
interface Rascunho {
  regras: RegraEditavel[];
  metas: MetaEditavel[];
  diaFechamento: string;
  diaPagamento: string;
  cancelamentoDesconta: boolean;
  cancelamentoMeta: boolean;
}
const VAZIO: Rascunho = { regras: [], metas: [], diaFechamento: '0', diaPagamento: '10', cancelamentoDesconta: true, cancelamentoMeta: true };

const numeroCampo = (n: number) => String(n).replace('.', ',');
const lerNumero = (t: string) => Number(t.trim().replace(/\./g, '').replace(',', '.'));
const FAIXAS_PADRAO: FaixaEditavel[] = [70, 80, 90, 100].map((p) => ({ percentual: String(p), valor: '' }));
const OPCOES_FECHAMENTO = [
  { valor: '0', rotulo: 'Último dia do mês' },
  ...Array.from({ length: 28 }, (_, i) => ({ valor: String(i + 1), rotulo: `Dia ${i + 1}` })),
];
const OPCOES_PAGAMENTO = Array.from({ length: 28 }, (_, i) => ({ valor: String(i + 1), rotulo: `Dia ${i + 1}` }));
const rotuloGatilho = (g: string) => GATILHOS.find((x) => x.valor === g)?.rotulo ?? g;
const rotuloBase = (b: string) => BASES.find((x) => x.valor === b)?.rotulo ?? b;
const rotuloRecebe = (r: string) => RECEBE.find((x) => x.valor === r)?.rotulo ?? r;

function paraRascunho(c: Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'>): Rascunho {
  return {
    regras: c.regras.map((r, i) => ({
      chave: `regra-${i}`,
      cargoId: r.cargoId,
      produto: r.produto ?? '',
      gatilho: r.gatilho,
      recebe: r.recebe,
      tipo: r.tipo,
      valor: r.tipo === 'valor' ? formatarNumeroParaCampoMoeda(r.valor) : numeroCampo(r.valor),
      ativo: r.ativo,
    })),
    metas: c.metas.map((m, i) => ({
      chave: `meta-${i}`,
      cargoId: m.cargoId,
      base: m.base,
      meta: m.meta === null ? '' : String(m.meta),
      faixas: m.faixas.map((f) => ({ percentual: String(f.percentual), valor: formatarNumeroParaCampoMoeda(f.valor) })),
      soComFaixa: m.soComFaixa,
    })),
    diaFechamento: String(c.config.diaFechamento),
    diaPagamento: String(c.config.diaPagamento),
    cancelamentoDesconta: c.config.cancelamentoDesconta,
    cancelamentoMeta: c.config.cancelamentoMeta,
  };
}

const CARTOES = {
  regras: { titulo: 'Regras', erros: /^regras/ },
  metas: { titulo: 'Faixas da meta', erros: /^metas/ },
  datas: { titulo: 'Datas e cancelamento', erros: /^config/ },
};

type Secao = keyof typeof CARTOES;

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Quanto se paga',
    secoes: [
      { id: 'regras', rotulo: 'Regras', icone: 'wallet' },
      { id: 'metas', rotulo: 'Faixas da meta', icone: 'target' },
    ],
  },
  { titulo: 'Quando se paga', secoes: [{ id: 'datas', rotulo: 'Datas e cancelamento', icone: 'calendar' }] },
];
const chaveApi = (campo: string) => (campo === 'cargoId' ? 'cargo_id' : campo);

/** Configuração das comissões: regras (cargo × produto × momento), faixas da meta por cargo, datas e cancelamento. */
export default function TelaConfiguracaoComissoes() {
  const podeEditar = usePermissao('comissoes:regra:editar');
  const { notificar } = useAviso();
  const { irPara } = useNavegacao();

  const [dados, definirDados] = useState<ConfiguracaoComissoes | null>(null);
  const [original, definirOriginal] = useState<Rascunho | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? VAZIO);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  async function carregar() {
    definirErroCarga(null);
    try {
      const c = await servicoComissoesApi.obter();
      definirDados(c);
      definirOriginal(paraRascunho(c));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  const r = edicao.editando ? edicao.rascunho : (original ?? VAZIO);
  const cargos = dados?.cargos ?? [];
  const produtos = dados?.produtos ?? [];
  const travado = edicao.salvando;
  const nomeCargo = (id: string) => cargos.find((c) => c.id === id)?.nome ?? '—';
  const nomeProduto = (id: string) => (id ? produtos.find((p) => p.id === id)?.nome ?? id : 'Todos');
  const opcoesCargo = cargos.filter((c) => c.ativo).map((c) => ({ valor: c.id, rotulo: c.nome }));
  const opcoesProduto = [{ valor: '', rotulo: 'Todos' }, ...produtos.filter((p) => p.ativo).map((p) => ({ valor: p.id, rotulo: p.nome }))];
  const erro = (k: string) => edicao.erros[k];

  async function salvar(mudanca: (a: Rascunho) => Rascunho = (a) => a): Promise<boolean> {
    const rascunho = mudanca(edicao.rascunho);
    const faltas: Record<string, string> = {};
    const regras = rascunho.regras.map((x, i) => {
      const valor = x.tipo === 'valor' ? parsearMoedaBrl(x.valor) : lerNumero(x.valor);
      if (!x.cargoId) faltas[`regras.${i}.cargo_id`] = 'Escolha o cargo.';
      if (!x.gatilho) faltas[`regras.${i}.gatilho`] = 'Escolha o momento.';
      else if (x.recebe === 'fechador' && x.gatilho === 'assinatura') faltas[`regras.${i}.gatilho`] = 'Quem fecha a pasta recebe no fechamento da pasta.';
      if (!(valor > 0) || (x.tipo === 'percentual' && valor > 100))
        faltas[`regras.${i}.valor`] = x.tipo === 'percentual' ? 'De 0,01 a 100%.' : 'Informe o valor.';
      return { cargoId: x.cargoId, produto: x.produto || null, gatilho: x.gatilho as GatilhoComissao, recebe: x.recebe, tipo: x.tipo, valor, ativo: x.ativo };
    });
    const metas = rascunho.metas.map((m, i) => {
      if (!m.cargoId) faltas[`metas.${i}.cargo_id`] = 'Escolha o cargo.';
      if (!m.base) faltas[`metas.${i}.base`] = 'Escolha a base.';
      const meta = m.base === 'produtos_proprios' ? null : Number(m.meta);
      if (m.base && m.base !== 'produtos_proprios' && !(Number.isInteger(meta) && (meta ?? 0) >= 1))
        faltas[`metas.${i}.meta`] = 'Informe a meta.';
      if (!m.faixas.length) faltas[`metas.${i}.faixas`] = 'De 1 a 6 faixas.';
      const faixas = m.faixas.map((f, j) => {
        const percentual = Number(f.percentual);
        const valor = parsearMoedaBrl(f.valor);
        if (!Number.isInteger(percentual) || percentual < 1 || percentual > 300) faltas[`metas.${i}.faixas.${j}.percentual`] = 'De 1 a 300.';
        else if (j > 0 && percentual <= Number(m.faixas[j - 1].percentual)) faltas[`metas.${i}.faixas.${j}.percentual`] = 'Maior que a anterior.';
        if (!(valor > 0)) faltas[`metas.${i}.faixas.${j}.valor`] = 'Informe o valor.';
        return { percentual, valor };
      });
      return { cargoId: m.cargoId, base: m.base as BaseMeta, meta, faixas, soComFaixa: m.soComFaixa };
    });
    if (Object.keys(faltas).length) {
      edicao.definirErros(faltas);
      return false;
    }
    const config: ConfigComissoes = {
      diaFechamento: Number(rascunho.diaFechamento),
      diaPagamento: Number(rascunho.diaPagamento),
      cancelamentoDesconta: rascunho.cancelamentoDesconta,
      cancelamentoMeta: rascunho.cancelamentoMeta,
    };
    return edicao.executarSalvamento(async () => {
      const salvo = await servicoComissoesApi.salvar({ regras, metas, config });
      const novo = paraRascunho(salvo);
      definirOriginal(novo);
      notificar({ tom: 'sucesso', titulo: 'Comissões salvas' });
      return novo;
    });
  }

  const comuns = { erros: edicao.erros, limparErro: edicao.limparErro };
  const valorRegra = (x: RegraEditavel) => (x.tipo === 'valor' ? formatarMoedaBrl(parsearMoedaBrl(x.valor)) : `${x.valor || '0'}% do produto`);

  return (
    <PaginaConfiguracao
      trilha={['Comissões']}
      aoVoltar={() => irPara('/comissoes')}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) =>
        secao === 'regras' ? (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Regras"
            tipo="Regra"
            genero="f"
            vazio="Nenhuma regra"
            lista="regras"
            chaveErro={(i, campo) => `regras.${i}.${chaveApi(campo)}`}
            nome={(x) => (x.cargoId ? nomeCargo(x.cargoId) : 'Regra nova')}
            itens={r.regras}
            cartao={cartao('regras')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, regras: f(a.regras) }))}
            novo={(chave) => ({ chave, cargoId: '', produto: '', gatilho: '' as const, recebe: 'vendedor' as RecebeComissao, tipo: 'valor' as const, valor: '', ativo: true })}
            remover={(chave) => salvar((a) => ({ ...a, regras: a.regras.filter((x) => x.chave !== chave) }))}
            linha={(x) => ({ apoio: `${x.produto ? nomeProduto(x.produto) : 'Todos os produtos'} · ${valorRegra(x)}` })}
            destaque={(x) => (
              <div className="mt-2">
                <p className="rotulo">Valor</p>
                <p className="nova-dinheiro">{valorRegra(x)}</p>
              </div>
            )}
            leitura={(x) => (
              <>
                <CampoLeitura rotulo="Produto" valor={nomeProduto(x.produto)} />
                <CampoLeitura rotulo="Momento" valor={rotuloGatilho(x.gatilho)} />
                <CampoLeitura rotulo="Recebe" valor={rotuloRecebe(x.recebe)} />
              </>
            )}
            edicao={(x, ed) => (
              <>
                <Selecao rotulo="Cargo" obrigatorio placeholder="Escolha" disabled={travado} valor={x.cargoId}
                  aoMudar={(cargoId) => ed.mudar({ cargoId })} opcoes={opcoesCargo} erro={ed.erro('cargoId')} />
                <Selecao rotulo="Produto" disabled={travado} valor={x.produto}
                  aoMudar={(produto) => ed.mudar({ produto })} opcoes={opcoesProduto} erro={ed.erro('produto')} />
                <Selecao rotulo="Momento" obrigatorio placeholder="Escolha" disabled={travado} valor={x.gatilho}
                  aoMudar={(g) => ed.mudar({ gatilho: g as GatilhoComissao })} opcoes={GATILHOS} erro={ed.erro('gatilho')} />
                <Selecao rotulo="Recebe" obrigatorio disabled={travado} valor={x.recebe}
                  aoMudar={(v) => ed.mudar({ recebe: v as RecebeComissao })} opcoes={RECEBE} erro={ed.erro('recebe')} />
                <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3">
                  <Selecao rotulo="Tipo" disabled={travado} valor={x.tipo}
                    aoMudar={(t) => ed.mudar({ tipo: t as RegraEditavel['tipo'], valor: '' })}
                    opcoes={[{ valor: 'valor', rotulo: 'R$' }, { valor: 'percentual', rotulo: '%' }]} />
                  {x.tipo === 'valor' ? (
                    <Campo rotulo="Valor" obrigatorio tipo="moeda" disabled={travado} valor={x.valor}
                      aoMudar={(valor) => ed.mudar({ valor })} erro={ed.erro('valor')} />
                  ) : (
                    <Campo rotulo="Percentual" obrigatorio caixa="livre" inputMode="decimal" maxCaracteres={6} disabled={travado}
                      valor={x.valor} aoMudar={(valor) => ed.mudar({ valor: valor.replace(/[^\d,]/g, '') })} erro={ed.erro('valor')} />
                  )}
                </div>
              </>
            )}
          />
        ) : secao === 'metas' ? (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Faixas da meta"
            tipo="Cargo"
            vazio="Nenhuma faixa"
            lista="metas"
            chaveErro={(i, campo) => `metas.${i}.${chaveApi(campo)}`}
            nome={(m) => (m.cargoId ? nomeCargo(m.cargoId) : 'Cargo novo')}
            itens={r.metas}
            cartao={cartao('metas')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, metas: f(a.metas) }))}
            novo={(chave) => ({ chave, cargoId: '', base: '' as const, meta: '', faixas: FAIXAS_PADRAO, soComFaixa: false })}
            remover={(chave) => salvar((a) => ({ ...a, metas: a.metas.filter((x) => x.chave !== chave) }))}
            linha={(m) => ({ icone: 'target', apoio: `${m.faixas.length} ${m.faixas.length === 1 ? 'faixa' : 'faixas'}` })}
            leitura={(m) => {
              const meta = m.base === 'produtos_proprios' ? null : Number(m.meta) || null;
              return (
                <>
                  <CampoLeitura rotulo="Base" valor={rotuloBase(m.base)} />
                  <CampoLeitura rotulo="Meta" valor={meta === null ? 'Da tela de Metas' : meta} tabular />
                  {m.faixas.map((f) => {
                    const valor = parsearMoedaBrl(f.valor);
                    const marco = meta === null ? null : Math.round((meta * Number(f.percentual)) / 100);
                    return (
                      <CampoLeitura
                        key={f.percentual}
                        rotulo={`Faixa de ${f.percentual}%`}
                        tabular
                        valor={marco === null ? `marco × ${formatarMoedaBrl(valor)}` : `${marco} × ${formatarMoedaBrl(valor)} = ${formatarMoedaBrl(marco * valor)}`}
                      />
                    );
                  })}
                  {m.soComFaixa && <CampoLeitura rotulo="Regras" valor="Só paga a partir da 1ª faixa" />}
                </>
              );
            }}
            edicao={(m, ed) => {
              const mudarFaixa = (j: number, mudanca: Partial<FaixaEditavel>) => {
                ed.mudar({ faixas: m.faixas.map((f, k) => (k === j ? { ...f, ...mudanca } : f)) });
                edicao.limparErro(...Object.keys(mudanca).map((c) => `metas.${ed.indice}.faixas.${j}.${c}`));
              };
              return (
                <>
                  <Selecao rotulo="Cargo" obrigatorio placeholder="Escolha" disabled={travado} valor={m.cargoId}
                    aoMudar={(cargoId) => ed.mudar({ cargoId })} opcoes={opcoesCargo} erro={ed.erro('cargoId')} />
                  <Selecao rotulo="Base" obrigatorio placeholder="Escolha" disabled={travado} valor={m.base}
                    aoMudar={(b) => ed.mudar({ base: b as BaseMeta, meta: b === 'produtos_proprios' ? '' : m.meta })}
                    opcoes={BASES} erro={ed.erro('base')} />
                  {m.base === 'produtos_proprios' ? (
                    <CampoLeitura rotulo="Meta" valor="Da tela de Metas" />
                  ) : (
                    <Campo rotulo="Meta" obrigatorio tipo="numero" disabled={travado || !m.base} valor={m.meta}
                      aoMudar={(meta) => ed.mudar({ meta })} erro={ed.erro('meta')} />
                  )}
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-texto">Faixas</p>
                    {m.faixas.map((f, j) => (
                      <div key={j} className="grid grid-cols-[5rem_auto_minmax(0,1fr)_auto] items-start gap-2">
                        <Campo aria-label={`Faixa ${j + 1} (%)`} tipo="numero" disabled={travado} valor={f.percentual}
                          aoMudar={(percentual) => mudarFaixa(j, { percentual })} erro={ed.erro(`faixas.${j}.percentual`)} />
                        <span className="pt-2.5 text-sm text-texto-suave">%</span>
                        <Campo aria-label={`Valor da faixa ${j + 1}`} tipo="moeda" disabled={travado} valor={f.valor}
                          aoMudar={(valor) => mudarFaixa(j, { valor })} erro={ed.erro(`faixas.${j}.valor`)} />
                        {m.faixas.length > 1 && (
                          <Botao variante="fantasma" icone="trash" apenasIcone aria-label={`Remover faixa ${f.percentual || j + 1}%`} disabled={travado}
                            onClick={() => ed.mudar({ faixas: m.faixas.filter((_, k) => k !== j) })} />
                        )}
                      </div>
                    ))}
                    {ed.erro('faixas') && <p role="alert" className="text-sm text-perigo">{ed.erro('faixas')}</p>}
                    {m.faixas.length < 6 && (
                      <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={travado}
                        onClick={() => ed.mudar({ faixas: [...m.faixas, { percentual: '', valor: '' }] })}>
                        Faixa
                      </Botao>
                    )}
                  </div>
                  <Alternador rotulo="Só paga as regras a partir da 1ª faixa" ligado={m.soComFaixa} desabilitado={travado}
                    aoMudar={(soComFaixa) => ed.mudar({ soComFaixa })} />
                </>
              );
            }}
          />
        ) : (
          <MesaFormulario>
            <CartaoEditavel {...cartao('datas')} titulo="Datas e cancelamento">
              {cartao('datas').editando ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Selecao rotulo="Fechamento do mês" disabled={travado} valor={r.diaFechamento}
                    aoMudar={(diaFechamento) => { edicao.atualizar((a) => ({ ...a, diaFechamento })); edicao.limparErro('config.dia_fechamento'); }}
                    opcoes={OPCOES_FECHAMENTO} erro={erro('config.dia_fechamento')} />
                  <Selecao rotulo="Pagamento no mês seguinte" disabled={travado} valor={r.diaPagamento}
                    aoMudar={(diaPagamento) => { edicao.atualizar((a) => ({ ...a, diaPagamento })); edicao.limparErro('config.dia_pagamento'); }}
                    opcoes={OPCOES_PAGAMENTO} erro={erro('config.dia_pagamento')} />
                  <Alternador rotulo="Cancelamento depois de pago desconta o valor pago" ligado={r.cancelamentoDesconta} desabilitado={travado}
                    aoMudar={(cancelamentoDesconta) => edicao.atualizar((a) => ({ ...a, cancelamentoDesconta }))} />
                  <Alternador rotulo="Cancelamento depois de pago tira 1 produto da meta do mês" ligado={r.cancelamentoMeta} desabilitado={travado}
                    aoMudar={(cancelamentoMeta) => edicao.atualizar((a) => ({ ...a, cancelamentoMeta }))} />
                </div>
              ) : (
                <ListaCamposLeitura colunas={4}>
                  <CampoLeitura rotulo="Fechamento do mês" valor={OPCOES_FECHAMENTO.find((o) => o.valor === r.diaFechamento)?.rotulo} />
                  <CampoLeitura rotulo="Pagamento no mês seguinte" valor={`Dia ${r.diaPagamento}`} />
                  <CampoLeitura rotulo="Cancelamento: desconto" valor={r.cancelamentoDesconta ? 'Desconta o valor pago' : 'Não desconta'} />
                  <CampoLeitura rotulo="Cancelamento: meta" valor={r.cancelamentoMeta ? '−1 produto na meta' : 'Não mexe na meta'} />
                </ListaCamposLeitura>
              )}
            </CartaoEditavel>
          </MesaFormulario>
        )
      }
    </PaginaConfiguracao>
  );
}
