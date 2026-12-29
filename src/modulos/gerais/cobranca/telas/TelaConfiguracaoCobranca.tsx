import { useEffect, useState } from 'react';
import {
  Alternador,
  AreaTexto,
  Botao,
  Campo,
  CartaoEditavel,
  CampoLeitura,
  EstadoCarregando,
  EstadoErro,
  ListaCamposLeitura,
  Selecao,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
  DetalheMesa,
  ListaMesa,
  MesaFormulario,
  useItemMesa,
} from '../../../../design-system';
import type { EdicaoCartao } from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { CartoesIntegracoes } from '../../../../nucleo/integracoes/CartaoIntegracao';
import {
  ROTULO_CANAL,
  ROTULO_PARTE_TITULO,
  rotuloDiasRegua,
  servicoCobrancaApi,
  type CanalRegua,
  type EtapaReguaEditavel,
  type RegraCobrancaEditavel,
} from '../servicos/servicoCobrancaApi';

export type SecaoCobranca = 'multa' | 'atraso' | 'restricao' | 'lembretes' | 'integracoes';

const ICONE_CANAL: Record<CanalRegua, string> = { whatsapp: 'message-circle', email: 'send', sms: 'smartphone', tarefa: 'check-circle' };

/** "30, 60, 90" → "1 a 30 · 31 a 60 · 61 a 90 · mais de 90" */
function faixasLegiveis(texto: string): string {
  const limites = texto.split(/[^\d]+/).filter(Boolean).map(Number);
  if (!limites.length) return '';
  return [...limites.map((l, i) => `${i ? limites[i - 1] + 1 : 1} a ${l}`), `mais de ${limites[limites.length - 1]}`].join(' · ');
}

const VARIAVEIS_MODELO = '{nome} {descricao} {valor} {vencimento} {dias}';
let sequencia = 0;

export interface PropriedadesVisaoConfiguracaoCobranca {
  secao?: Exclude<SecaoCobranca, 'integracoes'>;
  regraInicial: RegraCobrancaEditavel;
  podeEditar: boolean;
  aoSalvar: (regra: RegraCobrancaEditavel) => Promise<RegraCobrancaEditavel>;
}

const CARTOES = {
  geral: { titulo: 'Regra geral', erros: /^(prazo_horas|multa|juros_mes)/ },
  ordem: { titulo: 'Ordem de abatimento', erros: /^ordem/ },
  faixas: { titulo: 'Faixas de atraso da inadimplência', erros: /^faixas_atraso/ },
  modulos: { titulo: 'Multa e juros por módulo', erros: /^por_modulo/ },
  regua: { titulo: 'Lembretes', erros: /^regua/ },
  restricao: { titulo: 'Negativação e protesto', erros: /^restricao/ },
};

export function VisaoConfiguracaoCobranca({
  secao = 'multa',
  regraInicial,
  podeEditar,
  aoSalvar,
}: PropriedadesVisaoConfiguracaoCobranca) {
  const edicao = useModoEdicao(regraInicial);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: () => salvar() });
  const decimal = (v: string) =>
    v.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '');

  async function salvar(mudanca: (a: RegraCobrancaEditavel) => RegraCobrancaEditavel = (a) => a) {
    await edicao.executarSalvamento(async (rascunho) => aoSalvar(mudanca(rascunho)));
  }

  const r = edicao.rascunho;
  const mudarModulo = (id: string, campo: 'multa' | 'jurosMes', v: string) => {
    const atual = r.porModulo[id] ?? { multa: '', jurosMes: '' };
    const novo = { ...atual, [campo]: decimal(v) };
    const porModulo = { ...r.porModulo };
    if (!novo.multa && !novo.jurosMes) delete porModulo[id];
    else porModulo[id] = novo;
    edicao.atualizarCampo('porModulo', porModulo);
  };
  const moverParte = (i: number, d: -1 | 1) => {
    const ordem = [...r.ordemAbatimento];
    [ordem[i], ordem[i + d]] = [ordem[i + d], ordem[i]];
    edicao.atualizarCampo('ordemAbatimento', ordem);
  };
  const ordemVista = cartao('ordem').editando ? r.ordemAbatimento : regraInicial.ordemAbatimento;

  if (secao === 'lembretes') {
    return (
      <ReguaLembretes
        regua={edicao.editando ? r.regua : regraInicial.regua}
        cartao={cartao('regua')}
        erros={edicao.erros}
        mudarRegua={(f) => edicao.atualizar((a) => ({ ...a, regua: f(a.regua) }))}
        limparErro={edicao.limparErro}
        remover={(chave) => void salvar((a) => ({ ...a, regua: a.regua.filter((x) => x.chave !== chave) }))}
      />
    );
  }

  if (secao === 'restricao') {
    const pedido = cartao('restricao').editando ? r.restricao : regraInicial.restricao;
    const mudar = (m: Partial<RegraCobrancaEditavel['restricao']>) => edicao.atualizarCampo('restricao', { ...r.restricao, ...m });
    return (
      <MesaFormulario>
        <CartaoEditavel {...cartao('restricao')} titulo="Negativação e protesto">
          {cartao('restricao').editando ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
              <Campo
                rotulo="Atraso mínimo (dias)"
                caixa="livre"
                inputMode="numeric"
                maxCaracteres={3}
                disabled={edicao.salvando}
                valor={pedido.diasMinimos}
                aoMudar={(v) => {
                  mudar({ diasMinimos: v.replace(/\D/g, '') });
                  edicao.limparErro('restricao.dias_minimos');
                }}
                erro={edicao.erros['restricao.dias_minimos']}
              />
              <Alternador rotulo="Exigir contato após o vencimento" ligado={pedido.exigeContato} desabilitado={edicao.salvando} aoMudar={(v) => mudar({ exigeContato: v })} />
            </div>
          ) : (
            <ListaCamposLeitura colunas={2}>
              <CampoLeitura rotulo="Atraso mínimo (dias)" valor={pedido.diasMinimos} tabular />
              <CampoLeitura rotulo="Contato após o vencimento" valor={pedido.exigeContato ? 'Exigido' : 'Não exigido'} />
            </ListaCamposLeitura>
          )}
        </CartaoEditavel>
      </MesaFormulario>
    );
  }

  return secao === 'multa' ? (
    <MesaFormulario>
      <CartaoEditavel
        {...cartao('geral')}
        titulo="Regra geral"
      >
        {cartao('geral').editando ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Campo
              rotulo="Prazo após o recebimento (horas)"
              caixa="livre"
              inputMode="numeric"
              maxCaracteres={3}
              disabled={edicao.salvando}
              valor={edicao.rascunho.prazoHoras}
              aoMudar={(v) => {
                edicao.atualizarCampo('prazoHoras', v.replace(/\D/g, ''));
                edicao.limparErro('prazo_horas');
              }}
              erro={edicao.erros.prazo_horas}
            />
            <Campo
              rotulo="Multa (%)"
              caixa="livre"
              inputMode="decimal"
              maxCaracteres={6}
              disabled={edicao.salvando}
              valor={edicao.rascunho.multa}
              aoMudar={(v) => {
                edicao.atualizarCampo('multa', decimal(v));
                edicao.limparErro('multa');
              }}
              erro={edicao.erros.multa}
            />
            <Campo
              rotulo="Juros ao mês (%)"
              caixa="livre"
              inputMode="decimal"
              maxCaracteres={6}
              disabled={edicao.salvando}
              valor={edicao.rascunho.jurosMes}
              aoMudar={(v) => {
                edicao.atualizarCampo('jurosMes', decimal(v));
                edicao.limparErro('juros_mes');
              }}
              erro={edicao.erros.juros_mes}
            />
          </div>
        ) : (
          <ListaCamposLeitura colunas={3}>
            <CampoLeitura
              rotulo="Prazo após o recebimento (horas)"
              valor={regraInicial.prazoHoras}
              tabular
            />
            <CampoLeitura
              rotulo="Multa (%)"
              valor={regraInicial.multa}
              tabular
            />
            <CampoLeitura
              rotulo="Juros ao mês (%)"
              valor={regraInicial.jurosMes}
              tabular
            />
          </ListaCamposLeitura>
        )}
      </CartaoEditavel>
      {regraInicial.modulos.length > 0 && (
        <CartaoEditavel
          {...cartao('modulos')}
          titulo="Multa e juros por módulo"
        >
          <div className="space-y-2">
            {regraInicial.modulos.map((m) => {
              const proprio = (cartao('modulos').editando ? r : regraInicial).porModulo[m.id];
              return cartao('modulos').editando ? (
                <div key={m.id} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_10rem_10rem]">
                  <p className="pb-2 text-sm font-medium text-texto">{m.nome}</p>
                  <Campo
                    rotulo="Multa (%)"
                    caixa="livre"
                    inputMode="decimal"
                    maxCaracteres={6}
                    placeholder={regraInicial.multa}
                    disabled={edicao.salvando}
                    valor={proprio?.multa ?? ''}
                    aoMudar={(v) => mudarModulo(m.id, 'multa', v)}
                    erro={edicao.erros[`por_modulo.${m.id}.multa`]}
                  />
                  <Campo
                    rotulo="Juros ao mês (%)"
                    caixa="livre"
                    inputMode="decimal"
                    maxCaracteres={6}
                    placeholder={regraInicial.jurosMes}
                    disabled={edicao.salvando}
                    valor={proprio?.jurosMes ?? ''}
                    aoMudar={(v) => mudarModulo(m.id, 'jurosMes', v)}
                    erro={edicao.erros[`por_modulo.${m.id}.juros_mes`]}
                  />
                </div>
              ) : (
                <div key={m.id} className="flex items-center justify-between gap-3 border-b border-borda py-2 text-sm last:border-0">
                  <span className="font-medium text-texto">{m.nome}</span>
                  <span className="tabular-nums text-texto-suave">
                    {proprio
                      ? `${proprio.multa || regraInicial.multa}% · ${proprio.jurosMes || regraInicial.jurosMes}% ao mês`
                      : 'Regra geral'}
                  </span>
                </div>
              );
            })}
          </div>
        </CartaoEditavel>
      )}
    </MesaFormulario>
  ) : (
    <MesaFormulario>
      <CartaoEditavel
        {...cartao('faixas')}
        titulo="Faixas de atraso da inadimplência"
      >
        {cartao('faixas').editando ? (
          <div>
            <Campo
              rotulo="Limites (dias)"
              caixa="livre"
              inputMode="numeric"
              maxCaracteres={60}
              placeholder="30, 60, 90"
              disabled={edicao.salvando}
              valor={r.faixasAtraso}
              aoMudar={(v) => {
                edicao.atualizarCampo('faixasAtraso', v.replace(/[^\d,\s]/g, ''));
                edicao.limparErro('faixas_atraso');
              }}
              erro={edicao.erros.faixas_atraso}
            />
          </div>
        ) : (
          <p className="text-sm tabular-nums text-texto">{faixasLegiveis(regraInicial.faixasAtraso)}</p>
        )}
      </CartaoEditavel>
      <CartaoEditavel
        {...cartao('ordem')}
        titulo="Ordem de abatimento"
      >
        <ol className="divide-y divide-borda text-sm">
          {ordemVista.map((parte, i) => (
            <li key={parte} className="flex items-center justify-between gap-2 py-1.5">
              <span className="text-texto">
                <span className="mr-2 tabular-nums text-texto-suave">{i + 1}º</span>
                {ROTULO_PARTE_TITULO[parte]}
              </span>
              {cartao('ordem').editando && (
                <span className="flex items-center gap-1">
                  <Botao variante="fantasma" tamanho="sm" icone="arrow-up" apenasIcone aria-label={`Subir ${ROTULO_PARTE_TITULO[parte]}`}
                    disabled={edicao.salvando || i === 0} onClick={() => moverParte(i, -1)} />
                  <Botao variante="fantasma" tamanho="sm" icone="arrow-down" apenasIcone aria-label={`Descer ${ROTULO_PARTE_TITULO[parte]}`}
                    disabled={edicao.salvando || i === ordemVista.length - 1} onClick={() => moverParte(i, 1)} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </CartaoEditavel>
    </MesaFormulario>
  );
}

/** os lembretes da cobrança, do mais cedo ao mais tarde */
function ReguaLembretes({
  regua,
  cartao,
  erros,
  mudarRegua,
  limparErro,
  remover,
}: {
  regua: EtapaReguaEditavel[];
  cartao: EdicaoCartao;
  erros: Record<string, string>;
  mudarRegua: (f: (a: EtapaReguaEditavel[]) => EtapaReguaEditavel[]) => void;
  limparErro: (...chaves: string[]) => void;
  remover: (chave: string) => void;
}) {
  // sem os dias, ainda sendo criado: por último
  const dias = (e: EtapaReguaEditavel) => (/\d/.test(e.dias) ? Number(e.dias) : Infinity);
  const quando = (e: EtapaReguaEditavel) => (/\d/.test(e.dias) ? rotuloDiasRegua(Number(e.dias)) : 'Lembrete novo');
  const ordenada = [...regua].sort((a, b) => (dias(a) === dias(b) ? 0 : dias(a) - dias(b)));
  const mesa = useItemMesa(ordenada, cartao.aoEditar);
  const e = mesa.escolhido;
  const i = e ? regua.indexOf(e) : -1;
  const mudar = (campo: keyof EtapaReguaEditavel, valor: string | boolean) => {
    mudarRegua((a) => a.map((x) => (x.chave === e?.chave ? { ...x, [campo]: valor } : x)));
    limparErro(`regua.${i}.${campo}`);
  };

  return (
    <ListaMesa
      titulo="Lembretes"
      quantos={regua.length}
      escolhido={e?.chave ?? null}
      aberto={mesa.aberto}
      aoEscolher={mesa.escolher}
      vazio="Nenhum lembrete"
      itens={ordenada.map((x) => ({ chave: x.chave, titulo: quando(x), icone: ICONE_CANAL[x.canal], apoio: ROTULO_CANAL[x.canal], inativo: !x.ativo }))}
      acoes={
        cartao.podeEditar && (
          <Botao
            icone="plus"
            disabled={regua.length >= 20}
            onClick={() => {
              const chave = `nova_${++sequencia}`;
              mesa.incluir(chave, () => mudarRegua((a) => [...a, { chave, dias: '', canal: 'whatsapp', modelo: '', modeloWhatsapp: '', ativo: true }]));
            }}
          >
            Lembrete
          </Botao>
        )
      }
    >
      {e && (
        <DetalheMesa
          key={e.chave}
          {...cartao}
          tipo={ROTULO_CANAL[e.canal]}
          titulo={quando(e)}
          erroGeral={erros.regua ?? cartao.erroGeral}
          aoRemover={e.id ? () => remover(e.chave) : undefined}
          aoFechar={mesa.fechar}
          leitura={
            <>
              <CampoLeitura rotulo="Mensagem" valor={e.modelo} preLinha />
              {e.canal === 'whatsapp' && <CampoLeitura rotulo="Modelo aprovado do WhatsApp" valor={e.modeloWhatsapp} />}
              <CampoLeitura rotulo="Situação" valor={e.ativo ? 'Ativo' : 'Desativado'} />
            </>
          }
          edicao={
            <>
              <Campo
                rotulo="Dias do vencimento"
                caixa="livre"
                inputMode="numeric"
                maxCaracteres={4}
                autoFocus
                disabled={cartao.salvando}
                valor={e.dias}
                aoMudar={(v) => mudar('dias', v.replace(/[^\d-]/g, '').replace(/(?!^)-/g, ''))}
                erro={erros[`regua.${i}.dias`]}
              />
              <Selecao
                rotulo="Canal"
                valor={e.canal}
                aoMudar={(v) => mudar('canal', v)}
                opcoes={Object.entries(ROTULO_CANAL).map(([valor, rotulo]) => ({ valor, rotulo }))}
                erro={erros[`regua.${i}.canal`]}
              />
              {e.canal === 'whatsapp' && (
                <Campo
                  rotulo="Modelo aprovado do WhatsApp"
                  caixa="livre"
                  maxCaracteres={512}
                  placeholder="lembrete_atraso"
                  disabled={cartao.salvando}
                  valor={e.modeloWhatsapp}
                  aoMudar={(v) => mudar('modeloWhatsapp', v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  erro={erros[`regua.${i}.modeloWhatsapp`]}
                />
              )}
              <AreaTexto
                rotulo="Mensagem"
                caixa="livre"
                linhas={5}
                maxCaracteres={1000}
                ajuda={VARIAVEIS_MODELO}
                valor={e.modelo}
                aoMudar={(v) => mudar('modelo', v)}
                erro={erros[`regua.${i}.modelo`]}
              />
              <Alternador rotulo="Ativo" ligado={e.ativo} desabilitado={cartao.salvando} aoMudar={(v) => mudar('ativo', v)} />
            </>
          }
        />
      )}
    </ListaMesa>
  );
}

/** Prazo, multa e juros dos títulos em atraso, por módulo, e a régua de lembretes (do gestor). */
export default function TelaConfiguracaoCobranca({ secao }: { secao: SecaoCobranca }) {
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('cobranca:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<RegraCobrancaEditavel | null>(
    null,
  );
  const [erroCarga, definirErroCarga] = useState<string | null>(null);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoCobrancaApi.obterRegra();
      definirOriginal(r);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!original) return <EstadoCarregando />;

  return secao === 'integracoes' ? (
    <MesaFormulario>
      <CartoesIntegracoes ids={['asaas', 'whatsapp', 'sms', 'email']} podeEditar={podeEditar} />
    </MesaFormulario>
  ) : (
    <VisaoConfiguracaoCobranca
      secao={secao}
      regraInicial={original}
      podeEditar={podeEditar}
      aoSalvar={async (regra) => {
        await servicoCobrancaApi.salvarRegra(regra);
        await recarregarSessao();
        const recarregada = await servicoCobrancaApi.obterRegra();
        definirOriginal(recarregada);
        notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
        return recarregada;
      }}
    />
  );
}
