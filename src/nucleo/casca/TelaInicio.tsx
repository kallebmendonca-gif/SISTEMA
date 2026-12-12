import {
  Botao,
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  Icone,
  Kpi,
} from '../../design-system';
import {
  useContadorPendentesApp,
  useListaClientes,
} from '../../modulos/gerais/clientes/servicos/useClientes';
import { usePermissao, useUsuarioAtual } from '../acessos';
import { useConfiguracao } from '../configuracao';
import { useModulos } from '../modulos/pontos-extensao';
import { useNavegacao } from '../navegacao';

export function TelaInicio() {
  const { config } = useConfiguracao();
  const usuario = useUsuarioAtual();
  const { itensMenu } = useModulos();
  const { irPara } = useNavegacao();

  const podeVerClientes = usePermissao('clientes:cliente:ver');
  const podeCriarCliente = usePermissao('clientes:cliente:criar');
  const podeValidarApp = usePermissao('clientes:validacao-app:executar');

  const pendentesApp = useContadorPendentesApp(podeValidarApp);

  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo={primeiroNome ? `Olá, ${primeiroNome}` : 'Início'}
        descricao={config.escritorio.nome}
        acoes={
          podeCriarCliente ? (
            <Botao
              variante="primaria"
              tamanho="sm"
              icone="plus"
              onClick={() => irPara('/clientes/novo')}
            >
              Cadastrar cliente
            </Botao>
          ) : undefined
        }
      />

      {(podeVerClientes || podeValidarApp) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {podeVerClientes && (
            <ResumoClientesInicio aoAbrir={() => irPara('/clientes')} />
          )}

          {podeValidarApp && (
            <button
              type="button"
              onClick={() => irPara('/clientes')}
              className="text-left cursor-pointer"
            >
              <Kpi
                rotulo="Validação do APP"
                valor={pendentesApp}
                descricao={
                  pendentesApp === 1
                    ? 'cadastro aguardando análise'
                    : 'cadastros aguardando análise'
                }
                icone="check-circle"
                tom={pendentesApp > 0 ? 'alerta' : 'sucesso'}
              />
            </button>
          )}
        </div>
      )}

      {itensMenu.length > 0 && (
        <Cartao>
          <CabecalhoCartao titulo="Acesso rápido" />
          <CorpoCartao>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {itensMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => irPara(item.caminho)}
                  className="flex items-center justify-between gap-3 rounded-padrao border border-borda bg-superficie-elevada/40 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-superficie-elevada cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icone
                      nome={item.icone}
                      tamanho={17}
                      className="shrink-0 text-primaria"
                    />
                    <span className="font-medium text-texto truncate">
                      {item.rotulo}
                    </span>
                  </div>
                  <Icone
                    nome="arrow-right"
                    tamanho={15}
                    className="shrink-0 text-texto-suave"
                  />
                </button>
              ))}
            </div>
          </CorpoCartao>
        </Cartao>
      )}
    </div>
  );
}

function ResumoClientesInicio({ aoAbrir }: { aoAbrir: () => void }) {
  const { total, carregando, erro, recarregar } = useListaClientes({
    situacao: 'ativo',
    pagina: 1,
    porPagina: 1,
  });

  if (carregando) {
    return <EstadoCarregando variante="cartoes" quantidade={1} />;
  }

  if (erro) {
    return <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />;
  }

  return (
    <button
      type="button"
      onClick={aoAbrir}
      className="text-left cursor-pointer"
    >
      <Kpi
        rotulo="Clientes"
        valor={total}
        descricao={total === 1 ? 'cliente ativo' : 'clientes ativos'}
        icone="users"
        tom="marca"
      />
    </button>
  );
}
