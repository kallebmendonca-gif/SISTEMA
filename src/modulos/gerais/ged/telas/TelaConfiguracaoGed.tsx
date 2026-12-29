import { useCallback, useEffect, useMemo, useState } from 'react';
import { Botao, CadastroMesa, Campo, CampoLeitura, CartaoEditavel, MesaFormulario, Selecao, useAviso, useModoEdicao } from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { nomeItem } from '../servicos/regrasGed';
import { servicoGed } from '../servicos/servicoGedApi';
import type { ConfiguracaoGed, TipoComId } from '../tipos';

type Secao = 'exigidos' | 'validade' | 'requerimento';
const GRUPOS: Array<GrupoMesa<Secao>> = [
  { titulo: 'Documentos', secoes: [{ id: 'exigidos', rotulo: 'Documentos exigidos', icone: 'folder' }, { id: 'validade', rotulo: 'Validade', icone: 'calendar' }] },
  { titulo: 'Regras', secoes: [{ id: 'requerimento', rotulo: 'Pasta incompleta', icone: 'lock' }] },
];
type Salvar = (dados: Parameters<typeof servicoGed.salvarConfiguracao>[0]) => Promise<ConfiguracaoGed>;

export default function TelaConfiguracaoGed() {
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();
  const [cfg, definirCfg] = useState<ConfiguracaoGed | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(() => {
    definirErro(null);
    servicoGed.configuracao().then(definirCfg, (e) => definirErro(e instanceof Error ? e.message : 'Erro ao carregar'));
  }, []);
  useEffect(carregar, [carregar]);

  const salvar: Salvar = async (dados) => {
    const nova = await servicoGed.salvarConfiguracao(dados);
    definirCfg(nova);
    notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
    return nova;
  };

  return (
    <PaginaConfiguracao trilha={['GED']} aoVoltar={() => irPara('/ged')} grupos={GRUPOS} carregando={!cfg} erro={erro} aoTentarNovamente={carregar}>
      {(secao) =>
        cfg && (secao === 'exigidos' ? <Exigidos cfg={cfg} salvar={salvar} /> : secao === 'validade' ? <Validade cfg={cfg} salvar={salvar} /> : <Bloqueio cfg={cfg} salvar={salvar} />)
      }
    </PaginaConfiguracao>
  );
}

const quantos = (n: number) => (n === 0 ? 'Nenhum documento' : n === 1 ? '1 documento' : `${n} documentos`);

function Exigidos({ cfg, salvar }: { cfg: ConfiguracaoGed; salvar: Salvar }) {
  const { config } = useConfiguracao();
  const paraTela = useCallback(
    (c: ConfiguracaoGed) => c.servicos.map((s) => ({ chave: s.id, nome: config.escritorio.rotulos[s.id] ?? s.rotulo, itens: s.itens })),
    [config.escritorio.rotulos],
  );
  const salvos = useMemo(() => paraTela(cfg), [cfg, paraTela]);
  const edicao = useModoEdicao(salvos);
  const itens = edicao.editando ? edicao.rascunho : salvos;
  const tipos = cfg.tipos_documento;
  const disponiveis = (usados: string[][]) =>
    tipos.filter((t) => t.ativo && t.id !== 'outros' && !usados.flat().includes(t.id)).map((t) => ({ valor: t.id, rotulo: t.rotulo }));

  return (
    <CadastroMesa
      titulo="Documentos exigidos"
      tipo="Serviço"
      vazio="Nenhum serviço"
      lista="exigencias"
      chaveErro={(i, campo) => `exigencias.${itens[i]?.chave}.${campo}`}
      itens={itens}
      cartao={{
        ...edicao,
        podeEditar: true,
        aoEditar: edicao.editar,
        aoCancelar: edicao.cancelar,
        aoSalvar: async () =>
          void (await edicao.executarSalvamento(async (r) => paraTela(await salvar({ exigencias: Object.fromEntries(r.map((s) => [s.chave, s.itens])) })))),
      }}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={edicao.atualizar}
      nome={(s) => s.nome}
      detalheLargo
      linha={(s) => ({ icone: s.chave === 'judicial' ? 'scale' : 'folder', apoio: quantos(s.itens.length) })}
      leitura={(s) => (
        <ol className="ged-exigidos">
          {s.itens.map((i) => (
            <li key={i.join()}>{nomeItem(i, tipos)}</li>
          ))}
          {!s.itens.length && <li data-vazio>Nenhum documento</li>}
        </ol>
      )}
      edicao={(s, ed) => {
        const trocar = (fazer: (l: string[][]) => string[][]) => ed.mudar({ itens: fazer(s.itens) });
        return (
          <div className="ged-exigidos-editar">
            {s.itens.map((item, n) => (
              <div key={item.join()} role="group" aria-label={nomeItem(item, tipos)}>
                {item.map((id) => (
                  <Documento key={id} id={id} tipos={tipos} desabilitado={ed.salvando} aoTirar={() => trocar((l) => l.map((x, j) => (j === n ? x.filter((y) => y !== id) : x)).filter((x) => x.length))} />
                ))}
                <Selecao aria-label="Aceitar também" placeholder="Ou" valor="" disabled={ed.salvando} opcoes={disponiveis(s.itens)} aoMudar={(id) => id && trocar((l) => l.map((x, j) => (j === n ? [...x, id] : x)))} erro={ed.erro(String(n))} />
              </div>
            ))}
            <Selecao rotulo="Exigir documento" placeholder="Escolha" valor="" disabled={ed.salvando} opcoes={disponiveis(s.itens)} aoMudar={(id) => id && trocar((l) => [...l, [id]])} />
          </div>
        );
      }}
    />
  );
}

function Documento({ id, tipos, desabilitado, aoTirar }: { id: string; tipos: TipoComId[]; desabilitado: boolean; aoTirar: () => void }) {
  const nome = nomeItem([id], tipos);
  return (
    <span className="doc">
      {nome}
      <Botao variante="fantasma" tamanho="sm" apenasIcone icone="x" aria-label={`Tirar ${nome}`} title="Tirar" disabled={desabilitado} onClick={aoTirar} />
    </span>
  );
}

const textoMeses = (n?: string) => (!n ? 'Não vence' : n === '1' ? '1 mês' : `${n} meses`);

function Validade({ cfg, salvar }: { cfg: ConfiguracaoGed; salvar: Salvar }) {
  const paraTela = (c: ConfiguracaoGed) =>
    c.tipos_documento.filter((t) => t.id !== 'outros').map((t) => ({ chave: t.id, nome: t.rotulo, meses: c.validades[t.id] ? String(c.validades[t.id]) : '' }));
  const salvos = useMemo(() => paraTela(cfg), [cfg]);
  const edicao = useModoEdicao(salvos);
  return (
    <CadastroMesa
      titulo="Validade"
      tipo="Documento"
      vazio="Nenhum documento"
      lista="validades"
      chaveErro={(i) => `validades.${salvos[i]?.chave}`}
      itens={edicao.editando ? edicao.rascunho : salvos}
      ordenar={(a, b) => Number(Boolean(b.meses)) - Number(Boolean(a.meses)) || a.nome.localeCompare(b.nome)}
      cartao={{
        ...edicao,
        podeEditar: true,
        aoEditar: edicao.editar,
        aoCancelar: edicao.cancelar,
        aoSalvar: async () =>
          void (await edicao.executarSalvamento(async (r) => paraTela(await salvar({ validades: Object.fromEntries(r.filter((x) => x.meses).map((x) => [x.chave, Number(x.meses)])) })))),
      }}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={edicao.atualizar}
      nome={(x) => x.nome}
      linha={(x) => ({ icone: 'file-text', apoio: textoMeses(x.meses) })}
      leitura={(x) => <CampoLeitura rotulo="Validade" valor={textoMeses(x.meses)} />}
      edicao={(x, ed) => <Campo rotulo="Validade em meses" tipo="numero" min={1} max={120} disabled={ed.salvando} valor={x.meses} aoMudar={(meses) => ed.mudar({ meses })} erro={ed.erro('meses')} />}
    />
  );
}

const OPCOES = [{ valor: 'avisa', rotulo: 'Avisa' }, { valor: 'bloqueia', rotulo: 'Bloqueia o requerimento' }];

function Bloqueio({ cfg, salvar }: { cfg: ConfiguracaoGed; salvar: Salvar }) {
  const valor = cfg.bloqueio ? 'bloqueia' : 'avisa';
  const edicao = useModoEdicao(valor);
  return (
    <MesaFormulario>
      <CartaoEditavel
        {...edicao}
        titulo="Pasta incompleta"
        podeEditar
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={async () => void (await edicao.executarSalvamento(async (r) => ((await salvar({ bloqueio: r === 'bloqueia' })).bloqueio ? 'bloqueia' : 'avisa')))}
        leitura={<CampoLeitura rotulo="Defeso e Previdenciário" valor={OPCOES.find((o) => o.valor === valor)?.rotulo} />}
        edicao={<Selecao rotulo="Defeso e Previdenciário" className="max-w-72" disabled={edicao.salvando} valor={edicao.rascunho} aoMudar={(v) => edicao.atualizar(v)} opcoes={OPCOES} erro={edicao.erros.bloqueio} />}
      />
    </MesaFormulario>
  );
}
