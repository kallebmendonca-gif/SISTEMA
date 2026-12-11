import {
  Botao,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  LogoEscritorio,
  Selecao,
  Selo,
} from '../../design-system';
import { useAcessos } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';

export function TelaLoginMock() {
  const { config, tema, temasDisponiveis, modo, alternarModo, selecionarTema } =
    useConfiguracao();
  const { usuariosDisponiveis, perfis, carregando, selecionarUsuario } =
    useAcessos();
  const { irPara } = useNavegacao();

  function entrarComo(pessoaId: string) {
    selecionarUsuario(pessoaId);
    irPara('/');
  }

  return (
    <div className="min-h-screen bg-fundo text-texto flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LogoEscritorio logo={tema.logo} className="h-10 w-10 shrink-0" />
            <h1 className="font-titulo text-xl font-semibold text-texto">
              {tema.nomeEscritorio}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-44">
              <Selecao
                aria-label="Escritório"
                valor={tema.id}
                aoMudar={(id) => void selecionarTema(id)}
                opcoes={temasDisponiveis.map((t) => ({
                  valor: t.id,
                  rotulo: t.nomeEscritorio,
                }))}
              />
            </div>
            <Botao
              variante="secundaria"
              apenasIcone
              icone={modo === 'escuro' ? 'sun' : 'moon'}
              aria-label="Alternar modo"
              onClick={alternarModo}
            />
          </div>
        </div>

        <Cartao>
          <CabecalhoCartao titulo="Entrar" />
          <CorpoCartao>
            {carregando ? (
              <EstadoCarregando variante="linhas" quantidade={5} />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {usuariosDisponiveis.map((usuario) => {
                  const nomesPerfis = usuario.perfis
                    .map((id) => perfis.find((p) => p.id === id)?.nome ?? id)
                    .join(', ');
                  const nomesUnidades = usuario.unidades
                    .map(
                      (id) =>
                        config.unidades.find((u) => u.id === id)?.nome ?? id,
                    )
                    .join(', ');

                  return (
                    <button
                      key={usuario.pessoaId}
                      type="button"
                      onClick={() => entrarComo(usuario.pessoaId)}
                      className="flex flex-col items-start gap-1.5 rounded-padrao border border-borda bg-superficie p-4 text-left transition-colors hover:border-primaria hover:bg-superficie-elevada/50"
                    >
                      <span className="text-sm font-semibold text-texto">
                        {usuario.nome}
                      </span>
                      <Selo tom="info" icone="shield">
                        {nomesPerfis}
                      </Selo>
                      <span className="text-xs text-texto-suave">
                        {usuario.emailLogin}
                      </span>
                      <span className="text-xs text-texto-suave">
                        {nomesUnidades}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CorpoCartao>
        </Cartao>
      </div>
    </div>
  );
}
