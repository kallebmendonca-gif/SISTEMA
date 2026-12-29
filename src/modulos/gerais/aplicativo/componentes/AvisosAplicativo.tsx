import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alternador, AreaTexto, Campo, CampoLeitura, MesaRegistros, Selecao, useAviso } from '../../../../design-system';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { aplicativoApi, type AvisoAplicativo } from '../servicos/api/aplicativoApi';

interface AvisoMesa {
  chave: string;
  titulo: string;
  texto: string;
  tom: 'info' | 'alerta';
  ativo: boolean;
  /** AAAA-MM-DD no horário de Brasília */
  ate: string;
  regiaoId: string;
  salvo?: AvisoAplicativo;
}

const EM_BRASILIA = { timeZone: 'America/Sao_Paulo' } as const;
const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', EM_BRASILIA);
const situacao = (a: AvisoMesa) =>
  !a.ativo ? 'Desativado' : a.salvo?.ate && Date.parse(a.salvo.ate) < Date.now() ? 'Encerrado' : 'No ar';

/** os avisos da tela inicial do aplicativo */
export function AvisosAplicativo({ podeEditar }: { podeEditar: boolean }) {
  const { notificar } = useAviso();
  const { config } = useConfiguracao();
  const [avisos, definirAvisos] = useState<AvisoAplicativo[] | null>(null);
  const [erro, definirErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirAvisos(await aplicativoApi.listarAvisos());
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar os avisos');
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const itens = useMemo(
    () =>
      (avisos ?? []).map((a): AvisoMesa => ({
        chave: a.id,
        titulo: a.titulo,
        texto: a.texto,
        tom: a.tom,
        ativo: a.ativo,
        ate: a.ate ? new Date(a.ate).toLocaleDateString('sv-SE', EM_BRASILIA) : '',
        regiaoId: a.regiaoId ?? '',
        salvo: a,
      })),
    [avisos],
  );

  async function salvar(a: AvisoMesa, ehNovo: boolean) {
    const dados = { titulo: a.titulo, texto: a.texto, tom: a.tom, ate: a.ate, regiaoId: a.regiaoId };
    const antes = new Set(itens.map((i) => i.chave));
    if (ehNovo) await aplicativoApi.criarAviso(dados);
    else await aplicativoApi.atualizarAviso(a.chave, a.ativo === a.salvo?.ativo ? dados : { ...dados, ativo: a.ativo });
    const lista = await aplicativoApi.listarAvisos();
    definirAvisos(lista);
    notificar({ tom: 'sucesso', titulo: ehNovo ? 'Aviso publicado no aplicativo' : 'Aviso atualizado' });
    return ehNovo ? (lista.find((x) => !antes.has(x.id))?.id ?? '') : a.chave;
  }

  async function excluir(a: AvisoMesa) {
    try {
      await aplicativoApi.excluirAviso(a.chave);
      notificar({ tom: 'sucesso', titulo: 'Aviso excluído' });
      void carregar();
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao excluir o aviso' });
    }
  }

  const rotuloRegiao = config.escritorio.rotulos.unidade ?? 'Região';
  return (
    <MesaRegistros<AvisoMesa>
      titulo="Avisos"
      tipo="Aviso"
      vazio="Nenhum aviso"
      itens={itens}
      carregando={avisos === null}
      erro={erro}
      aoTentarNovamente={() => void carregar()}
      podeEditar={podeEditar}
      novo={() => ({ titulo: '', texto: '', tom: 'info', ativo: true, ate: '', regiaoId: '' })}
      salvar={salvar}
      aoRemover={(a) => void excluir(a)}
      linha={(a) => ({ titulo: a.titulo, icone: 'bell', apoio: a.ativo ? situacao(a) : undefined, inativo: !a.ativo })}
      leitura={(a) => (
        <>
          <CampoLeitura rotulo="Situação" valor={situacao(a)} />
          {a.texto && <CampoLeitura rotulo="Texto" valor={<span className="whitespace-pre-line">{a.texto}</span>} />}
          <CampoLeitura rotulo={rotuloRegiao} valor={a.salvo?.regiaoNome ?? 'Todas'} />
          <CampoLeitura rotulo="Destaque" valor={a.tom === 'alerta' ? 'Importante' : 'Normal'} />
          <CampoLeitura rotulo="Mostrar até" valor={a.salvo?.ate ? dataCurta(a.salvo.ate) : 'Ser desativado'} />
          {a.salvo && <CampoLeitura rotulo="Publicado" valor={[dataCurta(a.salvo.criadoEm), a.salvo.criadoPorNome].filter(Boolean).join(' · ')} />}
        </>
      )}
      edicao={(a, ed) => (
        <>
          <Campo rotulo="Título" obrigatorio autoFocus caixa="livre" maxCaracteres={120} disabled={ed.salvando} valor={a.titulo} aoMudar={(titulo) => ed.mudar({ titulo })} erro={ed.erro('titulo')} />
          <AreaTexto rotulo="Texto" caixa="livre" linhas={4} maxCaracteres={2000} valor={a.texto} aoMudar={(texto) => ed.mudar({ texto })} erro={ed.erro('texto')} />
          <Selecao
            rotulo={rotuloRegiao}
            disabled={ed.salvando}
            valor={a.regiaoId}
            aoMudar={(regiaoId) => ed.mudar({ regiaoId })}
            opcoes={[{ valor: '', rotulo: 'Todas' }, ...config.unidades.map((u) => ({ valor: u.id, rotulo: u.nome }))]}
            erro={ed.erro('regiao_id')}
          />
          <div className="grid grid-cols-2 items-start gap-3">
            <Selecao
              rotulo="Destaque"
              disabled={ed.salvando}
              valor={a.tom}
              aoMudar={(v) => ed.mudar({ tom: v === 'alerta' ? 'alerta' : 'info' })}
              opcoes={[
                { valor: 'info', rotulo: 'Normal' },
                { valor: 'alerta', rotulo: 'Importante' },
              ]}
            />
            <Campo rotulo="Mostrar até" tipo="data" disabled={ed.salvando} valor={a.ate} aoMudar={(ate) => ed.mudar({ ate })} erro={ed.erro('ate')} ajuda="Vazio: até desativar" />
          </div>
          {a.salvo && <Alternador rotulo="Ativo" ligado={a.ativo} desabilitado={ed.salvando} aoMudar={(ativo) => ed.mudar({ ativo })} />}
        </>
      )}
    />
  );
}
