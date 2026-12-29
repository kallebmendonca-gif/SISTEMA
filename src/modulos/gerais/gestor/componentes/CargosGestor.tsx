import { useMemo } from 'react';
import { Alternador, Campo, CampoLeitura, MesaRegistros, Selecao, useAviso } from '../../../../design-system';
import { normalizarTexto } from '../../../../design-system/utilitarios/regrasCampo';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { MANIFESTOS_MODULOS } from '../../../../nucleo/modulos/registro';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import type { CargoApi, OrigemCliente, PayloadEditarCargoApi } from '../../../../nucleo/tipos';
import { ESTILO_ORIGEM, OPCOES_ORIGEM } from '../../clientes/servicos/codigosClientes';
import { compactarPermissoesPerfil, expandirPermissoesPerfil, montarCatalogoPermissoes, permissoesPerfilIguais } from '../servicos/regrasGestor';
import { useCargosGestor } from '../servicos/useGestor';
import { PermissoesEdicao, PermissoesLeitura, type PermissoesMarcadas } from './PermissoesCargo';

interface CargoMesa {
  chave: string;
  nome: string;
  origem: OrigemCliente | '';
  folha: boolean;
  ativo: boolean;
  marcadas: PermissoesMarcadas;
  pessoas: number;
  /** o cargo Gestor, ou um que quem edita não pode dar */
  travado: boolean;
}

const plural = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/** os cargos: quem os ocupa e o que cada um pode */
export function CargosGestor({ podeEditar }: { podeEditar: boolean }) {
  const { notificar } = useAviso();
  const { config } = useConfiguracao();
  const { cargos, carregando, erro, recarregar, criarCargo, editarCargo } = useCargosGestor(true);
  const catalogo = useMemo(() => montarCatalogoPermissoes(MANIFESTOS_MODULOS, config), [config]);
  const itens = useMemo(
    () =>
      cargos.map((c: CargoApi): CargoMesa => ({
        chave: c.id,
        nome: c.nome,
        origem: c.origem ?? '',
        folha: c.folha,
        ativo: c.ativo,
        marcadas: expandirPermissoesPerfil(c.permissoes, catalogo),
        pessoas: c.pessoas ?? 0,
        travado: Boolean(c.sistema) || c.pode_dar === false,
      })),
    [cargos, catalogo],
  );
  const mudouPermissoes = (a: CargoMesa, b: CargoMesa) =>
    !permissoesPerfilIguais(compactarPermissoesPerfil(a.marcadas, catalogo), compactarPermissoesPerfil(b.marcadas, catalogo));

  async function salvar(c: CargoMesa, ehNovo: boolean) {
    const nome = normalizarTexto(c.nome);
    if (!nome) throw new ErroApi(400, 'dados_invalidos', 'Informe o nome.', { campos: { nome: 'Informe o nome.' } });
    const permissoes = compactarPermissoesPerfil(c.marcadas, catalogo);
    if (ehNovo) {
      const criado = await criarCargo({ nome, origem: c.origem || null, folha: c.folha, permissoes });
      notificar({ tom: 'sucesso', titulo: 'Cargo criado' });
      return 'id' in criado ? criado.id : criado.cargoId;
    }
    const antes = itens.find((x) => x.chave === c.chave)!;
    const mudanca: PayloadEditarCargoApi = {};
    if (nome !== normalizarTexto(antes.nome)) mudanca.nome = nome;
    if (c.origem !== antes.origem) mudanca.origem = c.origem || null;
    if (c.folha !== antes.folha) mudanca.folha = c.folha;
    if (c.ativo !== antes.ativo) mudanca.ativo = c.ativo;
    if (mudouPermissoes(c, antes)) mudanca.permissoes = permissoes;
    if (Object.keys(mudanca).length) await editarCargo(c.chave, mudanca);
    notificar({ tom: 'sucesso', titulo: 'Cargo atualizado' });
    return c.chave;
  }

  return (
    <MesaRegistros<CargoMesa>
      titulo="Cargos"
      tipo="Cargo"
      vazio="Nenhum cargo"
      detalheLargo
      itens={itens}
      carregando={carregando}
      erro={erro}
      aoTentarNovamente={() => void recarregar()}
      podeEditar={podeEditar}
      editavel={(c) => !c.travado}
      novo={() => ({ nome: '', origem: '', folha: true, ativo: true, marcadas: {}, pessoas: 0, travado: false })}
      salvar={salvar}
      confirmar={(c, antes) => (antes.pessoas > 0 && mudouPermissoes(c, antes) ? `Muda o que ${plural(antes.pessoas)} pode${antes.pessoas === 1 ? '' : 'm'} fazer` : null)}
      linha={(c) => ({ titulo: c.nome, apoio: c.pessoas || undefined, inativo: !c.ativo })}
      destaque={(c) => <p className="text-sm opacity-80">{c.pessoas ? plural(c.pessoas) : 'Ninguém neste cargo'}</p>}
      leitura={(c) => (
        <>
          <div className="grid grid-cols-2 gap-4">
            <CampoLeitura rotulo="Atribuição" valor={c.folha ? 'Pela folha' : 'Pelo acesso ao sistema'} />
            <CampoLeitura rotulo="Origem dos clientes" valor={c.origem ? ESTILO_ORIGEM[c.origem].rotulo : 'Não faz cadastro'} />
          </div>
          <PermissoesLeitura catalogo={catalogo} marcadas={c.marcadas} />
        </>
      )}
      edicao={(c, ed) => (
        <>
          <Campo rotulo="Nome" obrigatorio autoFocus disabled={ed.salvando} valor={c.nome} aoMudar={(nome) => ed.mudar({ nome })} erro={ed.erro('nome')} />
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            <Selecao
              rotulo="Atribuição"
              disabled={ed.salvando}
              valor={c.folha ? 'folha' : 'acesso'}
              aoMudar={(v) => ed.mudar({ folha: v === 'folha' })}
              opcoes={[
                { valor: 'folha', rotulo: 'Pela folha' },
                { valor: 'acesso', rotulo: 'Pelo acesso ao sistema' },
              ]}
              erro={ed.erro('folha')}
            />
            <Selecao
              rotulo="Origem dos clientes"
              disabled={ed.salvando}
              valor={c.origem}
              aoMudar={(v) => ed.mudar({ origem: v as OrigemCliente | '' })}
              opcoes={[{ valor: '', rotulo: 'Não faz cadastro' }, ...OPCOES_ORIGEM.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))]}
              erro={ed.erro('origem')}
            />
          </div>
          {c.chave !== 'novo' && <Alternador rotulo="Ativo" ligado={c.ativo} desabilitado={ed.salvando} aoMudar={(ativo) => ed.mudar({ ativo })} />}
          <PermissoesEdicao catalogo={catalogo} marcadas={c.marcadas} desabilitado={ed.salvando} erro={ed.erro('permissoes')} aoMudar={(marcadas) => ed.mudar({ marcadas })} />
        </>
      )}
    />
  );
}
