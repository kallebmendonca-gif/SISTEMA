import { useCallback, useEffect, useState } from 'react';
import { CadastroMesa, CampoLeitura, Selecao, useAviso, useCartoesEdicao, useModoEdicao } from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import {
  GRUPO_NOTIFICACAO_META,
  LIMITE_ROTULO_NOTIFICACAO,
  ROTULO_VERTICAL_RECURSO,
  validarConfiguracaoRecurso,
} from '../servicos/codigosRecursos';
import { servicoRecursosApi } from '../servicos/servicoRecursosApi';
import type { ConfiguracaoRecursoModulo, GrupoNotificacaoRecurso, ModuloRecurso } from '../tipos';

export interface PropriedadesConfiguracaoRecurso {
  modulo: ModuloRecurso;
}

const OPCOES_GRUPO = [
  { valor: 'cliente', rotulo: GRUPO_NOTIFICACAO_META.cliente.rotulo },
  { valor: 'sistema', rotulo: GRUPO_NOTIFICACAO_META.sistema.rotulo },
];

const CONFIG_VAZIA: ConfiguracaoRecursoModulo = { notificacoes: [], criterios: [] };

const CARTOES = {
  notificacoes: { titulo: 'Notificações', erros: /^notificacoes/ },
  criterios: { titulo: 'Critérios da quebra', erros: /^criterios/ },
};

const GRUPOS: Array<GrupoMesa<keyof typeof CARTOES>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'notificacoes', rotulo: 'Notificações', icone: 'bell' },
      { id: 'criterios', rotulo: 'Critérios da quebra', icone: 'list' },
    ],
  },
];

// na tela a chave é o próprio id
const comChave = <T extends { id: string }>(l: T[]) => l.map((x) => ({ ...x, chave: x.id }));
const semChave = <T extends { chave: string }>(l: T[]) => l.map(({ chave: _chave, ...x }) => x);

/** Notificações e critérios de quebra de Recursos e acertos, por vertical. */
export function ConfiguracaoRecurso({ modulo }: PropriedadesConfiguracaoRecurso) {
  const { irPara } = useNavegacao();
  const { config: configEscritorio } = useConfiguracao();
  const podeEditar = usePermissao('recursos:config:editar');
  const { notificar } = useAviso();
  const rotuloVertical = configEscritorio.escritorio.rotulos[modulo] ?? ROTULO_VERTICAL_RECURSO[modulo];

  const [original, definirOriginal] = useState<ConfiguracaoRecursoModulo | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const edicao = useModoEdicao(original ?? CONFIG_VAZIA);
  const cartao = useCartoesEdicao(edicao, CARTOES, { podeEditar, aoSalvar: async () => void (await salvar()) });

  const carregar = useCallback(async () => {
    definirErroCarga(null);
    try {
      definirOriginal(await servicoRecursosApi.obterConfiguracao(modulo));
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar configuração');
    }
  }, [modulo]);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function salvar(mudanca: (a: ConfiguracaoRecursoModulo) => ConfiguracaoRecursoModulo = (a) => a): Promise<boolean> {
    const novo = mudanca(edicao.rascunho);
    const erros = validarConfiguracaoRecurso(novo);
    if (Object.keys(erros).length > 0) {
      edicao.definirErros(erros);
      return false;
    }
    return edicao.executarSalvamento(async () => {
      await servicoRecursosApi.salvarConfiguracao(modulo, novo);
      const recarregado = await servicoRecursosApi.obterConfiguracao(modulo);
      definirOriginal(recarregado);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return recarregado;
    });
  }

  const dados = edicao.editando ? edicao.rascunho : (original ?? CONFIG_VAZIA);
  const comuns = { erros: edicao.erros, limparErro: edicao.limparErro, prefixoNovo: 'novo_' };

  return (
    <PaginaConfiguracao
      trilha={['Recursos e acertos', rotuloVertical]}
      aoVoltar={() => irPara(`/recursos/${modulo}`)}
      grupos={GRUPOS}
      carregando={!original}
      erro={erroCarga}
      aoTentarNovamente={() => void carregar()}
    >
      {(secao) =>
        secao === 'notificacoes' ? (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Notificações"
            tipo="Notificação"
            genero="f"
            vazio="Nenhuma notificação"
            lista="notificacoes"
            maxNome={LIMITE_ROTULO_NOTIFICACAO}
            itens={comChave(dados.notificacoes)}
            cartao={cartao('notificacoes')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, notificacoes: semChave(f(comChave(a.notificacoes))) }))}
            novo={(chave) => ({ chave, id: chave, grupo: 'cliente' as GrupoNotificacaoRecurso, rotulo: '', ativo: true, emUso: false })}
            remover={(chave) => salvar((a) => ({ ...a, notificacoes: a.notificacoes.filter((x) => x.id !== chave) }))}
            linha={(x) => ({ apoio: GRUPO_NOTIFICACAO_META[x.grupo].rotulo })}
            leitura={(x) => <CampoLeitura rotulo="Grupo" valor={GRUPO_NOTIFICACAO_META[x.grupo].rotulo} />}
            edicao={(x, ed) => (
              <Selecao
                rotulo="Grupo"
                disabled={ed.salvando}
                valor={x.grupo}
                aoMudar={(v) => ed.mudar({ grupo: v as GrupoNotificacaoRecurso })}
                opcoes={OPCOES_GRUPO}
                erro={ed.erro('grupo')}
              />
            )}
          />
        ) : (
          <CadastroMesa
            key={secao}
            {...comuns}
            titulo="Critérios da quebra"
            tipo="Critério"
            vazio="Nenhum critério"
            lista="criterios"
            itens={comChave(dados.criterios)}
            cartao={cartao('criterios')}
            mudarLista={(f) => edicao.atualizar((a) => ({ ...a, criterios: semChave(f(comChave(a.criterios))) }))}
            novo={(chave) => ({ chave, id: chave, rotulo: '', ativo: true, emUso: false })}
            remover={(chave) => salvar((a) => ({ ...a, criterios: a.criterios.filter((x) => x.id !== chave) }))}
          />
        )
      }
    </PaginaConfiguracao>
  );
}
