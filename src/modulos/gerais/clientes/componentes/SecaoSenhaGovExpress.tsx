import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoCartao,
  Campo,
  Cartao,
  CorpoCartao,
  Selecao,
  Selo,
  useAviso,
} from '../../../../design-system';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import {
  OPCOES_NIVEL_GOV,
  OPCOES_SITUACAO_GOV,
} from '../servicos/codigosClientes';
import type { NivelGov, SituacaoGov } from '../tipos';

const MASCARA_OCULTA = '••••••••';

interface PropriedadesSecaoSenhaGovExpress {
  expressId: string;
  govConferidoInicial: boolean;
  valorEditado: string;
  alterada: boolean;
  nivel: NivelGov;
  situacao: SituacaoGov;
  erroSenha?: string;
  erroNivel?: string;
  erroSituacao?: string;
  aoRevelar: (expressId: string) => Promise<string>;
  aoAlterarSenha: (novaSenha: string) => void;
  aoAlterarNivel: (nivel: NivelGov) => void;
  aoAlterarSituacao: (situacao: SituacaoGov) => void;
}

export function SecaoSenhaGovExpress({
  expressId,
  govConferidoInicial,
  valorEditado,
  alterada,
  nivel,
  situacao,
  erroSenha,
  erroNivel,
  erroSituacao,
  aoRevelar,
  aoAlterarSenha,
  aoAlterarNivel,
  aoAlterarSituacao,
}: PropriedadesSecaoSenhaGovExpress) {
  const { notificar } = useAviso();

  const [senhaRevelada, definirSenhaRevelada] = useState<string | null>(null);
  const [mostrando, definirMostrando] = useState(false);
  const [revelando, definirRevelando] = useState(false);
  const [podeMostrar, definirPodeMostrar] = useState(true);
  const [conferido, definirConferido] = useState(govConferidoInicial);

  useEffect(() => {
    definirSenhaRevelada(null);
    definirMostrando(false);
    definirPodeMostrar(true);
    definirConferido(govConferidoInicial);
  }, [expressId, govConferidoInicial]);

  const valorExibido = alterada
    ? valorEditado
    : mostrando && senhaRevelada !== null
      ? senhaRevelada
      : MASCARA_OCULTA;

  const senhaParaCopiar = alterada ? valorEditado : senhaRevelada;

  async function lidarAlternarMostrar() {
    if (mostrando) {
      definirMostrando(false);
      return;
    }
    if (alterada) {
      definirMostrando(true);
      return;
    }
    definirRevelando(true);
    try {
      const revelada = await aoRevelar(expressId);
      definirSenhaRevelada(revelada);
      definirMostrando(true);
    } catch (e) {
      if (e instanceof ErroApi && e.status === 403) {
        definirPodeMostrar(false);
        return;
      }
      notificar({
        tom: 'perigo',
        titulo: e instanceof Error ? e.message : 'Erro ao revelar senha',
      });
    } finally {
      definirRevelando(false);
    }
  }

  async function copiarSenha() {
    if (!senhaParaCopiar) return;
    try {
      await navigator.clipboard.writeText(senhaParaCopiar);
      notificar({ tom: 'sucesso', titulo: 'Senha copiada' });
    } catch {
      notificar({ tom: 'alerta', titulo: 'Não foi possível copiar' });
    }
  }

  function lidarMudancaSenha(bruto: string) {
    if (!alterada && !mostrando) {
      if (bruto.startsWith(MASCARA_OCULTA)) {
        aoAlterarSenha(bruto.slice(MASCARA_OCULTA.length));
        return;
      }
      if (/^•+$/.test(bruto)) {
        aoAlterarSenha('');
        return;
      }
    }
    aoAlterarSenha(bruto);
  }

  return (
    <Cartao>
      <CabecalhoCartao
        titulo="Senha Gov"
        acoes={
          !conferido ? <Selo tom="neutro">A conferir</Selo> : undefined
        }
      />
      <CorpoCartao>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex items-end gap-1.5">
            <Campo
              rotulo="Senha Gov"
              tipo="senha"
              senhaVisivel={mostrando}
              ocultarBotaoSenha
              valor={valorExibido}
              aoMudar={lidarMudancaSenha}
              autoComplete="off"
              erro={erroSenha}
              className="flex-1 min-w-0"
            />
            {podeMostrar && (
              <Botao
                variante="secundaria"
                tamanho="sm"
                icone={mostrando ? 'eye-off' : 'eye'}
                carregando={revelando}
                onClick={() => void lidarAlternarMostrar()}
                className={erroSenha ? 'mb-5' : undefined}
              >
                {mostrando ? 'Ocultar' : 'Mostrar'}
              </Botao>
            )}
            {mostrando && senhaParaCopiar && (
              <Botao
                variante="fantasma"
                tamanho="sm"
                icone="copy"
                aria-label="Copiar senha"
                onClick={() => void copiarSenha()}
                className={erroSenha ? 'mb-5' : undefined}
              >
                Copiar
              </Botao>
            )}
          </div>

          <Selecao
            rotulo="Nível"
            valor={nivel}
            aoMudar={(v) => {
              definirConferido(true);
              aoAlterarNivel(v as NivelGov);
            }}
            erro={erroNivel}
            opcoes={OPCOES_NIVEL_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />

          <Selecao
            rotulo="Situação"
            valor={situacao}
            aoMudar={(v) => {
              definirConferido(true);
              aoAlterarSituacao(v as SituacaoGov);
            }}
            erro={erroSituacao}
            opcoes={OPCOES_SITUACAO_GOV.map((o) => ({
              valor: o.valor,
              rotulo: o.rotulo,
            }))}
          />
        </div>
      </CorpoCartao>
    </Cartao>
  );
}
