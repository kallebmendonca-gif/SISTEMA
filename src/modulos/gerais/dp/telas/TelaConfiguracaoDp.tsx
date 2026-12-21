import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alternador,
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  converterMoedaBrl,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  formatarMoedaBrl,
  RodapeCartao,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
  Coluna,
  Colunas,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ENCARGOS, mesDoVencimento } from '../servicos/codigosDp';
import { servicoDpApi } from '../servicos/servicoDpApi';
import type { ConfiguracaoDp, EncargoDp } from '../tipos';

/** a configuração em texto, como os campos mostram */
interface Formulario {
  calculo: string;
  diaPagamento: string;
  fgts: string;
  encargos: Record<EncargoDp, { dia: string; meses: string }>;
  pontoAtivo: boolean;
  horasMes: string;
  percentuais: string;
  adiantamentoAtivo: boolean;
  adiantamentoDia: string;
  adiantamentoPercentual: string;
  beneficios: Array<{ chave: string; id?: string; rotulo: string; valor: string; descontoTipo: string; desconto: string; ativo: boolean }>;
  inss: Array<{ chave: string; ate: string; aliquota: string }>;
  irrf: Array<{ chave: string; ate: string; aliquota: string; deducao: string }>;
}

const IDS_ENCARGOS = Object.keys(ENCARGOS) as EncargoDp[];
const porEncargo = <T,>(f: (id: EncargoDp) => T) => Object.fromEntries(IDS_ENCARGOS.map((id) => [id, f(id)])) as Record<EncargoDp, T>;

const decimal = (n: number) => String(n).replace('.', ',');
const lerNumero = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/\./g, '').replace(',', '.')));
const lerTeto = (s: string) => (s.trim() === '' ? null : (converterMoedaBrl(s) ?? NaN));

function paraFormulario(c: ConfiguracaoDp): Formulario {
  return {
    calculo: c.calculo,
    diaPagamento: String(c.diaPagamento),
    fgts: decimal(c.fgts),
    encargos: porEncargo((id) => ({ dia: String(c.encargos[id].dia), meses: String(c.encargos[id].meses) })),
    pontoAtivo: c.ponto.ativo,
    horasMes: String(c.ponto.horasMes),
    percentuais: c.ponto.percentuais.join(', '),
    adiantamentoAtivo: c.adiantamento.ativo,
    adiantamentoDia: String(c.adiantamento.dia),
    adiantamentoPercentual: decimal(c.adiantamento.percentual),
    beneficios: c.beneficios.map((b) => ({
      chave: b.chave,
      id: b.id,
      rotulo: b.rotulo,
      valor: formatarMoedaBrl(b.valor),
      descontoTipo: b.descontoTipo,
      desconto: b.descontoTipo === 'valor' ? formatarMoedaBrl(b.desconto) : decimal(b.desconto),
      ativo: b.ativo,
    })),
    inss: c.inss.map((f) => ({ chave: f.chave, ate: f.ate === null ? '' : formatarMoedaBrl(f.ate), aliquota: decimal(f.aliquota) })),
    irrf: c.irrf.map((f) => ({
      chave: f.chave,
      ate: f.ate === null ? '' : formatarMoedaBrl(f.ate),
      aliquota: decimal(f.aliquota),
      deducao: formatarMoedaBrl(f.deducao),
    })),
  };
}

function paraConfiguracao(f: Formulario): ConfiguracaoDp {
  return {
    calculo: f.calculo === 'sistema' ? 'sistema' : 'contabilidade',
    diaPagamento: lerNumero(f.diaPagamento),
    fgts: lerNumero(f.fgts),
    encargos: porEncargo((id) => ({ dia: lerNumero(f.encargos[id].dia), meses: Number(f.encargos[id].meses) })),
    ponto: {
      ativo: f.pontoAtivo,
      horasMes: lerNumero(f.horasMes),
      percentuais: f.percentuais
        .split(/[,;\s]+/)
        .filter(Boolean)
        .map((x) => lerNumero(x)),
    },
    adiantamento: { ativo: f.adiantamentoAtivo, dia: lerNumero(f.adiantamentoDia), percentual: lerNumero(f.adiantamentoPercentual) },
    beneficios: f.beneficios.map((b) => ({
      chave: b.chave,
      id: b.id,
      rotulo: b.rotulo,
      valor: converterMoedaBrl(b.valor) ?? 0,
      descontoTipo: b.descontoTipo === 'valor' ? 'valor' : 'percentual',
      desconto: b.descontoTipo === 'valor' ? (converterMoedaBrl(b.desconto) ?? 0) : lerNumero(b.desconto),
      ativo: b.ativo,
    })),
    inss: f.inss.map((x) => ({ chave: x.chave, ate: lerTeto(x.ate), aliquota: lerNumero(x.aliquota) })),
    irrf: f.irrf.map((x) => ({ chave: x.chave, ate: lerTeto(x.ate), aliquota: lerNumero(x.aliquota), deducao: converterMoedaBrl(x.deducao) ?? 0 })),
  };
}

const VAZIO: Formulario = paraFormulario({
  calculo: 'contabilidade',
  diaPagamento: 5,
  fgts: 8,
  encargos: porEncargo(() => ({ dia: 1, meses: 0 })),
  ponto: { ativo: false, horasMes: 220, percentuais: [50, 100] },
  adiantamento: { ativo: false, dia: 20, percentual: 40 },
  beneficios: [],
  inss: [],
  irrf: [],
});

export default function TelaConfiguracaoDp() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('dp:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ConfiguracaoDp | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const salvo = useMemo(() => (original ? paraFormulario(original) : VAZIO), [original]);
  const edicao = useModoEdicao(salvo);
  const seq = useRef(0);

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoDpApi.obterConfiguracao());
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!original) return <EstadoCarregando />;

  const f = edicao.editando ? edicao.rascunho : salvo;
  const e = edicao.erros;
  const ed = edicao.editando;
  const classeCartao = ed ? 'border-primaria ring-1 ring-primaria/20' : undefined;
  const chaveNova = (p: string) => {
    seq.current += 1;
    return `${p}-novo-${seq.current}`;
  };
  const mudar = <K extends keyof Formulario>(k: K, v: Formulario[K], erro?: string) => {
    edicao.atualizar((a) => ({ ...a, [k]: v }));
    if (erro) edicao.limparErro(erro);
  };
  const mudarLinha = <L extends 'beneficios' | 'inss' | 'irrf'>(lista: L, i: number, campo: string, v: string | boolean) => {
    edicao.atualizar((a) => ({ ...a, [lista]: (a[lista] as Array<Record<string, unknown>>).map((x, idx) => (idx === i ? { ...x, [campo]: v } : x)) }));
    edicao.limparErro(`${lista}.${i}.${campo}`);
    edicao.limparErro(lista);
  };
  const removerLinha = (lista: 'beneficios' | 'inss' | 'irrf', i: number) =>
    edicao.atualizar((a) => ({ ...a, [lista]: (a[lista] as unknown[]).filter((_, idx) => idx !== i) }));

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const c = await servicoDpApi.salvarConfiguracao(paraConfiguracao(rascunho));
      definirOriginal(c);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return paraFormulario(c);
    });
  }

  const leitura = (rotulo: string, valor: ReactNode) => (
    <p className="text-sm">
      <span className="text-texto-suave">{rotulo}: </span>
      <span className="font-medium">{valor}</span>
    </p>
  );
  const botaoAdicionar = (rotulo: string, aoClicar: () => void) =>
    ed ? (
      <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={edicao.salvando} onClick={aoClicar}>
        {rotulo}
      </Botao>
    ) : undefined;
  const erroLista = (k: string) =>
    e[k] ? (
      <RodapeCartao>
        <p role="alert" className="text-sm text-perigo">
          {e[k]}
        </p>
      </RodapeCartao>
    ) : null;
  const sistema = f.calculo === 'sistema';

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Administrativo', 'Departamento Pessoal', 'Configuração']}
        aoVoltar={() => irPara('/dp')}
        acoes={<BotaoEditarPagina podeEditar={podeEditar} editando={ed} outroEmEdicao={edicao.outroEmEdicao} aoEditar={edicao.editar} />}
      />

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Cálculo da folha" />
        <CorpoCartao>
          {ed ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Selecao
                rotulo="INSS, IRRF e FGTS"
                valor={f.calculo}
                aoMudar={(v) => mudar('calculo', v)}
                opcoes={[
                  { valor: 'contabilidade', rotulo: 'Informados pela contabilidade' },
                  { valor: 'sistema', rotulo: 'Calculados pelo sistema' },
                ]}
              />
              <Campo rotulo="Dia do pagamento" tipo="numero" valor={f.diaPagamento} aoMudar={(v) => mudar('diaPagamento', v, 'diaPagamento')} erro={e.diaPagamento} />
              <Campo rotulo="FGTS (%)" tipo="numero" valor={f.fgts} aoMudar={(v) => mudar('fgts', v, 'fgts')} erro={e.fgts} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {leitura('INSS, IRRF e FGTS', sistema ? 'Calculados pelo sistema' : 'Informados pela contabilidade')}
              {leitura('Pagamento', `dia ${f.diaPagamento} do mês seguinte`)}
              {leitura('FGTS', `${f.fgts}%`)}
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Vencimento dos encargos" />
        <CorpoCartao>
          <div className={`grid grid-cols-1 sm:grid-cols-2 ${ed ? 'gap-4' : 'gap-2'}`}>
            {IDS_ENCARGOS.map((id) => {
              const x = f.encargos[id];
              const mudarEncargo = (mudanca: Partial<typeof x>) =>
                mudar('encargos', { ...f.encargos, [id]: { ...x, ...mudanca } }, `encargos.${id}.dia`);
              const meses = [...new Set([0, 1, 2, Number(x.meses)])].sort((a, b) => a - b);
              return ed ? (
                <div key={id} className="flex items-start gap-3">
                  <Campo
                    rotulo={`${ENCARGOS[id].rotulo}: dia`}
                    tipo="numero"
                    className="w-36"
                    valor={x.dia}
                    aoMudar={(v) => mudarEncargo({ dia: v })}
                    erro={e[`encargos.${id}.dia`]}
                  />
                  <Selecao
                    rotulo="Mês"
                    className="min-w-0 flex-1"
                    valor={x.meses}
                    aoMudar={(v) => mudarEncargo({ meses: v })}
                    opcoes={meses.map((m) => ({ valor: String(m), rotulo: mesDoVencimento(id, m) }))}
                    erro={e[`encargos.${id}.meses`]}
                  />
                </div>
              ) : (
                <div key={id}>{leitura(ENCARGOS[id].rotulo, `dia ${x.dia}, ${mesDoVencimento(id, Number(x.meses))}`)}</div>
              );
            })}
          </div>
        </CorpoCartao>
      </Cartao>

      <Colunas>
        <Coluna>
          <Cartao className={classeCartao}>
            <CabecalhoCartao
              titulo="Ponto"
              acoes={
                ed ? (
                  <Alternador ariaLabel="Ponto" ligado={f.pontoAtivo} desabilitado={edicao.salvando} aoMudar={(v) => mudar('pontoAtivo', v)} />
                ) : (
                  <Selo tom={f.pontoAtivo ? 'sucesso' : 'neutro'} semIcone>
                    {f.pontoAtivo ? 'Ligado' : 'Desligado'}
                  </Selo>
                )
              }
            />
            {f.pontoAtivo && (
              <CorpoCartao>
                {ed ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Campo rotulo="Horas por mês" tipo="numero" valor={f.horasMes} aoMudar={(v) => mudar('horasMes', v, 'ponto.horasMes')} erro={e['ponto.horasMes']} />
                    <Campo
                      rotulo="Horas extras (%)"
                      placeholder="50, 100"
                      valor={f.percentuais}
                      aoMudar={(v) => mudar('percentuais', v, 'ponto.percentuais')}
                      erro={e['ponto.percentuais']}
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    {leitura('Horas por mês', f.horasMes)}
                    {leitura('Horas extras', f.percentuais.split(', ').map((p) => `${p}%`).join(' · '))}
                  </div>
                )}
              </CorpoCartao>
            )}
          </Cartao>
        </Coluna>
        <Coluna>
          <Cartao className={classeCartao}>
            <CabecalhoCartao
              titulo="Adiantamento"
              acoes={
                ed ? (
                  <Alternador
                    ariaLabel="Adiantamento"
                    ligado={f.adiantamentoAtivo}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) => mudar('adiantamentoAtivo', v)}
                  />
                ) : (
                  <Selo tom={f.adiantamentoAtivo ? 'sucesso' : 'neutro'} semIcone>
                    {f.adiantamentoAtivo ? 'Ligado' : 'Desligado'}
                  </Selo>
                )
              }
            />
            {f.adiantamentoAtivo && (
              <CorpoCartao>
                {ed ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Campo
                      rotulo="Dia"
                      tipo="numero"
                      valor={f.adiantamentoDia}
                      aoMudar={(v) => mudar('adiantamentoDia', v, 'adiantamento.dia')}
                      erro={e['adiantamento.dia']}
                    />
                    <Campo
                      rotulo="Percentual do salário"
                      tipo="numero"
                      valor={f.adiantamentoPercentual}
                      aoMudar={(v) => mudar('adiantamentoPercentual', v, 'adiantamento.percentual')}
                      erro={e['adiantamento.percentual']}
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    {leitura('Dia', f.adiantamentoDia)}
                    {leitura('Percentual do salário', `${f.adiantamentoPercentual}%`)}
                  </div>
                )}
              </CorpoCartao>
            )}
          </Cartao>
        </Coluna>
      </Colunas>

      <Cartao className={classeCartao}>
        <CabecalhoCartao
          titulo="Benefícios"
          acoes={botaoAdicionar('Benefício', () =>
            mudar('beneficios', [
              ...f.beneficios,
              { chave: chaveNova('ben'), rotulo: '', valor: '', descontoTipo: 'percentual', desconto: '0', ativo: true },
            ]),
          )}
        />
        <CorpoCartao className="space-y-2.5">
          {f.beneficios.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum benefício</p>
          ) : ed ? (
            f.beneficios.map((b, i) => (
              <div key={b.chave} className="flex flex-wrap items-start gap-3 rounded-lg border border-borda px-3 py-2.5">
                <Campo
                  aria-label={`Nome do benefício ${i + 1}`}
                  placeholder="Nome do benefício"
                  maxCaracteres={60}
                  className="min-w-48 flex-1"
                  valor={b.rotulo}
                  aoMudar={(v) => mudarLinha('beneficios', i, 'rotulo', v)}
                  erro={e[`beneficios.${i}.rotulo`]}
                />
                <Campo
                  aria-label={`Valor do benefício ${i + 1}`}
                  tipo="moeda"
                  className="w-36"
                  valor={b.valor}
                  aoMudar={(v) => mudarLinha('beneficios', i, 'valor', v)}
                  erro={e[`beneficios.${i}.valor`]}
                />
                <Selecao
                  aria-label={`Desconto do benefício ${i + 1}`}
                  className="w-40"
                  valor={b.descontoTipo}
                  aoMudar={(v) => mudarLinha('beneficios', i, 'descontoTipo', v)}
                  opcoes={[
                    { valor: 'percentual', rotulo: 'Desconto em %' },
                    { valor: 'valor', rotulo: 'Desconto em R$' },
                  ]}
                />
                <Campo
                  aria-label={`Desconto ${i + 1}`}
                  tipo={b.descontoTipo === 'valor' ? 'moeda' : 'numero'}
                  className="w-32"
                  valor={b.desconto}
                  aoMudar={(v) => mudarLinha('beneficios', i, 'desconto', v)}
                  erro={e[`beneficios.${i}.desconto`]}
                />
                <div className="flex h-10 items-center gap-3">
                  <Alternador
                    ariaLabel={`Benefício ativo ${b.rotulo || i + 1}`}
                    ligado={b.ativo}
                    desabilitado={edicao.salvando}
                    aoMudar={(v) => mudarLinha('beneficios', i, 'ativo', v)}
                  />
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    icone="trash"
                    apenasIcone
                    aria-label={`Remover benefício ${b.rotulo || i + 1}`}
                    disabled={edicao.salvando}
                    onClick={() => removerLinha('beneficios', i)}
                  />
                </div>
              </div>
            ))
          ) : (
            <ul className="space-y-2">
              {f.beneficios.map((b) => (
                <li
                  key={b.chave}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borda px-3 py-2 text-sm ${b.ativo ? '' : 'opacity-70'}`}
                >
                  <span className="font-medium">{b.rotulo}</span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-texto-suave">
                      {b.valor} · desconto {b.descontoTipo === 'valor' ? b.desconto : `${b.desconto}%`}
                    </span>
                    <Selo tom={b.ativo ? 'sucesso' : 'neutro'} semIcone>
                      {b.ativo ? 'Ativo' : 'Inativo'}
                    </Selo>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
        {erroLista('beneficios')}
      </Cartao>

      {sistema && (
        <Colunas>
          <Coluna>
            <Cartao className={classeCartao}>
              <CabecalhoCartao
                titulo="Faixas do INSS"
                acoes={botaoAdicionar('Faixa', () => mudar('inss', [...f.inss, { chave: chaveNova('inss'), ate: '', aliquota: '' }], 'inss'))}
              />
              <CorpoCartao className="space-y-2">
                {f.inss.length === 0 ? (
                  <p className="text-sm text-texto-suave">Nenhuma faixa</p>
                ) : (
                  f.inss.map((x, i) =>
                    ed ? (
                      <div key={x.chave} className="flex flex-wrap items-start gap-3">
                        <Campo
                          aria-label={`Até, faixa ${i + 1}`}
                          tipo="moeda"
                          placeholder="Sem teto"
                          className="min-w-36 flex-1"
                          valor={x.ate}
                          aoMudar={(v) => mudarLinha('inss', i, 'ate', v)}
                          erro={e[`inss.${i}.ate`]}
                        />
                        <Campo
                          aria-label={`Alíquota, faixa ${i + 1}`}
                          tipo="numero"
                          placeholder="%"
                          className="w-28"
                          valor={x.aliquota}
                          aoMudar={(v) => mudarLinha('inss', i, 'aliquota', v)}
                          erro={e[`inss.${i}.aliquota`]}
                        />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label={`Remover faixa ${i + 1}`}
                          onClick={() => removerLinha('inss', i)}
                        />
                      </div>
                    ) : (
                      <p key={x.chave} className="flex justify-between gap-3 text-sm">
                        <span>{x.ate ? `Até ${x.ate}` : 'Acima'}</span>
                        <span className="tabular-nums font-medium">{x.aliquota}%</span>
                      </p>
                    ),
                  )
                )}
              </CorpoCartao>
              {erroLista('inss')}
            </Cartao>
          </Coluna>
          <Coluna>
            <Cartao className={classeCartao}>
              <CabecalhoCartao
                titulo="Faixas do IRRF"
                acoes={botaoAdicionar('Faixa', () =>
                  mudar('irrf', [...f.irrf, { chave: chaveNova('irrf'), ate: '', aliquota: '', deducao: '' }], 'irrf'),
                )}
              />
              <CorpoCartao className="space-y-2">
                {f.irrf.length === 0 ? (
                  <p className="text-sm text-texto-suave">Nenhuma faixa</p>
                ) : (
                  f.irrf.map((x, i) =>
                    ed ? (
                      <div key={x.chave} className="flex flex-wrap items-start gap-3">
                        <Campo
                          aria-label={`Até, faixa ${i + 1}`}
                          tipo="moeda"
                          placeholder="Sem teto"
                          className="min-w-32 flex-1"
                          valor={x.ate}
                          aoMudar={(v) => mudarLinha('irrf', i, 'ate', v)}
                          erro={e[`irrf.${i}.ate`]}
                        />
                        <Campo
                          aria-label={`Alíquota, faixa ${i + 1}`}
                          tipo="numero"
                          placeholder="%"
                          className="w-24"
                          valor={x.aliquota}
                          aoMudar={(v) => mudarLinha('irrf', i, 'aliquota', v)}
                          erro={e[`irrf.${i}.aliquota`]}
                        />
                        <Campo
                          aria-label={`Dedução, faixa ${i + 1}`}
                          tipo="moeda"
                          placeholder="Dedução"
                          className="w-32"
                          valor={x.deducao}
                          aoMudar={(v) => mudarLinha('irrf', i, 'deducao', v)}
                          erro={e[`irrf.${i}.deducao`]}
                        />
                        <Botao
                          variante="fantasma"
                          tamanho="sm"
                          icone="trash"
                          apenasIcone
                          aria-label={`Remover faixa ${i + 1}`}
                          onClick={() => removerLinha('irrf', i)}
                        />
                      </div>
                    ) : (
                      <p key={x.chave} className="flex justify-between gap-3 text-sm">
                        <span>{x.ate ? `Até ${x.ate}` : 'Acima'}</span>
                        <span className="tabular-nums">
                          <span className="font-medium">{x.aliquota}%</span>
                          <span className="text-texto-suave"> · dedução {x.deducao}</span>
                        </span>
                      </p>
                    ),
                  )
                )}
              </CorpoCartao>
              {erroLista('irrf')}
            </Cartao>
          </Coluna>
        </Colunas>
      )}

      <RodapeEdicaoPagina
        editando={ed}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}
