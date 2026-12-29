import { useMemo, useState } from 'react';
import { Botao, CampoLeitura, MesaRegistros, useAviso } from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { acaoDoModulo, alternarModulo, idsModulosLigados, nomesDependencias } from '../../../../nucleo/modulos/regrasModulos';
import { ErroApi, requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { ManifestoModulo } from '../../../../nucleo/tipos';

// a mesa copia o item: vai só o id, e o manifesto se busca por ele
const ITENS = MANIFESTOS_MODULOS.map((m) => ({ chave: m.id }));
const moduloDe = (chave: string) => MANIFESTOS_MODULOS.find((m) => m.id === chave)!;

export function ModulosGestor({ podeEditar }: { podeEditar: boolean }) {
  const { notificar } = useAviso();
  const { config } = useConfiguracao();
  const { recarregarSessao } = useAcessos();
  const ativos = useMemo(() => idsModulosLigados(config.escritorio.modulosAtivos, MANIFESTOS_MODULOS), [config.escritorio.modulosAtivos]);
  const [alternando, definirAlternando] = useState(false);
  const ligado = (m: ManifestoModulo) => Boolean(m.essencial) || ativos.includes(m.id);

  async function alternar(m: ManifestoModulo) {
    definirAlternando(true);
    try {
      await requisitarApi('/configuracao/modulos', { metodo: 'PUT', corpo: { ativos: alternarModulo(m.id, ativos, MANIFESTOS_MODULOS) } });
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: `${m.nome} ${ativos.includes(m.id) ? 'desligado' : 'ligado'}` });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof ErroApi ? e.mensagem : 'Não foi possível alterar o módulo.' });
    } finally {
      definirAlternando(false);
    }
  }

  return (
    <MesaRegistros
      titulo="Módulos"
      tipo="Módulo"
      vazio="Nenhum módulo"
      itens={ITENS}
      podeEditar={false}
      salvar={async (x) => x.chave}
      linha={({ chave }) => {
        const m = moduloDe(chave);
        return { titulo: m.nome, icone: m.icone, apoio: ligado(m) ? undefined : 'Desligado' };
      }}
      leitura={({ chave }) => {
        const m = moduloDe(chave);
        return (
        <>
          <CampoLeitura rotulo="Situação" valor={ligado(m) ? 'Ligado' : 'Desligado'} />
          <CampoLeitura rotulo="Tipo" valor={m.tipo === 'vertical' ? 'Vertical' : 'Geral'} />
          <CampoLeitura rotulo="Depende de" valor={nomesDependencias(m, MANIFESTOS_MODULOS) || '—'} />
        </>
        );
      }}
      edicao={() => null}
      acoes={({ chave }) => {
        const m = moduloDe(chave);
        const acao = podeEditar ? acaoDoModulo(m, ativos, MANIFESTOS_MODULOS) : null;
        return (
          acao && (
            <Botao variante="secundaria" carregando={alternando} onClick={() => void alternar(m)}>
              {acao === 'ligar' ? 'Ligar' : 'Desligar'}
            </Botao>
          )
        );
      }}
    />
  );
}
