import { useEffect, useRef, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  Cartao,
  CorpoCartao,
  Dica,
  EstadoCarregando,
  EstadoErro,
  Modal,
  RodapeCartao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ConfiguracaoJudicial } from '../tipos';

export default function TelaConfiguracaoJudicial() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoJudicial | null>(
    null,
  );
  const [cfg, definirCfg] = useState<ConfiguracaoJudicial | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);
  const [confirmarSaida, definirConfirmarSaida] = useState(false);

  const seq = useRef(0);
  const focoPendente = useRef<string | null>(null);
  const refsInputs = useRef<Record<string, HTMLInputElement | null>>({});

  async function carregar() {
    definirErroCarga(null);
    try {
      const dados = await servicoJudicialApi.obterConfiguracao();
      definirOriginal(dados);
      definirCfg(dados);
      definirErros({});
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  useEffect(() => {
    const chave = focoPendente.current;
    if (!chave) return;
    focoPendente.current = null;
    requestAnimationFrame(() => refsInputs.current[chave]?.focus());
  }, [cfg]);

  if (erroCarga) {
    return (
      <EstadoErro
        mensagem={erroCarga}
        aoTentarNovamente={() => void carregar()}
      />
    );
  }
  if (!cfg || !original) return <EstadoCarregando />;

  const mudou = JSON.stringify(cfg) !== JSON.stringify(original);

  function moverFase(indice: number, direcao: -1 | 1) {
    if (!cfg) return;
    const alvo = indice + direcao;
    if (alvo < 0 || alvo >= cfg.fases.length) return;
    const copia = [...cfg.fases];
    [copia[indice], copia[alvo]] = [copia[alvo], copia[indice]];
    definirCfg({
      ...cfg,
      fases: copia.map((f, i) => ({ ...f, ordem: i + 1 })),
    });
  }

  function adicionarFase() {
    if (!cfg) return;
    seq.current += 1;
    const chave = `fase-nova-${seq.current}`;
    focoPendente.current = chave;
    definirCfg({
      ...cfg,
      fases: [
        ...cfg.fases,
        {
          chave,
          rotulo: '',
          ordem: cfg.fases.length + 1,
          exito: false,
          encerra: false,
          ativo: true,
          emUso: false,
        },
      ],
    });
  }

  function adicionarTipoAcao() {
    if (!cfg) return;
    seq.current += 1;
    const chave = `tipo-novo-${seq.current}`;
    focoPendente.current = chave;
    definirCfg({
      ...cfg,
      tiposAcao: [
        ...cfg.tiposAcao,
        { chave, rotulo: '', ativo: true, emUso: false },
      ],
    });
  }

  async function salvar() {
    if (!cfg) return;
    definirSalvando(true);
    definirErros({});
    try {
      const salvo = await servicoJudicialApi.salvarConfiguracao(cfg);
      definirOriginal(salvo);
      definirCfg(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao salvar',
      });
    } finally {
      definirSalvando(false);
    }
  }

  const fasesAtivas = cfg.fases.filter((f) => f.ativo).length;
  const tiposAtivos = cfg.tiposAcao.filter((t) => t.ativo).length;

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Judicial', 'Configuração']}
        acoes={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() =>
              mudou ? definirConfirmarSaida(true) : irPara('/judicial')
            }
          >
            Voltar
          </Botao>
        }
      />

      <Cartao>
        <CabecalhoCartao
          titulo={
            <span className="inline-flex items-center gap-2">
              <span>Fases</span>
              <Selo tom="neutro" semIcone>
                {fasesAtivas === 1 ? '1 ativa' : `${fasesAtivas} ativas`}
              </Selo>
            </span>
          }
          acoes={
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={salvando}
              onClick={adicionarFase}
            >
              Fase
            </Botao>
          }
        />
        <CorpoCartao className="space-y-2.5">
          {cfg.fases.map((f, i) => (
            <div
              key={f.chave}
              className={`flex flex-wrap items-center gap-3 rounded-lg border border-borda px-3 py-2.5 ${
                f.ativo ? 'bg-superficie' : 'bg-superficie-elevada/50 opacity-70'
              }`}
            >
              <div className="flex items-center gap-1">
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="arrow-up"
                  apenasIcone
                  aria-label={`Subir fase ${f.rotulo || i + 1}`}
                  disabled={salvando || i === 0}
                  onClick={() => moverFase(i, -1)}
                />
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  icone="arrow-down"
                  apenasIcone
                  aria-label={`Descer fase ${f.rotulo || i + 1}`}
                  disabled={salvando || i === cfg.fases.length - 1}
                  onClick={() => moverFase(i, 1)}
                />
              </div>

              <Campo
                aria-label={`Nome da fase ${i + 1}`}
                caixa="livre"
                maxCaracteres={80}
                placeholder="Nome da fase"
                className="min-w-48 flex-1"
                disabled={salvando}
                valor={f.rotulo}
                inputRef={(el) => {
                  refsInputs.current[f.chave] = el;
                }}
                aoMudar={(v) =>
                  definirCfg({
                    ...cfg,
                    fases: cfg.fases.map((x, idx) =>
                      idx === i ? { ...x, rotulo: v } : x,
                    ),
                  })
                }
                erro={erros[`fases.${i}.rotulo`]}
              />

              <div className="flex flex-wrap items-center gap-4">
                <Caixa
                  rotulo="Êxito"
                  marcado={f.exito}
                  desabilitado={salvando}
                  aoMudar={(v) =>
                    definirCfg({
                      ...cfg,
                      fases: cfg.fases.map((x, idx) =>
                        idx === i
                          ? { ...x, exito: v, encerra: v ? false : x.encerra }
                          : x,
                      ),
                    })
                  }
                />
                <Caixa
                  rotulo="Encerra"
                  marcado={f.encerra}
                  desabilitado={salvando}
                  aoMudar={(v) =>
                    definirCfg({
                      ...cfg,
                      fases: cfg.fases.map((x, idx) =>
                        idx === i
                          ? { ...x, encerra: v, exito: v ? false : x.exito }
                          : x,
                      ),
                    })
                  }
                />
                <Alternador
                  ariaLabel={`Fase ativa ${f.rotulo || i + 1}`}
                  ligado={f.ativo}
                  desabilitado={salvando}
                  aoMudar={(v) =>
                    definirCfg({
                      ...cfg,
                      fases: cfg.fases.map((x, idx) =>
                        idx === i ? { ...x, ativo: v } : x,
                      ),
                    })
                  }
                />
                <div className="flex h-8 w-8 items-center justify-center">
                  {f.emUso ? (
                    <Dica rotulo="Em uso">Em uso</Dica>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label={`Remover fase ${f.rotulo || i + 1}`}
                      disabled={salvando}
                      onClick={() =>
                        definirCfg({
                          ...cfg,
                          fases: cfg.fases
                            .filter((_, idx) => idx !== i)
                            .map((x, idx) => ({ ...x, ordem: idx + 1 })),
                        })
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          ))}
        </CorpoCartao>
        {erros.fases && (
          <RodapeCartao>
            <p role="alert" className="text-sm text-perigo">
              {erros.fases}
            </p>
          </RodapeCartao>
        )}
      </Cartao>

      <Cartao>
        <CabecalhoCartao
          titulo={
            <span className="inline-flex items-center gap-2">
              <span>Tipos de ação</span>
              <Selo tom="neutro" semIcone>
                {tiposAtivos === 1 ? '1 ativo' : `${tiposAtivos} ativos`}
              </Selo>
            </span>
          }
          acoes={
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={salvando}
              onClick={adicionarTipoAcao}
            >
              Tipo de ação
            </Botao>
          }
        />
        <CorpoCartao>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cfg.tiposAcao.map((t, i) => (
              <div
                key={t.chave}
                className={`flex items-center gap-2.5 rounded-lg border border-borda px-3 py-2.5 ${
                  t.ativo ? 'bg-superficie' : 'bg-superficie-elevada/50 opacity-70'
                }`}
              >
                <Campo
                  aria-label={`Tipo de ação ${i + 1}`}
                  caixa="livre"
                  maxCaracteres={80}
                  placeholder="Nome do tipo de ação"
                  className="min-w-0 flex-1"
                  disabled={salvando}
                  valor={t.rotulo}
                  inputRef={(el) => {
                    refsInputs.current[t.chave] = el;
                  }}
                  aoMudar={(v) =>
                    definirCfg({
                      ...cfg,
                      tiposAcao: cfg.tiposAcao.map((x, idx) =>
                        idx === i ? { ...x, rotulo: v } : x,
                      ),
                    })
                  }
                  erro={erros[`tiposAcao.${i}.rotulo`]}
                />
                <Alternador
                  ariaLabel={`Tipo ativo ${t.rotulo || i + 1}`}
                  ligado={t.ativo}
                  desabilitado={salvando}
                  aoMudar={(v) =>
                    definirCfg({
                      ...cfg,
                      tiposAcao: cfg.tiposAcao.map((x, idx) =>
                        idx === i ? { ...x, ativo: v } : x,
                      ),
                    })
                  }
                />
                <div className="flex h-8 w-8 items-center justify-center">
                  {t.emUso ? (
                    <Dica rotulo="Em uso">Em uso</Dica>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label={`Remover tipo ${t.rotulo || i + 1}`}
                      disabled={salvando}
                      onClick={() =>
                        definirCfg({
                          ...cfg,
                          tiposAcao: cfg.tiposAcao.filter((_, idx) => idx !== i),
                        })
                      }
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </CorpoCartao>
      </Cartao>

      <div className="flex justify-end border-t border-borda pt-4">
        <Botao
          variante="primaria"
          icone="save"
          disabled={!mudou || salvando}
          carregando={salvando}
          onClick={() => void salvar()}
        >
          Salvar
        </Botao>
      </div>

      <Modal
        aberto={confirmarSaida}
        aoFechar={() => definirConfirmarSaida(false)}
        titulo="Alterações não salvas"
        tamanho="sm"
        rodape={
          <>
            <Botao
              variante="secundaria"
              onClick={() => definirConfirmarSaida(false)}
            >
              Continuar editando
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                definirConfirmarSaida(false);
                irPara('/judicial');
              }}
            >
              Sair sem salvar
            </Botao>
          </>
        }
      >
        <p className="text-sm text-texto-suave">
          As alterações feitas ainda não foram salvas.
        </p>
      </Modal>
    </div>
  );
}
