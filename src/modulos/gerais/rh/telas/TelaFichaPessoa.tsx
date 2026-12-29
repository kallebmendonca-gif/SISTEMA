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
  ModeloFicha,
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

  const [aba, definirAba] = useState('dados');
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
          <Botao variante="secundaria" onClick={() => irPara('/administrativo')}>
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
    <ModeloFicha
      titulo={pessoa.nome}
      selos={<Selo tom={estiloSituacao.tom}>{estiloSituacao.rotulo}</Selo>}
      dados={[
        { rotulo: 'Cargo', valor: pessoa.folha?.cargo || pessoa.cargo },
        { rotulo: 'CPF', valor: pessoa.cpf },
        { rotulo: 'E-mail', valor: pessoa.email },
      ]}
      aoVoltar={() => irPara('/administrativo')}
      rotuloVoltar="Equipe"
      abas={{
        ativa: aba,
        aoSelecionar: definirAba,
        itens: [
          { id: 'dados', rotulo: 'Dados', icone: 'user' },
          { id: 'acesso', rotulo: podeVerFolha ? 'Acesso e folha' : 'Acesso', icone: 'shield-check' },
          { id: 'agregados', rotulo: 'Agregados', icone: 'users' },
          { id: 'historico', rotulo: 'Histórico', icone: 'clock' },
        ],
      }}
    >
      {aba === 'dados' && (
        <>
      <CartaoDadosPessoa
        pessoa={pessoa}
        podeEditar={podeEditarEquipe && podeGerirPessoa}
        aoSalvar={editarPessoa}
      />

      <Colunas>
        <Coluna>
          <CartaoCadastroPessoa grupo="origem" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
        </Coluna>
        <Coluna>
          <CartaoCadastroPessoa grupo="bancarios" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
        </Coluna>
        <Coluna>
          <CartaoCadastroPessoa grupo="documentos" pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
          <CartaoDependentes pessoa={pessoa} podeEditar={podeEditarEquipe && podeGerirPessoa} aoSalvar={editarPessoa} />
        </Coluna>
      </Colunas>
        </>
      )}

      {aba === 'acesso' && (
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
      )}

      {aba === 'agregados' && <CartaoAgregados pessoaId={pessoa.id} />}

      {aba === 'historico' && (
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
      )}

      <ModalSenhaProvisoria
        dados={senhaProvisoriaModal}
        aoFechar={() => definirSenhaProvisoriaModal(null)}
      />
    </ModeloFicha>
  );
}
