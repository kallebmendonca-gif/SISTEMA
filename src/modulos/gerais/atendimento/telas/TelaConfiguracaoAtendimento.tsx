import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Botao,
  BotaoEditarPagina,
  CabecalhoCartao,
  CabecalhoPagina,
  Caixa,
  Campo,
  Cartao,
  CartaoListaEditavel,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  LinhaListaEditavel,
  LinhaListaLeitura,
  RodapeCartao,
  RodapeEdicaoPagina,
  Selecao,
  useAviso,
  useModoEdicao,
  Coluna,
  Colunas,
} from '../../../../design-system';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { usePermissao } from '../../../../nucleo/acessos';
import { CartaoPainelTv } from '../componentes/CartaoPainelTv';
import { DIAS_SEMANA, faixasEmTexto, lerFaixas, ORDEM_DIAS, PERM_CONFIGURAR } from '../servicos/codigosAtendimento';
import { servicoAtendimentoApi } from '../servicos/servicoAtendimentoApi';
import type { ConfiguracaoAtendimento, PayloadConfiguracaoAtendimento } from '../tipos';

/** a chave do item salvo é o id; o novo tem chave só na tela */
interface Item {
  chave: string;
  id?: string;
  rotulo: string;
  ativo: boolean;
  emUso?: boolean;
}
interface Formulario {
  setores: Item[];
  guiches: Array<Item & { simultaneos: string }>;
  prioridades: Array<Item & { letra: string }>;
  dias: Record<string, string>;
  duracao: string;
  porHorario: string;
  alertaMin: string;
  frase: string;
  ultimas: string;
  equipe: Array<{ pessoaId: string; nome: string; cargo: string; setores: string[]; guiche: string }>;
}
type Lista = 'setores' | 'guiches' | 'prioridades';

const comChave = <T extends { id: string }>(l: T[]) => l.map((x) => ({ ...x, chave: x.id }));

function paraFormulario(c: ConfiguracaoAtendimento): Formulario {
  return {
    setores: comChave(c.setores),
    guiches: comChave(c.guiches).map((g) => ({ ...g, simultaneos: String(g.simultaneos) })),
    prioridades: comChave(c.prioridades),
    dias: Object.fromEntries(ORDEM_DIAS.map((d) => [d, faixasEmTexto(c.agenda.dias[d] ?? [])])),
    duracao: String(c.agenda.duracao),
    porHorario: String(c.agenda.porHorario),
    alertaMin: String(c.alertaMin),
    frase: c.painel.frase,
    ultimas: String(c.painel.ultimas),
    equipe: c.equipe.map((p) => ({ ...p, guiche: p.guiche ?? '' })),
  };
}

function paraPayload(f: Formulario): PayloadConfiguracaoAtendimento {
  const base = ({ id, rotulo, ativo }: Item) => ({ id, rotulo, ativo });
  // o item novo ainda não tem id: vai pelo nome
  const referencia = (lista: Item[], chave: string) => {
    const x = lista.find((i) => i.chave === chave);
    return x ? (x.id ?? x.rotulo) : null;
  };
  return {
    setores: f.setores.map(base),
    guiches: f.guiches.map((g) => ({ ...base(g), simultaneos: Number(g.simultaneos) })),
    prioridades: f.prioridades.map((p) => ({ ...base(p), letra: p.letra })),
    agenda: {
      duracao: Number(f.duracao),
      porHorario: Number(f.porHorario),
      dias: Object.fromEntries(Object.entries(f.dias).map(([d, t]) => [d, lerFaixas(t)])),
    },
    alertaMin: Number(f.alertaMin),
    painel: { frase: f.frase, ultimas: Number(f.ultimas) },
    equipe: f.equipe.map((p) => ({
      pessoaId: p.pessoaId,
      setores: p.setores.map((s) => referencia(f.setores, s)).filter((s): s is string => Boolean(s)),
      guiche: p.guiche ? referencia(f.guiches, p.guiche) : null,
    })),
  };
}

const VAZIO: Formulario = {
  setores: [], guiches: [], prioridades: [], dias: {}, duracao: '', porHorario: '', alertaMin: '', frase: '', ultimas: '', equipe: [],
};

export default function TelaConfiguracaoAtendimento() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditar = usePermissao(PERM_CONFIGURAR);
  const podeAtender = usePermissao('atendimento:fila:atender');
  const [original, definirOriginal] = useState<ConfiguracaoAtendimento | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const salvo = useMemo(() => (original ? paraFormulario(original) : VAZIO), [original]);
  const edicao = useModoEdicao(salvo);
  const seq = useRef(0);

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoAtendimentoApi.obterConfiguracao());
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!original) return <EstadoCarregando />;

  const ed = edicao.editando;
  const f = ed ? edicao.rascunho : salvo;
  const e = edicao.erros;
  const classeCartao = ed ? 'border-primaria ring-1 ring-primaria/20' : undefined;

  const mudar = <K extends keyof Formulario>(k: K, v: Formulario[K], erro?: string) => {
    edicao.atualizar((a) => ({ ...a, [k]: v }));
    if (erro) edicao.limparErro(erro);
  };
  const mudarItem = (lista: Lista, i: number, campo: string, v: string | boolean) => {
    edicao.atualizar((a) => ({ ...a, [lista]: (a[lista] as Item[]).map((x, idx) => (idx === i ? { ...x, [campo]: v } : x)) }));
    edicao.limparErro(`${lista}.${i}.${campo}`, lista);
  };
  // incluir, tirar e mover trocam as posições: os erros por posição deixam de valer
  const mudarLista = (lista: Lista, fazer: (l: Item[]) => Item[]) => {
    edicao.atualizar((a) => ({ ...a, [lista]: fazer(a[lista] as Item[]) }));
    edicao.limparErro(...Object.keys(e).filter((k) => k === lista || k.startsWith(`${lista}.`)));
  };
  const adicionar = (lista: Lista, extra: object = {}) => {
    seq.current += 1;
    const chave = `novo-${seq.current}`;
    mudarLista(lista, (l) => [...l, { chave, rotulo: '', ativo: true, ...extra }]);
  };
  const remover = (lista: Lista, i: number) => mudarLista(lista, (l) => l.filter((_, idx) => idx !== i));
  const mover = (i: number, passo: number) =>
    mudarLista('prioridades', (l) => {
      const n = [...l];
      [n[i], n[i + passo]] = [n[i + passo], n[i]];
      return n;
    });
  const mudarPessoa = (i: number, mudanca: Partial<Formulario['equipe'][number]>) => {
    edicao.atualizar((a) => ({ ...a, equipe: a.equipe.map((p, idx) => (idx === i ? { ...p, ...mudanca } : p)) }));
    edicao.limparErro(`equipe.${i}.guiche`);
  };

  async function salvar() {
    await edicao.executarSalvamento(async (rascunho) => {
      const c = await servicoAtendimentoApi.salvarConfiguracao(paraPayload(rascunho));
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
  const erroLista = (k: string) =>
    e[k] ? (
      <RodapeCartao>
        <p role="alert" className="text-sm text-perigo">
          {e[k]}
        </p>
      </RodapeCartao>
    ) : null;
  const adicionarNoCabecalho = (rotulo: string, aoClicar: () => void) =>
    ed ? (
      <Botao variante="secundaria" tamanho="sm" icone="plus" disabled={edicao.salvando} onClick={aoClicar}>
        {rotulo}
      </Botao>
    ) : undefined;
  const linha = (lista: Lista, item: Item, i: number, rotuloItem: string, extras: ReactNode) => (
    <LinhaListaEditavel
      key={item.chave}
      item={item}
      rotuloItem={rotuloItem}
      salvando={edicao.salvando}
      erro={e[`${lista}.${i}.rotulo`]}
      aoMudarRotulo={(v) => mudarItem(lista, i, 'rotulo', v)}
      aoMudarAtivo={(v) => mudarItem(lista, i, 'ativo', v)}
      aoRemover={() => remover(lista, i)}
      extras={extras}
    />
  );
  const setoresAtivos = f.setores.filter((s) => s.ativo && s.rotulo);
  const guichesAtivos = f.guiches.filter((g) => g.ativo && g.rotulo);
  const nomes = (lista: Item[], chaves: string[]) => lista.filter((x) => chaves.includes(x.chave)).map((x) => x.rotulo).join(', ');

  return (
    <div className="space-y-5">
      <CabecalhoPagina
        titulo="Configuração"
        trilha={['Início', 'Atendimento', 'Configuração']}
        aoVoltar={podeAtender ? () => irPara('/atendimento') : undefined}
        acoes={<BotaoEditarPagina podeEditar={podeEditar} editando={ed} outroEmEdicao={edicao.outroEmEdicao} aoEditar={edicao.editar} />}
      />

      <Colunas>
        <Coluna>
          <CartaoListaEditavel
            titulo="Setores"
            rotuloItem="Setor"
            itens={f.setores}
            editando={ed}
            salvando={edicao.salvando}
            erroItem={(i) => e[`setores.${i}.rotulo`]}
            erroLista={e.setores}
            aoAdicionar={() => adicionar('setores')}
            aoMudarRotulo={(i, v) => mudarItem('setores', i, 'rotulo', v)}
            aoMudarAtivo={(i, v) => mudarItem('setores', i, 'ativo', v)}
            aoRemover={(i) => remover('setores', i)}
          />
          <Cartao className={classeCartao}>
            <CabecalhoCartao titulo="Agenda e espera" />
            <CorpoCartao className={ed ? 'space-y-4' : 'space-y-2'}>
              {ed ? (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Campo rotulo="Duração (min)" tipo="numero" valor={f.duracao} aoMudar={(v) => mudar('duracao', v, 'agenda.duracao')} erro={e['agenda.duracao']} />
                    <Campo rotulo="Por horário" tipo="numero" valor={f.porHorario} aoMudar={(v) => mudar('porHorario', v, 'agenda.porHorario')} erro={e['agenda.porHorario']} />
                    <Campo rotulo="Alerta de espera (min)" tipo="numero" valor={f.alertaMin} aoMudar={(v) => mudar('alertaMin', v, 'alertaMin')} erro={e.alertaMin} />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {ORDEM_DIAS.map((d) => (
                      <Campo
                        key={d}
                        rotulo={DIAS_SEMANA[d]}
                        placeholder="07:30-12:00, 14:00-17:30"
                        valor={f.dias[d]}
                        aoMudar={(v) => mudar('dias', { ...f.dias, [d]: v }, `agenda.dias.${d}`)}
                        erro={e[`agenda.dias.${d}`]}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  {leitura('Duração', `${f.duracao} min`)}
                  {leitura('Agendamentos por horário', f.porHorario)}
                  {leitura('Alerta de espera', `${f.alertaMin} min`)}
                  {ORDEM_DIAS.filter((d) => f.dias[d]).map((d) => (
                    <div key={d}>{leitura(DIAS_SEMANA[d], f.dias[d])}</div>
                  ))}
                </>
              )}
            </CorpoCartao>
          </Cartao>
        </Coluna>
        <Coluna>
          <Cartao className={classeCartao}>
            <CabecalhoCartao titulo="Guichês" acoes={adicionarNoCabecalho('Guichê', () => adicionar('guiches', { simultaneos: '1' }))} />
            <CorpoCartao className="space-y-2.5">
              {ed ? (
                f.guiches.map((g, i) =>
                  linha(
                    'guiches',
                    g,
                    i,
                    'Guichê',
                    <Campo
                      aria-label={`Clientes ao mesmo tempo: ${g.rotulo || 'guichê'}`}
                      title="Clientes ao mesmo tempo"
                      tipo="numero"
                      icone="users"
                      className="-mt-1.5 w-20"
                      valor={g.simultaneos}
                      aoMudar={(v) => mudarItem('guiches', i, 'simultaneos', v)}
                      erro={e[`guiches.${i}.simultaneos`]}
                    />,
                  ),
                )
              ) : (
                <ul className="space-y-2.5">
                  {f.guiches.map((g) => (
                    <LinhaListaLeitura
                      key={g.chave}
                      item={g}
                      extras={Number(g.simultaneos) > 1 && <span className="text-xs text-texto-suave">{g.simultaneos} clientes ao mesmo tempo</span>}
                    />
                  ))}
                </ul>
              )}
            </CorpoCartao>
            {erroLista('guiches')}
          </Cartao>
          <Cartao className={classeCartao}>
            <CabecalhoCartao titulo="Prioridades, na ordem da chamada" acoes={adicionarNoCabecalho('Prioridade', () => adicionar('prioridades', { letra: 'P' }))} />
            <CorpoCartao className="space-y-2.5">
              {ed ? (
                f.prioridades.map((p, i) =>
                  linha(
                    'prioridades',
                    p,
                    i,
                    'Prioridade',
                    <>
                      <Campo
                        aria-label={`Letra da senha: ${p.rotulo || 'prioridade'}`}
                        title="Letra da senha"
                        maxLength={1}
                        className="-mt-1.5 w-14"
                        valor={p.letra}
                        aoMudar={(v) => mudarItem('prioridades', i, 'letra', v)}
                        erro={e[`prioridades.${i}.letra`]}
                      />
                      <Botao variante="fantasma" tamanho="sm" icone="arrow-up" apenasIcone aria-label={`Subir ${p.rotulo}`} disabled={i === 0} onClick={() => mover(i, -1)} />
                      <Botao
                        variante="fantasma"
                        tamanho="sm"
                        icone="arrow-down"
                        apenasIcone
                        aria-label={`Descer ${p.rotulo}`}
                        disabled={i === f.prioridades.length - 1}
                        onClick={() => mover(i, 1)}
                      />
                    </>,
                  ),
                )
              ) : (
                <ul className="space-y-2.5">
                  {f.prioridades.map((p) => (
                    <LinhaListaLeitura key={p.chave} item={p} extras={<span className="text-xs tabular-nums text-texto-suave">{p.letra}001</span>} />
                  ))}
                </ul>
              )}
            </CorpoCartao>
            {erroLista('prioridades')}
          </Cartao>
        </Coluna>
      </Colunas>

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Equipe" />
        <CorpoCartao className="space-y-2.5">
          {f.equipe.length === 0 && <p className="text-sm text-texto-suave">Nenhum cargo pode atender</p>}
          {f.equipe.map((p, i) => (
            <div key={p.pessoaId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-borda px-3 py-2.5 text-sm">
              <div className="min-w-48">
                <p className="font-medium">{p.nome}</p>
                <p className="text-xs text-texto-suave">{p.cargo}</p>
              </div>
              {ed ? (
                <>
                  <div className="flex flex-1 flex-wrap gap-x-5 gap-y-2">
                    {setoresAtivos.map((s) => (
                      <Caixa
                        key={s.chave}
                        rotulo={s.rotulo}
                        marcado={p.setores.includes(s.chave)}
                        desabilitado={edicao.salvando}
                        aoMudar={(v) => mudarPessoa(i, { setores: v ? [...p.setores, s.chave] : p.setores.filter((x) => x !== s.chave) })}
                      />
                    ))}
                  </div>
                  <Selecao
                    aria-label={`Guichê de ${p.nome}`}
                    className="w-48"
                    valor={guichesAtivos.some((g) => g.chave === p.guiche) ? p.guiche : ''}
                    aoMudar={(v) => mudarPessoa(i, { guiche: v })}
                    opcoes={[{ valor: '', rotulo: 'Sem guichê' }, ...guichesAtivos.map((g) => ({ valor: g.chave, rotulo: g.rotulo }))]}
                    erro={e[`equipe.${i}.guiche`]}
                  />
                </>
              ) : (
                <p className="text-texto-suave">{[nomes(f.setores, p.setores), nomes(f.guiches, [p.guiche])].filter(Boolean).join(' · ') || 'Não atende'}</p>
              )}
            </div>
          ))}
        </CorpoCartao>
      </Cartao>

      <Cartao className={classeCartao}>
        <CabecalhoCartao titulo="Chamada na TV" />
        <CorpoCartao>
          {ed ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <Campo
                rotulo="Frase falada"
                caixa="livre"
                maxCaracteres={200}
                ajuda="{guiche} e {atendente} são trocados na hora"
                valor={f.frase}
                aoMudar={(v) => mudar('frase', v, 'painel.frase')}
                erro={e['painel.frase']}
              />
              <Campo rotulo="Últimas chamadas" tipo="numero" valor={f.ultimas} aoMudar={(v) => mudar('ultimas', v, 'painel.ultimas')} erro={e['painel.ultimas']} />
            </div>
          ) : (
            <div className="space-y-2">
              {leitura('Frase falada', f.frase)}
              {leitura('Últimas chamadas', f.ultimas)}
            </div>
          )}
        </CorpoCartao>
      </Cartao>

      {!ed && podeEditar && <CartaoPainelTv configuracao={original} aoMudar={definirOriginal} />}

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
