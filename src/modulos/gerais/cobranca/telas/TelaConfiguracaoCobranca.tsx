import { useEffect, useState } from 'react';
import {
  Alternador,
  AreaTexto,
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
  ListaCamposLeitura,
  RodapeEdicaoPagina,
  Selecao,
  Selo,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { CartoesIntegracoes } from '../../../../nucleo/integracoes/CartaoIntegracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  ROTULO_CANAL,
  ROTULO_PARTE_TITULO,
  rotuloDiasRegua,
  servicoCobrancaApi,
  type CanalRegua,
  type EtapaReguaEditavel,
  type RegraCobrancaEditavel,
} from '../servicos/servicoCobrancaApi';

const REGRA_VAZIA: RegraCobrancaEditavel = {
  prazoHoras: '',
  multa: '',
  jurosMes: '',
  porModulo: {},
  regua: [],
  modulos: [],
  ordemAbatimento: ['encargos', 'taxa', 'adicional', 'honorarios'],
  faixasAtraso: '',
};

/** "30, 60, 90" → "1 a 30 · 31 a 60 · 61 a 90 · mais de 90" */
function faixasLegiveis(texto: string): string {
  const limites = texto.split(/[^\d]+/).filter(Boolean).map(Number);
  if (!limites.length) return '';
  return [...limites.map((l, i) => `${i ? limites[i - 1] + 1 : 1} a ${l}`), `mais de ${limites[limites.length - 1]}`].join(' · ');
}

const VARIAVEIS_MODELO = '{nome} {descricao} {valor} {vencimento} {dias}';
let sequencia = 0;

export interface PropriedadesVisaoConfiguracaoCobranca {
  regraInicial: RegraCobrancaEditavel;
  podeEditar: boolean;
  aoVoltar: () => void;
  aoSalvar: (regra: RegraCobrancaEditavel) => Promise<RegraCobrancaEditavel>;
}

export function VisaoConfiguracaoCobranca({
  regraInicial,
  podeEditar,
  aoVoltar,
  aoSalvar,
}: PropriedadesVisaoConfiguracaoCobranca) {
  const edicao = useModoEdicao(regraInicial);
  const decimal = (v: string) =>
    v.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '');

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => aoSalvar(rascunho));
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
  const mudarEtapa = (chave: string, mudanca: Partial<EtapaReguaEditavel>) =>
    edicao.atualizarCampo(
      'regua',
      r.regua.map((e) => (e.chave === chave ? { ...e, ...mudanca } : e)),
    );
  const reguaOrdenada = [...regraInicial.regua].sort((a, b) => Number(a.dias) - Number(b.dias));
  const moverParte = (i: number, d: -1 | 1) => {
    const ordem = [...r.ordemAbatimento];
    [ordem[i], ordem[i + d]] = [ordem[i + d], ordem[i]];
    edicao.atualizarCampo('ordemAbatimento', ordem);
  };
  const ordemVista = edicao.editando ? r.ordemAbatimento : regraInicial.ordemAbatimento;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Cobrança · Configuração"
        trilha={['Início', 'Cobrança', 'Configuração']}
        aoVoltar={aoVoltar}
        acoes={
          <BotaoEditarPagina
            podeEditar={podeEditar}
            editando={edicao.editando}
            outroEmEdicao={edicao.outroEmEdicao}
            aoEditar={edicao.editar}
          />
        }
      />

      <Cartao
        className={
          edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined
        }
      >
        <CabecalhoCartao titulo="Regra geral" />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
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
            <ListaCamposLeitura colunas={3} className="max-w-2xl">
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
        </CorpoCartao>
      </Cartao>

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao titulo="Ordem de abatimento" />
        <CorpoCartao>
          <ol className="max-w-md divide-y divide-borda text-sm">
            {ordemVista.map((parte, i) => (
              <li key={parte} className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-texto">
                  <span className="mr-2 tabular-nums text-texto-suave">{i + 1}º</span>
                  {ROTULO_PARTE_TITULO[parte]}
                </span>
                {edicao.editando && (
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
        </CorpoCartao>
      </Cartao>

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao titulo="Faixas de atraso da inadimplência" />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="max-w-md">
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
        </CorpoCartao>
      </Cartao>

      {regraInicial.modulos.length > 0 && (
        <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
          <CabecalhoCartao titulo="Multa e juros por módulo" />
          <CorpoCartao>
            <div className="space-y-2">
              {regraInicial.modulos.map((m) => {
                const proprio = (edicao.editando ? r : regraInicial).porModulo[m.id];
                return edicao.editando ? (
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
          </CorpoCartao>
        </Cartao>
      )}

      <Cartao className={edicao.editando ? 'border-primaria ring-1 ring-primaria/20' : undefined}>
        <CabecalhoCartao
          titulo="Régua de lembretes"
          acoes={
            edicao.editando ? (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone="plus"
                disabled={edicao.salvando || r.regua.length >= 20}
                onClick={() =>
                  edicao.atualizarCampo('regua', [
                    ...r.regua,
                    { chave: `nova_${++sequencia}`, dias: '', canal: 'whatsapp', modelo: '', modeloWhatsapp: '', ativo: true },
                  ])
                }
              >
                Etapa
              </Botao>
            ) : undefined
          }
        />
        <CorpoCartao>
          {edicao.editando ? (
            <div className="space-y-3">
              {edicao.erros.regua && <p className="text-sm text-perigo">{edicao.erros.regua}</p>}
              {r.regua.map((e, i) => (
                <div
                  key={e.chave}
                  className={`space-y-3 rounded-lg border border-borda p-3 ${e.ativo ? '' : 'opacity-70'}`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <Campo
                      rotulo="Dias do vencimento"
                      caixa="livre"
                      inputMode="numeric"
                      maxCaracteres={4}
                      className="w-40"
                      disabled={edicao.salvando}
                      valor={e.dias}
                      aoMudar={(v) => mudarEtapa(e.chave, { dias: v.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '') })}
                      erro={edicao.erros[`regua.${i}.dias`]}
                    />
                    <Selecao
                      rotulo="Canal"
                      className="w-40"
                      valor={e.canal}
                      aoMudar={(v) => mudarEtapa(e.chave, { canal: v as CanalRegua })}
                      opcoes={Object.entries(ROTULO_CANAL).map(([valor, rotulo]) => ({ valor, rotulo }))}
                      erro={edicao.erros[`regua.${i}.canal`]}
                    />
                    <div className="ml-auto flex items-center gap-2 pt-7">
                      <Alternador
                        ariaLabel="Ativa"
                        ligado={e.ativo}
                        desabilitado={edicao.salvando}
                        aoMudar={(ativo) => mudarEtapa(e.chave, { ativo })}
                      />
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label="Remover etapa"
                        disabled={edicao.salvando}
                        onClick={() => edicao.atualizarCampo('regua', r.regua.filter((x) => x.chave !== e.chave))}
                      />
                    </div>
                  </div>
                  {e.canal === 'whatsapp' && (
                    <Campo
                      rotulo="Modelo aprovado do WhatsApp"
                      caixa="livre"
                      maxCaracteres={512}
                      placeholder="lembrete_atraso"
                      disabled={edicao.salvando}
                      valor={e.modeloWhatsapp}
                      aoMudar={(v) => mudarEtapa(e.chave, { modeloWhatsapp: v.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                      erro={edicao.erros[`regua.${i}.modeloWhatsapp`]}
                    />
                  )}
                  <AreaTexto
                    rotulo="Mensagem"
                    caixa="livre"
                    linhas={2}
                    maxCaracteres={1000}
                    ajuda={VARIAVEIS_MODELO}
                    valor={e.modelo}
                    aoMudar={(v) => mudarEtapa(e.chave, { modelo: v })}
                    erro={edicao.erros[`regua.${i}.modelo`]}
                  />
                </div>
              ))}
            </div>
          ) : reguaOrdenada.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma etapa</p>
          ) : (
            <ul className="space-y-2">
              {reguaOrdenada.map((e) => (
                <li key={e.chave} className={`space-y-1 rounded-lg border border-borda p-3 ${e.ativo ? '' : 'opacity-70'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-texto">
                      {rotuloDiasRegua(Number(e.dias))} · {ROTULO_CANAL[e.canal]}
                    </span>
                    {!e.ativo && (
                      <Selo tom="neutro" semIcone>
                        Inativa
                      </Selo>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-sm text-texto-suave">{e.modelo}</p>
                  {e.canal === 'whatsapp' && e.modeloWhatsapp && (
                    <p className="text-xs text-texto-suave">Modelo aprovado: {e.modeloWhatsapp}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CorpoCartao>
      </Cartao>

      <RodapeEdicaoPagina
        editando={edicao.editando}
        mudou={edicao.mudou}
        salvando={edicao.salvando}
        erroGeral={edicao.erroGeral}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
      />
    </div>
  );
}

/** Prazo, multa e juros dos títulos em atraso, por módulo, e a régua de lembretes (do gestor). */
export default function TelaConfiguracaoCobranca() {
  const { voltar } = useNavegacao();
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

  return (
    <div className="space-y-4">
    <VisaoConfiguracaoCobranca
      regraInicial={original ?? REGRA_VAZIA}
      podeEditar={podeEditar}
      aoVoltar={voltar}
      aoSalvar={async (regra) => {
        await servicoCobrancaApi.salvarRegra(regra);
        await recarregarSessao();
        const recarregada = await servicoCobrancaApi.obterRegra();
        definirOriginal(recarregada);
        notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
        return recarregada;
      }}
    />
    <CartoesIntegracoes ids={['asaas', 'whatsapp', 'sms', 'email']} podeEditar={podeEditar} />
    </div>
  );
}
