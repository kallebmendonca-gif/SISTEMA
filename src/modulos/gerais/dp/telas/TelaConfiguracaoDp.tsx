import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  converterMoedaBrl,
  Dinheiro,
  formatarMoedaBrl,
  ListaCamposLeitura,
  MesaFormulario,
  Selecao,
  Selo,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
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

const CARTOES = {
  calculo: { titulo: 'Cálculo da folha', erros: /^(calculo|diaPagamento|fgts)/ },
  encargos: { titulo: 'Vencimento dos encargos', erros: /^encargos/ },
  ponto: { titulo: 'Ponto', erros: /^ponto/ },
  adiantamento: { titulo: 'Adiantamento', erros: /^adiantamento/ },
  beneficios: { titulo: 'Benefícios', erros: /^beneficios/ },
  inss: { titulo: 'Faixas do INSS', erros: /^inss/ },
  irrf: { titulo: 'Faixas do IRRF', erros: /^irrf/ },
};

type Secao = 'folha' | 'ponto' | 'beneficios' | 'inss' | 'irrf';

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Folha',
    secoes: [
      { id: 'folha', rotulo: 'Cálculo e encargos', icone: 'wallet' },
      { id: 'ponto', rotulo: 'Ponto e adiantamento', icone: 'clock' },
      { id: 'beneficios', rotulo: 'Benefícios', icone: 'award' },
    ],
  },
  {
    titulo: 'Tabelas',
    secoes: [
      { id: 'inss', rotulo: 'Faixas do INSS', icone: 'percent' },
      { id: 'irrf', rotulo: 'Faixas do IRRF', icone: 'percent' },
    ],
  },
];

export default function TelaConfiguracaoDp() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('dp:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<ConfiguracaoDp | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const salvo = useMemo(() => (original ? paraFormulario(original) : VAZIO), [original]);
  const edicao = useModoEdicao(salvo);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });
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

  const f = edicao.editando ? edicao.rascunho : salvo;
  const e = edicao.erros;
  const chaveNova = (p: string) => {
    seq.current += 1;
    return `${p}-novo-${seq.current}`;
  };
  const mudar = <K extends keyof Formulario>(k: K, v: Formulario[K], erro?: string) => {
    edicao.atualizar((a) => ({ ...a, [k]: v }));
    if (erro) edicao.limparErro(erro);
  };
  const mudarLinha = (lista: 'inss' | 'irrf', i: number, campo: string, v: string | boolean) => {
    edicao.atualizar((a) => ({ ...a, [lista]: (a[lista] as Array<Record<string, unknown>>).map((x, idx) => (idx === i ? { ...x, [campo]: v } : x)) }));
    edicao.limparErro(`${lista}.${i}.${campo}`);
    edicao.limparErro(lista);
  };
  const removerLinha = (lista: 'inss' | 'irrf', i: number) =>
    edicao.atualizar((a) => ({ ...a, [lista]: (a[lista] as unknown[]).filter((_, idx) => idx !== i) }));

  function salvar(mudanca: (a: Formulario) => Formulario = (a) => a): Promise<boolean> {
    return edicao.executarSalvamento(async (rascunho) => {
      const c = await servicoDpApi.salvarConfiguracao(paraConfiguracao(mudanca(rascunho)));
      definirOriginal(c);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return paraFormulario(c);
    });
  }

  const leitura = (rotulo: string, valor: string) => <CampoLeitura key={rotulo} rotulo={rotulo} valor={valor} tabular />;
  const botaoAdicionar = (lista: 'inss' | 'irrf', rotulo: string, aoClicar: () => void) =>
    cartao(lista).editando ? (
      <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={edicao.salvando} onClick={aoClicar}>
        {rotulo}
      </Botao>
    ) : undefined;
  const erroLista = (k: string) =>
    e[k] ? (
      <p role="alert" className="text-sm text-perigo">
        {e[k]}
      </p>
    ) : null;
  const sistema = f.calculo === 'sistema';

  const formulario = {
    folha: () => (
      <>
      <CartaoEditavel
        {...cartao('calculo')}
        titulo="Cálculo da folha"
      >
        {cartao('calculo').editando ? (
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
          <ListaCamposLeitura colunas={3}>
            {leitura('INSS, IRRF e FGTS', sistema ? 'Calculados pelo sistema' : 'Informados pela contabilidade')}
            {leitura('Pagamento', `dia ${f.diaPagamento} do mês seguinte`)}
            {leitura('FGTS', `${f.fgts}%`)}
          </ListaCamposLeitura>
        )}
      </CartaoEditavel>
      <CartaoEditavel
        {...cartao('encargos')}
        titulo="Vencimento dos encargos"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {IDS_ENCARGOS.map((id) => {
            const x = f.encargos[id];
            const mudarEncargo = (mudanca: Partial<typeof x>) =>
              mudar('encargos', { ...f.encargos, [id]: { ...x, ...mudanca } }, `encargos.${id}.dia`);
            const meses = [...new Set([0, 1, 2, Number(x.meses)])].sort((a, b) => a - b);
            return cartao('encargos').editando ? (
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
      </CartaoEditavel>
      </>
    ),
    ponto: () => (
      <>
          <CartaoEditavel
            {...cartao('ponto')}
            titulo="Ponto"
            acoesCabecalho={
              cartao('ponto').editando ? (
                <Alternador ariaLabel="Ponto" ligado={f.pontoAtivo} desabilitado={edicao.salvando} aoMudar={(v) => mudar('pontoAtivo', v)} />
              ) : (
                !f.pontoAtivo && <Selo tom="neutro">Desligado</Selo>
              )
            }
          >
            {f.pontoAtivo && (
              <>
                {cartao('ponto').editando ? (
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
                  <ListaCamposLeitura colunas={2}>
                    {leitura('Horas por mês', f.horasMes)}
                    {leitura('Horas extras', f.percentuais.split(', ').map((p) => `${p}%`).join(' · '))}
                  </ListaCamposLeitura>
                )}
              </>
            )}
          </CartaoEditavel>
          <CartaoEditavel
            {...cartao('adiantamento')}
            titulo="Adiantamento"
            acoesCabecalho={
              cartao('adiantamento').editando ? (
                <Alternador
                  ariaLabel="Adiantamento"
                  ligado={f.adiantamentoAtivo}
                  desabilitado={edicao.salvando}
                  aoMudar={(v) => mudar('adiantamentoAtivo', v)}
                />
              ) : (
                !f.adiantamentoAtivo && <Selo tom="neutro">Desligado</Selo>
              )
            }
          >
            {f.adiantamentoAtivo && (
              <>
                {cartao('adiantamento').editando ? (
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
                  <ListaCamposLeitura colunas={2}>
                    {leitura('Dia', f.adiantamentoDia)}
                    {leitura('Percentual do salário', `${f.adiantamentoPercentual}%`)}
                  </ListaCamposLeitura>
                )}
              </>
            )}
          </CartaoEditavel>
      </>
    ),
    inss: () => (
          <CartaoEditavel
            {...cartao('inss')}
            titulo="Faixas do INSS"
            acoesCabecalho={botaoAdicionar('inss', 'Faixa', () => mudar('inss', [...f.inss, { chave: chaveNova('inss'), ate: '', aliquota: '' }], 'inss'))}
            classNameCorpo="space-y-2"
          >
            {f.inss.length === 0 ? (
              <p className="text-sm text-texto-suave">Nenhuma faixa</p>
            ) : (
              f.inss.map((x, i) =>
                cartao('inss').editando ? (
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
            {erroLista('inss')}
          </CartaoEditavel>
    ),
    irrf: () => (
          <CartaoEditavel
            {...cartao('irrf')}
            titulo="Faixas do IRRF"
            acoesCabecalho={botaoAdicionar('irrf', 'Faixa', () =>
              mudar('irrf', [...f.irrf, { chave: chaveNova('irrf'), ate: '', aliquota: '', deducao: '' }], 'irrf'),
            )}
            classNameCorpo="space-y-2"
          >
            {f.irrf.length === 0 ? (
              <p className="text-sm text-texto-suave">Nenhuma faixa</p>
            ) : (
              f.irrf.map((x, i) =>
                cartao('irrf').editando ? (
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
            {erroLista('irrf')}
          </CartaoEditavel>
    ),
  };

  return (
    <PaginaConfiguracao
      trilha={['Departamento Pessoal']}
      aoVoltar={() => irPara('/administrativo/folha')}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) =>
        secao === 'beneficios' ? (
          <CadastroMesa
            titulo="Benefícios"
            tipo="Benefício"
            vazio="Nenhum benefício"
            lista="beneficios"
            maxNome={60}
            erros={e}
            limparErro={edicao.limparErro}
            itens={f.beneficios}
            cartao={cartao('beneficios')}
            mudarLista={(m) => edicao.atualizar((a) => ({ ...a, beneficios: m(a.beneficios) }))}
            novo={(chave) => ({ chave, rotulo: '', valor: '', descontoTipo: 'percentual', desconto: '0', ativo: true })}
            remover={(chave) => salvar((a) => ({ ...a, beneficios: a.beneficios.filter((b) => b.chave !== chave) }))}
            linha={(b) => ({ icone: 'award', apoio: b.valor })}
            destaque={(b) => (
              <div className="mt-2">
                <p className="rotulo">Valor</p>
                <Dinheiro valor={converterMoedaBrl(b.valor) ?? 0} />
              </div>
            )}
            leitura={(b) => <CampoLeitura rotulo="Desconto" valor={b.descontoTipo === 'valor' ? b.desconto : `${b.desconto}%`} tabular />}
            edicao={(b, ed) => (
              <>
                <Campo rotulo="Valor" tipo="moeda" disabled={ed.salvando} valor={b.valor} aoMudar={(valor) => ed.mudar({ valor })} erro={ed.erro('valor')} />
                <div className="grid grid-cols-2 items-start gap-3">
                  <Selecao
                    rotulo="Desconto"
                    disabled={ed.salvando}
                    valor={b.descontoTipo}
                    aoMudar={(descontoTipo) => ed.mudar({ descontoTipo })}
                    opcoes={[
                      { valor: 'percentual', rotulo: 'Em %' },
                      { valor: 'valor', rotulo: 'Em R$' },
                    ]}
                  />
                  <Campo
                    rotulo={b.descontoTipo === 'valor' ? 'Valor do desconto' : 'Percentual'}
                    tipo={b.descontoTipo === 'valor' ? 'moeda' : 'numero'}
                    disabled={ed.salvando}
                    valor={b.desconto}
                    aoMudar={(desconto) => ed.mudar({ desconto })}
                    erro={ed.erro('desconto')}
                  />
                </div>
              </>
            )}
          />
        ) : (
          <MesaFormulario>{formulario[secao]()}</MesaFormulario>
        )
      }
    </PaginaConfiguracao>
  );
}
