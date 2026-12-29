import { useEffect, useMemo, useState } from 'react';
import {
  CadastroMesa,
  Caixa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  MesaFormulario,
  Selecao,
  useAviso,
  useGuardaEdicao,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { useEstadoGuardado } from '../../../../nucleo/navegacao/estadoGuardado';
import { CartaoBases } from '../componentes/CartaoBases';
import { CartaoPainelTv } from '../componentes/CartaoPainelTv';
import { SeletorBase } from '../componentes/SeletorBase';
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
  base: string;
  equipe: Array<{ outraBase: string | null; chave: string; pessoaId: string; nome: string; cargo: string; setores: string[]; guiche: string }>;
}

const comChave = <T extends { id: string }>(l: T[]) => l.map((x) => ({ ...x, chave: x.id }));

function paraFormulario(c: ConfiguracaoAtendimento): Formulario {
  return {
    base: c.base,
    setores: comChave(c.setores),
    guiches: comChave(c.guiches).map((g) => ({ ...g, simultaneos: String(g.simultaneos) })),
    prioridades: comChave(c.prioridades),
    dias: Object.fromEntries(ORDEM_DIAS.map((d) => [d, faixasEmTexto(c.agenda.dias[d] ?? [])])),
    duracao: String(c.agenda.duracao),
    porHorario: String(c.agenda.porHorario),
    alertaMin: String(c.alertaMin),
    frase: c.painel.frase,
    ultimas: String(c.painel.ultimas),
    equipe: c.equipe.map((p) => ({ ...p, chave: p.pessoaId, guiche: p.guiche ?? '' })),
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
    base: f.base,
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
  base: '', setores: [], guiches: [], prioridades: [], dias: {}, duracao: '', porHorario: '', alertaMin: '', frase: '', ultimas: '', equipe: [],
};

const CARTOES = {
  setores: { titulo: 'Setores', erros: /^setores/ },
  guiches: { titulo: 'Guichês', erros: /^guiches/ },
  prioridades: { titulo: 'Prioridades', erros: /^prioridades/ },
  equipe: { titulo: 'Equipe', erros: /^equipe/ },
  agenda: { titulo: 'Agenda e espera', erros: /^agenda|^alertaMin/ },
  chamada: { titulo: 'Chamada', erros: /^painel/ },
};
type Secao = Exclude<keyof typeof CARTOES, 'chamada'> | 'bases' | 'tv' | 'link';

/** o que é de todas as bases e, sob o nome dela, o que é da base escolhida */
const gruposDa = (base: string): Array<GrupoMesa<Secao>> => [
  {
    titulo: 'Todas as bases',
    secoes: [
      { id: 'bases', rotulo: 'Bases', icone: 'layers' },
      { id: 'setores', rotulo: 'Setores', icone: 'building' },
      { id: 'prioridades', rotulo: 'Prioridades', icone: 'sliders' },
      { id: 'tv', rotulo: 'Chamada e vídeos', icone: 'video' },
    ],
  },
  {
    titulo: base,
    secoes: [
      { id: 'guiches', rotulo: 'Guichês', icone: 'inbox' },
      { id: 'equipe', rotulo: 'Equipe', icone: 'users' },
      { id: 'agenda', rotulo: 'Agenda e espera', icone: 'calendar' },
      { id: 'link', rotulo: 'Link da TV', icone: 'external-link' },
    ],
  },
];

export default function TelaConfiguracaoAtendimento() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const podeEditar = usePermissao(PERM_CONFIGURAR);
  const podeAtender = usePermissao('atendimento:fila:atender');
  const { confirmarSaidaSeAlterado } = useGuardaEdicao();
  const [base, definirBase] = useEstadoGuardado('atendimento.configuracao.base', '');
  const [original, definirOriginal] = useState<ConfiguracaoAtendimento | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const salvo = useMemo(() => (original ? paraFormulario(original) : VAZIO), [original]);
  const edicao = useModoEdicao(salvo);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoAtendimentoApi.obterConfiguracao(base));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  const f = edicao.editando ? edicao.rascunho : salvo;
  const e = edicao.erros;
  const mudar = <K extends keyof Formulario>(k: K, v: Formulario[K], erro: string) => {
    edicao.atualizar((a) => ({ ...a, [k]: v }));
    edicao.limparErro(erro);
  };

  const salvar = (mudanca: (a: Formulario) => Formulario = (a) => a): Promise<boolean> =>
    edicao.executarSalvamento(async (rascunho) => {
      const c = await servicoAtendimentoApi.salvarConfiguracao(paraPayload(mudanca(rascunho)));
      definirOriginal(c);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return paraFormulario(c);
    });

  const nomes = (lista: Item[], chaves: string[]) => lista.filter((x) => chaves.includes(x.chave)).map((x) => x.rotulo).join(', ');
  const nomeDaBase = (id: string | null) => original?.bases.find((b) => b.id === id)?.rotulo ?? '';
  const lugar = (p: Formulario['equipe'][number]) => nomes(f.setores, p.setores) || (p.outraBase ? `Atende em ${nomeDaBase(p.outraBase)}` : 'Não atende');
  const comuns = { erros: e, limparErro: edicao.limparErro };

  const conteudo = (secao: Secao) => {
    switch (secao) {
      case 'setores':
        return (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Setores"
            tipo="Setor"
            vazio="Nenhum setor"
            lista="setores"
            itens={f.setores}
            cartao={cartao('setores')}
            mudarLista={(m) => edicao.atualizar((a) => ({ ...a, setores: m(a.setores) }))}
            novo={(chave) => ({ chave, rotulo: '', ativo: true })}
            remover={(chave) => salvar((a) => ({ ...a, setores: a.setores.filter((x) => x.chave !== chave) }))}
            leitura={(x) => (
              <CampoLeitura
                rotulo="Quem atende"
                valor={f.equipe.filter((p) => p.setores.includes(x.chave)).map((p) => p.nome).join('\n')}
                preLinha
              />
            )}
          />
        );
      case 'guiches':
        return (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Guichês"
            tipo="Guichê"
            vazio="Nenhum guichê"
            lista="guiches"
            itens={f.guiches}
            cartao={cartao('guiches')}
            mudarLista={(m) => edicao.atualizar((a) => ({ ...a, guiches: m(a.guiches) }))}
            novo={(chave) => ({ chave, rotulo: '', ativo: true, simultaneos: '1' })}
            remover={(chave) => salvar((a) => ({ ...a, guiches: a.guiches.filter((x) => x.chave !== chave) }))}
            linha={(x) => ({ icone: 'inbox', apoio: Number(x.simultaneos) > 1 ? `${x.simultaneos} ao mesmo tempo` : undefined })}
            leitura={(x) => (
              <>
                <CampoLeitura rotulo="Clientes ao mesmo tempo" valor={x.simultaneos} tabular />
                <CampoLeitura rotulo="Quem atende" valor={f.equipe.filter((p) => p.guiche === x.chave).map((p) => p.nome).join('\n')} preLinha />
              </>
            )}
            edicao={(x, ed) => (
              <Campo
                rotulo="Clientes ao mesmo tempo"
                tipo="numero"
                disabled={ed.salvando}
                valor={x.simultaneos}
                aoMudar={(simultaneos) => ed.mudar({ simultaneos })}
                erro={ed.erro('simultaneos')}
              />
            )}
          />
        );
      case 'prioridades':
        return (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Prioridades, na ordem da chamada"
            tipo="Prioridade"
            genero="f"
            vazio="Nenhuma prioridade"
            lista="prioridades"
            ordenavel
            itens={f.prioridades}
            cartao={cartao('prioridades')}
            mudarLista={(m) => edicao.atualizar((a) => ({ ...a, prioridades: m(a.prioridades) }))}
            novo={(chave) => ({ chave, rotulo: '', ativo: true, letra: 'P' })}
            remover={(chave) => salvar((a) => ({ ...a, prioridades: a.prioridades.filter((x) => x.chave !== chave) }))}
            linha={(x, i) => ({ marca: String(i + 1), apoio: `${x.letra}001` })}
            leitura={(x) => <CampoLeitura rotulo="Senha" valor={`${x.letra}001`} tabular />}
            edicao={(x, ed) => (
              <Campo
                rotulo="Letra da senha"
                maxLength={1}
                disabled={ed.salvando}
                valor={x.letra}
                aoMudar={(letra) => ed.mudar({ letra })}
                erro={ed.erro('letra')}
              />
            )}
          />
        );
      case 'equipe':
        return (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Equipe"
            tipo="Atendente"
            vazio="Nenhum cargo pode atender"
            lista="equipe"
            nome={(p) => p.nome}
            itens={f.equipe}
            cartao={cartao('equipe')}
            mudarLista={(m) => edicao.atualizar((a) => ({ ...a, equipe: m(a.equipe) }))}
            linha={(p) => ({ apoio: lugar(p) })}
            leitura={(p) => (
              <>
                <CampoLeitura rotulo="Cargo" valor={p.cargo} />
                <CampoLeitura rotulo="Setores" valor={lugar(p)} />
                <CampoLeitura rotulo="Guichê" valor={nomes(f.guiches, [p.guiche]) || 'Sem guichê'} />
              </>
            )}
            edicao={(p, ed) => {
              const guiches = f.guiches.filter((g) => g.ativo && g.rotulo);
              return (
                <>
                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-sm font-medium text-texto">Setores</legend>
                    {f.setores
                      .filter((s) => s.ativo && s.rotulo)
                      .map((s) => (
                        <Caixa
                          key={s.chave}
                          rotulo={s.rotulo}
                          marcado={p.setores.includes(s.chave)}
                          desabilitado={ed.salvando}
                          aoMudar={(v) => ed.mudar({ setores: v ? [...p.setores, s.chave] : p.setores.filter((k) => k !== s.chave) })}
                        />
                      ))}
                  </fieldset>
                  <Selecao
                    rotulo="Guichê"
                    disabled={ed.salvando}
                    valor={guiches.some((g) => g.chave === p.guiche) ? p.guiche : ''}
                    aoMudar={(guiche) => ed.mudar({ guiche })}
                    opcoes={[{ valor: '', rotulo: 'Sem guichê' }, ...guiches.map((g) => ({ valor: g.chave, rotulo: g.rotulo }))]}
                    erro={ed.erro('guiche')}
                  />
                </>
              );
            }}
          />
        );
      case 'agenda':
        return (
          <MesaFormulario>
            <CartaoEditavel {...cartao('agenda')} titulo="Agenda e espera" classNameCorpo="space-y-5">
              {cartao('agenda').editando ? (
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
                <ListaCamposLeitura colunas={3}>
                  <CampoLeitura rotulo="Duração" valor={`${f.duracao} min`} tabular />
                  <CampoLeitura rotulo="Agendamentos por horário" valor={f.porHorario} tabular />
                  <CampoLeitura rotulo="Alerta de espera" valor={`${f.alertaMin} min`} tabular />
                  {ORDEM_DIAS.filter((d) => f.dias[d]).map((d) => (
                    <CampoLeitura key={d} rotulo={DIAS_SEMANA[d]} valor={f.dias[d]} tabular />
                  ))}
                </ListaCamposLeitura>
              )}
            </CartaoEditavel>
          </MesaFormulario>
        );
      case 'tv':
        return (
          <MesaFormulario>
            <CartaoEditavel {...cartao('chamada')} titulo="Chamada">
              {cartao('chamada').editando ? (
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
                <ListaCamposLeitura colunas={2}>
                  <CampoLeitura rotulo="Frase falada" valor={f.frase} />
                  <CampoLeitura rotulo="Últimas chamadas" valor={f.ultimas} tabular />
                </ListaCamposLeitura>
              )}
            </CartaoEditavel>
            {podeEditar && original && <CartaoPainelTv parte="videos" configuracao={original} aoMudar={definirOriginal} />}
          </MesaFormulario>
        );
      case 'link':
        return <MesaFormulario>{podeEditar && original && <CartaoPainelTv parte="link" configuracao={original} aoMudar={definirOriginal} />}</MesaFormulario>;
      case 'bases':
        return <MesaFormulario>{original && <CartaoBases configuracao={original} aoMudar={definirOriginal} />}</MesaFormulario>;
    }
  };

  return (
    <PaginaConfiguracao
      trilha={['Atendimento']}
      aoVoltar={podeAtender ? () => irPara('/atendimento') : undefined}
      seletores={
        original && <SeletorBase bases={original.bases} valor={original.base} aoMudar={(id) => confirmarSaidaSeAlterado(() => definirBase(id))} />
      }
      grupos={gruposDa(nomeDaBase(original?.base ?? null))}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {conteudo}
    </PaginaConfiguracao>
  );
}
