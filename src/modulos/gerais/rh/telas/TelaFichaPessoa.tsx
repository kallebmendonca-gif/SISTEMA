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
} from '../../../../design-system';
import {
  useAcessos,
  usePermissao,
  useUsuarioAtual,
} from '../../../../nucleo/acessos';
import { useNavegacao, useParametrosRota } from '../../../../nucleo/navegacao';
import { CartaoAcessoSistema } from '../componentes/CartaoAcessoSistema';
import { CartaoDadosPessoa } from '../componentes/CartaoDadosPessoa';
import { CartaoFolhaPessoa } from '../componentes/CartaoFolhaPessoa';
import { CartaoParceiroPessoa } from '../componentes/CartaoParceiroPessoa';
import {
  ModalSenhaProvisoria,
  type DadosSenhaProvisoriaModal,
} from '../componentes/ModalSenhaProvisoria';
import {
  ESTILO_SITUACAO_ACESSO,
  formatarEventoHistoricoEquipe,
  pessoaTemPerfilSuperior,
} from '../servicos/regrasEquipe';
import {
  useCargosEquipe,
  usePerfisEquipe,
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
  const podeVerParceiro = usePermissao('rh:parceiro:ver');
  const podeEditarParceiro = usePermissao('rh:parceiro:editar');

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
    salvarParceiro,
  } = usePessoaEquipe(pessoaId);

  const {
    perfis,
    carregando: carregandoPerfis,
    erro: erroPerfis,
    recarregar: recarregarPerfis,
  } = usePerfisEquipe(Boolean(pessoaId));

  const { regimes } = useRegimesEquipe(Boolean(pessoaId) && podeVerFolha);
  const { cargos } = useCargosEquipe(Boolean(pessoaId) && podeVerFolha);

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
  const temPerfilSuperior = pessoaTemPerfilSuperior(pessoa, perfis);
  const podeGerirPessoa = !temPerfilSuperior;

  const mostrarSeloFolha = Boolean(
    pessoa.folha ? !pessoa.folha.desligamento : pessoa.naFolha,
  );
  const mostrarSeloParceiro = Boolean(
    pessoa.parceiro
      ? pessoa.parceiro.ativo
      : pessoa.parceiroTipo && pessoa.parceiroAtivo,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-borda bg-superficie p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <Botao
              variante="fantasma"
              tamanho="sm"
              icone="arrow-left"
              onClick={() => irPara('/rh')}
              className="-ml-2"
            >
              Equipe
            </Botao>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-titulo text-2xl font-semibold tracking-tight text-texto">
                {pessoa.nome}
              </h1>
              <Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>
              {mostrarSeloFolha && <Selo tom="sucesso">Folha</Selo>}
              {mostrarSeloParceiro && <Selo tom="info">Parceiro</Selo>}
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
      </div>

      <CartaoDadosPessoa
        pessoa={pessoa}
        podeEditar={podeEditarEquipe && podeGerirPessoa}
        aoSalvar={editarPessoa}
      />

      <CartaoAcessoSistema
        pessoa={pessoa}
        perfisDisponiveis={perfis}
        carregandoPerfis={carregandoPerfis}
        erroPerfis={erroPerfis}
        aoRecarregarPerfis={recarregarPerfis}
        regioesDisponiveis={regioesApi}
        podeEditarAcesso={podeEditarAcesso}
        ehProprioUsuario={ehProprioUsuario}
        temPerfilSuperior={temPerfilSuperior}
        aoSalvarAcesso={salvarAcesso}
        aoGerarSenhaProvisoria={gerarSenhaProvisoria}
        aoDesativarAcesso={desativarAcesso}
        aoReativarAcesso={reativarAcesso}
        aoAbrirSenhaProvisoria={definirSenhaProvisoriaModal}
      />

      {podeVerFolha && (
        <CartaoFolhaPessoa
          folha={pessoa.folha}
          cargosDisponiveis={cargos}
          regioesDisponiveis={regioesApi}
          regimesDisponiveis={regimes}
          podeEditar={podeEditarFolha && podeGerirPessoa}
          aoSalvarFolha={salvarFolha}
          aoRegistrarPromocao={registrarPromocao}
        />
      )}

      {podeVerParceiro && (
        <CartaoParceiroPessoa
          parceiro={pessoa.parceiro}
          regioesDisponiveis={regioesApi}
          podeEditar={podeEditarParceiro && podeGerirPessoa}
          aoSalvarParceiro={salvarParceiro}
        />
      )}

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
