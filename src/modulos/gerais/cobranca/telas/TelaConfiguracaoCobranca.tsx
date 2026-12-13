import { useEffect, useState } from 'react';
import {
  Botao,
  CabecalhoPagina,
  Campo,
  Cartao,
  CorpoCartao,
  EstadoCarregando,
  EstadoErro,
  useAviso,
} from '../../../../design-system';
import { useAcessos } from '../../../../nucleo/acessos';
import { useNavegacao } from '../../../../nucleo/navegacao';
import { ErroApi } from '../../../../nucleo/servicos/api/clienteApi';
import { servicoCobrancaApi, type RegraCobrancaEditavel } from '../servicos/servicoCobrancaApi';

/** Prazo, multa e juros das parcelas em atraso (do gestor). */
export default function TelaConfiguracaoCobranca() {
  const { voltar } = useNavegacao();
  const { recarregarSessao } = useAcessos();
  const { notificar } = useAviso();
  const [original, definirOriginal] = useState<RegraCobrancaEditavel | null>(null);
  const [regra, definirRegra] = useState<RegraCobrancaEditavel | null>(null);
  const [erroCarga, definirErroCarga] = useState<string | null>(null);
  const [erros, definirErros] = useState<Record<string, string>>({});
  const [salvando, definirSalvando] = useState(false);

  async function carregar() {
    definirErroCarga(null);
    try {
      const r = await servicoCobrancaApi.obterRegra();
      definirOriginal(r);
      definirRegra(r);
    } catch (e) {
      definirErroCarga(e instanceof Error ? e.message : 'Erro ao carregar');
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  if (erroCarga) return <EstadoErro mensagem={erroCarga} aoTentarNovamente={() => void carregar()} />;
  if (!regra || !original) return <EstadoCarregando />;

  const mudou = JSON.stringify(regra) !== JSON.stringify(original);
  const mudar = (m: Partial<RegraCobrancaEditavel>, chave: string) => {
    definirRegra({ ...regra, ...m });
    definirErros((e) => {
      const n = { ...e };
      delete n[chave];
      return n;
    });
  };

  async function salvar() {
    if (!regra) return;
    definirSalvando(true);
    try {
      await servicoCobrancaApi.salvarRegra(regra);
      await recarregarSessao();
      notificar({ tom: 'sucesso', titulo: 'Configuração salva' });
      await carregar();
    } catch (e) {
      if (e instanceof ErroApi && e.campos) definirErros(e.campos);
      notificar({ tom: 'perigo', titulo: e instanceof Error ? e.message : 'Erro ao salvar' });
    } finally {
      definirSalvando(false);
    }
  }

  const decimal = (v: string) => v.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '');

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Cobrança · Configuração"
        trilha={['Início', 'Cobrança', 'Configuração']}
        acoes={
          <div className="flex items-center gap-2">
            <Botao variante="secundaria" icone="arrow-left" onClick={() => (mudou ? definirRegra(original) : voltar())}>
              {mudou ? 'Descartar' : 'Voltar'}
            </Botao>
            <Botao onClick={() => void salvar()} disabled={!mudou || salvando} carregando={salvando}>
              Salvar
            </Botao>
          </div>
        }
      />
      <Cartao>
        <CorpoCartao className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
          <Campo
            rotulo="Prazo após o recebimento (horas)"
            caixa="livre"
            inputMode="numeric"
            maxCaracteres={3}
            disabled={salvando}
            valor={regra.prazoHoras}
            aoMudar={(v) => mudar({ prazoHoras: v.replace(/\D/g, '') }, 'prazo_horas')}
            erro={erros.prazo_horas}
          />
          <Campo
            rotulo="Multa (%)"
            caixa="livre"
            inputMode="decimal"
            maxCaracteres={6}
            disabled={salvando}
            valor={regra.multa}
            aoMudar={(v) => mudar({ multa: decimal(v) }, 'multa')}
            erro={erros.multa}
          />
          <Campo
            rotulo="Juros ao mês (%)"
            caixa="livre"
            inputMode="decimal"
            maxCaracteres={6}
            disabled={salvando}
            valor={regra.jurosMes}
            aoMudar={(v) => mudar({ jurosMes: decimal(v) }, 'juros_mes')}
            erro={erros.juros_mes}
          />
        </CorpoCartao>
      </Cartao>
    </div>
  );
}
