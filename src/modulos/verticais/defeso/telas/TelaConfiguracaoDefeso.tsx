import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alternador,
  Bloco,
  Botao,
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  MesaFormulario,
  Selecao,
  Selo,
  TabelaLivre,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { formatarDataBr, formatarMoedaBrl } from '../../../../design-system/utilitarios/mascaras';
import { useAcessos, usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { parsearMoedaBrl } from '../../../gerais/rh/servicos/regrasEquipe';
import { CartaoMetasDefeso } from '../componentes/CartaoMetasDefeso';
import {
  calcularParcelasHonorario,
  normalizarDiaMes,
  periodoDoAno,
  portariaBienio,
  ROTULO_AGUA,
  rotuloCiclo,
} from '../servicos/codigosDefeso';
import { servicoDefesoApi } from '../servicos/servicoDefesoApi';
import type {
  CicloEditavel,
  ClassificacaoTaxa,
  ConfiguracaoDefesoEditavel,
  HonorariosEditaveis,
  PortariaEditavel,
  TaxaCicloEditavel,
} from '../tipos';

/** na tela, cada ciclo e cada portaria têm chave */
type CicloTela = CicloEditavel & { chave: string };
type PortariaTela = PortariaEditavel & { chave: string };
type Formulario = Omit<ConfiguracaoDefesoEditavel, 'ciclos' | 'portarias'> & { ciclos: CicloTela[]; portarias: PortariaTela[] };

const paraTela = (c: ConfiguracaoDefesoEditavel): Formulario => ({
  ...c,
  ciclos: c.ciclos.map((x) => ({ ...x, chave: x.id })),
  portarias: c.portarias.map((x, i) => ({ ...x, chave: x.id ?? `portaria-${i}` })),
});

const ROTULO_CLASSIFICACAO_TAXA: Record<ClassificacaoTaxa, string> = {
  metade: 'Metade',
  manutencao: 'Aditivo/Manutenção',
  todas: 'Todos',
};

const CONFIG_VAZIA: Formulario = {
  cicloAtual: '',
  cicloEntrada: '',
  abrirDias: '',
  fecharDias: '',
  prazoNotificacaoDias: '',
  metasLimites: { noRitmo: '', atencao: '', semanas: '' },
  ciclos: [],
  portarias: [],
};

const ROTULO_COBRANCA_METADE = {
  dividir: 'Em cada parcela',
  primeira: 'Tudo na 1ª parcela',
} as const;

const ROTULO_COBRANCA_MANUTENCAO = {
  primeira: 'Tudo na 1ª parcela',
  dividir: 'Dividido pelas parcelas',
} as const;

const OPCOES_COBRANCA_METADE = [
  { valor: 'dividir', rotulo: ROTULO_COBRANCA_METADE.dividir },
  { valor: 'primeira', rotulo: ROTULO_COBRANCA_METADE.primeira },
];

const OPCOES_COBRANCA_MANUTENCAO = [
  { valor: 'primeira', rotulo: ROTULO_COBRANCA_MANUTENCAO.primeira },
  { valor: 'dividir', rotulo: ROTULO_COBRANCA_MANUTENCAO.dividir },
];

const CARTOES = {
  ciclos: { titulo: 'Ciclos', erros: /^ciclos(?!\.\d+\.metas)/ },
  portarias: { titulo: 'Portarias', erros: /^portarias/ },
  prazos: { titulo: 'Prazos', erros: /^(abrir_dias|fechar_dias|prazo_notificacao_dias|ciclo_atual|ciclo_entrada)/ },
  metas: { titulo: 'Metas', erros: /^ciclos\.\d+\.metas|^metas_limites/ },
};
type Secao = keyof typeof CARTOES;

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'ciclos', rotulo: 'Ciclos', icone: 'refresh' },
      { id: 'portarias', rotulo: 'Portarias', icone: 'file-text' },
    ],
  },
  {
    titulo: 'Regras',
    secoes: [
      { id: 'prazos', rotulo: 'Prazos', icone: 'clock' },
      { id: 'metas', rotulo: 'Metas', icone: 'target' },
    ],
  },
];

const HONORARIOS_VAZIOS: HonorariosEditaveis = {
  parcelaBeneficio: '',
  metadePercentual: '',
  manutencao: '',
  metadeCobranca: 'dividir',
  manutencaoCobranca: 'primeira',
  taxas: [],
};

/** Ciclos, portarias, prazos e metas do Defeso. */
export default function TelaConfiguracaoDefeso() {
  const { config } = useConfiguracao();
  const { voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const podeEditar = usePermissao('defeso:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<Formulario | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(paraTela(await servicoDefesoApi.obterConfiguracao()));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  const salvar = (mudanca: (a: Formulario) => Formulario = (a) => a): Promise<boolean> =>
    edicao.executarSalvamento(async (rascunho) => {
      await servicoDefesoApi.salvarConfiguracao(mudanca(rascunho));
      await recarregarSessao();
      const recarregado = paraTela(await servicoDefesoApi.obterConfiguracao());
      definirOriginal(recarregado);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregado;
    });

  const salvo = original ?? CONFIG_VAZIA;
  const cfg = edicao.editando ? edicao.rascunho : salvo;
  const { erros, salvando } = edicao;
  const comuns = { erros, limparErro: edicao.limparErro };

  const automatico = cfg.abrirDias.trim() !== '' && cfg.fecharDias.trim() !== '';
  const cicloMaisAntigoId = cfg.ciclos.map((c) => c.id).sort()[0] ?? '';
  const cicloEmAndamentoId = cfg.cicloAtual || cicloMaisAntigoId;
  const opcoesCiclo = cfg.ciclos
    .map((c) => ({ valor: c.id, rotulo: rotuloCiclo(c.id) }))
    .sort((a, b) => b.valor.localeCompare(a.valor));
  /** cada portaria ativa tem a sua divisão do honorário, conforme as parcelas que paga */
  const portariasComParcelas = cfg.portarias
    .filter((p) => p.ativa && Number(p.parcelas) > 0)
    .map((p) => ({ titulo: `Portaria ${p.numero || '—'} · ${ROTULO_AGUA[p.agua]}`, n: Math.floor(Number(p.parcelas)) }));
  const maxParcelas = Math.max(1, ...portariasComParcelas.map((p) => p.n));

  /** uma situação por ciclo: em andamento, recebe os novos, aguardando ou fechado */
  function situacaoDoCiclo(c: CicloEditavel): string {
    const atual = c.id === cicloEmAndamentoId;
    const entrada = c.id === cfg.cicloEntrada;
    if (atual && entrada) return 'Em andamento · recebe novos';
    if (atual) return 'Em andamento';
    if (entrada) return 'Recebe novos';
    const aguardando = automatico ? c.situacaoJanela === 'aguardando' : c.id > cicloEmAndamentoId;
    return aguardando ? 'Aguardando' : 'Fechado';
  }

  /** o próximo ano, com os honorários do último ciclo */
  function novoCiclo(): CicloTela {
    const id = String(Math.max(new Date().getFullYear() - 1, ...salvo.ciclos.map((c) => Number(c.id) || 0)) + 1);
    const anterior = [...salvo.ciclos].sort((a, b) => b.id.localeCompare(a.id))[0];
    const honorarios = anterior ? { ...anterior.honorarios, taxas: anterior.honorarios.taxas.map((t) => ({ ...t })) } : HONORARIOS_VAZIOS;
    return { chave: id, id, honorarios, metasAtivas: false, metas: [], emUso: false };
  }

  function contasDoCiclo(h: HonorariosEditaveis) {
    const parcelaBeneficio = h.parcelaBeneficio.trim() ? parsearMoedaBrl(h.parcelaBeneficio) : 0;
    const valorMetade = Math.round(parcelaBeneficio * (Number(h.metadePercentual.replace(',', '.')) || 0)) / 100;
    const valorManutencao = h.manutencao.trim() ? parsearMoedaBrl(h.manutencao) : 0;
    const previa = portariasComParcelas
      .map(({ titulo, n }) => ({
        titulo,
        n,
        metade:
          h.metadeCobranca === 'dividir'
            ? valorMetade > 0
              ? Array.from({ length: n }, () => valorMetade)
              : []
            : calcularParcelasHonorario('metade', valorMetade, 'primeira', n),
        aditivo: calcularParcelasHonorario('manutencao', valorManutencao, h.manutencaoCobranca, n),
      }))
      .filter((x) => x.metade.length > 0 || x.aditivo.length > 0);
    return { parcelaBeneficio, valorMetade, valorManutencao, previa };
  }

  function janelaDoCiclo(c: CicloEditavel): ReactNode {
    if (!automatico) return null;
    if (c.janelasPortarias?.length)
      return c.janelasPortarias
        .map((j) => {
          const numero = cfg.portarias.find((p) => p.id === j.portaria)?.numero ?? j.portaria;
          return `Portaria ${numero}: ${formatarDataBr(j.abertura)} – ${formatarDataBr(j.fechamento)}`;
        })
        .join('\n');
    return c.abertura && c.fechamento ? `${formatarDataBr(c.abertura)} – ${formatarDataBr(c.fechamento)}` : null;
  }

  const tipoPortaria = (p: PortariaEditavel) => {
    if (!normalizarDiaMes(p.inicio) || !normalizarDiaMes(p.fim)) return <Selo tom="alerta">Falta início e fim</Selo>;
    const bienio = portariaBienio({ inicio: normalizarDiaMes(p.inicio), fim: normalizarDiaMes(p.fim) });
    return <Selo tom="info">{bienio ? 'Biênio' : 'Ano único'}</Selo>;
  };

  const ciclos = () => (
    <CadastroMesa
      key="ciclos"
      {...comuns}
      titulo="Ciclos"
      tipo="Ciclo"
      vazio="Nenhum ciclo"
      lista="ciclos"
      detalheLargo
      nome={(c) => rotuloCiclo(c.id)}
      ordenar={(a, b) => b.id.localeCompare(a.id)}
      itens={cfg.ciclos}
      cartao={cartao('ciclos')}
      mudarLista={(f) => edicao.atualizar((a) => ({ ...a, ciclos: f(a.ciclos) }))}
      novo={novoCiclo}
      removivel={(c) => salvo.ciclos.some((x) => x.id === c.id)}
      remover={(chave) =>
        salvar((a) => ({
          ...a,
          ciclos: a.ciclos.filter((x) => x.chave !== chave),
          cicloEntrada: a.cicloEntrada === chave ? '' : a.cicloEntrada,
          cicloAtual: a.cicloAtual === chave ? '' : a.cicloAtual,
        }))
      }
      linha={(c) => ({ icone: 'refresh', apoio: situacaoDoCiclo(c).split(' · ')[0] })}
      destaque={(c) => <p className="rotulo">{situacaoDoCiclo(c)}</p>}
      leitura={(c) => {
        const h = c.honorarios;
        const { parcelaBeneficio, valorMetade, valorManutencao, previa } = contasDoCiclo(h);
        return (
          <>
            <CampoLeitura rotulo="Janela" valor={janelaDoCiclo(c)} preLinha tabular />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CampoLeitura
                rotulo="Metade"
                valor={
                  <ValorHonorario
                    valor={valorMetade}
                    sufixo="por parcela"
                    cobranca={`${h.metadePercentual}% de ${formatarMoedaBrl(parcelaBeneficio)} · ${ROTULO_COBRANCA_METADE[h.metadeCobranca]}`}
                  />
                }
              />
              <CampoLeitura
                rotulo="Aditivo/Manutenção"
                valor={<ValorHonorario valor={valorManutencao} sufixo="no ciclo" cobranca={ROTULO_COBRANCA_MANUTENCAO[h.manutencaoCobranca]} />}
              />
            </div>
            {h.taxas.length > 0 && (
              <CampoLeitura
                rotulo="Taxas"
                valor={
                  <ul className="space-y-1">
                    {h.taxas.map((t, k) => (
                      <li key={k} className="flex flex-wrap items-center justify-between gap-x-3">
                        <span>{t.descricao}</span>
                        <span className="tabular-nums text-texto-suave">
                          {ROTULO_CLASSIFICACAO_TAXA[t.classificacao]} · {t.parcela}ª parcela ·{' '}
                          <span className="font-medium text-texto">{formatarMoedaBrl(parsearMoedaBrl(t.valor) ?? 0)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                }
              />
            )}
            {previa.length > 0 && <CampoLeitura rotulo="Cobrança por parcela" valor={<PreviaParcelas grupos={previa} />} />}
          </>
        );
      }}
      edicao={(c, ed) => {
        const h = c.honorarios;
        const mudarHonorarios = (m: Partial<HonorariosEditaveis>) => {
          ed.mudar({ honorarios: { ...h, ...m } });
          edicao.limparErro(
            ...Object.keys(m).map((k) => `ciclos.${ed.indice}.honorarios.${k.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)}`),
          );
        };
        const { previa } = contasDoCiclo(h);
        return (
          <>
            {ed.erro('id') && <p role="alert" className="text-sm text-perigo">{ed.erro('id')}</p>}
            <fieldset className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
              <legend className="mb-2 text-sm font-semibold text-texto">Metade</legend>
              <Campo rotulo="Parcela do benefício" tipo="moeda" disabled={salvando} valor={h.parcelaBeneficio}
                aoMudar={(v) => mudarHonorarios({ parcelaBeneficio: v })} erro={ed.erro('honorarios.parcela_beneficio')} />
              <Campo rotulo="% da parcela" tipo="numero" disabled={salvando} valor={h.metadePercentual}
                aoMudar={(v) => mudarHonorarios({ metadePercentual: v.replace(/[^\d,]/g, '').slice(0, 6) })} erro={ed.erro('honorarios.metade_percentual')} />
              <Selecao rotulo="Cobrança" disabled={salvando} valor={h.metadeCobranca}
                aoMudar={(v) => mudarHonorarios({ metadeCobranca: v === 'primeira' ? 'primeira' : 'dividir' })} opcoes={OPCOES_COBRANCA_METADE} />
            </fieldset>
            <fieldset className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
              <legend className="mb-2 text-sm font-semibold text-texto">Aditivo/Manutenção</legend>
              <Campo rotulo="Valor no ciclo" tipo="moeda" disabled={salvando} valor={h.manutencao}
                aoMudar={(v) => mudarHonorarios({ manutencao: v })} erro={ed.erro('honorarios.manutencao')} />
              <Selecao rotulo="Cobrança" className="sm:col-span-2" disabled={salvando} valor={h.manutencaoCobranca}
                aoMudar={(v) => mudarHonorarios({ manutencaoCobranca: v === 'dividir' ? 'dividir' : 'primeira' })} opcoes={OPCOES_COBRANCA_MANUTENCAO} />
            </fieldset>
            <TaxasDoCiclo
              taxas={h.taxas}
              maxParcelas={maxParcelas}
              salvando={salvando}
              erro={(k, campo) => ed.erro(`honorarios.taxas.${k}.${campo}`)}
              aoMudar={(taxas, k, campos) => {
                mudarHonorarios({ taxas });
                edicao.limparErro(...campos.map((campo) => `ciclos.${ed.indice}.honorarios.taxas.${k}.${campo}`));
              }}
            />
            {previa.length > 0 && <PreviaParcelas grupos={previa} />}
          </>
        );
      }}
    />
  );

  const portarias = () => (
    <CadastroMesa
      key="portarias"
      {...comuns}
      titulo="Portarias"
      tipo="Portaria"
      genero="f"
      vazio="Nenhuma portaria"
      lista="portarias"
      nome={(p) => (p.numero ? `Portaria ${p.numero}` : 'Portaria nova')}
      itens={cfg.portarias}
      cartao={cartao('portarias')}
      mudarLista={(f) => edicao.atualizar((a) => ({ ...a, portarias: f(a.portarias) }))}
      novo={(chave): PortariaTela => ({ chave, numero: '', agua: 'doce', inicio: '', fim: '', ativa: true, periodos: [], parcelas: '', emUso: false })}
      remover={(chave) => salvar((a) => ({ ...a, portarias: a.portarias.filter((x) => x.chave !== chave) }))}
      linha={(p) => ({ icone: 'file-text', apoio: ROTULO_AGUA[p.agua], inativo: !p.ativa })}
      leitura={(p) => (
        <>
          <CampoLeitura rotulo="Água" valor={ROTULO_AGUA[p.agua]} />
          <CampoLeitura rotulo="Período" valor={normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim) ? `${p.inicio} – ${p.fim}` : null} tabular />
          <CampoLeitura rotulo="Parcelas" valor={p.parcelas} tabular />
          <CampoLeitura
            rotulo="1º recebimento"
            valor={
              <span className="flex flex-wrap items-center gap-1.5">
                {tipoPortaria(p)}
                {[...p.periodos].sort().map((x) => (
                  <Selo key={x} tom="neutro">{x}</Selo>
                ))}
              </span>
            }
          />
          <CampoLeitura rotulo="Situação" valor={p.ativa ? 'Ativa' : 'Desativada'} />
        </>
      )}
      edicao={(p, ed) => (
        <>
          <div className="grid grid-cols-2 items-start gap-3">
            <Campo rotulo="Número" caixa="livre" inputMode="numeric" maxCaracteres={4} autoFocus disabled={salvando} valor={p.numero}
              aoMudar={(v) => ed.mudar({ numero: v.replace(/\D/g, '') })} erro={ed.erro('numero')} />
            <Campo rotulo="Parcelas" caixa="livre" inputMode="numeric" maxCaracteres={2} disabled={salvando} valor={p.parcelas}
              aoMudar={(v) => ed.mudar({ parcelas: v.replace(/\D/g, '') })} erro={ed.erro('parcelas')} />
          </div>
          <Selecao rotulo="Água" disabled={salvando} valor={p.agua} aoMudar={(v) => ed.mudar({ agua: v as PortariaEditavel['agua'] })}
            opcoes={[
              { valor: 'doce', rotulo: ROTULO_AGUA.doce },
              { valor: 'salgada', rotulo: ROTULO_AGUA.salgada },
            ]}
            erro={ed.erro('agua')} />
          <div className="grid grid-cols-2 items-start gap-3">
            <CampoDiaMes rotulo="Início" valor={p.inicio} desabilitado={salvando} aoMudar={(inicio) => ed.mudar({ inicio })} erro={ed.erro('inicio')} />
            <CampoDiaMes rotulo="Fim" valor={p.fim} desabilitado={salvando} aoMudar={(fim) => ed.mudar({ fim })} erro={ed.erro('fim')} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-texto">1º recebimento</p>
            <Periodos
              portaria={p}
              completa={Boolean(normalizarDiaMes(p.inicio) && normalizarDiaMes(p.fim))}
              tipo={tipoPortaria(p)}
              desabilitado={salvando}
              erro={ed.erro('periodos')}
              aoMudar={(periodos) => ed.mudar({ periodos })}
            />
          </div>
          <Alternador rotulo="Ativa" ligado={p.ativa} desabilitado={salvando} aoMudar={(ativa) => ed.mudar({ ativa })} />
        </>
      )}
    />
  );

  const prazo = (campo: 'abrirDias' | 'fecharDias' | 'prazoNotificacaoDias', rotulo: string, sufixo: string, erro: string) => (
    <CampoPrazo
      rotulo={rotulo}
      sufixo={sufixo}
      valor={cfg[campo]}
      desabilitado={salvando}
      erro={erros[erro]}
      aoMudar={(v) => {
        edicao.atualizar((a) => ({ ...a, [campo]: v }));
        edicao.limparErro(erro);
      }}
    />
  );
  const escolhaCiclo = (campo: 'cicloAtual' | 'cicloEntrada', rotulo: string, vazio: string, erro: string) => (
    <Selecao
      rotulo={rotulo}
      placeholder={vazio}
      className="w-48"
      disabled={salvando}
      valor={cfg[campo]}
      aoMudar={(v) => {
        edicao.atualizar((a) => ({ ...a, [campo]: v }));
        edicao.limparErro(erro);
      }}
      opcoes={opcoesCiclo}
      erro={erros[erro]}
    />
  );

  const prazos = () => (
    <CartaoEditavel {...cartao('prazos')} titulo="Prazos">
      {cartao('prazos').editando ? (
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          {prazo('abrirDias', 'Abertura', 'antes do início', 'abrir_dias')}
          {prazo('fecharDias', 'Fechamento', 'depois do início', 'fechar_dias')}
          {prazo('prazoNotificacaoDias', 'Prazo da notificação', 'da notificação', 'prazo_notificacao_dias')}
          {!automatico && escolhaCiclo('cicloAtual', 'Em andamento', 'O mais antigo', 'ciclo_atual')}
          {!automatico && escolhaCiclo('cicloEntrada', 'Recebe novos', 'Nenhum', 'ciclo_entrada')}
        </div>
      ) : (
        <ListaCamposLeitura colunas={3}>
          <CampoLeitura rotulo="Abertura" valor={textoPrazo(cfg.abrirDias, 'antes do início')} />
          <CampoLeitura rotulo="Fechamento" valor={textoPrazo(cfg.fecharDias, 'depois do início')} />
          <CampoLeitura rotulo="Prazo da notificação" valor={textoPrazo(cfg.prazoNotificacaoDias, 'da notificação')} />
        </ListaCamposLeitura>
      )}
    </CartaoEditavel>
  );

  const metas = () => (
    <CartaoMetasDefeso
      cartao={cartao('metas')}
      cfg={cfg}
      cicloPadrao={cfg.cicloEntrada || cicloEmAndamentoId}
      unidades={config.unidades}
      erros={erros}
      aoMudarCiclo={(id, m) => edicao.atualizar((a) => ({ ...a, ciclos: a.ciclos.map((c) => (c.id === id ? { ...c, ...m } : c)) }))}
      aoMudarLimites={(m) => edicao.atualizar((a) => ({ ...a, metasLimites: { ...a.metasLimites, ...m } }))}
      limparErro={edicao.limparErro}
    />
  );

  return (
    <PaginaConfiguracao
      trilha={[config.escritorio.rotulos.defeso ?? 'Defeso']}
      aoVoltar={voltar}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) => {
        if (secao === 'ciclos') return ciclos();
        if (secao === 'portarias') return portarias();
        return <MesaFormulario>{secao === 'prazos' ? prazos() : metas()}</MesaFormulario>;
      }}
    </PaginaConfiguracao>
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
  tipo,
  desabilitado,
  erro,
  aoMudar,
}: {
  portaria: PortariaEditavel;
  completa: boolean;
  tipo: ReactNode;
  desabilitado?: boolean;
  erro?: string;
  aoMudar: (periodos: string[]) => void;
}) {
  const [ano, definirAno] = useState('');
  const datas = {
    inicio: normalizarDiaMes(portaria.inicio),
    fim: normalizarDiaMes(portaria.fim),
  };
  const bienio = portariaBienio(datas);
  const forma = bienio ? /^\d{4}-\d{4}$/ : /^\d{4}$/;
  const ordenados = [...portaria.periodos].sort();

  function acrescentar() {
    const n = Number(ano);
    if (!/^20\d{2}$/.test(ano)) return;
    const periodo = periodoDoAno(datas, n);
    if (!portaria.periodos.includes(periodo)) {
      aoMudar([...portaria.periodos, periodo].sort());
    }
    definirAno('');
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {tipo}
        {ordenados.map((x) => (
          <span
            key={x}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs tabular-nums ${
              completa && !forma.test(x)
                ? 'border-perigo text-perigo'
                : 'border-borda text-texto'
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

/** prazo em dias: "30 dias antes do início" */
function textoPrazo(dias: string, sufixo: string) {
  if (dias.trim() === '') return null;
  return `${dias} ${dias === '1' ? 'dia' : 'dias'} ${sufixo}`;
}

/** campo de dias com o sentido ao lado: [30] dias antes do início */
function CampoPrazo({
  rotulo,
  sufixo,
  valor,
  aoMudar,
  erro,
  desabilitado,
}: {
  rotulo: string;
  sufixo: string;
  valor: string;
  aoMudar: (v: string) => void;
  erro?: string;
  desabilitado?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium text-texto">{rotulo}</span>
      <div className="flex items-start gap-2">
        <Campo
          aria-label={`${rotulo} · dias ${sufixo}`}
          tipo="numero"
          className="w-20"
          disabled={desabilitado}
          valor={valor}
          aoMudar={(v) => aoMudar(v.replace(/\D/g, '').slice(0, 3))}
          erro={erro}
        />
        <span className="whitespace-nowrap pt-2.5 text-sm text-texto-suave">
          {valor === '1' ? 'dia' : 'dias'} {sufixo}
        </span>
      </div>
    </div>
  );
}

/** valor do honorário e, embaixo, como é cobrado */
function ValorHonorario({
  valor,
  sufixo,
  cobranca,
}: {
  valor: number;
  sufixo: string;
  cobranca: string;
}) {
  if (valor <= 0) return <span className="text-texto-suave">—</span>;
  return (
    <div className="space-y-0.5">
      <p className="whitespace-nowrap tabular-nums text-texto">
        {formatarMoedaBrl(valor)}{' '}
        <span className="text-texto-suave">{sufixo}</span>
      </p>
      <p className="text-xs text-texto-suave">{cobranca}</p>
    </div>
  );
}

const formatoValor = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** quanto se cobra em cada parcela do benefício, um bloco por portaria: o cliente é Metade ou Aditivo, nunca os dois */
function PreviaParcelas({
  grupos,
}: {
  grupos: Array<{ titulo: string; n: number; metade: (number | null)[]; aditivo: number[] }>;
}) {
  const soma = (xs: (number | null)[]) => xs.reduce<number>((a, b) => a + (b ?? 0), 0);
  const celula = 'min-w-16 text-right tabular-nums';
  return (
    <div className="flex flex-wrap items-start gap-3">
      {grupos.map((g, i) => {
        const linhas = [
          { rotulo: 'Metade', valores: g.metade },
          { rotulo: 'Aditivo', valores: g.aditivo },
        ].filter((l) => l.valores.length > 0);
        return (
          <Bloco key={i} disposicao="livre" suave className="overflow-x-auto">
            <p className="border-b border-borda px-3 py-2 text-xs">
              <span className="font-semibold text-texto">{g.titulo}</span>
              <span className="text-texto-suave"> · {g.n} {g.n === 1 ? 'parcela' : 'parcelas'}</span>
            </p>
            <TabelaLivre moldura={false} className="text-xs">
              <thead>
                <tr>
                  <th />
                  {Array.from({ length: g.n }, (_, k) => (
                    <th key={k} className="text-right">{k + 1}ª</th>
                  ))}
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.rotulo}>
                    <td className="text-texto-suave">{l.rotulo}</td>
                    {Array.from({ length: g.n }, (_, c) => (
                      <td key={c} className={`${celula} text-texto`}>
                        {l.valores[c] === null || l.valores[c] === undefined ? '—' : formatoValor.format(l.valores[c] ?? 0)}
                      </td>
                    ))}
                    <td className={`${celula} font-semibold text-texto`}>{formatoValor.format(soma(l.valores))}</td>
                  </tr>
                ))}
              </tbody>
            </TabelaLivre>
          </Bloco>
        );
      })}
    </div>
  );
}

/** as taxas do ciclo: o escritório adianta e cobra na parcela escolhida, por fora dos honorários */
function TaxasDoCiclo({
  taxas,
  maxParcelas,
  salvando,
  erro,
  aoMudar,
}: {
  taxas: TaxaCicloEditavel[];
  maxParcelas: number;
  salvando: boolean;
  erro: (k: number, campo: string) => string | undefined;
  /** a lista nova e, da taxa k, os campos que mudaram */
  aoMudar: (taxas: TaxaCicloEditavel[], k: number, campos: string[]) => void;
}) {
  const opcoesParcela = Array.from({ length: maxParcelas }, (_, k) => ({ valor: String(k + 1), rotulo: `${k + 1}ª parcela` }));
  const opcoesClassificacao = Object.entries(ROTULO_CLASSIFICACAO_TAXA).map(([valor, rotulo]) => ({ valor, rotulo }));
  const mudar = (k: number, m: Partial<TaxaCicloEditavel>) => aoMudar(taxas.map((t, x) => (x === k ? { ...t, ...m } : t)), k, Object.keys(m));
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-texto">Taxas</p>
      {taxas.map((t, k) => (
        <div key={k} className="grid grid-cols-2 items-start gap-2 border-b border-borda pb-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.5rem]">
          <Campo
            aria-label={`Descrição da taxa ${k + 1}`}
            placeholder="Descrição"
            className="col-span-2 sm:col-span-4"
            disabled={salvando}
            valor={t.descricao}
            aoMudar={(descricao) => mudar(k, { descricao })}
            erro={erro(k, 'descricao')}
          />
          <Campo aria-label={`Valor da taxa ${k + 1}`} tipo="moeda" disabled={salvando} valor={t.valor} aoMudar={(valor) => mudar(k, { valor })} erro={erro(k, 'valor')} />
          <Selecao
            aria-label={`Classificação da taxa ${k + 1}`}
            disabled={salvando}
            valor={t.classificacao}
            aoMudar={(v) => mudar(k, { classificacao: v as ClassificacaoTaxa })}
            opcoes={opcoesClassificacao}
          />
          <Selecao
            aria-label={`Parcela da taxa ${k + 1}`}
            disabled={salvando}
            valor={t.parcela}
            aoMudar={(parcela) => mudar(k, { parcela })}
            opcoes={opcoesParcela}
            erro={erro(k, 'parcela')}
          />
          <Botao
            variante="fantasma"
            icone="trash"
            apenasIcone
            className="justify-self-end"
            aria-label={`Remover taxa ${k + 1}`}
            disabled={salvando}
            onClick={() => aoMudar(taxas.filter((_, x) => x !== k), k, ['descricao', 'valor', 'classificacao', 'parcela'])}
          />
        </div>
      ))}
      <Botao
        variante="secundaria"
        tamanho="sm"
        icone="plus"
        disabled={salvando || taxas.length >= 10}
        onClick={() => aoMudar([...taxas, { descricao: '', valor: '', classificacao: 'todas', parcela: '1' }], taxas.length, [])}
      >
        Taxa
      </Botao>
    </div>
  );
}
