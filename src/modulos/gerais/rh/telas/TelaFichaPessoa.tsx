import { useMemo, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  LinhaDoTempo,
  Selo,
  Coluna,
  Colunas,
  NoTopo,
  TrilhaTopo,
} from '../../../../design-system';
import {
  useAcessos,
  usePermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { CartaoAcessoSistema } from '../componentes/CartaoAcessoSistema';
import { CartaoAgregados } from '../componentes/CartaoAgregados';
import { CartaoCadastroPessoa, CartaoDependentes } from '../componentes/CamposCadastroPessoa';
import { CartaoDadosPessoa } from '../componentes/CartaoDadosPessoa';
import {
  ModalSenhaProvisoria,
  type DadosSenhaProvisoriaModal,
} from '../componentes/ModalSenhaProvisoria';
import {
  ESTILO_SITUACAO_ACESSO,
  formatarEventoHistoricoEquipe,
  pessoaTemCargoSuperior,
} from '../servicos/regrasEquipe';
import {
  useCargosEquipe,
  useEquipe,
  usePessoaEquipe,
  useRegimesEquipe,
} from '../servicos/useEquipe';

export default function TelaFichaPessoa() {
  const { pessoaId } = useParametrosRota<{ pessoaId: string }>();
  const { irPara } = useNavegacao();
  const { regioesApi } = useAcessos();
  const usuarioAtual = useUsuarioAtual();

  const podeEditarEquipe = usePermissao('rh:equipe:editar');
  const podeEditarAcesso = usePermissao('rh:acesso:editar');
  const podeVerFolha = usePermissao('rh:folha:ver');
  const podeEditarFolha = usePermissao('rh:folha:editar');

  const {
    pessoa,
    carregando,
    erro,
    recarregar,
    editarPessoa,
    salvarAcesso,
    gerarSenhaProvisoria,
    desativarAcesso,
    reativarAcesso,
    salvarFolha,
    registrarPromocao,
    salvarCargo,
  } = usePessoaEquipe(pessoaId);

  const { regimes } = useRegimesEquipe(Boolean(pessoaId) && podeVerFolha);
  const {
    cargos,
    carregando: carregandoCargos,
    erro: erroCargos,
    recarregar: recarregarCargos,
  } = useCargosEquipe(Boolean(pessoaId) && (podeVerFolha || podeEditarAcesso));

  // quem pode ser o responsável (base + responsável)
  const { pessoas: equipe } = useEquipe();

  const [senhaProvisoriaModal, definirSenhaProvisoriaModal] =
    useState<DadosSenhaProvisoriaModal | null>(null);

  const eventosHistorico = useMemo(
    () => (pessoa?.historico ?? []).map(formatarEventoHistoricoEquipe),
    [pessoa?.historico],
  );

  if (carregando) {
    return <EstadoCarregando variante="ficha" />;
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
          <Botao variante="secundaria" onClick={() => irPara('/rh')}>
            Voltar
          </Botao>
        }
      />
    );
  }

  const estiloSituacao =
    ESTILO_SITUACAO_ACESSO[pessoa.situacaoAcesso] ??
    ESTILO_SITUACAO_ACESSO.sem_acesso;
  const ehProprioUsuario = usuarioAtual?.pessoaId === pessoa.id;
  const temPerfilSuperior = pessoaTemCargoSuperior(pessoa, cargos);
  const podeGerirPessoa = !temPerfilSuperior;

  return (
    <div className="space-y-6">
      <NoTopo
        lugar="titulo"
        semTopo={
          <Botao variante="fantasma" tamanho="sm" icone="arrow-left" onClick={() => irPara('/rh')}>
            Equipe
          </Botao>
        }
      >
        <TrilhaTopo
          trilha={['Início', 'Administrativo', 'RH', 'Equipe']}
          titulo={pessoa.nome}
          comoTitulo={false}
          aoVoltar={() => irPara('/rh')}
          rotuloVoltar="Voltar para Equipe"
        />
      </NoTopo>
      <Cartao className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">
                {pessoa.nome}
              </h1>
              <Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texto-suave tabular-nums">
              {(pessoa.folha?.cargo || pessoa.cargo) && (
                <>
                  <span className="font-medium text-texto">
                    {pessoa.folha?.cargo || pessoa.cargo}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {pessoa.cpf && <span>{pessoa.cpf}</span>}
              {pessoa.cpf && pessoa.email && <span aria-hidden="true">·</span>}
              {pessoa.email && <span>{pessoa.email}</span>}
            </div>
          </div>
        </div>
      </Cartao>

      <CartaoDadosPessoa
        pessoa={pessoa}
        podeEditar={podeEditarEquipe && podeGerirPessoa}
        aoSalvar={editarPessoa}
      />

      <Colunas>
        <Coluna>
          <CartaoCadastroPessoa grupo="origem" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
          <CartaoCadastroPessoa grupo="bancarios" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
        </Coluna>
        <Coluna>
          <CartaoCadastroPessoa grupo="documentos" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
          <CartaoDependentes pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
        </Coluna>
      </Colunas>

      <CartaoAcessoSistema
        pessoa={pessoa}
        cargosDisponiveis={cargos}
        carregandoCargos={carregandoCargos}
        erroCargos={erroCargos}
        aoRecarregarCargos={recarregarCargos}
        regioesDisponiveis={regioesApi}
        pessoasDisponiveis={equipe}
        podeEditarAcesso={podeEditarAcesso}
        ehProprioUsuario={ehProprioUsuario}
        temPerfilSuperior={temPerfilSuperior}
        aoSalvarCargo={salvarCargo}
        aoSalvarAcesso={salvarAcesso}
        aoGerarSenhaProvisoria={gerarSenhaProvisoria}
        aoDesativarAcesso={desativarAcesso}
        aoReativarAcesso={reativarAcesso}
        aoAbrirSenhaProvisoria={definirSenhaProvisoriaModal}
        regimesDisponiveis={regimes}
        podeVerFolha={podeVerFolha}
        podeEditarFolha={podeEditarFolha && podeGerirPessoa}
        aoSalvarFolha={salvarFolha}
        aoRegistrarPromocao={registrarPromocao}
      />

      <CartaoAgregados pessoaId={pessoa.id} />

      <Cartao>
        <CabecalhoCartao titulo="Histórico" />
        <CorpoCartao>
          {eventosHistorico.length === 0 ? (
            <p className="text-sm text-texto-suave">Sem registros</p>
          ) : (
            <LinhaDoTempo eventos={eventosHistorico} />
          )}
        </CorpoCartao>
      </Cartao>

      <ModalSenhaProvisoria
        dados={senhaProvisoriaModal}
        aoFechar={() => definirSenhaProvisoriaModal(null)}
      />
    </div>
  );
}
