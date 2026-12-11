import {
  Botao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  ModeloFicha,
  QuadroVinculo,
  Selo,
  formatarDataBr,
  formatarMoedaBrl,
  useAviso,
} from '../../../../design-system';
import {
  SePode,
  useAcessos,
  usePermissao,
} from '../../../../nucleo/acessos';
import { useConfiguracao } from '../../../../nucleo/configuracao';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import type { TipoVinculoChave } from '../../../../nucleo/tipos';
import { usePessoaEquipe } from '../servicos/useEquipe';

export default function TelaFichaPessoa() {
  const { pessoaId } = useParametrosRota<{ pessoaId: string }>();
  const {
    pessoa,
    carregando,
    salvandoVinculo,
    erro,
    recarregar,
    alterarVinculo,
  } = usePessoaEquipe(pessoaId);
  const { irPara } = useNavegacao();
  const { perfis, recarregarAcessos } = useAcessos();
  const { config } = useConfiguracao();
  const { notificar } = useAviso();

  const podeEditarSistema = usePermissao('rh:acesso:editar');
  const podeEditarServidor = usePermissao('rh:servidor:editar');
  const podeEditarFolha = usePermissao('rh:folha:editar');
  const podeEditarParceiro = usePermissao('rh:parceiro:editar');

  const podeVerSistema = usePermissao('rh:acesso:ver');
  const podeVerServidor = usePermissao('rh:servidor:ver');
  const podeVerFolha = usePermissao('rh:folha:ver');
  const podeVerParceiro = usePermissao('rh:parceiro:ver');
  const podeVerAlgumQuadro =
    podeVerSistema || podeVerServidor || podeVerFolha || podeVerParceiro;

  async function lidarAlternancia(
    tipo: TipoVinculoChave,
    ligar: boolean,
    rotulo: string,
  ) {
    try {
      await alterarVinculo(tipo, ligar ? 'ativo' : 'desativado');
      if (tipo === 'sistema') {
        await recarregarAcessos();
      }
      notificar({
        tom: 'sucesso',
        titulo: `${rotulo} ${ligar ? 'ativado' : 'desativado'}`,
      });
    } catch (e) {
      notificar({
        tom: 'perigo',
        titulo:
          e instanceof Error ? e.message : `Erro ao alterar ${rotulo}`,
      });
    }
  }

  if (carregando) {
    return <EstadoCarregando variante="ficha" quantidade={4} />;
  }

  if (erro) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  }

  if (!pessoa) {
    return (
      <EstadoVazio
        icone="user"
        titulo="Pessoa não encontrada"
        acao={
          <Botao
            variante="secundaria"
            icone="arrow-left"
            onClick={() => irPara('/rh')}
          >
            Voltar
          </Botao>
        }
      />
    );
  }

  const nomesPerfis = (pessoa.vinculos.sistema?.perfis ?? []).map(
    (id) => perfis.find((pf) => pf.id === id)?.nome ?? id,
  );
  const nomesUnidades = (pessoa.vinculos.sistema?.unidades ?? []).map(
    (id) => config.unidades.find((u) => u.id === id)?.nome ?? id,
  );
  const nomeUnidadeParceiro = pessoa.vinculos.parceiro
    ? config.unidades.find((u) => u.id === pessoa.vinculos.parceiro?.unidade)
        ?.nome ?? pessoa.vinculos.parceiro.unidade
    : '—';

  return (
    <ModeloFicha
      titulo={pessoa.nome}
      metadados={[
        `CPF ${pessoa.cpf}`,
        pessoa.telefone ? `Tel. ${pessoa.telefone}` : 'Sem telefone',
        pessoa.email ?? 'Sem e-mail',
      ]}
      aoVoltar={() => irPara('/rh')}
      rotuloVoltar="RH — Equipe"
      selos={
        <Selo tom="neutro" icone="building">
          {config.escritorio.nome}
        </Selo>
      }
    >
      {!podeVerAlgumQuadro ? (
        <EstadoVazio icone="shield" titulo="Sem vínculos visíveis" />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SePode permissao="rh:acesso:ver">
            <QuadroVinculo
              titulo="Acesso ao sistema"
              icone="key"
              estado={pessoa.vinculos.sistema?.estado ?? 'desativado'}
              podeAlterar={podeEditarSistema}
              carregando={salvandoVinculo === 'sistema'}
              aoAlternar={(ligar) =>
                void lidarAlternancia('sistema', ligar, 'Acesso ao sistema')
              }
            >
              {pessoa.vinculos.sistema && (
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-texto-suave">E-mail</dt>
                    <dd className="mt-0.5 font-medium text-texto">
                      {pessoa.vinculos.sistema.emailLogin}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Perfis</dt>
                    <dd className="mt-0.5 font-medium text-texto">
                      {nomesPerfis.join(', ') || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-texto-suave">
                      {config.escritorio.rotulos.unidades ?? 'Unidades'}
                    </dt>
                    <dd className="mt-0.5 text-texto">
                      {nomesUnidades.join(' · ') || '—'}
                    </dd>
                  </div>
                </dl>
              )}
            </QuadroVinculo>
          </SePode>

          <SePode permissao="rh:servidor:ver">
            <QuadroVinculo
              titulo="Acesso ao servidor"
              icone="server"
              estado={pessoa.vinculos.servidor?.estado ?? 'desativado'}
              podeAlterar={podeEditarServidor}
              carregando={salvandoVinculo === 'servidor'}
              aoAlternar={(ligar) =>
                void lidarAlternancia('servidor', ligar, 'Acesso ao servidor')
              }
            >
              {pessoa.vinculos.servidor && (
                <dl className="grid grid-cols-1 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-texto-suave">Usuário de rede</dt>
                    <dd className="mt-0.5 font-mono text-texto">
                      {pessoa.vinculos.servidor.usuarioRede}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Pastas</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {pessoa.vinculos.servidor.pastas.map((pasta) => (
                        <Selo key={pasta} tom="neutro" icone="folder">
                          {pasta}
                        </Selo>
                      ))}
                    </dd>
                  </div>
                </dl>
              )}
            </QuadroVinculo>
          </SePode>

          <SePode permissao="rh:folha:ver">
            <QuadroVinculo
              titulo="Folha de pagamento"
              icone="wallet"
              estado={pessoa.vinculos.folha?.estado ?? 'desativado'}
              podeAlterar={podeEditarFolha}
              carregando={salvandoVinculo === 'folha'}
              aoAlternar={(ligar) =>
                void lidarAlternancia('folha', ligar, 'Folha de pagamento')
              }
            >
              {pessoa.vinculos.folha && (
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-texto-suave">Cargo</dt>
                    <dd className="mt-0.5 font-medium text-texto">
                      {pessoa.vinculos.folha.cargo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Admissão</dt>
                    <dd className="mt-0.5 text-texto tabular-nums">
                      {formatarDataBr(pessoa.vinculos.folha.admissao)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Salário</dt>
                    <dd className="mt-0.5 font-medium text-texto tabular-nums">
                      {typeof pessoa.vinculos.folha.salarioReferencia === 'number'
                        ? formatarMoedaBrl(pessoa.vinculos.folha.salarioReferencia)
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">Chave Pix</dt>
                    <dd className="mt-0.5 text-texto tabular-nums">
                      {pessoa.vinculos.folha.chavePix ?? '—'}
                    </dd>
                  </div>
                </dl>
              )}
            </QuadroVinculo>
          </SePode>

          <SePode permissao="rh:parceiro:ver">
            <QuadroVinculo
              titulo="Parceiro"
              icone="handshake"
              estado={pessoa.vinculos.parceiro?.estado ?? 'desativado'}
              podeAlterar={podeEditarParceiro}
              carregando={salvandoVinculo === 'parceiro'}
              aoAlternar={(ligar) =>
                void lidarAlternancia('parceiro', ligar, 'Parceiro')
              }
            >
              {pessoa.vinculos.parceiro && (
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-texto-suave">Modalidade</dt>
                    <dd className="mt-0.5 font-medium text-texto capitalize">
                      {pessoa.vinculos.parceiro.tipo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-texto-suave">
                      {config.escritorio.rotulos.unidade ?? 'Unidade'}
                    </dt>
                    <dd className="mt-0.5 text-texto">{nomeUnidadeParceiro}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-texto-suave">Comissão</dt>
                    <dd className="mt-0.5 text-texto">
                      {pessoa.vinculos.parceiro.comissaoPadrao ?? 'Padrão'}
                    </dd>
                  </div>
                </dl>
              )}
            </QuadroVinculo>
          </SePode>
        </div>
      )}
    </ModeloFicha>
  );
}
