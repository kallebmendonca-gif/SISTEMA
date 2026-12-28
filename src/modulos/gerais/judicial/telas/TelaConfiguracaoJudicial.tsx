import { useEffect, useState } from 'react';
import {
  CadastroMesa,
  Caixa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  MesaFormulario,
  useAviso,
  useCartoesEdicao,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { CartoesIntegracoes } from '../../../../nucleo/integracoes/CartaoIntegracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { feriadoDaTela, feriadoParaTela, mascararFeriado } from '../servicos/codigosJudicial';
import { servicoJudicialApi } from '../servicos/servicoJudicialApi';
import type { ConfiguracaoJudicial, FaseJudicialConfig, FeriadoJudicial } from '../tipos';

/** o rascunho guarda os feriados como aparecem na tela (DD/MM ou DD/MM/AAAA) */
interface Formulario extends Omit<ConfiguracaoJudicial, 'feriados' | 'prazoDias'> {
  feriados: Array<FeriadoJudicial & { chave: string }>;
  prazoDias: string;
}
const VAZIO: Formulario = { fases: [], tiposAcao: [], feriados: [], prazoDias: '' };

const paraTela = (c: ConfiguracaoJudicial): Formulario => ({
  ...c,
  prazoDias: String(c.prazoDias),
  feriados: c.feriados.map((f, i) => ({ chave: `feriado-${i}`, rotulo: f.rotulo, data: feriadoParaTela(f.data) })),
});

const CARTOES = {
  fases: { titulo: 'Fases', erros: /^fases/ },
  tipos: { titulo: 'Tipos de ação', erros: /^tiposAcao/ },
  feriados: { titulo: 'Feriados', erros: /^feriados/ },
  prazos: { titulo: 'Prazos', erros: /^prazoDias/ },
};
type Secao = keyof typeof CARTOES | 'integracoes';

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'fases', rotulo: 'Fases', icone: 'layers' },
      { id: 'tipos', rotulo: 'Tipos de ação', icone: 'gavel' },
      { id: 'feriados', rotulo: 'Feriados', icone: 'calendar' },
    ],
  },
  { titulo: 'Regras', secoes: [{ id: 'prazos', rotulo: 'Prazos', icone: 'clock' }] },
  { titulo: 'Tribunais', secoes: [{ id: 'integracoes', rotulo: 'Integrações', icone: 'link' }] },
];

const efeitoDaFase = (f: FaseJudicialConfig) => (f.exito ? 'Êxito' : f.encerra ? 'Encerra' : undefined);

export default function TelaConfiguracaoJudicial() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('judicial:config:editar');
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<Formulario | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? VAZIO);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  async function carregar() {
    definirErroCarga(null);
    try {
      definirOriginal(paraTela(await servicoJudicialApi.obterConfiguracao()));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }
  useEffect(() => {
    void carregar();
  }, []);

  const salvar = (mudanca: (a: Formulario) => Formulario = (a) => a): Promise<boolean> =>
    edicao.executarSalvamento(async (rascunho) => {
      const novo = mudanca(rascunho);
      const salvo = paraTela(
        await servicoJudicialApi.salvarConfiguracao({
          ...novo,
          fases: novo.fases.map((f, i) => ({ ...f, ordem: i + 1 })),
          prazoDias: Number(novo.prazoDias),
          feriados: novo.feriados.map((f) => ({ data: feriadoDaTela(f.data), rotulo: f.rotulo.trim() })),
        }),
      );
      definirOriginal(salvo);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return salvo;
    });

  const cfg = edicao.editando ? edicao.rascunho : (original ?? VAZIO);
  const comuns = { erros: edicao.erros, limparErro: edicao.limparErro };

  return (
    <PaginaConfiguracao
      trilha={['Judicial']}
      aoVoltar={() => irPara('/judicial')}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) => {
        if (secao === 'fases')
          return (
            <CadastroMesa
              key={secao}
              {...comuns}
              titulo="Fases"
              tipo="Fase"
              genero="f"
              vazio="Nenhuma fase"
              lista="fases"
              ordenavel
              itens={cfg.fases}
              cartao={cartao('fases')}
              mudarLista={(f) => edicao.atualizar((a) => ({ ...a, fases: f(a.fases) }))}
              novo={(chave) => ({ chave, rotulo: '', ordem: 0, exito: false, encerra: false, ativo: true, emUso: false })}
              remover={(chave) => salvar((a) => ({ ...a, fases: a.fases.filter((x) => x.chave !== chave) }))}
              linha={(f, i) => ({ marca: String(i + 1), apoio: efeitoDaFase(f) })}
              leitura={(f) => <CampoLeitura rotulo="Efeito no processo" valor={efeitoDaFase(f) ?? 'Nenhum'} />}
              edicao={(f, ed) => (
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  <Caixa rotulo="Êxito" marcado={f.exito} desabilitado={ed.salvando} aoMudar={(v) => ed.mudar({ exito: v, encerra: v ? false : f.encerra })} />
                  <Caixa rotulo="Encerra" marcado={f.encerra} desabilitado={ed.salvando} aoMudar={(v) => ed.mudar({ encerra: v, exito: v ? false : f.exito })} />
                </div>
              )}
            />
          );
        if (secao === 'tipos')
          return (
            <CadastroMesa
              key={secao}
              {...comuns}
              titulo="Tipos de ação"
              tipo="Tipo de ação"
              vazio="Nenhum tipo"
              lista="tiposAcao"
              itens={cfg.tiposAcao}
              cartao={cartao('tipos')}
              mudarLista={(f) => edicao.atualizar((a) => ({ ...a, tiposAcao: f(a.tiposAcao) }))}
              novo={(chave) => ({ chave, rotulo: '', ativo: true, emUso: false })}
              remover={(chave) => salvar((a) => ({ ...a, tiposAcao: a.tiposAcao.filter((x) => x.chave !== chave) }))}
            />
          );
        if (secao === 'feriados')
          return (
            <CadastroMesa
              key={secao}
              {...comuns}
              titulo="Feriados"
              tipo="Feriado"
              vazio="Nenhum feriado"
              lista="feriados"
              itens={cfg.feriados}
              cartao={cartao('feriados')}
              mudarLista={(f) => edicao.atualizar((a) => ({ ...a, feriados: f(a.feriados) }))}
              novo={(chave) => ({ chave, data: '', rotulo: '' })}
              remover={(chave) => salvar((a) => ({ ...a, feriados: a.feriados.filter((x) => x.chave !== chave) }))}
              linha={(f) => ({ icone: 'calendar', apoio: f.data })}
              leitura={(f) => (
                <>
                  <CampoLeitura rotulo="Data" valor={f.data} tabular />
                  <CampoLeitura rotulo="Repete" valor={f.data.length > 5 ? 'Só neste ano' : 'Todo ano'} />
                </>
              )}
              edicao={(f, ed) => (
                <Campo
                  rotulo="Data"
                  caixa="livre"
                  inputMode="numeric"
                  placeholder="DD/MM"
                  maxCaracteres={10}
                  disabled={ed.salvando}
                  valor={f.data}
                  aoMudar={(v) => ed.mudar({ data: mascararFeriado(v) })}
                  erro={ed.erro('data')}
                />
              )}
            />
          );
        return (
          <MesaFormulario>
            {secao === 'prazos' ? (
              <CartaoEditavel {...cartao('prazos')} titulo="Prazos">
                {cartao('prazos').editando ? (
                  <Campo
                    rotulo="Dias úteis sugeridos"
                    tipo="numero"
                    className="max-w-48"
                    disabled={edicao.salvando}
                    valor={cfg.prazoDias}
                    aoMudar={(prazoDias) => {
                      edicao.atualizar((a) => ({ ...a, prazoDias }));
                      edicao.limparErro('prazoDias');
                    }}
                    erro={edicao.erros.prazoDias}
                  />
                ) : (
                  <CampoLeitura rotulo="Dias úteis sugeridos" valor={cfg.prazoDias} tabular />
                )}
              </CartaoEditavel>
            ) : (
              <CartoesIntegracoes ids={['datajud', 'djen']} podeEditar={podeEditar} />
            )}
          </MesaFormulario>
        );
      }}
    </PaginaConfiguracao>
  );
}
