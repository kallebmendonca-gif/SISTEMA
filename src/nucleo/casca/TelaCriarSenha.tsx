import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  LogoEscritorio,
  useAviso,
} from '../../design-system';
import { useAcessos } from '../acessos';
import { validarNovaSenha } from '../acessos/regrasSenha';
import { useConfiguracao } from '../configuracao';
import { useNavegacao } from '../navegacao';
import { ErroApi } from '../servicos/api/clienteApi';

export function TelaCriarSenha() {
  const { tema, modo, alternarModo } = useConfiguracao();
  const { concluirTrocaSenhaObrigatoria, sair } = useAcessos();
  const { irPara } = useNavegacao();
  const { notificar } = useAviso();

  const [novaSenha, definirNovaSenha] = useState('');
  const [confirmacao, definirConfirmacao] = useState('');
  const [erroNova, definirErroNova] = useState<string | undefined>();
  const [erroConfirmacao, definirErroConfirmacao] = useState<
    string | undefined
  >();
  const [erroGeral, definirErroGeral] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);
  const [saindo, definirSaindo] = useState(false);

  async function aoSalvar(evento: FormEvent) {
    evento.preventDefault();
    definirErroGeral(null);

    const validacao = validarNovaSenha(novaSenha, confirmacao);
    definirErroNova(validacao.erroNova);
    definirErroConfirmacao(validacao.erroConfirmacao);
    if (validacao.erroNova || validacao.erroConfirmacao) return;

    definirSalvando(true);
    try {
      await concluirTrocaSenhaObrigatoria(novaSenha);
      notificar({ tom: 'sucesso', titulo: 'Senha salva' });
      irPara('/');
    } catch (e) {
      if (e instanceof ErroApi) {
        if (e.campos?.nova) {
          definirErroNova(e.campos.nova);
        } else {
          definirErroGeral(e.mensagem);
        }
        notificar({ tom: 'perigo', titulo: e.mensagem });
      } else {
        const msg =
          e instanceof Error ? e.message : 'Não foi possível salvar a senha.';
        definirErroGeral(msg);
        notificar({ tom: 'perigo', titulo: msg });
      }
    } finally {
      definirSalvando(false);
    }
  }

  async function aoSair() {
    definirSaindo(true);
    try {
      await sair();
    } finally {
      definirSaindo(false);
      irPara('/login');
    }
  }

  return (
    <div className="min-h-screen bg-fundo text-texto flex flex-col">
      <header className="flex h-topo items-center justify-between border-b border-borda bg-superficie px-6">
        <div className="flex items-center gap-2.5">
          <LogoEscritorio logo={tema.logo} className="h-8 w-8" />
          <span className="font-titulo text-sm font-semibold text-texto">
            {tema.sigla}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Botao
            variante="fantasma"
            tamanho="sm"
            apenasIcone
            icone={modo === 'escuro' ? 'sun' : 'moon'}
            aria-label="Alternar tema"
            onClick={alternarModo}
          />
          <Botao
            variante="secundaria"
            tamanho="sm"
            icone="log-out"
            carregando={saindo}
            onClick={() => void aoSair()}
          >
            Sair
          </Botao>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Cartao>
            <CabecalhoCartao titulo="Criar senha" />
            <CorpoCartao>
              <form
                onSubmit={(e) => void aoSalvar(e)}
                noValidate
                className="space-y-4"
              >
                <Campo
                  rotulo="Nova senha"
                  tipo="senha"
                  obrigatorio
                  autoComplete="new-password"
                  valor={novaSenha}
                  aoMudar={(v) => {
                    definirNovaSenha(v);
                    if (erroNova) definirErroNova(undefined);
                    if (erroGeral) definirErroGeral(null);
                  }}
                  erro={erroNova}
                  placeholder="8 a 72 caracteres, letras e números"
                />

                <Campo
                  rotulo="Confirmar nova senha"
                  tipo="senha"
                  obrigatorio
                  autoComplete="new-password"
                  valor={confirmacao}
                  aoMudar={(v) => {
                    definirConfirmacao(v);
                    if (erroConfirmacao) definirErroConfirmacao(undefined);
                    if (erroGeral) definirErroGeral(null);
                  }}
                  erro={erroConfirmacao}
                  placeholder="Repita a nova senha"
                />

                {erroGeral && (
                  <p
                    role="alert"
                    className="rounded-padrao border border-perigo/30 bg-perigo-suave/50 px-3 py-2 text-sm text-perigo"
                  >
                    {erroGeral}
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <Botao
                    type="submit"
                    variante="primaria"
                    className="w-full"
                    carregando={salvando}
                  >
                    Salvar
                  </Botao>
                  <Botao
                    type="button"
                    variante="secundaria"
                    className="w-full"
                    carregando={saindo}
                    onClick={() => void aoSair()}
                  >
                    Sair
                  </Botao>
                </div>
              </form>
            </CorpoCartao>
          </Cartao>
        </div>
      </main>
    </div>
  );
}
