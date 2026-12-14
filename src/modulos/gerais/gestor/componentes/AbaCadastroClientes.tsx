import { useMemo } from 'react';
import {
  Alternador,
  CampoLeitura,
  CartaoEditavel,
  ListaCamposLeitura,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useModulos } from '../../../../nucleo/modulos/pontos-extensao';
import { requisitarApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { SetorCadastro } from '../../../../nucleo/tipos';

/** o botão Cadastrar cliente: o gestor abre por setor; sem setor aberto, o botão sai */
export function AbaCadastroClientes({ podeEditar }: { podeEditar: boolean }) {
  const { config } = useConfiguracao();
  const { modulosAtivos } = useModulos();
  const { recarregarSessao } = useAcessos();
  const { notificar } = useAviso();

  const setores = useMemo(
    () =>
      (
        [
          { id: 'defeso', rotulo: config.escritorio.rotulos.defeso ?? 'Defeso' },
          { id: 'previdenciario', rotulo: 'Previdenciário' },
        ] as Array<{ id: SetorCadastro; rotulo: string }>
      ).filter((s) => modulosAtivos.some((m) => m.id === s.id)),
    [config.escritorio.rotulos.defeso, modulosAtivos],
  );
  const salvos = config.clientes.cadastroManual;
  const edicao = useModoEdicao(salvos);

  async function salvar() {
    await edicao.executarSalvamento(async (abertos) => {
      // setor de módulo desligado fica como estava
      const fora = salvos.filter((s) => !setores.some((x) => x.id === s));
      await requisitarApi('/clientes/cadastro-manual', { metodo: 'PUT', corpo: { setores: [...fora, ...abertos] } });
      notificar({ tom: 'sucesso', titulo: 'Cadastro de clientes salvo' });
      await recarregarSessao();
      return abertos;
    });
  }

  return (
    <CartaoEditavel
      titulo="Cadastrar cliente"
      podeEditar={podeEditar}
      editando={edicao.editando}
      outroEmEdicao={edicao.outroEmEdicao}
      mudou={edicao.mudou}
      salvando={edicao.salvando}
      erroGeral={edicao.erroGeral}
      aoEditar={edicao.editar}
      aoCancelar={edicao.cancelar}
      aoSalvar={salvar}
      leitura={
        <ListaCamposLeitura colunas={2}>
          {setores.map((s) => (
            <CampoLeitura key={s.id} rotulo={s.rotulo} valor={salvos.includes(s.id) ? 'Ativo' : 'Inativo'} />
          ))}
        </ListaCamposLeitura>
      }
      edicao={
        <div className="flex flex-col gap-3">
          {setores.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-borda px-3 py-2.5">
              <span className="text-sm text-texto">{s.rotulo}</span>
              <Alternador
                ariaLabel={s.rotulo}
                ligado={edicao.rascunho.includes(s.id)}
                desabilitado={edicao.salvando}
                aoMudar={(ligado) =>
                  edicao.atualizar((atual) =>
                    ligado ? [...atual.filter((x) => x !== s.id), s.id] : atual.filter((x) => x !== s.id),
                  )
                }
              />
            </div>
          ))}
        </div>
      }
    />
  );
}
