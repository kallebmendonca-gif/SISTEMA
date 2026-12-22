import { useMemo, useState } from 'react';
import { Botao, Selo, Tabela, useAviso } from '../../../../design-system';
import type { ColunaTabela } from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { acaoDoModulo, alternarModulo, idsModulosLigados, nomesDependencias } from '../../../../nucleo/modulos/regrasModulos';
import { ErroApi, requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { ManifestoModulo } from '../../../../nucleo/tipos';

interface PropriedadesAbaModulos {
  podeEditar: boolean;
}

export function AbaModulos({ podeEditar }: PropriedadesAbaModulos) {
  const { notificar } = useAviso();
  const { config } = useConfiguracao();
  const { recarregarSessao } = useAcessos();
  const ativos = useMemo(
    () => idsModulosLigados(config.escritorio.modulosAtivos, MANIFESTOS_MODULOS),
    [config.escritorio.modulosAtivos],
  );
  const [alternandoId, definirAlternandoId] = useState<string | null>(null);

  async function alternar(modulo: ManifestoModulo) {
    const ligar = !ativos.includes(modulo.id);
    definirAlternandoId(modulo.id);
    try {
      await requisitarApi('/configuracao/modulos', {
        metodo: 'PUT',
        corpo: { ativos: alternarModulo(modulo.id, ativos, MANIFESTOS_MODULOS) },
      });
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: `${modulo.nome} ${ligar ? 'ligado' : 'desligado'}` });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo: e instanceof ErroApi ? e.mensagem : 'Não foi possível alterar o módulo.',
      });
    } finally {
      definirAlternandoId(null);
    }
  }

  const colunas = useMemo<ColunaTabela<ManifestoModulo>[]>(
    () => [
      {
        id: 'nome',
        cabecalho: 'Módulo',
        ordenavel: true,
        valorOrdenacao: (m) => m.nome,
        renderizar: (m) => <span className="font-medium text-texto">{m.nome}</span>,
      },
      {
        id: 'tipo',
        cabecalho: 'Tipo',
        classeCabecalho: 'w-28',
        classeCelula: 'w-28',
        renderizar: (m) => (m.tipo === 'vertical' ? 'Vertical' : 'Geral'),
      },
      {
        id: 'depende',
        cabecalho: 'Depende de',
        renderizar: (m) => nomesDependencias(m, MANIFESTOS_MODULOS) || '—',
      },
      {
        id: 'situacao',
        cabecalho: 'Situação',
        classeCabecalho: 'w-32',
        classeCelula: 'w-32',
        renderizar: (m) =>
          m.essencial ? null : ativos.includes(m.id) ? (
            <Selo tom="sucesso">
              Ligado
            </Selo>
          ) : (
            <Selo tom="neutro">
              Desligado
            </Selo>
          ),
      },
      ...(podeEditar
        ? [
            {
              id: 'acoes',
              cabecalho: 'Ações',
              alinhamento: 'direita' as const,
              classeCabecalho: 'w-32',
              classeCelula: 'w-32',
              renderizar: (m: ManifestoModulo) => {
                const acao = acaoDoModulo(m, ativos, MANIFESTOS_MODULOS);
                if (!acao) return null;
                return (
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    carregando={alternandoId === m.id}
                    disabled={alternandoId !== null && alternandoId !== m.id}
                    onClick={() => void alternar(m)}
                  >
                    {acao === 'ligar' ? 'Ligar' : 'Desligar'}
                  </Botao>
                );
              },
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [podeEditar, alternandoId, ativos],
  );

  return (
    <Tabela
      dados={MANIFESTOS_MODULOS}
      colunas={colunas}
      obterChave={(m) => m.id}
      itensPorPagina={50}
      vazioTitulo="Nenhum módulo"
    />
  );
}
