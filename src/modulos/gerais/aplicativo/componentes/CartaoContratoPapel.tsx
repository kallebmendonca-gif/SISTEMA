import { useCallback, useEffect, useState } from 'react';
import {
  Alternador,
  CabecalhoCartao,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  useAviso,
} from '../../../../design-system';
import { usePermissao } from '../../../../nucleo/acessos';
import { aplicativoApi } from '../servicos/api/aplicativoApi';

/** Liga e desliga, no aplicativo, a opção de fotografar o contrato assinado em papel. */
export function CartaoContratoPapel() {
  const podeEditar = usePermissao('clientes:configuracao:editar');
  const { notificar } = useAviso();
  const [ligado, definirLigado] = useState<boolean | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const [salvando, definirSalvando] = useState(false);

  const carregar = useCallback(async () => {
    definirErro(null);
    try {
      definirLigado((await aplicativoApi.obterVersao()).contratoPapel);
    } catch (e) {
      definirErro(e instanceof Error ? e.message : 'Erro ao carregar a opção');
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function mudar(novo: boolean) {
    definirSalvando(true);
    try {
      const salvo = await aplicativoApi.salvarContratoPapel(novo);
      definirLigado(salvo);
      notificar({ tom: 'sucesso', titulo: salvo ? 'Contrato em papel ativado' : 'Contrato em papel desativado' });
    } catch (e) {
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar a opção' });
    } finally {
      definirSalvando(false);
    }
  }

  return (
    <Cartao>
      <CabecalhoCartao titulo="Contrato em papel" />
      <CorpoCartao>
        {erro ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={carregar} />
        ) : ligado === null ? (
          <EstadoCarregando variante="linhas" quantidade={1} />
        ) : (
          <Alternador
            className="w-full"
            rotulo="Permitir fotografar o contrato assinado em papel"
            descricao="Ative quando o assinador gov.br estiver fora do ar. Desativado, o aplicativo só aceita a assinatura gov.br."
            ligado={ligado}
            desabilitado={!podeEditar || salvando}
            aoMudar={(v) => void mudar(v)}
          />
        )}
      </CorpoCartao>
    </Cartao>
  );
}
