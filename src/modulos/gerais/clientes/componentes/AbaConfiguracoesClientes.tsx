import { useEffect, useMemo, useState } from 'react';
import {
  CadastroMesa,
  Campo,
  CampoLeitura,
  CartaoEditavel,
  EstadoCarregando,
  EstadoErro,
  MesaFormulario,
  Selecao,
  useAviso,
  useModoEdicao,
} from '../../../../design-system';
import type { GrupoMesa } from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { PaginaConfiguracao } from '../../../../nucleo/casca/PaginaConfiguracao';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { useConfiguracaoClientes, useLocalidadesRegiao } from '../servicos/useClientes';
import type { Localidade, TipoDocumento } from '../tipos';

type Secao = 'tipos' | 'localidades' | 'express';

const GRUPOS: Array<GrupoMesa<Secao>> = [
  {
    titulo: 'Cadastros',
    secoes: [
      { id: 'tipos', rotulo: 'Tipos de documento', icone: 'file-text' },
      { id: 'localidades', rotulo: 'Localidades', icone: 'building' },
    ],
  },
  { titulo: 'Regras', secoes: [{ id: 'express', rotulo: 'Cadastro Express', icone: 'clock' }] },
];

export function AbaConfiguracoesClientes() {
  const { irPara } = useNavegacao();
  const podeEditar = usePermissao('clientes:configuracao:editar');
  const dados = useConfiguracaoClientes();

  return (
    <PaginaConfiguracao
      trilha={['Clientes']}
      aoVoltar={() => irPara('/clientes')}
      grupos={GRUPOS}
      carregando={dados.carregando}
      erro={dados.erro}
      aoTentarNovamente={() => void dados.recarregar()}
    >
      {(secao) =>
        secao === 'tipos' ? (
          <TiposDocumento tipos={dados.tiposDocumento} podeEditar={podeEditar} aoSalvar={dados.salvarTiposDocumento} />
        ) : secao === 'localidades' ? (
          <Localidades podeEditar={podeEditar} criar={dados.criarLocalidade} atualizar={dados.atualizarLocalidade} />
        ) : (
          <CadastroExpress dias={dados.reservaExpressDias} podeEditar={podeEditar} aoSalvar={dados.salvarReservaExpressDias} />
        )
      }
    </PaginaConfiguracao>
  );
}

interface TipoTela extends TipoDocumento {
  chave: string;
}
const tiposParaTela = (l: TipoDocumento[]): TipoTela[] => l.map((t, i) => ({ ...t, chave: t.id ?? `tipo-${i}` }));

function TiposDocumento({ tipos, podeEditar, aoSalvar }: { tipos: TipoDocumento[]; podeEditar: boolean; aoSalvar: (t: TipoDocumento[]) => Promise<TipoDocumento[]> }) {
  const { notificar } = useAviso();
  const salvos = useMemo(() => tiposParaTela(tipos), [tipos]);
  const edicao = useModoEdicao(salvos);

  const salvar = (mudanca: (a: TipoTela[]) => TipoTela[] = (a) => a): Promise<boolean> =>
    edicao.executarSalvamento(async (rascunho) => {
      const novos = await aoSalvar(mudanca(rascunho).map(({ chave: _chave, ...t }) => t));
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return tiposParaTela(novos);
    });

  return (
    <CadastroMesa
      titulo="Tipos de documento"
      tipo="Tipo"
      vazio="Nenhum tipo"
      lista="tipos_documento"
      chaveErro={(i) => `tipos_documento.${i}`}
      itens={edicao.editando ? edicao.rascunho : salvos}
      cartao={{ ...edicao, podeEditar, aoEditar: edicao.editar, aoCancelar: edicao.cancelar, aoSalvar: async () => void (await salvar()) }}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={edicao.atualizar}
      novo={(chave) => ({ chave, rotulo: '', ativo: true })}
      remover={(chave) => salvar((a) => a.filter((x) => x.chave !== chave))}
      linha={() => ({ icone: 'file-text' })}
    />
  );
}

interface LocalidadeTela {
  chave: string;
  rotulo: string;
  ativo: boolean;
  clientes?: number;
}
const localidadesParaTela = (l: Localidade[]): LocalidadeTela[] => l.map((x) => ({ chave: x.id, rotulo: x.nome, ativo: x.ativa, clientes: x.clientes }));

/** as localidades de uma região: cada uma é salva sozinha */
function Localidades({
  podeEditar,
  criar,
  atualizar,
}: {
  podeEditar: boolean;
  criar: (regiaoId: string, nome: string) => Promise<Localidade>;
  atualizar: (id: string, m: { nome?: string; ativa?: boolean }) => Promise<Localidade>;
}) {
  const { config } = useConfiguracao();
  const { notificar } = useAviso();
  const [regiao, definirRegiao] = useState(config.unidades[0]?.id ?? '');
  const { localidades, carregando, erro, recarregar } = useLocalidadesRegiao(regiao || undefined, { todas: true });
  const [salvos, definirSalvos] = useState<LocalidadeTela[]>([]);
  useEffect(() => definirSalvos(localidadesParaTela(localidades)), [localidades]);
  const edicao = useModoEdicao(salvos);

  async function salvar() {
    const { rascunho } = edicao;
    const i = rascunho.findIndex((x) => {
      const antes = salvos.find((s) => s.chave === x.chave);
      return !antes || antes.rotulo !== x.rotulo || antes.ativo !== x.ativo;
    });
    const x = rascunho[i];
    if (!x) return;
    const antes = salvos.find((s) => s.chave === x.chave);
    const nome = x.rotulo.trim();
    if (!nome) {
      edicao.definirErros({ [`localidades.${i}.rotulo`]: 'Informe o nome' });
      return;
    }
    const ok = await edicao.executarSalvamento(async () => {
      try {
        let nova: Localidade;
        if (antes) {
          nova = await atualizar(x.chave, { ...(nome !== antes.rotulo ? { nome } : {}), ...(x.ativo !== antes.ativo ? { ativa: x.ativo } : {}) });
        } else {
          nova = await criar(regiao, nome);
          if (!x.ativo) nova = await atualizar(nova.id, { ativa: false });
        }
        const [salva] = localidadesParaTela([nova]);
        const lista = [...salvos.filter((s) => s.chave !== x.chave), { ...salva, clientes: antes?.clientes ?? salva.clientes ?? 0 }];
        lista.sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
        definirSalvos(lista);
        return lista;
      } catch (e) {
        if (e instanceof ErroApi && e.campos?.nome) throw Object.assign(new Error(e.message), { campos: { [`localidades.${i}.rotulo`]: e.campos.nome } });
        throw e;
      }
    });
    if (ok) notificar({ tom: 'sucesso', titulo: antes ? 'Localidade salva' : 'Localidade adicionada' });
  }

  const seletor = (
    <Selecao
      aria-label={config.escritorio.rotulos.unidade ?? 'Região'}
      className="min-w-40 flex-1"
      valor={regiao}
      aoMudar={definirRegiao}
      disabled={edicao.editando}
      opcoes={config.unidades.map((u) => ({ valor: u.id, rotulo: u.nome }))}
    />
  );
  if (erro) return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  if (carregando && localidades.length === 0) return <EstadoCarregando />;

  return (
    <CadastroMesa
      key={regiao}
      titulo="Localidades"
      tipo="Localidade"
      genero="f"
      vazio="Nenhuma localidade"
      lista="localidades"
      filtro={seletor}
      itens={edicao.editando ? edicao.rascunho : salvos}
      cartao={{ ...edicao, podeEditar: podeEditar && Boolean(regiao), aoEditar: edicao.editar, aoCancelar: edicao.cancelar, aoSalvar: salvar }}
      erros={edicao.erros}
      limparErro={edicao.limparErro}
      mudarLista={edicao.atualizar}
      novo={(chave) => ({ chave, rotulo: '', ativo: true })}
      linha={(x) => ({ apoio: typeof x.clientes === 'number' ? `${x.clientes.toLocaleString('pt-BR')} ${x.clientes === 1 ? 'cliente' : 'clientes'}` : undefined })}
      leitura={(x) => (
        <>
          <CampoLeitura rotulo={config.escritorio.rotulos.unidade ?? 'Região'} valor={config.unidades.find((u) => u.id === regiao)?.nome} />
          {typeof x.clientes === 'number' && <CampoLeitura rotulo="Clientes" valor={x.clientes.toLocaleString('pt-BR')} tabular />}
        </>
      )}
    />
  );
}

function CadastroExpress({ dias, podeEditar, aoSalvar }: { dias: number; podeEditar: boolean; aoSalvar: (dias: number) => Promise<unknown> }) {
  const { notificar } = useAviso();
  const edicao = useModoEdicao(String(dias));

  async function salvar() {
    const numero = Number(edicao.rascunho);
    if (!Number.isInteger(numero) || numero < 1 || numero > 365) {
      edicao.definirErros({ reserva_express_dias: 'Informe um número inteiro entre 1 e 365.' });
      return;
    }
    await edicao.executarSalvamento(async () => {
      await aoSalvar(numero);
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      return String(numero);
    });
  }

  return (
    <MesaFormulario>
      <CartaoEditavel
        {...edicao}
        titulo="Cadastro Express"
        podeEditar={podeEditar}
        aoEditar={edicao.editar}
        aoCancelar={edicao.cancelar}
        aoSalvar={salvar}
        leitura={<CampoLeitura rotulo="Reserva (dias)" valor={String(dias)} tabular />}
        edicao={
          <Campo
            rotulo="Reserva (dias)"
            tipo="numero"
            min={1}
            max={365}
            className="max-w-48"
            disabled={edicao.salvando}
            valor={edicao.rascunho}
            aoMudar={(v) => {
              edicao.atualizar(v);
              edicao.limparErro('reserva_express_dias');
            }}
            erro={edicao.erros.reserva_express_dias}
          />
        }
      />
    </MesaFormulario>
  );
}
