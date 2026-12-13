import { useEffect, useState } from 'react';
import {
  Alternador,
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  normalizarDiaMes,
  periodoDoAno,
  portariaBienio,
  ROTULO_AGUA,
} from '../servicos/codigosDefeso';
import { formatarDataBr } from '../../../../design-system/utilitarios/mascaras';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type { CicloEditavel, ConfiguracaoDefesoEditavel, HonorariosEditaveis, PortariaEditavel } from '../tipos';

/** Ciclos e portarias do Defeso. Nada é gravado até Salvar. */
export default function TelaConfiguracaoDefeso() {
  const { config } = useConfiguracao();
  const { irPara, voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const { notificar } = useAviso();

  const [original, definirOriginal] = useState<ConfiguracaoDefesoEditavel | null>(null);
  const [cfg, definirCfg] = useState<ConfiguracaoDefesoEditavel | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const c = await servicoDefesoApi.obterConfiguracao();
      definirOriginal(c);
      definirCfg(c);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!cfg || !original) return <EstadoCarregando />;

  const mudou = JSON.stringify(cfg) !== JSON.stringify(original);
  const titulo = config.escritorio.rotulos.defeso ?? 'Defeso';

  const limparErro = (chave: string) =>
    definirErros((a) => {
      if (!a[chave]) return a;
      const n = { ...a };
      delete n[chave];
      return n;
    });

  const mudarCiclo = (i: number, rotulo: string) => {
    definirCfg({ ...cfg, ciclos: cfg.ciclos.map((c, k) => (k === i ? { ...c, rotulo } : c)) });
    limparErro(`ciclos.${i}.rotulo`);
  };

  // o próximo ano depois do último ciclo
  const novoCiclo = () => {
    const ultimo = Math.max(new Date().getFullYear() - 1, ...cfg.ciclos.map((c) => Number(c.id) || 0));
    const id = String(ultimo + 1);
    // o ciclo novo começa com os honorários do último (reajuste anual)
    const anterior = [...cfg.ciclos].sort((a, b) => b.id.localeCompare(a.id))[0];
    const honorarios: HonorariosEditaveis = anterior
      ? { ...anterior.honorarios }
      : { metade: '', manutencao: '', metadeCobranca: 'dividir', manutencaoCobranca: 'primeira' };
    definirCfg({ ...cfg, ciclos: [...cfg.ciclos, { id, rotulo: `Ciclo ${id}`, honorarios, emUso: false }] });
  };

  const mudarHonorarios = (i: number, m: Partial<HonorariosEditaveis>) => {
    definirCfg({
      ...cfg,
      ciclos: cfg.ciclos.map((c: CicloEditavel, k) => (k === i ? { ...c, honorarios: { ...c.honorarios, ...m } } : c)),
    });
    for (const chave of Object.keys(m)) limparErro(`ciclos.${i}.honorarios.${chave.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)}`);
  };

  const mudarPortaria = (i: number, m: Partial<PortariaEditavel>) => {
    definirCfg({ ...cfg, portarias: cfg.portarias.map((p, k) => (k === i ? { ...p, ...m } : p)) });
    for (const chave of Object.keys(m)) limparErro(`portarias.${i}.${chave}`);
  };

  // com os dois prazos, em andamento e quem recebe os novos saem das datas das portarias
  const automatico = cfg.abrirDias.trim() !== '' && cfg.fecharDias.trim() !== '';
  const ciclosOrdenados = cfg.ciclos
    .map((c, i) => ({ c, i }))
    .sort((a, b) => b.c.id.localeCompare(a.c.id));

  async function salvar() {
    if (!cfg) return;
    definirSalvando(true);
    definirErroGeral(null);
    definirErros({});
    try {
      await servicoDefesoApi.salvarConfiguracao(cfg);
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      definirErroGeral(e instanceof Error ? e.message : 'Erro ao salvar');
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={`${titulo} · Configuração`}
        trilha={['Início', titulo, 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={() => (mudou ? definirCfg(original) : voltar())}>
              {mudou ? 'Descartar' : 'Voltar'}
            </Botao>
            <Botao onClick={() => void salvar()} disabled={!mudou || salvando} carregando={salvando}>
              Salvar
            </Botao>
          </div>
        }
      />

      {erroGeral && <p className="text-sm text-perigo">{erroGeral}</p>}

      <Cartao>
        <CabecalhoCartao
          titulo="Ciclos"
          acoes={
            <Botao variante="secundaria" tamanho="sm" icone="plus" onClick={novoCiclo} disabled={salvando}>
              Ciclo
            </Botao>
          }
        />
        <CorpoCartao className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            rotulo="Abre · dias antes do início"
            tipo="numero"
            disabled={salvando}
            valor={cfg.abrirDias}
            aoMudar={(v) => {
              definirCfg({ ...cfg, abrirDias: v.replace(/\D/g, '').slice(0, 3) });
              limparErro('abrir_dias');
            }}
            erro={erros.abrir_dias}
          />
          <Campo
            rotulo="Fecha · dias antes do fim"
            tipo="numero"
            disabled={salvando}
            valor={cfg.fecharDias}
            aoMudar={(v) => {
              definirCfg({ ...cfg, fecharDias: v.replace(/\D/g, '').slice(0, 3) });
              limparErro('fechar_dias');
            }}
            erro={erros.fechar_dias}
          />
          <Selecao
            rotulo="Ciclo em andamento"
            placeholder="O mais antigo"
            disabled={salvando || automatico}
            valor={cfg.cicloAtual}
            aoMudar={(v) => {
              definirCfg({ ...cfg, cicloAtual: v });
              limparErro('ciclo_atual');
            }}
            opcoes={ciclosOrdenados.map(({ c }) => ({ valor: c.id, rotulo: c.rotulo || c.id }))}
            erro={erros.ciclo_atual}
          />
          <Selecao
            rotulo="Recebe os clientes novos"
            placeholder="Nenhum"
            disabled={salvando || automatico}
            valor={cfg.cicloEntrada}
            aoMudar={(v) => {
              definirCfg({ ...cfg, cicloEntrada: v });
              limparErro('ciclo_entrada');
            }}
            opcoes={ciclosOrdenados.map(({ c }) => ({ valor: c.id, rotulo: c.rotulo || c.id }))}
            erro={erros.ciclo_entrada}
          />
          </div>
          <ul className="divide-y divide-borda rounded-lg border border-borda">
            {ciclosOrdenados.map(({ c, i }) => (
              <li key={`${c.id}-${i}`} className="flex flex-wrap items-start gap-3 px-3 py-2.5">
                <span className="w-14 pt-2 font-semibold tabular-nums text-texto">{c.id}</span>
                <Campo
                  aria-label={`Nome do ciclo ${c.id}`}
                  caixa="livre"
                  className="min-w-48 flex-1"
                  disabled={salvando}
                  valor={c.rotulo}
                  aoMudar={(v) => mudarCiclo(i, v)}
                  erro={erros[`ciclos.${i}.rotulo`] ?? erros[`ciclos.${i}.id`]}
                />
                <div className="grid w-full grid-cols-1 gap-3 sm:order-last sm:grid-cols-2 sm:pl-[4.25rem]">
                  <Campo
                    rotulo="Metade · por parcela"
                    tipo="moeda"
                    disabled={salvando}
                    valor={c.honorarios.metade}
                    aoMudar={(v) => mudarHonorarios(i, { metade: v })}
                    erro={erros[`ciclos.${i}.honorarios.metade`]}
                  />
                  <Selecao
                    rotulo="Cobrança da Metade"
                    disabled={salvando}
                    valor={c.honorarios.metadeCobranca}
                    aoMudar={(v) => mudarHonorarios(i, { metadeCobranca: v === 'primeira' ? 'primeira' : 'dividir' })}
                    opcoes={[
                      { valor: 'dividir', rotulo: 'Em cada parcela' },
                      { valor: 'primeira', rotulo: 'Tudo na 1ª parcela' },
                    ]}
                  />
                  <Campo
                    rotulo="Aditivo/Manutenção"
                    tipo="moeda"
                    disabled={salvando}
                    valor={c.honorarios.manutencao}
                    aoMudar={(v) => mudarHonorarios(i, { manutencao: v })}
                    erro={erros[`ciclos.${i}.honorarios.manutencao`]}
                  />
                  <Selecao
                    rotulo="Cobrança do Aditivo/Manutenção"
                    disabled={salvando}
                    valor={c.honorarios.manutencaoCobranca}
                    aoMudar={(v) => mudarHonorarios(i, { manutencaoCobranca: v === 'dividir' ? 'dividir' : 'primeira' })}
                    opcoes={[
                      { valor: 'primeira', rotulo: 'Tudo na 1ª parcela' },
                      { valor: 'dividir', rotulo: 'Dividir pelas parcelas' },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  {automatico && c.abertura && c.fechamento && (
                    <span className="text-xs tabular-nums text-texto-suave">
                      {formatarDataBr(c.abertura)} – {formatarDataBr(c.fechamento)}
                    </span>
                  )}
                  {automatico && c.situacaoJanela && (
                    <Selo tom={c.situacaoJanela === 'aberto' ? 'sucesso' : 'neutro'} semIcone>
                      {c.situacaoJanela === 'aguardando' ? 'Aguardando' : c.situacaoJanela === 'aberto' ? 'Aberto' : 'Fechado'}
                    </Selo>
                  )}
                  {(cfg.cicloAtual || ciclosOrdenados.map((x) => x.c.id).sort()[0]) === c.id && (
                    <Selo tom="info" semIcone>Em andamento</Selo>
                  )}
                  {cfg.cicloEntrada === c.id && <Selo tom="sucesso" semIcone>Recebe clientes</Selo>}
                  {c.emUso ? (
                    <Selo tom="neutro" semIcone>Com clientes</Selo>
                  ) : (
                    <Botao
                      variante="fantasma"
                      tamanho="sm"
                      icone="trash"
                      apenasIcone
                      aria-label={`Remover ciclo ${c.id}`}
                      disabled={salvando}
                      onClick={() =>
                        definirCfg({
                          ...cfg,
                          ciclos: cfg.ciclos.filter((_, k) => k !== i),
                          cicloEntrada: cfg.cicloEntrada === c.id ? '' : cfg.cicloEntrada,
                          cicloAtual: cfg.cicloAtual === c.id ? '' : cfg.cicloAtual,
                        })
                      }
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          {erros.ciclos && <p className="text-sm text-perigo">{erros.ciclos}</p>}
        </CorpoCartao>
      </Cartao>

      <Cartao>
        <CabecalhoCartao
          titulo="Portarias"
          acoes={
            <Botao
              variante="secundaria"
              tamanho="sm"
              icone="plus"
              disabled={salvando}
              onClick={() =>
                definirCfg({
                  ...cfg,
                  portarias: [
                    ...cfg.portarias,
                    { numero: '', agua: 'doce', inicio: '', fim: '', ativa: true, periodos: [], parcelas: '', emUso: false },
                  ],
                })
              }
            >
              Portaria
            </Botao>
          }
        />
        <CorpoCartao className="space-y-3">
          {cfg.portarias.map((p, i) => {
            const bienio = portariaBienio({ inicio: normalizarDiaMes(p.inicio), fim: normalizarDiaMes(p.fim) });
            const completa = normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim);
            return (
              <div
                key={p.id ?? `nova-${i}`}
                className={`grid grid-cols-2 items-start gap-3 rounded-lg border border-borda p-3 md:grid-cols-[7rem_10rem_7rem_7rem_6rem_1fr] ${p.ativa ? '' : 'opacity-60'}`}
              >
                <Campo
                  rotulo="Número"
                  caixa="livre"
                  inputMode="numeric"
                  maxCaracteres={4}
                  disabled={salvando}
                  valor={p.numero}
                  aoMudar={(v) => mudarPortaria(i, { numero: v.replace(/\D/g, '') })}
                  erro={erros[`portarias.${i}.numero`]}
                />
                <Selecao
                  rotulo="Água"
                  disabled={salvando}
                  valor={p.agua}
                  aoMudar={(v) => mudarPortaria(i, { agua: v as PortariaEditavel['agua'] })}
                  opcoes={[
                    { valor: 'doce', rotulo: ROTULO_AGUA.doce },
                    { valor: 'salgada', rotulo: ROTULO_AGUA.salgada },
                  ]}
                  erro={erros[`portarias.${i}.agua`]}
                />
                <CampoDiaMes
                  rotulo="Início"
                  valor={p.inicio}
                  desabilitado={salvando}
                  aoMudar={(v) => mudarPortaria(i, { inicio: v })}
                  erro={erros[`portarias.${i}.inicio`]}
                />
                <CampoDiaMes
                  rotulo="Fim"
                  valor={p.fim}
                  desabilitado={salvando}
                  aoMudar={(v) => mudarPortaria(i, { fim: v })}
                  erro={erros[`portarias.${i}.fim`]}
                />
                <Campo
                  rotulo="Parcelas"
                  caixa="livre"
                  inputMode="numeric"
                  maxCaracteres={2}
                  disabled={salvando}
                  valor={p.parcelas}
                  aoMudar={(v) => mudarPortaria(i, { parcelas: v.replace(/\D/g, '') })}
                  erro={erros[`portarias.${i}.parcelas`]}
                />
                <Periodos
                  portaria={p}
                  completa={Boolean(completa)}
                  desabilitado={salvando}
                  erro={erros[`portarias.${i}.periodos`]}
                  aoMudar={(periodos) => mudarPortaria(i, { periodos })}
                />
                <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 md:col-span-1 md:pt-7">
                  {completa ? (
                    <Selo tom="info" semIcone>{bienio ? 'Biênio' : 'Ano único'}</Selo>
                  ) : (
                    <Selo tom="alerta" semIcone>Falta início e fim</Selo>
                  )}
                  <div className="flex items-center gap-2">
                    <Alternador
                      rotulo="Ativa"
                      ligado={p.ativa}
                      desabilitado={salvando}
                      aoMudar={(ativa) => mudarPortaria(i, { ativa })}
                    />
                    {!p.emUso && (
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="trash"
                        apenasIcone
                        aria-label={`Remover portaria ${p.numero}`}
                        disabled={salvando}
                        onClick={() => definirCfg({ ...cfg, portarias: cfg.portarias.filter((_, k) => k !== i) })}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {erros.portarias && <p className="text-sm text-perigo">{erros.portarias}</p>}
          {cfg.portarias.length === 0 && <p className="text-sm text-texto-suave">Nenhuma portaria</p>}
        </CorpoCartao>
      </Cartao>

      {!mudou && (
        <div className="flex justify-end">
          <Botao variante="fantasma" onClick={() => irPara(`/defeso/${config.defeso.cicloEntrada ?? ''}`)}>
            Ir para o ciclo
          </Botao>
        </div>
      )}
    </div>
  );
}

/** DD/MM: põe a barra sozinho e corrige "1/2" para "01/02" ao sair */
function CampoDiaMes({
  rotulo,
  valor,
  aoMudar,
  erro,
  desabilitado,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  desabilitado?: boolean;
}) {
  return (
    <Campo
      rotulo={rotulo}
      caixa="livre"
      inputMode="numeric"
      placeholder="DD/MM"
      maxCaracteres={5}
      disabled={desabilitado}
      valor={valor}
      aoMudar={(v) => {
        const d = v.replace(/\D/g, '').slice(0, 4);
        aoMudar(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
      }}
      onBlur={() => {
        const n = normalizarDiaMes(valor);
        if (n && n !== valor) aoMudar(n);
      }}
      erro={erro}
    />
  );
}

/** períodos do 1º recebimento: digita o ano; na portaria de biênio vira "2028-2029" */
function Periodos({
  portaria,
  completa,
  desabilitado,
  erro,
  aoMudar,
}: {
  portaria: PortariaEditavel;
  completa: boolean;
  desabilitado?: boolean;
  erro?: string;
  aoMudar: (periodos: string[]) => void;
}) {
  const [ano, definirAno] = useState('');
  const datas = { inicio: normalizarDiaMes(portaria.inicio), fim: normalizarDiaMes(portaria.fim) };
  const bienio = portariaBienio(datas);
  const forma = bienio ? /^\d{4}-\d{4}$/ : /^\d{4}$/;
  const ordenados = [...portaria.periodos].sort();

  function acrescentar() {
    const n = Number(ano);
    if (!/^20\d{2}$/.test(ano)) return;
    const periodo = periodoDoAno(datas, n);
    if (!portaria.periodos.includes(periodo)) aoMudar([...portaria.periodos, periodo].sort());
    definirAno('');
  }

  return (
    <div className="order-last col-span-full space-y-2 border-t border-borda pt-3">
      <p className="text-sm font-medium text-texto">
        {completa ? (bienio ? 'Biênios do primeiro recebimento' : 'Anos do primeiro recebimento') : 'Primeiro recebimento'}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {ordenados.map((x) => (
          <span
            key={x}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs tabular-nums ${
              completa && !forma.test(x) ? 'border-perigo text-perigo' : 'border-borda text-texto'
            }`}
          >
            {x}
            <button
              type="button"
              aria-label={`Remover ${x}`}
              disabled={desabilitado}
              className="text-texto-suave hover:text-perigo"
              onClick={() => aoMudar(portaria.periodos.filter((y) => y !== x))}
            >
              ×
            </button>
          </span>
        ))}
        <div className="flex items-center gap-1">
          <Campo
            aria-label="Ano"
            caixa="livre"
            inputMode="numeric"
            placeholder="Ano"
            maxCaracteres={4}
            className="w-20"
            disabled={desabilitado || !completa}
            valor={ano}
            aoMudar={(v) => definirAno(v.replace(/\D/g, '').slice(0, 4))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                acrescentar();
              }
            }}
          />
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="plus"
            apenasIcone
            aria-label="Acrescentar período"
            disabled={desabilitado || !completa || !/^20\d{2}$/.test(ano)}
            onClick={acrescentar}
          />
        </div>
      </div>
      {erro && <p className="text-sm text-perigo">{erro}</p>}
    </div>
  );
}
