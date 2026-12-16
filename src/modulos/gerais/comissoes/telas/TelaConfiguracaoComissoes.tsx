import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  CampoLeitura,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { usePermissao } from '../../../../nucleo/acessos';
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

function paraRascunho(c: Omit<ConfiguracaoComissoes, 'cargos' | 'produtos'>, novaChave: () => string): Rascunho {
  return {
    regras: c.regras.map((r) => ({
      chave: novaChave(),
      cargoId: r.cargoId,
      produto: r.produto ?? '',
      gatilho: r.gatilho,
      recebe: r.recebe,
      tipo: r.tipo,
      valor: r.tipo === 'valor' ? formatarNumeroParaCampoMoeda(r.valor) : numeroCampo(r.valor),
      ativo: r.ativo,
    })),
    metas: c.metas.map((m) => ({
      chave: novaChave(),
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

/** Configuração das comissões: regras (cargo × produto × momento), faixas da meta por cargo, datas e cancelamento. */
export default function TelaConfiguracaoComissoes() {
  const podeEditar = usePermissao('comissoes:regra:editar');
  const { notificar } = useAviso();
  const contador = useRef(0);
  const novaChave = () => `k${++contador.current}`;

  const [dados, definirDados] = useState<ConfiguracaoComissoes | null>(null);
  const [original, definirOriginal] = useState<Rascunho | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? VAZIO);

  async function carregar() {
    definirErroCarga(null);
    try {
      const c = await servicoComissoesApi.obter();
      definirDados(c);
      definirOriginal(paraRascunho(c, novaChave));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!dados || !original) return <EstadoCarregando />;

  const r = edicao.editando ? edicao.rascunho : original;
  const travado = edicao.salvando;
  const nomeCargo = (id: string) => dados.cargos.find((c) => c.id === id)?.nome ?? '—';
  const nomeProduto = (id: string) => (id ? dados.produtos.find((p) => p.id === id)?.nome ?? id : 'Todos');
  const opcoesCargo = dados.cargos.filter((c) => c.ativo).map((c) => ({ valor: c.id, rotulo: c.nome }));
  const opcoesProduto = [{ valor: '', rotulo: 'Todos' }, ...dados.produtos.filter((p) => p.ativo).map((p) => ({ valor: p.id, rotulo: p.nome }))];
  const erro = (k: string) => edicao.erros[k];

  const mudarRegra = (i: number, m: Partial<RegraEditavel>) => {
    edicao.atualizar((a) => ({ ...a, regras: a.regras.map((x, k) => (k === i ? { ...x, ...m } : x)) }));
    edicao.limparErro(...Object.keys(m).map((c) => `regras.${i}.${c === 'cargoId' ? 'cargo_id' : c}`));
  };
  const mudarMeta = (i: number, m: Partial<MetaEditavel>) => {
    edicao.atualizar((a) => ({ ...a, metas: a.metas.map((x, k) => (k === i ? { ...x, ...m } : x)) }));
    edicao.limparErro(...Object.keys(m).map((c) => `metas.${i}.${c === 'cargoId' ? 'cargo_id' : c}`));
  };
  const mudarFaixa = (i: number, f: number, m: Partial<FaixaEditavel>) => {
    edicao.atualizar((a) => ({
      ...a,
      metas: a.metas.map((x, k) => (k === i ? { ...x, faixas: x.faixas.map((y, j) => (j === f ? { ...y, ...m } : y)) } : x)),
    }));
    edicao.limparErro(...Object.keys(m).map((c) => `metas.${i}.faixas.${f}.${c}`), `metas.${i}.faixas`);
  };

  async function salvar() {
    const faltas: Record<string, string> = {};
    const regras = edicao.rascunho.regras.map((x, i) => {
      const valor = x.tipo === 'valor' ? parsearMoedaBrl(x.valor) : lerNumero(x.valor);
      if (!x.cargoId) faltas[`regras.${i}.cargo_id`] = 'Escolha o cargo.';
      if (!x.gatilho) faltas[`regras.${i}.gatilho`] = 'Escolha o momento.';
      else if (x.recebe === 'fechador' && x.gatilho === 'assinatura') faltas[`regras.${i}.gatilho`] = 'Quem fecha a pasta recebe no fechamento da pasta.';
      if (!(valor > 0) || (x.tipo === 'percentual' && valor > 100))
        faltas[`regras.${i}.valor`] = x.tipo === 'percentual' ? 'De 0,01 a 100%.' : 'Informe o valor.';
      return { cargoId: x.cargoId, produto: x.produto || null, gatilho: x.gatilho as GatilhoComissao, recebe: x.recebe, tipo: x.tipo, valor, ativo: x.ativo };
    });
    const metas = edicao.rascunho.metas.map((m, i) => {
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
      return;
    }
    const config: ConfigComissoes = {
      diaFechamento: Number(edicao.rascunho.diaFechamento),
      diaPagamento: Number(edicao.rascunho.diaPagamento),
      cancelamentoDesconta: edicao.rascunho.cancelamentoDesconta,
      cancelamentoMeta: edicao.rascunho.cancelamentoMeta,
    };
    await edicao.executarSalvamento(async () => {
      const salvo = await servicoComissoesApi.salvar({ regras, metas, config });
      const novo = paraRascunho(salvo, novaChave);
      definirOriginal(novo);
      notificar({ tom: 'sucesso', titulo: 'Comissões salvas' });
      return novo;
    });
  }

  const classeCartao = edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Comissões"
        trilha={['Início', 'Comissões', 'Configuração']}
        acoes={
          <BotaoEditarPagina
            podeEditar={podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            aoEditar={edicao.editar}
          />
        }
      />

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Regras"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={travado}
                onClick={() =>
                  edicao.atualizar((a) => ({
                    ...a,
                    regras: [...a.regras, { chave: novaChave(), cargoId: '', produto: '', gatilho: '', recebe: 'vendedor', tipo: 'valor', valor: '', ativo: true }],
                  }))
                }
              >
                Regra
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {r.regras.length === 0 ? (
            <EstadoVazio icone="wallet" titulo="Nenhuma regra" />
          ) : edicao.editando ? (
            <div className="divide-y divide-borda">
              {r.regras.map((x, i) => (
                <div
                  key={x.chave}
                  className={`grid grid-cols-1 items-start gap-3 py-3 first:pt-0 last:pb-0 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_6rem_minmax(0,0.9fr)_auto_auto] ${x.ativo ? '' : 'opacity-60'}`}
                >
                  <Selecao rotulo="Cargo" obrigatorio placeholder="Escolha" disabled={travado} valor={x.cargoId}
                    aoMudar={(cargoId) => mudarRegra(i, { cargoId })} opcoes={opcoesCargo} erro={erro(`regras.${i}.cargo_id`)} />
                  <Selecao rotulo="Produto" disabled={travado} valor={x.produto}
                    aoMudar={(produto) => mudarRegra(i, { produto })} opcoes={opcoesProduto} erro={erro(`regras.${i}.produto`)} />
                  <Selecao rotulo="Momento" obrigatorio placeholder="Escolha" disabled={travado} valor={x.gatilho}
                    aoMudar={(g) => mudarRegra(i, { gatilho: g as GatilhoComissao })} opcoes={GATILHOS} erro={erro(`regras.${i}.gatilho`)} />
                  <Selecao rotulo="Recebe" obrigatorio disabled={travado} valor={x.recebe}
                    aoMudar={(v) => mudarRegra(i, { recebe: v as RecebeComissao })} opcoes={RECEBE} erro={erro(`regras.${i}.recebe`)} />
                  <Selecao rotulo="Tipo" disabled={travado} valor={x.tipo}
                    aoMudar={(t) => mudarRegra(i, { tipo: t as RegraEditavel['tipo'], valor: '' })}
                    opcoes={[{ valor: 'valor', rotulo: 'R$' }, { valor: 'percentual', rotulo: '%' }]} />
                  {x.tipo === 'valor' ? (
                    <Campo rotulo="Valor" obrigatorio tipo="moeda" disabled={travado} valor={x.valor}
                      aoMudar={(valor) => mudarRegra(i, { valor })} erro={erro(`regras.${i}.valor`)} />
                  ) : (
                    <Campo rotulo="Percentual" obrigatorio caixa="livre" inputMode="decimal" maxCaracteres={6} disabled={travado}
                      valor={x.valor} aoMudar={(valor) => mudarRegra(i, { valor: valor.replace(/[^\d,]/g, '') })} erro={erro(`regras.${i}.valor`)} />
                  )}
                  <div className="flex h-full items-end pb-2">
                    <Alternador rotulo="Ativa" ligado={x.ativo} desabilitado={travado} aoMudar={(ativo) => mudarRegra(i, { ativo })} />
                  </div>
                  <div className="flex h-full items-end pb-1">
                    <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label="Remover regra" disabled={travado}
                      onClick={() => {
                        edicao.atualizar((a) => ({ ...a, regras: a.regras.filter((_, k) => k !== i) }));
                        edicao.limparErro(...Object.keys(edicao.erros).filter((k) => k.startsWith('regras.')));
                      }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-borda">
              {r.regras.map((x) => (
                <li key={x.chave} className={`py-3 first:pt-0 last:pb-0 ${x.ativo ? '' : 'opacity-60'}`}>
                  <ListaCamposLeitura colunas={4}>
                    <CampoLeitura rotulo="Cargo" valor={nomeCargo(x.cargoId)} destaque />
                    <CampoLeitura rotulo="Produto" valor={nomeProduto(x.produto)} />
                    <CampoLeitura rotulo="Momento · recebe" valor={`${rotuloGatilho(x.gatilho)} · ${rotuloRecebe(x.recebe)}`} />
                    <CampoLeitura
                      rotulo="Valor"
                      tabular
                      valor={
                        <span className="inline-flex items-center gap-2">
                          {x.tipo === 'valor' ? formatarMoedaBrl(parsearMoedaBrl(x.valor)) : `${x.valor}% do produto`}
                          {!x.ativo && <Selo tom="neutro" semIcone>Inativa</Selo>}
                        </span>
                      }
                    />
                  </ListaCamposLeitura>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Faixas da meta"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={travado}
                onClick={() =>
                  edicao.atualizar((a) => ({
                    ...a,
                    metas: [...a.metas, { chave: novaChave(), cargoId: '', base: '', meta: '', faixas: FAIXAS_PADRAO, soComFaixa: false }],
                  }))
                }
              >
                Cargo
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {r.metas.length === 0 ? (
            <EstadoVazio icone="target" titulo="Nenhuma faixa" />
          ) : (
            <div className="divide-y divide-borda">
              {r.metas.map((m, i) => {
                const meta = m.base === 'produtos_proprios' ? null : Number(m.meta) || null;
                return edicao.editando ? (
                  <div key={m.chave} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_auto]">
                      <Selecao rotulo="Cargo" obrigatorio placeholder="Escolha" disabled={travado} valor={m.cargoId}
                        aoMudar={(cargoId) => mudarMeta(i, { cargoId })} opcoes={opcoesCargo} erro={erro(`metas.${i}.cargo_id`)} />
                      <Selecao rotulo="Base" obrigatorio placeholder="Escolha" disabled={travado} valor={m.base}
                        aoMudar={(b) => mudarMeta(i, { base: b as BaseMeta, meta: b === 'produtos_proprios' ? '' : m.meta })}
                        opcoes={BASES} erro={erro(`metas.${i}.base`)} />
                      {m.base === 'produtos_proprios' ? (
                        <CampoLeitura rotulo="Meta" valor="Da tela de Metas" />
                      ) : (
                        <Campo rotulo="Meta" obrigatorio tipo="numero" disabled={travado || !m.base} valor={m.meta}
                          aoMudar={(v) => mudarMeta(i, { meta: v })} erro={erro(`metas.${i}.meta`)} />
                      )}
                      <div className="flex h-full items-end pb-1">
                        <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label="Remover faixas do cargo" disabled={travado}
                          onClick={() => {
                            edicao.atualizar((a) => ({ ...a, metas: a.metas.filter((_, k) => k !== i) }));
                            edicao.limparErro(...Object.keys(edicao.erros).filter((k) => k.startsWith('metas.')));
                          }} />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-start gap-3">
                      {m.faixas.map((f, j) => (
                        <div key={j} className="flex items-start gap-1 rounded-xl border border-borda p-2">
                          <Campo aria-label={`Faixa ${j + 1} (%)`} tipo="numero" className="w-20" disabled={travado} valor={f.percentual}
                            aoMudar={(percentual) => mudarFaixa(i, j, { percentual })} erro={erro(`metas.${i}.faixas.${j}.percentual`)} />
                          <span className="pt-2 text-sm text-texto-suave">%</span>
                          <Campo aria-label={`Valor da faixa ${j + 1}`} tipo="moeda" className="w-28" disabled={travado} valor={f.valor}
                            aoMudar={(valor) => mudarFaixa(i, j, { valor })} erro={erro(`metas.${i}.faixas.${j}.valor`)} />
                          {m.faixas.length > 1 && (
                            <Botao variante="fantasma" tamanho="sm" icone="trash" apenasIcone aria-label={`Remover faixa ${f.percentual || j + 1}%`} disabled={travado}
                              onClick={() => mudarMeta(i, { faixas: m.faixas.filter((_, k) => k !== j) })} />
                          )}
                        </div>
                      ))}
                      {m.faixas.length < 6 && (
                        <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={travado}
                          onClick={() => mudarMeta(i, { faixas: [...m.faixas, { percentual: '', valor: '' }] })}>
                          Faixa
                        </Botao>
                      )}
                    </div>
                    {erro(`metas.${i}.faixas`) && <p role="alert" className="text-sm text-perigo">{erro(`metas.${i}.faixas`)}</p>}
                    <Alternador rotulo="Só paga as regras a partir da 1ª faixa" ligado={m.soComFaixa} desabilitado={travado}
                      aoMudar={(soComFaixa) => mudarMeta(i, { soComFaixa })} />
                  </div>
                ) : (
                  <div key={m.chave} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <ListaCamposLeitura colunas={3}>
                      <CampoLeitura rotulo="Cargo" valor={nomeCargo(m.cargoId)} destaque />
                      <CampoLeitura rotulo="Base" valor={rotuloBase(m.base)} />
                      <CampoLeitura rotulo="Meta" valor={meta === null ? 'Da tela de Metas' : meta} tabular />
                    </ListaCamposLeitura>
                    <div className="flex flex-wrap gap-2">
                      {m.faixas.map((f) => {
                        const valor = parsearMoedaBrl(f.valor);
                        const marco = meta === null ? null : Math.round((meta * Number(f.percentual)) / 100);
                        return (
                          <div key={f.percentual} className="rounded-xl border border-borda px-3 py-2 text-sm">
                            <p className="font-semibold text-texto">{f.percentual}%</p>
                            <p className="tabular-nums text-texto-suave">
                              {marco === null ? `marco × ${formatarMoedaBrl(valor)}` : `${marco} × ${formatarMoedaBrl(valor)} = ${formatarMoedaBrl(marco * valor)}`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                    {m.soComFaixa && <p className="text-sm text-texto-suave">Só paga as regras a partir da 1ª faixa</p>}
                  </div>
                );
              })}
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Datas e cancelamento" />
        <CorpoCartao>
          {edicao.editando ? (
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
        </CorpoCartao>
      </Cartao>

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={() => void salvar()}
      />
    </div>
  );
}
